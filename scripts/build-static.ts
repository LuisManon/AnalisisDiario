import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

/** Isolate export from the worker's API routes and its existing .next build. */
export async function buildStatic(root = process.cwd()) {
  const stage = await fs.mkdtemp(path.join(os.tmpdir(), "analisis-static-"));
  try {
    for (const name of ["components", "lib", "public", "package.json", "package-lock.json", "tsconfig.json", "next-env.d.ts"]) {
      await fs.cp(path.join(root, name), path.join(stage, name), { recursive: true });
    }
    await fs.cp(path.join(root, "app"), path.join(stage, "app"), { recursive: true, filter: file => file !== path.join(root, "app/api") });
    await fs.mkdir(path.join(stage, "data"));
    await fs.copyFile(path.join(root, "data/super-kino-no-draws.json"), path.join(stage, "data/super-kino-no-draws.json"));
    await fs.symlink(path.join(root, "node_modules"), path.join(stage, "node_modules"), "dir");
    await fs.writeFile(path.join(stage, "next.config.mjs"), 'export default { output: "export", images: { unoptimized: true } };\n');
    const base = process.env.NEXT_PUBLIC_STATIC_DATA_BASE ?? "https://raw.githubusercontent.com/LuisManon/AnalisisDiario/main/data/";
    const source = new URL(base);
    if (source.protocol !== "https:" || source.username || source.password || source.search || source.hash) throw new Error("El sitio estático requiere un origen HTTPS público sin credenciales.");
    const child = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), "build", "--webpack"], {
      cwd: stage, stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_STATIC_DATA_BASE: base, NEXT_TELEMETRY_DISABLED: "1" }
    });
    const code = await new Promise<number>((resolve, reject) => { child.once("error", reject); child.once("exit", value => resolve(value ?? 1)); });
    if (code !== 0) throw new Error("Falló la exportación estática.");
    // Only replace generated output, after a successful export; never touch operational data.
    await fs.rm(path.join(root, "out"), { recursive: true, force: true });
    await fs.cp(path.join(stage, "out"), path.join(root, "out"), { recursive: true });
    await fs.writeFile(path.join(root, "out/.nojekyll"), "");
    console.log(`Sitio estático listo en ${path.join(root, "out")}. Origen de datos: ${base}`);
  } finally { await fs.rm(stage, { recursive: true, force: true }); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await buildStatic();
