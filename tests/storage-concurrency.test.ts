import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { compareAndSwapLocalDataFile, readLocalDataFile, dataFilePath } from "../lib/local-data-store.ts";
import { StorageConflictError, retryStorageConflict } from "../lib/storage-conflict.ts";
import { writeGitHubSnapshot, writeGitHubAssignment } from "../lib/github-data-store.ts";

test("local CAS has one winner, preserves the winner, removes locks and rejects stale writes", async () => {
  const saved = { ANALISIS_ENABLE_WRITES: process.env.ANALISIS_ENABLE_WRITES, VERCEL: process.env.VERCEL };
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "analisis-cas-"));
  try {
    delete process.env.VERCEL; process.env.ANALISIS_ENABLE_WRITES = "1";
    const outcomes = await Promise.allSettled(["first", "second"].map(content => compareAndSwapLocalDataFile(root, "data/fixture.json", content, null)));
    assert.equal(outcomes.filter(result => result.status === "fulfilled").length, 1);
    assert.ok(outcomes.some(result => result.status === "rejected" && result.reason instanceof StorageConflictError));
    const winner = await readLocalDataFile(root, "data/fixture.json");
    await assert.rejects(compareAndSwapLocalDataFile(root, "data/fixture.json", "stale", null), StorageConflictError);
    assert.equal(await readLocalDataFile(root, "data/fixture.json"), winner);
    await compareAndSwapLocalDataFile(root, "data/fixture.json", winner!, null);
    assert.deepEqual(await fs.readdir(path.join(root, "data")), ["fixture.json"]);
    for (const file of ["../data/a", "data/../a", "data/./a", "data//a", "data/\\a", "/data/a"]) assert.throws(() => dataFilePath(root, file));
    await fs.symlink(path.join(root, "data/fixture.json"), path.join(root, "data/link.json"));
    await assert.rejects(compareAndSwapLocalDataFile(root, "data/link.json", "bad", winner), /simbólicos/);
    delete process.env.ANALISIS_ENABLE_WRITES;
    await assert.rejects(compareAndSwapLocalDataFile(root, "data/fixture.json", "disabled", winner), /deshabilitadas/);
  } finally {
    for (const [key,value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    await fs.rm(root, { recursive: true, force: true });
  }
});
test("retry only handles typed conflicts and re-reads each attempt, with a finite bound", async () => {
  let calls = 0;
  assert.equal(await retryStorageConflict(async attempt => { calls++; if (!attempt) throw new StorageConflictError(); return "fresh"; }), "fresh");
  assert.equal(calls, 2);
  calls = 0;
  await assert.rejects(retryStorageConflict(async () => { calls++; throw new StorageConflictError(); }), StorageConflictError);
  assert.equal(calls, 3);
  calls = 0;
  await assert.rejects(retryStorageConflict(async () => { calls++; throw new Error("permission"); }), /permission/);
  assert.equal(calls, 1);
});
test("GitHub uses content and SHA from one observation, rejects conflicts and never force-pushes assignments", async () => {
  const keys = ["ANALISIS_ENABLE_WRITES", "VERCEL", "GITHUB_TOKEN", "GITHUB_REPOSITORY"];
  const saved = keys.map(key => process.env[key]); const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; method: string; body: Record<string, unknown> }> = [];
  try {
    delete process.env.VERCEL;
    Object.assign(process.env, { ANALISIS_ENABLE_WRITES: "1", GITHUB_TOKEN: "fixture", GITHUB_REPOSITORY: "fixture/cas" });
    globalThis.fetch = (async (url, init) => {
      const method = init?.method ?? "GET"; const body = init?.body ? JSON.parse(String(init.body)) : {};
      calls.push({ url: String(url), method, body });
      if (method === "PUT") { assert.equal(body.sha, "observed-sha"); return Response.json({}, { status: 409 }); }
      if (method === "PATCH") { assert.deepEqual(body, { sha: "candidate", force: false }); return Response.json({}, { status: 422 }); }
      if (String(url).includes("/git/commits/") ) return Response.json({ tree: { sha: "base-tree" } });
      if (String(url).endsWith("/git/trees")) { assert.equal(body.base_tree, "base-tree"); return Response.json({ sha: "new-tree" }); }
      if (String(url).endsWith("/git/commits")) { assert.deepEqual(body.parents, ["observed-revision"]); return Response.json({ sha: "candidate" }); }
      return Response.json({ encoding: "base64", content: Buffer.from("old").toString("base64"), sha: "observed-sha" });
    }) as typeof fetch;
    await assert.rejects(writeGitHubSnapshot("data/fixture.json", "new", "old", "fixture"), StorageConflictError);
    assert.deepEqual(calls.map(call => call.method), ["GET", "PUT"]);
    calls.length = 0;
    await assert.rejects(writeGitHubSnapshot("data/fixture.json", "new", "stale", "fixture"), StorageConflictError);
    assert.deepEqual(calls.map(call => call.method), ["GET"]);
    calls.length = 0;
    await assert.rejects(writeGitHubAssignment("data/fixture.json", "new", "observed-revision", "fixture"), StorageConflictError);
    assert.deepEqual(calls.map(call => call.method), ["GET", "POST", "POST", "PATCH"]);
  } finally { globalThis.fetch = originalFetch; keys.forEach((key,i) => { if (saved[i] === undefined) delete process.env[key]; else process.env[key] = saved[i]; }); }
});

test("Kino persistence rejects frozen changes and saving a newly generated portfolio after closure", async () => {
  const { assertKinoSnapshotTransition } = await import("../lib/kino-snapshot-transition.ts");
  const { kinoSnapshotSchema } = await import("../lib/super-kino.ts");
  const raw = await fs.readFile(new URL("../data/super-kino-portfolios/2026-11-08.json", import.meta.url), "utf8");
  const frozen = kinoSnapshotSchema.parse(JSON.parse(raw));
  assert.ok(frozen.prizeSummary);
  const closed = new Date("2026-11-09T12:00:00Z");
  assert.doesNotThrow(() => assertKinoSnapshotTransition(frozen, structuredClone(frozen), closed));
  const unfrozen = { ...frozen }; delete unfrozen.prizeSummary; delete unfrozen.prizeDrawNumbers;
  assert.throws(() => assertKinoSnapshotTransition(frozen, unfrozen, closed), /inmutables/);
  assert.throws(() => assertKinoSnapshotTransition(null, unfrozen, closed), /cerró/);
  assert.doesNotThrow(() => assertKinoSnapshotTransition(unfrozen, frozen, closed));
  assert.throws(() => assertKinoSnapshotTransition(null, unfrozen, new Date("2026-11-08T15:55:00-04:00")), /cerró/);
});
