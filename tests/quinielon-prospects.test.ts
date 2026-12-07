import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuinielonProspects } from "../lib/quinielon-prospects.ts";
import type { LaPrimeraDraw } from "../lib/types.ts";
const target = { date: "2026-12-20", session: "dia" as const };
const date = (index: number) => new Date(Date.UTC(2026, 10, 1 + index)).toISOString().slice(0,10);
const fixture = (): LaPrimeraDraw[] => Array.from({ length: 40 }, (_, index) => ({ date: date(index), session: "dia", number: index % 2 ? 7 : index, verification: "confirmed" }));
test("ten distinct session-specific prospects expose actual counts, recent frequency and draw-based absence", () => {
  const input = fixture(), before = JSON.stringify(input);
  const result = buildQuinielonProspects(input, target);
  assert.equal(result.status, "ready"); assert.equal(result.rows.length, 10); assert.equal(new Set(result.rows.map(row => row.number)).size, 10);
  assert.equal(result.confirmedDraws, 40); assert.equal(result.recentDraws, 30); assert.equal(result.calibratedProbability, null);
  const seven = result.rows.find(row => row.number === 7)!; assert.ok(seven);
  assert.equal(seven.appearances, 20); assert.equal(seven.recentCount, 15); assert.equal(seven.recentFrequency, 0.5); assert.equal(seven.absence, 0); assert.equal(seven.lastDate, date(39));
  assert.ok(result.rows.every(row => row.score >= 0 && row.score <= 100));
  assert.equal(JSON.stringify(input), before);
  assert.deepEqual(buildQuinielonProspects([...input].reverse(), target), result);
});
test("other sessions, target/future draws and provisional or legacy confirmations cannot leak into selection", () => {
  const input = fixture(), expected = buildQuinielonProspects(input, target);
  const extra: LaPrimeraDraw[] = [
    { date: "2026-12-20", session: "dia", number: 99, verification: "confirmed" },
    { date: "2026-12-21", session: "dia", number: 99, verification: "confirmed" },
    { date: "2026-12-15", session: "noche", number: 99, verification: "confirmed" },
    { date: "2026-12-15", session: "dia", number: 99, verification: "provisional" },
    { date: "2026-12-16", session: "dia", number: 99 }
  ];
  assert.deepEqual(buildQuinielonProspects([...input,...extra], target), expected);
  const night = buildQuinielonProspects(input.map(row => ({ ...row, session: "noche", number: row.number === 7 ? 77 : row.number })), { ...target, session: "noche" });
  assert.ok(night.rows.some(row => row.number === 77)); assert.ok(!night.rows.some(row => row.number === 7));
});
test("insufficient or corrupt data cannot fabricate ten prospects", () => {
  assert.equal(buildQuinielonProspects([], target).status, "insufficient-data");
  assert.deepEqual(buildQuinielonProspects(fixture().slice(0,19), target).rows, []);
  assert.equal(buildQuinielonProspects(fixture().slice(0,20), target).rows.length, 10);
  assert.throws(() => buildQuinielonProspects([...fixture(),fixture()[0]], target), /duplicados/);
  assert.throws(() => buildQuinielonProspects([{ ...fixture()[0], number: 100 }], target), /inválido/);
});
test("an absence counts observed draws rather than pretending missing calendar dates are losing draws", () => {
  const spaced = fixture().map((row, index) => ({ ...row, date: date(index * 2) }));
  const later = { date: "2027-02-01", session: "dia" as const };
  const dense = buildQuinielonProspects(fixture(), later), sparse = buildQuinielonProspects(spaced, later);
  assert.deepEqual(sparse.rows.map(row => [row.number,row.score,row.absence]), dense.rows.map(row => [row.number,row.score,row.absence]));
});
