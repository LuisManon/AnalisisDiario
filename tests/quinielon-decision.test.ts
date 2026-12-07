import assert from "node:assert/strict";
import { test } from "node:test";
import { assessQuinielonDecision } from "../lib/quinielon-decision.ts";
import { validateAssignment, type Assignment } from "../lib/quinielon-distributor.ts";
import type { LaPrimeraDraw, LaPrimeraSession } from "../lib/types.ts";
function assignment(date: string, session: LaPrimeraSession = "dia"): Assignment {
  return { date, session, smart: true, investors: Array.from({ length: 4 }, (_, group) => Array.from({ length: 12 }, (_, i) => ({ number: group * 12 + i, source: "casa" as const, badge: "", winner: false, tier: "remaining" as const, betAmount: 10 }))),
    excluded: 0, priorCount: 0, mixed: false, createdAt: `${date}T10:00:00.000Z`, algorithmVersion: "fixture-v1", prizeMultiplier: 80 };
}
function draw(date: string, number: number, session: LaPrimeraSession = "dia"): LaPrimeraDraw { return { date, number, session, verification: "confirmed" }; }
const target = { date: "2026-11-25", session: "dia" as const };
test("conditional returns use complete group wagers, distinguish hit from profit and never promise a future advantage", () => {
  const assignments = [assignment("2026-11-21"), assignment("2026-11-22"), assignment("2026-11-23"), assignment("2026-11-24")];
  assignments.forEach(row => assert.equal(validateAssignment(row), null));
  const results = [draw("2026-11-21", 1), draw("2026-11-22", 90), draw("2026-11-23", 1), draw("2026-11-24", 90)];
  const before = JSON.stringify({ assignments, results });
  const report = assessQuinielonDecision(assignments, results, target), cohort = report.cohorts[0];
  assert.equal(report.decision, "wait"); assert.equal(report.calibratedProbability, null);
  assert.equal(report.evaluated, 4); assert.equal(cohort.overall.cost, 1920); assert.equal(cohort.overall.gross, 1600); assert.equal(cohort.overall.net, -320);
  assert.equal(cohort.breakEvenHitRate, 0.6); assert.equal(cohort.uniformHitRate, 0.48);
  assert.ok(Math.abs(cohort.uniformExpectedNet + 96) < 1e-9);
  assert.equal(cohort.afterWin.count, 2); assert.equal(cohort.afterWin.hits, 0); assert.equal(cohort.afterLoss.count, 1); assert.equal(cohort.afterLoss.hits, 1);
  assert.equal(JSON.stringify({ assignments, results }), before);
});
test("missing dates and differing sessions or versions never form an outcome transition", () => {
  const a = assignment("2026-11-20"), b = assignment("2026-11-22"), c = assignment("2026-11-23", "noche");
  const d = { ...assignment("2026-11-24"), algorithmVersion: "fixture-v2" };
  const report = assessQuinielonDecision([a,b,c,d], [draw(a.date,1), draw(b.date,90), draw(c.date,1,"noche"),draw(d.date,1)], target);
  assert.equal(report.cohorts.length, 3);
  assert.ok(report.cohorts.every(row => row.afterWin.count === 0 && row.afterLoss.count === 0));
});
test("future, unconfirmed, invalid, retrospective and incomplete economics cannot influence evidence", () => {
  const future = assignment("2026-11-25"), provisional = assignment("2026-11-24"), invalid = { ...assignment("2026-11-23"), createdAt: "bad" };
  const retrospective = { ...assignment("2026-11-22"), simulation: { kind: "retrospective" as const, requestedWinningNumber: 1, sourceResultsThrough: "2026-11-21", reason: "fixture" } };
  const missing = assignment("2026-11-21"); missing.investors.flat().forEach(item => delete item.betAmount);
  const report = assessQuinielonDecision([future, provisional, invalid, retrospective, missing], [draw(future.date,1), { ...draw(provisional.date,1), verification: "provisional" },draw(missing.date,1)], target);
  assert.equal(report.evaluated, 0); assert.deepEqual(report.excluded, { future: 1, unconfirmed: 1, invalid: 1, retrospective: 1, missingEconomics: 1 });
  assert.equal(report.decision, "wait");
});
test("duplicate identities fail closed and unequal wagers do not receive an invented break-even hit rate", () => {
  const a = assignment("2026-11-24");
  assert.throws(() => assessQuinielonDecision([a,a], [draw(a.date,1)], target), /duplicados/);
  assert.throws(() => assessQuinielonDecision([a], [draw(a.date,1), draw(a.date,1)], target), /duplicados/);
  a.investors[0][0].betAmount = 20;
  assert.equal(assessQuinielonDecision([a], [draw(a.date,1)], target).cohorts[0].breakEvenHitRate, null);
});
