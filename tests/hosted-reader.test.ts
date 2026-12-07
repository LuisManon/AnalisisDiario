import assert from "node:assert/strict";
import { test } from "node:test";
import { isReadOnlyDeployment } from "../lib/deployment-mode.ts";
import { assertWritesEnabled, workerWriteDenial } from "../lib/write-access.ts";
import { isGitHubDataStoreEnabled, readGitHubJsonFile, writeGitHubSnapshot } from "../lib/github-data-store.ts";

const keys = ["VERCEL", "RENDER", "NETLIFY", "ANALISIS_DEPLOYMENT_ROLE", "ANALISIS_ENABLE_WRITES", "AUTOMATION_WRITE_TOKEN", "GITHUB_TOKEN", "GITHUB_REPOSITORY", "GITHUB_BRANCH"];
function environment() {
  const saved = keys.map(key => process.env[key]);
  keys.forEach(key => delete process.env[key]);
  return () => keys.forEach((key, i) => { if (saved[i] === undefined) delete process.env[key]; else process.env[key] = saved[i]; });
}
test("each hosted reader refuses writes even with worker credentials and the write flag enabled", () => {
  const restore = environment();
  try {
    Object.assign(process.env, { ANALISIS_ENABLE_WRITES: "1", AUTOMATION_WRITE_TOKEN: "fixture-token-with-more-than-32-characters" });
    assert.equal(isReadOnlyDeployment(), false);
    for (const [key, value] of [["VERCEL", "1"], ["RENDER", "true"], ["NETLIFY", "true"], ["ANALISIS_DEPLOYMENT_ROLE", "reader"]]) {
      process.env[key] = value;
      assert.equal(isReadOnlyDeployment(), true);
      assert.throws(assertWritesEnabled, /deshabilitadas/);
      assert.equal(workerWriteDenial(new Request("http://localhost/api/update", { method: "POST", headers: { authorization: `Bearer ${process.env.AUTOMATION_WRITE_TOKEN}` } }))?.status, 405);
      delete process.env[key];
    }
    assert.doesNotThrow(assertWritesEnabled);
  } finally { restore(); }
});
test("public reader uses credential-free GitHub data, coalesces reads, refreshes and fails without a local fallback", async () => {
  const restore = environment(), originalFetch = globalThis.fetch;
  let calls = 0, status = 200;
  try {
    process.env.GITHUB_REPOSITORY = "fixture/public-reader";
    assert.equal(isGitHubDataStoreEnabled(), false);
    process.env.ANALISIS_DEPLOYMENT_ROLE = "reader";
    assert.equal(isGitHubDataStoreEnabled(), true);
    globalThis.fetch = (async (input, init) => {
      calls++;
      const url = new URL(String(input));
      assert.equal(url.origin, "https://raw.githubusercontent.com");
      assert.equal(url.pathname, "/fixture/public-reader/main/data/results.json");
      assert.equal(new Headers(init?.headers).has("authorization"), false);
      assert.equal(init?.redirect, "error");
      assert.equal(init?.cache, "no-store");
      return new Response(status === 200 ? "[]" : "unavailable", { status });
    }) as typeof fetch;
    assert.deepEqual(await Promise.all([readGitHubJsonFile("data/results.json"), readGitHubJsonFile("data/results.json")]), ["[]", "[]"]);
    assert.equal(calls, 1);
    await readGitHubJsonFile("data/results.json", true);
    assert.equal(calls, 2);
    status = 404;
    assert.equal(await readGitHubJsonFile("data/results.json", true), null);
    status = 503;
    await assert.rejects(readGitHubJsonFile("data/results.json", true), /HTTP 503/);
    for (const file of ["package.json", "data/../package.json", "data//results.json", "data/./results.json"]) await assert.rejects(readGitHubJsonFile(file, true));
    const before = calls;
    process.env.ANALISIS_ENABLE_WRITES = "1";
    await assert.rejects(writeGitHubSnapshot("data/results.json", "[]", null, "fixture"), /deshabilitadas/);
    assert.equal(calls, before);
  } finally { globalThis.fetch = originalFetch; restore(); }
});
