import path from "node:path";
export const fixtureClock = "2026-11-25T17:00:00.000Z";
export const fixtureUrl = "http://127.0.0.1:3185";
export function artifactsDirectory(root: string, value?: string) {
  const destination = path.resolve(value ?? path.join(root, ".e2e-artifacts"));
  // Never allow an artifact environment override to target operational or source directories.
  const relative = path.relative(root, destination);
  if (relative === "" || (!relative.startsWith(".." + path.sep) && !path.isAbsolute(relative) && relative.split(path.sep)[0] !== ".e2e-artifacts")) throw new Error("Los artefactos E2E deben ir a .e2e-artifacts o fuera del repositorio.");
  return destination;
}
export function fixtureEnvironment(root: string, clockFile: string): NodeJS.ProcessEnv {
  return {
    PATH: process.env.PATH ?? "", TMPDIR: process.env.TMPDIR ?? "",
    TZ: "America/Santo_Domingo", NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1",
    VERCEL: "1", ANALISIS_ENABLE_WRITES: "0", ANALISIS_E2E_FIXTURE_ROOT: root,
    NODE_OPTIONS: `--require=${clockFile}`
  };
}
