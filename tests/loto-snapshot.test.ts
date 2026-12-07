import assert from "node:assert/strict";
import { test } from "node:test";
import { lotoRecordedDraw, summarizeThirtyPlayPrizes, virtualPrizeTable } from "../lib/game.ts";
import { assertLotoHistoryTransition, freezeLotoPrizeRecords, lotoPortfolioHistorySchema, lotoPortfolioSchema } from "../lib/loto-snapshot.ts";
import { createLotoPortfolioStore } from "../lib/portfolio-store.ts";
import { buildLotoPortfolioView } from "../lib/loto-portfolio-view.ts";
import type { ThirtyPlayPortfolio } from "../lib/types.ts";
import { lotoFixture, lotoDraw } from "./helpers/loto-fixture.ts";

const before = new Date("2026-11-24T13:00:00Z"), after = new Date("2026-11-26T13:00:00Z");

test("saved Loto schemas reject broken portfolios, duplicate dates and forged recorded awards", () => {
  const p = lotoFixture(); assert.ok(lotoPortfolioSchema.safeParse(p).success);
  for (const update of [{ plays: p.plays.slice(1) }, { targetDay: "sabado" }, { exposure: [] }, { generatedAt: "2026-11-26T00:00:00.000Z" }, { prizes: [...p.prizes!, p.prizes![0]] }]) {
    assert.equal(lotoPortfolioSchema.safeParse({ ...p, ...update }).success, false);
  }
  assert.equal(lotoPortfolioHistorySchema.safeParse([p, p]).success, false);
  const frozen = freezeLotoPrizeRecords([p], [lotoDraw], after)[0];
  assert.equal(lotoPortfolioSchema.safeParse({ ...frozen, prizeRecord: { ...frozen.prizeRecord!, summary: { ...frozen.prizeRecord!.summary, total: 0 } } }).success, false);
  assert.equal(lotoPortfolioSchema.safeParse({ ...frozen, prizeRecord: { ...frozen.prizeRecord!, draw: { ...lotoDraw, date: "2026-11-28", day: "sabado" } } }).success, false);
});

test("prospective records preserve awards and matches after corrections and source removal", () => {
  const p = lotoFixture(), original = JSON.stringify(p), expected = summarizeThirtyPlayPrizes(p, lotoDraw);
  const frozen = freezeLotoPrizeRecords([p], [lotoDraw], after)[0];
  assert.equal(JSON.stringify(p), original);
  assert.deepEqual(frozen.prizeRecord?.summary, expected);
  assert.ok(expected.total >= 150_000_000);
  const corrected = { ...lotoDraw, numbers: [35, 36, 37, 38, 39, 40], plus: 12 };
  assert.equal(freezeLotoPrizeRecords([frozen], [corrected], after)[0], frozen);
  assert.deepEqual(summarizeThirtyPlayPrizes(frozen, corrected), expected);
  assert.deepEqual(lotoRecordedDraw(frozen, corrected), lotoDraw);
  const view = buildLotoPortfolioView([frozen], [], "2026-11-28", "2026-11-26");
  assert.deepEqual(view.previous?.draw, lotoDraw);
  assert.deepEqual(view.calendar.find(d => d.date === p.targetDate)?.summary, expected);
  assert.equal(view.calendar.find(d => d.date === p.targetDate)?.recorded, true);
});

test("legacy and unpublished portfolios are never retroactively frozen", () => {
  const legacy = lotoFixture(false), issued = lotoFixture();
  assert.equal(freezeLotoPrizeRecords([legacy], [lotoDraw], after)[0], legacy);
  assert.equal(freezeLotoPrizeRecords([issued], [lotoDraw], before)[0], issued);
  assert.equal(freezeLotoPrizeRecords([issued], [lotoDraw], new Date("2026-11-26T01:09:59Z"))[0], issued);
  assert.ok(freezeLotoPrizeRecords([issued], [lotoDraw], new Date("2026-11-26T01:10:00Z"))[0].prizeRecord);
  assert.equal(freezeLotoPrizeRecords([issued], [], after)[0], issued);
});

test("history transitions refuse deletion, changed closed plays, table changes and retroactive records", () => {
  const p = lotoFixture();
  assert.throws(() => assertLotoHistoryTransition([p], [], after), /eliminar/);
  const changed = structuredClone(p); changed.plays[0].score++;
  assert.throws(() => assertLotoHistoryTransition([p], [changed], after), /cerrada/);
  const repriced = structuredClone(p); repriced.prizes![0].amount++;
  assert.throws(() => assertLotoHistoryTransition([p], [repriced], before), /tabla/);
  const frozen = freezeLotoPrizeRecords([p], [lotoDraw], after)[0];
  assert.doesNotThrow(() => assertLotoHistoryTransition([p], [frozen], after));
  assert.throws(() => assertLotoHistoryTransition([lotoFixture(false)], [frozen], after));
  assert.throws(() => assertLotoHistoryTransition([frozen], [p], after), /inmutables/);
  assert.throws(() => assertLotoHistoryTransition([], [p], after), /cerrada/);
});

test("a saved table retains the same formula when current prize inputs differ", () => {
  const p = lotoFixture();
  const historical = summarizeThirtyPlayPrizes(p, lotoDraw);
  const alternative = { ...p, prizes: p.prizes!.map(prize => ({ ...prize, amount: 0 })) };
  assert.equal(summarizeThirtyPlayPrizes(alternative, lotoDraw).total, 0);
  assert.deepEqual(summarizeThirtyPlayPrizes(p, lotoDraw), historical);
  assert.deepEqual(p.prizes, virtualPrizeTable);
});

test("the store validates before writes, issues unchanged plays once and freezes idempotently", async () => {
  let data: ThirtyPlayPortfolio[] = [], writes = 0, builds = 0, now = before;
  const raw = lotoFixture(false);
  const store = createLotoPortfolioStore({ read: async () => structuredClone(data), write: async next => { writes++; data = structuredClone(next); } }, () => { builds++; return structuredClone(raw); }, () => now);
  const first = await store.getOrCreate(raw.targetDate, []);
  assert.deepEqual(first?.plays, raw.plays); assert.deepEqual(first?.prizes, virtualPrizeTable);
  assert.equal(builds, 1); assert.equal(writes, 1);
  await store.getOrCreate(raw.targetDate, []);
  assert.equal(builds, 1); assert.equal(writes, 1);
  now = after;
  await store.recordPrizes([lotoDraw]); assert.equal(writes, 2);
  const frozen = structuredClone(data);
  await store.recordPrizes([{ ...lotoDraw, numbers: [35, 36, 37, 38, 39, 40] }]);
  assert.equal(writes, 2); assert.deepEqual(data, frozen);
  await assert.rejects(store.recordPrizes([{ ...lotoDraw, numbers: [1, 1, 1, 1, 1, 1] }]));
  assert.equal(writes, 2);
});

test("read-only mode, malformed history, closed windows and crossing closure never write", async () => {
  let writes = 0;
  const storage = { read: async (): Promise<ThirtyPlayPortfolio[]> => [], write: async () => { writes++; } };
  const noBuild = () => { throw new Error("unexpected generator"); };
  assert.equal(await createLotoPortfolioStore(storage, noBuild, () => after).getOrCreate("2026-11-25", []), null);
  assert.equal(await createLotoPortfolioStore(storage, noBuild, () => before).getOrCreate("2026-11-25", [], undefined, true), null);
  const malformed = createLotoPortfolioStore({ ...storage, read: async () => ({ broken: true }) as unknown as ThirtyPlayPortfolio[] }, noBuild, () => before);
  await assert.rejects(malformed.getOrCreate("2026-11-25", []));
  let calls = 0;
  const crossing = createLotoPortfolioStore(storage, () => lotoFixture(false), () => ++calls <= 2 ? before : after);
  await assert.rejects(crossing.getOrCreate("2026-11-25", []), /Cerró|cerrada/);
  assert.equal(writes, 0);
});

test("concurrent Loto evaluators re-read after conflict and retain the first frozen award", async () => {
  const { StorageConflictError } = await import("../lib/storage-conflict.ts");
  let data = [lotoFixture()], reads = 0, writes = 0;
  const storage = {
    read: async () => { reads++; return structuredClone(data); },
    write: async (next: ThirtyPlayPortfolio[], previous: ThirtyPlayPortfolio[]) => {
      if (JSON.stringify(previous) !== JSON.stringify(data)) throw new StorageConflictError();
      writes++; data = structuredClone(next);
    }
  };
  const a = createLotoPortfolioStore(storage, undefined, () => after);
  const b = createLotoPortfolioStore(storage, undefined, () => after);
  const corrected = { ...lotoDraw, numbers: [35, 36, 37, 38, 39, 40] };
  const outcomes = await Promise.all([a.recordPrizes([lotoDraw]), b.recordPrizes([corrected])]);
  assert.equal(writes, 1); assert.equal(reads, 3);
  assert.deepEqual(outcomes[0], outcomes[1]);
  assert.deepEqual(data[0].prizeRecord?.draw, lotoDraw);
});
