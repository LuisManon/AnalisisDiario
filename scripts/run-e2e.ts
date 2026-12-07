import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { artifactsDirectory } from "../tests/e2e/support/safety.ts";
const root = process.cwd();
const base = artifactsDirectory(root, process.env.E2E_ARTIFACTS_DIR);
const output = path.join(base, `run-${randomUUID()}`);
await fs.mkdir(output, { recursive: true });
const env: NodeJS.ProcessEnv = { NODE_ENV: "test", PATH: process.env.PATH ?? "", TZ: "America/Santo_Domingo", CI: "1", NEXT_TELEMETRY_DISABLED: "1", E2E_ARTIFACTS_DIR: output };
for (const key of ["TMPDIR", "TEMP", "TMP", "HOME", "PLAYWRIGHT_BROWSERS_PATH"]) if (process.env[key]) env[key] = process.env[key]!;
const child = spawn(process.execPath, [path.join(root, "node_modules/playwright/cli.js"), "test"], { env, stdio: "inherit" });
const code = await new Promise<number>(resolve => { child.once("error", () => resolve(1)); child.once("exit", code => resolve(code ?? 1)); });
let integrity: { unchanged?: boolean } | null = null;
try { integrity = JSON.parse(await fs.readFile(path.join(output, "fixture-integrity.json"), "utf8")); } catch { /* Missing proof is failure. */ }
const ok = code === 0 && integrity?.unchanged === true;
await fs.writeFile(path.join(output, "result.json"), JSON.stringify({ ok, exitCode: code, fixtureIntegrity: integrity?.unchanged === true, artifacts: output }, null, 2)+"\n");
console.log(JSON.stringify({ ok, artifacts: output }));
if (!ok) process.exitCode = 1;
