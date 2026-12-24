import fs from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";

/** Fail closed if a static Vercel release gains server entrypoints or operational data. */
export async function checkStaticOutput(root = process.cwd()) {
  const config = JSON.parse(await fs.readFile(path.join(root, "vercel.json"), "utf8"));
  if (config.framework !== null || config.outputDirectory !== "out" || config.buildCommand !== "npm run build:vercel") throw new Error("Vercel debe publicar exclusivamente out como sitio estático.");
  for (const key of ["functions", "crons", "proxy", "rewrites", "routes", "builds", "images"]) if (Object.hasOwn(config, key)) throw new Error(`Configuración incompatible con consumo estático: ${key}.`);
  for (const name of ["api", "middleware.ts", "middleware.js", "proxy.ts", "proxy.js", "src/middleware.ts", "src/middleware.js", "src/proxy.ts", "src/proxy.js"]) {
    try { await fs.lstat(path.join(root, name)); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") continue; throw error; }
    throw new Error(`Entrada de servidor no permitida en esta publicación: ${name}.`);
  }
  const files: Array<{ path: string; bytes: number; gzipBytes: number }> = [];
  async function walk(relative: string) {
    for (const entry of await fs.readdir(path.join(root, "out", relative), { withFileTypes: true })) {
      const name = path.posix.join(relative, entry.name);
      if (entry.isSymbolicLink()) throw new Error(`Enlace no permitido en out: ${name}.`);
      if (/^(?:api|data|server|functions|\.next|\.vercel)(?:\/|$)/.test(name) || /(?:^|\/)\.env/.test(name) || /\.func(?:\/|$)|\.(?:ts|tsx|node|map)$/.test(name)) throw new Error(`Archivo no estático o innecesario para la publicación: ${name}.`);
      if (entry.isDirectory()) await walk(name);
      else if (entry.isFile()) {
        const content = await fs.readFile(path.join(root, "out", name));
        files.push({ path: name, bytes: content.length, gzipBytes: /\.(?:js|css|html|txt|json)$/.test(name) ? gzipSync(content).length : content.length });
      } else throw new Error(`Entrada inesperada en out: ${name}.`);
    }
  }
  await walk("");
  if (!files.some(file => file.path === "index.html") || !files.some(file => file.path.endsWith(".js"))) throw new Error("Falta la interfaz compilada en out.");
  return { ok: true, runtimeEntries: 0, files: files.length, bytes: files.reduce((sum,file) => sum + file.bytes, 0),
    gzipBytes: files.reduce((sum,file) => sum + file.gzipBytes, 0),
    scriptGzipBytes: files.filter(file => file.path.endsWith(".js")).reduce((sum,file) => sum + file.gzipBytes, 0),
    note: "Inventario local; gzip es una estimación, no consumo facturado ni verificación del despliegue remoto." };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(await checkStaticOutput(), null, 2));
