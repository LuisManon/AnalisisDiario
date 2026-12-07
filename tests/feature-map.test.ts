import assert from "node:assert/strict";
import { test } from "node:test";
import { auditFeatureMap, checkFeatureMap, type RepositoryView } from "../scripts/check-feature-map.ts";

function fixture() {
  const map = {
    schemaVersion: 1, reviewedOn: "2026-12-06", scope: "fixture",
    skills: [{ id: "qa", path: ".agents/skills/qa/SKILL.md" }],
    commands: [{ name: "test", effect: "temporary-fixtures" }],
    rules: [{ id: "read", statement: "read only", enforcement: "automatic", sources: [{ path: "lib/read.ts", anchor: "export function read" }], tests: ["tests/read.test.ts"] }],
    features: [{ id: "read", title: "Read", summary: "Fixture", status: "active", owner: "qa", sources: [{ path: "lib/read.ts", anchor: "export function read" }], tests: ["tests/read.test.ts"], rules: ["read"], docs: ["docs/read.md"], entrypoints: [{ path: "app/api/read/route.ts", method: "GET", access: "read-only" }] }]
  };
  const files = new Map([
    ["package.json", JSON.stringify({ scripts: { test: "node --test" } })],
    [".agents/skills/qa/SKILL.md", "name: qa\n"], ["lib/read.ts", "export function read() {}"],
    ["tests/read.test.ts", "fixture test"], ["docs/read.md", "[source](../lib/read.ts)"],
    ["app/api/read/route.ts", "export async function GET() {}"]
  ]);
  const repo: RepositoryView = { files, routes: ["app/api/read/route.ts"], skills: [".agents/skills/qa/SKILL.md"], documents: ["docs/read.md"] };
  return { map, files, repo };
}

test("current feature map resolves files, anchors, routes, skills, commands and managed documentation", async () => {
  const result = await checkFeatureMap(); assert.deepEqual(result.issues, []); assert.equal(result.ok, true);
});
test("valid minimal map passes without executing commands or calling routes", () => {
  const { map, repo } = fixture(); assert.deepEqual(auditFeatureMap(map, repo), { ok: true, issues: [], features: 1, endpoints: 1 });
});
test("schema, duplicate IDs and unknown ownership/rules fail rather than silently accepting drift", () => {
  const { map, repo } = fixture();
  assert.equal(auditFeatureMap({ ...map, unsupported: true }, repo).ok, false);
  map.features.push(structuredClone(map.features[0])); map.features[0].owner = "missing"; map.features[0].rules = ["missing"];
  const result = auditFeatureMap(map, repo); assert.equal(result.ok, false);
  for (const phrase of ["duplicados", "Responsable desconocido", "Regla desconocida"]) assert.ok(result.issues.some(issue => issue.includes(phrase)));
});
test("removed anchors, absent tests and invalid source paths fail with actionable locations", () => {
  const { map, files, repo } = fixture();
  files.set("lib/read.ts", "renamed"); files.delete("tests/read.test.ts"); map.features[0].sources.push({ path: "../outside", anchor: "x" });
  const issues = auditFeatureMap(map, repo).issues;
  for (const phrase of ["Ancla ausente: lib/read.ts", "Archivo ausente: tests/read.test.ts", "Ruta inválida: ../outside"]) assert.ok(issues.some(issue => issue.includes(phrase)));
});
test("new or removed exported HTTP methods and contradictory access contracts fail", () => {
  const { map, files, repo } = fixture();
  files.set("app/api/read/route.ts", "export const POST = () => {};");
  map.features[0].entrypoints[0].access = "worker-only";
  const issues = auditFeatureMap(map, repo).issues;
  for (const phrase of ["Método inexistente: GET", "Endpoint sin documentar: POST", "Acceso contradictorio"]) assert.ok(issues.some(issue => issue.includes(phrase)));
  files.set("app/api/read/route.ts", "export { handler as POST };");
  assert.ok(auditFeatureMap(map, repo).issues.some(issue => issue.includes("Convención de exportación API no soportada")));
});
test("npm command drift, unreviewed skills and broken local documentation links fail", () => {
  const { map, files, repo } = fixture();
  files.set("package.json", JSON.stringify({ scripts: {} }));
  files.set("docs/read.md", "[missing](missing.md) [external](https://example.test) [escape](../../outside)");
  const issues = auditFeatureMap(map, { ...repo, skills: [...repo.skills, ".agents/skills/new/SKILL.md"] }).issues;
  for (const phrase of ["Comando npm inexistente", "Skill sin revisar", "Enlace roto: docs/read.md -> missing.md", "Enlace roto: docs/read.md -> ../../outside"]) assert.ok(issues.some(issue => issue.includes(phrase)));
});
