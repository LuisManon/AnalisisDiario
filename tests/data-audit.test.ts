import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { auditDataDirectory } from "../lib/data-audit.ts";
import { lotoDraw } from "./helpers/loto-fixture.ts";

async function fixture() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "data-audit-"));
  const put = async (file: string, value: unknown) => { await fs.mkdir(path.dirname(path.join(dir, file)), { recursive: true }); await fs.writeFile(path.join(dir, file), JSON.stringify(value)); };
  await put("results.json", [lotoDraw]);
  await put("la-primera-results.json", [{ date: lotoDraw.date, session: "dia", number: 0 }]);
  await put("super-kino-results.json", [{ date: lotoDraw.date, numbers: Array.from({ length: 20 }, (_, i) => i + 1), source: "https://example.test" }]);
  await put("portfolio-history.json", []);
  await put("super-kino-portfolios/index.json", []); await put("super-kino-neighbor-portfolios/index.json", []);
  await fs.mkdir(path.join(dir, "quinielon-assignments"));
  await put("public-portfolios/kino.json", { version: 1, sourceVersion: "0".repeat(64), latestDate: null, snapshots: [] });
  await put("public-portfolios/neighbor.json", { version: 1, sourceVersion: "0".repeat(64), startDate: "2026-11-18", snapshots: [] });
  return { dir, put, cleanup: () => fs.rm(dir, { recursive: true, force: true }) };
}

test("offline audit accepts valid fixture inputs and does not write or regenerate", async () => {
  const f = await fixture();
  try {
    const files = await fs.readdir(f.dir, { recursive: true });
    const contents = async () => Promise.all(files.map(async file => {
      const p = path.join(f.dir, file);
      return (await fs.stat(p)).isFile() ? [file, (await fs.readFile(p)).toString("hex")] : [file, "directory"];
    }));
    const original = await contents();
    const report = await auditDataDirectory(f.dir);
    assert.equal(report.ok, true); assert.equal(report.counts.lotoResults, 1);
    assert.deepEqual(await fs.readdir(f.dir, { recursive: true }), files);
    assert.deepEqual(await contents(), original);
  } finally { await f.cleanup(); }
});

test("audit reports duplicate dates, malformed portfolios and absent indexed files without repairs", async () => {
  const f = await fixture();
  try {
    await f.put("results.json", [lotoDraw, lotoDraw]);
    await f.put("portfolio-history.json", { wrong: "shape" });
    await f.put("super-kino-portfolios/index.json", ["2026-11-25"]);
    const report = await auditDataDirectory(f.dir);
    assert.equal(report.ok, false);
    for (const file of ["results.json", "portfolio-history.json", "super-kino-portfolios/2026-11-25.json"]) assert.ok(report.issues.some(issue => issue.path === file), file);
    await assert.rejects(fs.stat(path.join(f.dir, "super-kino-portfolios/2026-11-25.json")), { code: "ENOENT" });
  } finally { await f.cleanup(); }
});
