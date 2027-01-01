import assert from "node:assert/strict";
import { test } from "node:test";
import scenario from "./e2e/fixtures/scenario.json" with { type: "json" };
import { createStaticReader } from "../lib/static-reader.ts";
import { buildPublicKinoIndex } from "../lib/portfolio-index.ts";
import { kinoSnapshotSchema, kinoResultsSchema } from "../lib/super-kino.ts";
import { lotoFixture } from "./helpers/loto-fixture.ts";
import { buildLotoPortfolioView } from "../lib/loto-portfolio-view.ts";
import { assessQuinielonDecision } from "../lib/quinielon-decision.ts";
import { investorWinnerStartDate, selectedAssignmentSlot, type Assignment } from "../lib/quinielon-distributor.ts";
import { quinielonResultsSchema, lotoResultsSchema } from "../lib/validation.ts";

const clock = () => new Date("2026-11-25T17:00:00.000Z");
function fixture(time = clock) {
  const files: Record<string, unknown> = structuredClone(scenario.files);
  const kino = ["2026-11-25", "2026-11-24"].map(date => kinoSnapshotSchema.parse(files[`data/super-kino-portfolios/${date}.json`]));
  const index = buildPublicKinoIndex(kino, kinoResultsSchema.parse(files["data/super-kino-results.json"]));
  files["data/public-portfolios/kino.json"] = index;
  files["data/portfolio-history.json"] = [lotoFixture()];
  const calls: string[] = [];
  let status = 200;
  const read = createStaticReader("https://public.invalid/data/", async (input, init) => {
    assert.equal(init?.credentials, "omit");
    assert.equal(init?.cache, "no-cache");
    assert.equal(init?.headers, undefined);
    assert.equal(init?.method, undefined);
    const url = new URL(String(input));
    assert.equal(url.origin, "https://public.invalid");
    calls.push(url.pathname);
    const value = files[url.pathname.slice(1)];
    return Response.json(value ?? {}, { status: status !== 200 ? status : value === undefined ? 404 : 200 });
  }, time);
  return { files, calls, read, fail: (value: number) => { status = value; } };
}

test("static reader preserves saved Kino details and frozen awards", async () => {
  const { read, files, calls } = fixture();
  for (const [endpoint, folder] of [["super-kino", "super-kino-portfolios"]]) {
    const response = await read(`/api/${endpoint}/portfolio?date=2026-11-24`);
    const payload = await response.json();
    assert.deepEqual(payload.current, files[`data/${folder}/2026-11-24.json`]);
    assert.equal((await (await read(`/api/${endpoint}/portfolio?date=2020-01-01`)).json()).current, null);
  }
  const compact = await (await read("/api/super-kino/portfolio?view=compact")).json();
  assert.equal(compact.current.targetDate, "2026-11-25");
  assert.equal(compact.expectedDate, "2026-11-24");
  assert.deepEqual(compact.snapshots, JSON.parse(JSON.stringify((files["data/public-portfolios/kino.json"] as { snapshots: unknown }).snapshots)));
  assert.ok(calls.every(file => file.startsWith("/data/")));
});

test("static Loto view matches the server projection and never regenerates an absent portfolio", async () => {
  const { read, files } = fixture();
  const rows = lotoResultsSchema.parse(files["data/results.json"]);
  const actual = await (await read("/api/portfolio?drawDate=2026-11-25&week=2026-11-23")).json();
  assert.deepEqual(actual, buildLotoPortfolioView([lotoFixture()], rows, "2026-11-25", "2026-11-23", "2026-11-25"));
  assert.equal((await (await read("/api/portfolio?drawDate=2026-11-28")).json()).current, null);
  assert.equal((await read("/api/portfolio?week=2026-11-25")).status, 400);
  assert.equal((await read("/api/portfolio?drawDate=2026-11-26")).status, 400);
});

test("static reader validates dates, identities and methods before any data read", async () => {
  const { read, calls, files } = fixture();
  for (const url of ["/api/results?product=other", "/api/super-kino/portfolio?date=../../secret", "/api/portfolio?week=2026-02-30", "/api/quinielon/distributor?session=other"]) assert.equal((await read(url)).status, 400);
  assert.equal((await read("/api/portfolio", { method: "POST" })).status, 405);
  assert.equal((await read("/api/update")).status, 404);
  assert.equal((await read("/api/super-kino-neighbor/portfolio")).status, 404);
  assert.equal(calls.length, 0);
  files["data/super-kino-portfolios/2026-11-24.json"] = files["data/super-kino-portfolios/2026-11-25.json"];
  await assert.rejects(read("/api/super-kino/portfolio?date=2026-11-24"), /corresponde/);
});

test("static results share requests and versions; network errors remain errors and can be retried", async () => {
  const { read, calls, fail } = fixture();
  fail(503);
  await assert.rejects(read("/api/results?product=kino"), /consultar/);
  fail(200);
  const responses = await Promise.all([read("/api/results?product=kino"), read("/api/results?product=kino")]);
  const [a,b] = await Promise.all(responses.map(response => response.json()));
  assert.deepEqual(a,b);
  assert.match(a.version, /^[a-f0-9]{64}$/);
  assert.equal(calls.length, 2);
  const cancelled = new AbortController(); cancelled.abort();
  await assert.rejects(read("/api/results", { signal: cancelled.signal }), { name: "AbortError" });
});

test("static Quinielon retains the assignment and economic evidence contracts", async () => {
  const { read, files } = fixture();
  const target = selectedAssignmentSlot("auto", clock());
  assert.deepEqual(await (await read("/api/quinielon/distributor")).json(), files[`data/quinielon-assignments/${target.date}-${target.session}.json`]);
  const draws = quinielonResultsSchema.parse(files["data/la-primera-results.json"]);
  const dates = new Set(draws.filter(draw => draw.date >= investorWinnerStartDate && draw.date < target.date).map(draw => draw.date));
  const saved = Object.entries(files).filter(([file]) => file.startsWith("data/quinielon-assignments/")).map(([,value]) => value as Assignment).filter(value => dates.has(value.date));
  const actual = await (await read("/api/quinielon/decision")).json();
  const { coverage, ...decision } = actual;
  assert.deepEqual(decision, assessQuinielonDecision(saved, draws, target));
  assert.equal(coverage.filesFound, saved.length);
  assert.equal((await (await read("/api/quinielon/decision?view=prospects")).json()).prospects.length, 2);
});

test("Dominican close keeps the saved Kino portfolio while its result is pending", async () => {
  let value = new Date("2026-11-26T00:54:00.000Z"); // 20:54 DR
  const { read } = fixture(() => value);
  assert.equal((await (await read("/api/super-kino/portfolio")).json()).current.targetDate, "2026-11-25");
  value = new Date("2026-11-26T00:55:00.000Z");
  const kino = await (await read("/api/super-kino/portfolio")).json();
  assert.equal(kino.waitingForResult, true);
  assert.equal(kino.current.targetDate, "2026-11-25");
  for (const session of ["auto", "dia", "noche"] as const) {
    const selected = selectedAssignmentSlot(session, value);
    const response = await read(`/api/quinielon/distributor?session=${session}`);
    if (response.ok) {
      const assignment = await response.json();
      assert.equal(assignment.date, selected.date); assert.equal(assignment.session, selected.session);
    } else assert.equal(response.status, 409);
  }
});

test("a newly published missing snapshot becomes visible after the bounded cache expires", async () => {
  let value = clock();
  const { read, files } = fixture(() => value);
  const url = "/api/super-kino/portfolio?date=2026-11-26";
  assert.equal((await (await read(url)).json()).current, null);
  files["data/super-kino-portfolios/2026-11-26.json"] = { ...files["data/super-kino-portfolios/2026-11-25.json"] as object, targetDate: "2026-11-26" };
  value = new Date(value.getTime() + 60_001);
  assert.equal((await (await read(url)).json()).current.targetDate, "2026-11-26");
});

test("unchanged static results respond without a JSON body and changed files invalidate the version", async () => {
  let value = clock();
  const { read, files } = fixture(() => value);
  const first = await read("/api/results?product=kino"), etag = first.headers.get("etag")!;
  assert.ok(etag);
  const same = await read("/api/results?product=kino", { headers: { "If-None-Match": etag } });
  assert.equal(same.status, 304); assert.equal(await same.text(), "");
  files["data/super-kino-results.json"] = kinoResultsSchema.parse(files["data/super-kino-results.json"]).slice(1);
  value = new Date(value.getTime() + 60_001);
  const changed = await read("/api/results?product=kino", { headers: { "If-None-Match": etag } });
  assert.equal(changed.status, 200); assert.notEqual(changed.headers.get("etag"), etag);
});

test("static Quinielón results ignore a secondary winner even before a cancellation is known", async () => {
  const { files, read } = fixture();
  const key = "data/la-primera-results.json";
  const original = files[key] as unknown[];
  files[key] = [{ date: "2026-11-25", session: "noche", number: 31, verification: "provisional" }, ...original];
  const response = await read("/api/results?product=quinielon");
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).results, original);
});

test("Kino shows today's prepared portfolio despite a missing result yesterday", async () => {
  const {files,read} = fixture();
  const key = "data/super-kino-results.json";
  files[key] = kinoResultsSchema.parse(files[key]).filter(draw => draw.date < "2026-11-24");
  const portfolio = await (await read("/api/super-kino/portfolio")).json();
  assert.equal(portfolio.current.targetDate,"2026-11-25");
  assert.equal(portfolio.waitingForResult,false);
});

test("calendar metadata is optional and separate from results",async()=>{
  const empty=fixture();
  assert.deepEqual(await (await empty.read("/api/results?view=absences")).json(),{});
  const {files,read}=fixture();
  const absences={"quinielon-2026-12-31-noche":"official","kino-2026-12-31":"archives"};
  files["data/public-portfolios/draw-absences.json"]=absences;
  assert.deepEqual(await (await read("/api/results?view=absences")).json(),absences);
});
