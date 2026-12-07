import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { buildKinoRankedPortfolio, buildKinoRankedModel, kinoRankedModelSchema, kinoRankedPortfolioIssues, KINO_RANKED_BANDS } from "../lib/kino-ranked-ranges.ts";
import { buildKinoSnapshot, kinoAlgorithmForDate, kinoSnapshotSchema, formatKinoPortfolioText, freezeKinoPrizeSummaries, type KinoDraw } from "../lib/super-kino.ts";
import { assertKinoSnapshotTransition } from "../lib/kino-snapshot-transition.ts";
import { buildNeighborSnapshot, kinoNeighborSchema } from "../lib/super-kino-neighbor.ts";
import { kinoV14History, kinoV14Fixture } from "./helpers/kino-v14-fixture.ts";
const target = "2026-12-08", issued = new Date("2026-12-07T18:00:00.000Z");
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
test("V14 constructs a saved, ranked 200-by-10 portfolio with the declared dominant-range plan", () => {
  const history = kinoV14History(), before = JSON.stringify(history), snapshot = kinoV14Fixture();
  assert.equal(snapshot.algorithm,"kino-v14"); assert.equal(kinoAlgorithmForDate("2026-12-07"),"kino-v13.3"); assert.equal(kinoAlgorithmForDate(target),"kino-v14");
  assert.equal(snapshot.plays.length,200); assert.equal(new Set(snapshot.plays.map(play => play.numbers.join(","))).size,200);
  const model = snapshot.rankingModel!; assert.ok(model); assert.equal(model.ranking.length,84); assert.equal(model.ranges.length,9);
  assert.deepEqual(kinoRankedPortfolioIssues(model,snapshot.plays.map(play => play.numbers)),[]);
  for (let i = 0; i < 200; i++) {
    const numbers = snapshot.plays[i].numbers, counts = model.dominantRanges.map(band => { const [from,to] = KINO_RANKED_BANDS[band]; return numbers.filter(number => number >= from && number <= to).length; });
    assert.deepEqual(counts,i < 120 ? [3,3] : i < 180 ? [4,2] : [2,4]); assert.equal(new Set(numbers).size,10);
  }
  assert.match(formatKinoPortfolioText(snapshot),/V14 ranking dinámico/); assert.match(formatKinoPortfolioText(snapshot),/Semilla|semilla/);
  assert.equal(JSON.stringify(history),before); assert.deepEqual(buildKinoSnapshot(history,target,issued),snapshot);
});
test("rank and tickets ignore target/future/old-format outcomes and are invariant to history ordering", () => {
  const history = kinoV14History(), expected = buildKinoRankedPortfolio(history,target), extra: KinoDraw[] = [
    { ...history[0], date: target }, { ...history[0], date: "2027-01-01" }, { ...history[0], date: "2026-09-14" }
  ];
  assert.deepEqual(buildKinoRankedPortfolio([...history,...extra].reverse(),target),expected);
  const tomorrow = buildKinoRankedPortfolio(history,"2026-12-09");
  assert.notEqual(digest(tomorrow.tickets),digest(expected.tickets));
  assert.deepEqual(tomorrow.model.ranking,expected.model.ranking);
});
test("frequency and recurring appearances rank above unseen numbers without promising calibrated probabilities", () => {
  const history = kinoV14History().map(draw => ({ ...draw, numbers: Array.from({ length: 20 }, (_,i) => i+1) }));
  const model = buildKinoRankedModel(history,target);
  assert.ok(model.ranking.slice(0,20).every(row => row.number <= 20));
  const one = model.ranking.find(row => row.number === 1)!, unseen = model.ranking.find(row => row.number === 84)!;
  assert.equal(one.appearances,60); assert.equal(one.recentCount,30); assert.equal(one.recurringBlocks,6); assert.equal(one.gap,0);
  assert.equal(unseen.appearances,0); assert.equal(unseen.lastDate,null); assert.equal(unseen.gap,60); assert.ok(one.score > unseen.score);
  assert.throws(() => buildKinoRankedModel(history.slice(0,29),target),/30 sorteos/);
  assert.throws(() => buildKinoRankedModel([...history,history[0]],target),/duplicado/);
});
test("tampered saved scores, pool, range assignments and combinations fail validation", () => {
  const snapshot = kinoV14Fixture(), changed = structuredClone(snapshot); changed.rankingModel!.ranking[0].score += 1;
  assert.equal(kinoSnapshotSchema.safeParse(changed).success,false);
  const counts = structuredClone(snapshot.rankingModel!); counts.ranking[0].appearances++; assert.equal(kinoRankedModelSchema.safeParse(counts).success,false);
  const ranges = structuredClone(snapshot.rankingModel!); ranges.dominantRanges.reverse(); assert.equal(kinoRankedModelSchema.safeParse(ranges).success,false);
  const missing = structuredClone(snapshot); delete missing.rankingModel; assert.equal(kinoSnapshotSchema.safeParse(missing).success,false);
  const wrong = structuredClone(snapshot); wrong.plays[0] = { ...wrong.plays[1], id: 1 }; assert.equal(kinoSnapshotSchema.safeParse(wrong).success,false);
  const misdated = structuredClone(snapshot); misdated.targetDate = "2026-12-09"; assert.equal(kinoSnapshotSchema.safeParse(misdated).success,false);
});
test("new V14 issuance is immutable, prizes still freeze once and the parallel ±1 portfolio remains compatible", () => {
  const snapshot = kinoV14Fixture(), now = new Date("2026-12-08T18:00:00.000Z"), changed = structuredClone(snapshot);
  changed.generatedAt = "2026-12-07T18:01:00.000Z";
  assert.throws(() => assertKinoSnapshotTransition(snapshot,changed,now),/emitida/);
  const draw = { date: target, numbers: Array.from({ length: 20 },(_,i) => i+1), source: "https://example.test/result" };
  const frozen = freezeKinoPrizeSummaries([snapshot],[draw])[0]; assert.ok(frozen.prizeSummary);
  assert.doesNotThrow(() => assertKinoSnapshotTransition(snapshot,frozen,new Date("2026-12-09T12:00:00Z")));
  const corrected = freezeKinoPrizeSummaries([frozen],[{ ...draw, numbers: Array.from({ length: 20 },(_,i)=>i+21) }])[0]; assert.deepEqual(corrected,frozen);
  const neighbor = buildNeighborSnapshot(snapshot,digest(snapshot),issued); assert.equal(neighbor.plays.length,200); assert.equal(kinoNeighborSchema.safeParse(neighbor).success,true);
});
test("construction succeeds and stays deterministic for several prior synthetic history shapes", () => {
  for (const offset of [0,11,29]) {
    const history = kinoV14History(35).map(draw => ({ ...draw, numbers: draw.numbers.map(number => (number-1+offset)%84+1).sort((a,b)=>a-b) }));
    const portfolio = buildKinoRankedPortfolio(history,target);
    assert.deepEqual(kinoRankedPortfolioIssues(portfolio.model,portfolio.tickets),[]);
    assert.equal(digest(portfolio.tickets),digest(buildKinoRankedPortfolio(history,target).tickets));
  }
});
