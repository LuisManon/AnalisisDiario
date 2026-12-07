import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import fs from "node:fs/promises";
import os from "node:os";
import { spawnSync } from "node:child_process";
import scenario from "./e2e/fixtures/scenario.json" with { type: "json" };
import { artifactsDirectory, fixtureClock, fixtureEnvironment } from "./e2e/support/safety.ts";
import { kinoSnapshotSchema, kinoResultsSchema } from "../lib/super-kino.ts";
import { kinoNeighborSchema } from "../lib/super-kino-neighbor.ts";
import { lotoResultsSchema, quinielonResultsSchema } from "../lib/validation.ts";
import { validateAssignment, type Assignment } from "../lib/quinielon-distributor.ts";

test("artifact overrides cannot point to historical, experiment or source directories", () => {
  const root = "/tmp/fixture-project";
  for (const target of [root, `${root}/data`, `${root}/experiments`, `${root}/app`, `${root}/.agents`, `${root}/.e2e-artifacts/../data`]) assert.throws(() => artifactsDirectory(root, target));
  assert.equal(artifactsDirectory(root), path.join(root, ".e2e-artifacts"));
  assert.equal(artifactsDirectory(root, "/tmp/separate-evidence"), "/tmp/separate-evidence");
});
test("fixture server environment has no operational credentials and disables all writes", () => {
  const env = fixtureEnvironment("/tmp/fixture-root", "/tmp/clock.cjs");
  for (const key of ["GITHUB_TOKEN", "GITHUB_REPOSITORY", "AUTOMATION_WRITE_TOKEN", "SCHEDULER_GITHUB_TOKEN", "CRON_JOB_API_KEY"]) assert.equal(env[key], undefined);
  assert.equal(env.VERCEL, "1"); assert.equal(env.ANALISIS_ENABLE_WRITES, "0"); assert.equal(env.TZ, "America/Santo_Domingo");
});
test("fixed clock refuses an unmarked operational checkout", () => {
  const result = spawnSync(process.execPath, ["--require", path.join(process.cwd(), "tests/e2e/support/clock.cjs"), "-e", "process.exit(0)"], { cwd: process.cwd(), env: { ...process.env, ANALISIS_E2E_FIXTURE_ROOT: process.cwd() }, encoding: "utf8" });
  assert.notEqual(result.status, 0); assert.match(result.stderr, /solo puede cargarse/);
});
test("browser fixture respects persisted schemas, frozen awards and the pre-draw cutoff", () => {
  assert.equal(scenario.clock, fixtureClock);
  kinoResultsSchema.parse(scenario.files["data/super-kino-results.json"]);
  lotoResultsSchema.parse(scenario.files["data/results.json"]);
  quinielonResultsSchema.parse(scenario.files["data/la-primera-results.json"]);
  for (const date of ["2026-11-24", "2026-11-25"] as const) {
    const kino = kinoSnapshotSchema.parse(scenario.files[`data/super-kino-portfolios/${date}.json`]);
    const neighbor = kinoNeighborSchema.parse(scenario.files[`data/super-kino-neighbor-portfolios/${date}.json`]);
    assert.equal(kino.targetDate, date); assert.equal(neighbor.targetDate, date);
    if (date === "2026-11-24") { assert.ok(kino.prizeSummary); assert.ok(neighbor.prizeSummary); }
    else { assert.equal(kino.prizeSummary, undefined); assert.equal(neighbor.prizeSummary, undefined); }
  }
  for (const session of ["dia", "noche"] as const) assert.equal(validateAssignment(scenario.files[`data/quinielon-assignments/2026-11-25-${session}.json`] as Assignment), null);
  assert.ok(scenario.files["data/super-kino-results.json"].every(draw => draw.date < "2026-11-25"));
});

test("fixed clock works only in marked temporary root and retains Date static methods", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "analisis-clock-"));
  try {
    await fs.writeFile(path.join(root, ".e2e-fixture"), "fixture");
    const result = spawnSync(process.execPath, ["--require", path.join(process.cwd(), "tests/e2e/support/clock.cjs"), "-e", 'console.log(JSON.stringify({now:Date.now(),parse:Date.parse("2026-11-25T17:00:00Z"),utc:Date.UTC(2026,10,25,17),own:Object.hasOwn(Date,"parse")}))'], { cwd: root, env: { ...process.env, ANALISIS_E2E_FIXTURE_ROOT: root }, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const value = JSON.parse(result.stdout); assert.equal(value.now, Date.parse(fixtureClock)); assert.equal(value.parse, value.now); assert.equal(value.utc, value.now); assert.equal(value.own, true);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
