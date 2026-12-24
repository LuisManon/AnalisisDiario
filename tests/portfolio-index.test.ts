import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { buildPublicKinoIndex, createPublicIndexStore } from "../lib/portfolio-index.ts";
import { kinoSnapshotSchema, type KinoDraw } from "../lib/super-kino.ts";

const kino = kinoSnapshotSchema.parse(JSON.parse(fs.readFileSync(new URL("../data/super-kino-portfolios/2026-11-02.json", import.meta.url), "utf8")));
const corrected: KinoDraw = { date: kino.targetDate, numbers: Array.from({ length: 20 }, (_, i) => i + 1), source: "fixture" };
test("indexes preserve frozen prizes and snapshots; repeat publication is idempotent", async () => {
  const before = JSON.stringify(kino);
  const indexes = buildPublicKinoIndex([kino], [corrected]);
  assert.deepEqual(indexes.snapshots[0].prizeSummary, kino.prizeSummary);
  assert.equal("plays" in indexes.snapshots[0], false);
  const files = new Map<string, string>(); let writes = 0;
  const store = createPublicIndexStore({ read: async f => files.get(f) ?? null, write: async (f, raw, previous) => {
    assert.equal(files.get(f) ?? null, previous); writes++; files.set(f, raw);
  } });
  await store.publishKino(indexes); await store.publishKino(indexes);
  assert.equal(writes, 1);
  assert.deepEqual(await store.readKino(), JSON.parse(JSON.stringify(indexes)));
  assert.equal(JSON.stringify(kino), before);
});
test("public index reads do not scan historical files and a missing index fails explicitly", async () => {
  const indexes = buildPublicKinoIndex([kino], [corrected]);
  const reads: string[] = [];
  const store = createPublicIndexStore({ read: async f => { reads.push(f); return JSON.stringify(indexes); }, write: async () => { throw new Error("unexpected write"); } });
  await store.readKino();
  assert.deepEqual(reads, ["data/public-portfolios/kino.json"]);
  const missing = createPublicIndexStore({ read: async () => null, write: async () => { throw new Error("unexpected write"); } });
  await assert.rejects(missing.readKino(), /aún no está publicado/);
});


test("source versions are reproducible and change with corrected sources while frozen totals stay fixed", () => {
  const first = buildPublicKinoIndex([kino], [corrected]);
  const repeated = buildPublicKinoIndex([kino], [corrected]);
  assert.equal(first.sourceVersion, repeated.sourceVersion);
  const changed = buildPublicKinoIndex([kino], [{ ...corrected, numbers: Array.from({length:20},(_,i)=>i+30) }]);
  assert.notEqual(first.sourceVersion, changed.sourceVersion);
  assert.deepEqual(first.snapshots[0].prizeSummary, changed.snapshots[0].prizeSummary);
});

test("active Kino publication leaves retired companion bytes untouched and does not read them", async () => {
  const archived = "preserve existing companion archive byte for byte\n";
  const files = new Map([["data/public-portfolios/neighbor.json", archived]]);
  const reads: string[] = [], writes: string[] = [];
  const store = createPublicIndexStore({ read: async file => { reads.push(file); return files.get(file) ?? null; }, write: async (file, content, observed) => {
    assert.equal(files.get(file) ?? null, observed); writes.push(file); files.set(file, content);
  } });
  const index = buildPublicKinoIndex([kino], [corrected]);
  await store.publishKino(index); await store.publishKino(index);
  assert.equal(files.get("data/public-portfolios/neighbor.json"), archived);
  assert.deepEqual(writes, ["data/public-portfolios/kino.json"]);
  assert.ok(reads.every(file => file === "data/public-portfolios/kino.json"));
});
