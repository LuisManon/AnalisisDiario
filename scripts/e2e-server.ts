import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { buildPublicKinoIndex } from "../lib/portfolio-index.ts";
import { buildKinoSnapshot, kinoSnapshotSchema, kinoResultsSchema } from "../lib/super-kino.ts";
import { kinoNeighborSchema } from "../lib/super-kino-neighbor.ts";
import { kinoV14Fixture, kinoV14History } from "../tests/helpers/kino-v14-fixture.ts";
import { lotoFixture } from "../tests/helpers/loto-fixture.ts";
import { artifactsDirectory, fixtureEnvironment } from "../tests/e2e/support/safety.ts";

const project = fileURLToPath(new URL("../", import.meta.url));
const artifacts = artifactsDirectory(project, process.env.E2E_ARTIFACTS_DIR);
await fs.mkdir(artifacts, { recursive: true });
const root = await fs.mkdtemp(path.join(os.tmpdir(), "analisis-e2e-"));
const scenario = JSON.parse(await fs.readFile(path.join(project, "tests/e2e/fixtures/scenario.json"), "utf8"));
const files: Record<string, unknown> = scenario.files;
const olderLoto = { ...lotoFixture(), targetDate: "2026-11-21", targetDay: "sabado", generatedAt: "2026-11-20T12:37:00.000Z" };
files["data/portfolio-history.json"] = [lotoFixture(), olderLoto];
const ranked = kinoV14Fixture();
const balanced = buildKinoSnapshot(kinoV14History(), "2026-12-26", new Date("2026-12-26T14:00:00Z"));
files[`data/super-kino-portfolios/${balanced.targetDate}.json`] = balanced;
files[`data/super-kino-portfolios/${ranked.targetDate}.json`] = ranked;
files["data/super-kino-portfolios/index.json"] = [balanced.targetDate, ranked.targetDate, ...(files["data/super-kino-portfolios/index.json"] as string[])];
const kino = [balanced, ranked, ...["2026-11-25", "2026-11-24"].map(date => kinoSnapshotSchema.parse(files[`data/super-kino-portfolios/${date}.json`]))];
const neighbor = ["2026-11-25", "2026-11-24"].map(date => kinoNeighborSchema.parse(files[`data/super-kino-neighbor-portfolios/${date}.json`]));
files["data/public-portfolios/kino.json"] = buildPublicKinoIndex(kino, kinoResultsSchema.parse(files["data/super-kino-results.json"]));
// Archived fixture only; retired indexes are never published by the application.
files["data/public-portfolios/neighbor.json"] = { version: 1, sourceVersion: "0".repeat(64), startDate: "2026-11-18", snapshots: neighbor.map(snapshot => ({ targetDate: snapshot.targetDate, playCount: snapshot.plays.length, prizeSummary: snapshot.prizeSummary })) };
for (const [name, data] of Object.entries(files)) {
  if (!/^data\/[a-z0-9/-]+\.json$/.test(name) || name.includes("..")) throw new Error("Ruta de fixture inválida.");
  const destination = path.join(root, name); await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o444 });
}
await fs.writeFile(path.join(root, ".e2e-fixture"), "isolated fixture\n");
await fs.copyFile(path.join(project, "package.json"), path.join(root, "package.json"));
for (const name of [".next", "node_modules", "public"]) await fs.symlink(path.join(project, name), path.join(root, name), "dir");
const hashes = async () => Object.fromEntries(await Promise.all(Object.keys(files).map(async file => [file, createHash("sha256").update(await fs.readFile(path.join(root, file))).digest("hex")])));
const before = await hashes();
const serverArgs = process.env.E2E_STATIC === "1"
  ? [path.join(project, "scripts/static-fixture-server.ts"), root, path.join(project, "out")]
  : [path.join(project, "node_modules/next/dist/bin/next"), "start", root, "-H", "127.0.0.1", "-p", "3185"];
const child = spawn(process.execPath, serverArgs, { cwd: root, env: fixtureEnvironment(root, path.join(project, "tests/e2e/support/clock.cjs")), stdio: "inherit" });
let stopping = false;
const stop = () => { if (!stopping) { stopping = true; child.kill("SIGTERM"); } };
process.on("SIGTERM", stop); process.on("SIGINT", stop);
child.on("error", error => { console.error(error.message); process.exitCode = 1; });
await new Promise<void>(resolve => child.once("exit", (code, signal) => { if (!stopping && (code !== 0 || signal)) process.exitCode = 1; resolve(); }));
const after = await hashes();
const unchanged = JSON.stringify(before) === JSON.stringify(after);
await fs.writeFile(path.join(artifacts, "fixture-integrity.json"), JSON.stringify({ unchanged, files: Object.keys(files).length, before, after, credentialsAbsent: true, clock: scenario.clock }, null, 2)+"\n");
if (!unchanged) { process.exitCode = 1; console.error("Los datos de fixture cambiaron."); }
await fs.rm(root, { recursive: true, force: true });
