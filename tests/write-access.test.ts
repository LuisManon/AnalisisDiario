import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { workerWriteDenial, assertWritesEnabled } from "../lib/write-access.ts";
import { runAutomation } from "../scripts/automate-portfolios.ts";

test("worker authorization fails closed before data access and never admits browser origins", () => {
  const keys = ["VERCEL", "ANALISIS_ENABLE_WRITES", "AUTOMATION_WRITE_TOKEN"];
  const saved = keys.map(key => process.env[key]);
  const token = "fixture-worker-token-with-32-characters";
  const request = (headers = {}, method = "POST") => new Request("http://127.0.0.1/api/update", { method, headers });
  try {
    keys.forEach(key => delete process.env[key]);
    assert.throws(assertWritesEnabled, /deshabilitadas/);
    assert.equal(workerWriteDenial(request())?.status, 503);
    Object.assign(process.env, { ANALISIS_ENABLE_WRITES: "1", AUTOMATION_WRITE_TOKEN: token });
    assert.equal(workerWriteDenial(request())?.status, 401);
    assert.equal(workerWriteDenial(request({ authorization: "Bearer wrong" }))?.status, 401);
    assert.equal(workerWriteDenial(request({ authorization: `Bearer ${token}`, origin: "http://localhost" }))?.status, 403);
    assert.equal(workerWriteDenial(request({ authorization: `Bearer ${token}` }, "GET"))?.status, 403);
    assert.equal(workerWriteDenial(request({ authorization: `Bearer ${token}` })), null);
    assert.doesNotThrow(assertWritesEnabled);
    process.env.VERCEL = "1";
    assert.equal(workerWriteDenial(request({ authorization: `Bearer ${token}` }))?.status, 405);
    assert.throws(assertWritesEnabled, /deshabilitadas/);
  } finally { keys.forEach((key, i) => { if (saved[i] === undefined) delete process.env[key]; else process.env[key] = saved[i]; }); }
});
test("scheduler rejects remote destinations and missing tokens without issuing mutations", async () => {
  let calls = 0;
  const request = (async () => { calls++; throw new Error("unexpected request"); }) as typeof fetch;
  await assert.rejects(runAutomation({ cron: "17 16 * * *", appUrl: "https://example.test", request }));
  const result = await runAutomation({ cron: "17 16 * * *", appUrl: "http://127.0.0.1:3000", now: new Date("2026-11-08T12:17:00-04:00"), writeToken: "", request });
  assert.equal(result.failed, true); assert.equal(calls, 0);
});
test("every current mutating route checks worker authorization before parsing or loading", () => {
  for (const route of ["update", "portfolio", "la-primera/update", "super-kino/update", "super-kino/portfolio", "super-kino-neighbor/portfolio", "quinielon/distributor", "automation/publish"]) {
    const source = readFileSync(new URL(`../app/api/${route}/route.ts`, import.meta.url), "utf8");
    assert.match(source, /workerWriteDenial\(request\)/, route);
  }
});
