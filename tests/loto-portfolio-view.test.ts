import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLotoPortfolioView } from "../lib/loto-portfolio-view.ts";
import { summarizeThirtyPlayPrizes } from "../lib/game.ts";
import type { ThirtyPlayPortfolio, DrawResult } from "../lib/types.ts";

// Minimal view fixtures, independent of operational JSON and new publications.
// Portfolio generation/cardinality is verified in loto-mas.test.ts.
const results: DrawResult[] = [
  { date: "2026-11-21", day: "sabado", numbers: [7, 8, 9, 10, 11, 12], plus: 2 },
  { date: "2026-11-18", day: "miercoles", numbers: [1, 2, 3, 4, 5, 6], plus: 1 }
];
const saved: ThirtyPlayPortfolio[] = results.map(draw => ({
  targetDate: draw.date, targetDay: draw.day, generatedAt: `${draw.date}T12:00:00.000Z`,
  plays: [{
    id: 1, numbers: [...draw.numbers], plus: draw.plus, score: 0,
    profile: "fuerte", daySupportCount: 6, scope: "mismo-dia",
    previousDrawRepeats: 0, previousSameDayRepeats: 0, inRangeCount: 6,
    p1p3Nearby: 0, positionalDelayAlert: null, explanation: "Synthetic view fixture"
  }],
  exposure: draw.numbers.map(number => ({ number, count: 1 }))
}));
test("one set of saved portfolios serves current, previous and both weekly prizes without mutation", () => {
  const before = JSON.stringify({ saved, results });
  const current = saved.find(p => p.targetDate === "2026-11-21")!;
  assert.ok(current);
  const view = buildLotoPortfolioView(saved, results, current.targetDate, "2026-11-21");
  assert.equal(view.current, current);
  assert.deepEqual(view.previous, { ...saved[1], draw: results[1] });
  assert.deepEqual(view.calendar.map(c => c.date), ["2026-11-18", "2026-11-21"]);
  for (const row of view.calendar) {
    const portfolio = saved.find(p => p.targetDate === row.date), draw = results.find(d => d.date === row.date);
    assert.deepEqual(row.summary, portfolio && draw ? summarizeThirtyPlayPrizes(portfolio, draw) : null);
  }
  assert.equal(JSON.stringify({ saved, results }), before);
});
test("an absent portfolio remains absent on non-draw days and pending weeks", () => {
  const view = buildLotoPortfolioView([], results, "2026-11-25", "2026-11-23");
  assert.equal(view.current, null); assert.equal(view.previous, null);
  assert.deepEqual(view.calendar.map(c => c.date), ["2026-11-25", "2026-11-28"]);
  assert.ok(view.calendar.every(c => c.summary === null && c.status === "pending"));
});

test("published results without a saved portfolio are missing, not pending or reconstructed", () => {
  const published: DrawResult[] = [
    { date: "2026-11-28", day: "sabado", numbers: [1, 2, 3, 4, 5, 6], plus: 1 },
    { date: "2026-11-25", day: "miercoles", numbers: [7, 8, 9, 10, 11, 12], plus: 2 }
  ];
  const before = JSON.stringify(published);
  const view = buildLotoPortfolioView([], published, "2026-11-25", "2026-11-28");
  assert.equal(view.current, null);
  assert.equal(view.previous, null);
  assert.ok(view.calendar.every(c => c.summary === null && c.status === "missing"));
  assert.equal(JSON.stringify(published), before);
});

test("historical calendar walks weeks while retaining today's missing/pending distinction and frozen awards", () => {
  const before = JSON.stringify({ saved, results });
  const older = buildLotoPortfolioView(saved, results, "2026-11-25", "2026-11-16", "2026-12-07");
  assert.deepEqual(older.calendar.map(row => row.date), ["2026-11-18", "2026-11-21"]);
  assert.ok(older.calendar.every(row => row.summary !== null));
  const absent = buildLotoPortfolioView([], [], "2026-11-25", "2026-11-16", "2026-12-07");
  assert.ok(absent.calendar.every(row => row.status === "missing" && row.summary === null));
  const frozen = structuredClone(saved[0]);
  frozen.prizeRecord = { recordedAt: "2026-11-22T02:00:00.000Z", draw: results[0], summary: { total: 1234, groups: [], winningPlays: 1 } };
  const view = buildLotoPortfolioView([frozen], [], "2026-11-25", "2026-11-16", "2026-12-07");
  assert.equal(view.calendar[1].summary?.total, 1234); assert.equal(view.calendar[1].recorded, true);
  assert.equal(JSON.stringify({ saved, results }), before);
});
