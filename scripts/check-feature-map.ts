import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";

const reference = z.object({ path: z.string().min(1), anchor: z.string().min(1) }).strict();
const methods = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"] as const;
const manifestSchema = z.object({
  schemaVersion: z.literal(1), reviewedOn: z.iso.date(), scope: z.string().min(1),
  skills: z.array(z.object({ id: z.string().min(1), path: z.string().min(1) }).strict()).min(1),
  commands: z.array(z.object({ name: z.string().min(1), effect: z.enum(["read-only", "temporary-fixtures", "build-output", "server"]) }).strict()).min(1),
  rules: z.array(z.object({ id: z.string().min(1), statement: z.string().min(1), enforcement: z.enum(["automatic", "partial", "manual"]), sources: z.array(reference).min(1), tests: z.array(z.string()) }).strict()).min(1),
  features: z.array(z.object({
    id: z.string().regex(/^[a-z][a-z0-9-]*$/), title: z.string().min(1), summary: z.string().min(1),
    status: z.enum(["active", "support", "experimental", "retained"]), owner: z.string().min(1),
    sources: z.array(reference).min(1), tests: z.array(z.string()).min(1), rules: z.array(z.string()).min(1), docs: z.array(z.string()).min(1),
    entrypoints: z.array(z.object({ path: z.string(), method: z.enum(methods), access: z.enum(["read-only", "worker-only"]) }).strict())
  }).strict()).min(1)
}).strict();

export type RepositoryView = { files: ReadonlyMap<string, string>; routes: readonly string[]; skills: readonly string[]; documents: readonly string[] };
function safePath(file: string) {
  return !path.posix.isAbsolute(file) && !file.includes("\\") && file.split("/").every(part => part && part !== "." && part !== "..");
}
/** Referential consistency only: it does not prove the semantic truth of a feature or rule. */
export function auditFeatureMap(input: unknown, repo: RepositoryView) {
  const parsed = manifestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, issues: parsed.error.issues.map(issue => `Esquema ${issue.path.join(".")}: ${issue.message}`), features: 0, endpoints: 0 };
  const map = parsed.data, issues: string[] = [];
  const unique = (values: string[], label: string) => { if (new Set(values).size !== values.length) issues.push(`${label}: identificadores duplicados.`); };
  unique(map.features.map(f => f.id), "Features"); unique(map.skills.map(s => s.id), "Skills"); unique(map.rules.map(r => r.id), "Reglas"); unique(map.commands.map(c => c.name), "Comandos");
  const file = (name: string) => {
    if (!safePath(name)) { issues.push(`Ruta inválida: ${name}`); return undefined; }
    const text = repo.files.get(name); if (text === undefined) issues.push(`Archivo ausente: ${name}`); return text;
  };
  const source = (ref: z.infer<typeof reference>) => { const text = file(ref.path); if (text !== undefined && !text.includes(ref.anchor)) issues.push(`Ancla ausente: ${ref.path} :: ${ref.anchor}`); };
  const test = (name: string) => { if (!/^tests\/(?:.+\.test\.ts|test_\w+\.py)$/.test(name)) issues.push(`Referencia de prueba inválida: ${name}`); file(name); };
  for (const skill of map.skills) { const text = file(skill.path); if (text !== undefined && !text.includes(`name: ${skill.id}\n`)) issues.push(`Skill no coincide: ${skill.id}`); }
  for (const skill of repo.skills) if (!map.skills.some(s => s.path === skill)) issues.push(`Skill sin revisar: ${skill}`);
  for (const skill of map.skills) if (!repo.skills.includes(skill.path)) issues.push(`Skill no inventariada: ${skill.path}`);
  const packageText = file("package.json");
  try { const pkg = JSON.parse(packageText ?? "{}"); for (const command of map.commands) if (typeof pkg.scripts?.[command.name] !== "string") issues.push(`Comando npm inexistente: ${command.name}`); }
  catch { issues.push("package.json inválido."); }
  for (const rule of map.rules) { rule.sources.forEach(source); rule.tests.forEach(test); if (rule.enforcement === "automatic" && !rule.tests.length) issues.push(`Regla automática sin prueba: ${rule.id}`); }
  const declared = new Set<string>();
  for (const feature of map.features) {
    if (!map.skills.some(s => s.id === feature.owner)) issues.push(`Responsable desconocido: ${feature.id}`);
    feature.sources.forEach(source); feature.tests.forEach(test); feature.docs.forEach(file);
    for (const rule of feature.rules) if (!map.rules.some(r => r.id === rule)) issues.push(`Regla desconocida: ${feature.id}/${rule}`);
    for (const endpoint of feature.entrypoints) {
      const text = file(endpoint.path), key = `${endpoint.method} ${endpoint.path}`; declared.add(key);
      if (!repo.routes.includes(endpoint.path)) issues.push(`Ruta API no inventariada: ${key}`);
      if (text !== undefined && !new RegExp(`export\\s+(?:async\\s+)?(?:function|const)\\s+${endpoint.method}\\b`).test(text)) issues.push(`Método inexistente: ${key}`);
      if ((endpoint.method === "GET" && endpoint.access !== "read-only") || (endpoint.method !== "GET" && endpoint.access !== "worker-only")) issues.push(`Acceso contradictorio: ${key}`);
    }
  }
  for (const route of repo.routes) {
    const text = file(route) ?? "";
    if (/export\s*\{[^}]*\b(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/.test(text)) issues.push(`Convención de exportación API no soportada: ${route}`);
    for (const method of methods) if (new RegExp(`export\\s+(?:async\\s+)?(?:function|const)\\s+${method}\\b`).test(text) && !declared.has(`${method} ${route}`)) issues.push(`Endpoint sin documentar: ${method} ${route}`);
  }
  for (const document of repo.documents) {
    const text = file(document); if (text === undefined) continue;
    const prose = text.replace(/```[\s\S]*?```/g, "");
    for (const match of prose.matchAll(/\[[^\]]*\]\(([^\s)]+)\)/g)) {
      const target = match[1]; if (/^(?:https?:|mailto:|#)/.test(target)) continue;
      let decoded: string; try { decoded = decodeURIComponent(target.split("#")[0]); } catch { issues.push(`Enlace inválido: ${document}`); continue; }
      const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(document), decoded));
      if (!safePath(resolved) || !repo.files.has(resolved)) issues.push(`Enlace roto: ${document} -> ${target}`);
    }
  }
  return { ok: issues.length === 0, issues, features: map.features.length, endpoints: declared.size };
}

export async function checkFeatureMap(root = process.cwd()) {
  const files = new Map<string, string>();
  const list = async (directory: string): Promise<string[]> => {
    const entries = await fs.readdir(path.join(root, directory), { withFileTypes: true });
    return (await Promise.all(entries.filter(e => !e.isSymbolicLink()).map(async e => e.isDirectory() ? list(`${directory}/${e.name}`) : [`${directory}/${e.name}`]))).flat();
  };
  const routes = (await list("app/api")).filter(f => /\/route\.(?:ts|tsx|js|jsx)$/.test(f));
  const skillFiles = await list(".agents/skills");
  const skills = skillFiles.filter(f => f.endsWith("/SKILL.md"));
  const managedDocs = (await list("docs/agentic")).filter(f => f.endsWith(".md") && !f.startsWith("docs/agentic/archive/"));
  const manifest = JSON.parse(await fs.readFile(path.join(root, "docs/agentic/feature-map.json"), "utf8"));
  // Inventory file names without reading data payloads or environment/credential files.
  const paths = ["app/night.css", "data/super-kino-no-draws.json", "render.yaml", "vercel.json", "playwright.config.ts", ".nvmrc", "package-lock.json", "README.md", "AGENTS.md", "package.json", ...await list("docs"), ...await list("config"), ...routes, ...skillFiles, ...await list("lib"), ...await list("components"), ...await list("tests"), ...await list("scripts"), ...await list("public"), ...await list(".github/workflows"), "app/page.tsx", "eslint.config.mjs"];
  for (const name of paths) if (/\.(?:md|jsonc?|ts|tsx|js|mjs|cjs|cts|css|py|yml|yaml|webmanifest)$/.test(name)) files.set(name, await fs.readFile(path.join(root, name), "utf8")); else files.set(name, "");
  return auditFeatureMap(manifest, { files, routes, skills, documents: ["README.md", "AGENTS.md", ...managedDocs] });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = await checkFeatureMap(); console.log(JSON.stringify(report, null, 2)); if (!report.ok) process.exitCode = 1;
}
