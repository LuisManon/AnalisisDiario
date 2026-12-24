import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { evaluateNeighbor, kinoNeighborSchema, neighborClose } from "../lib/super-kino-neighbor.ts";
import { automationPlan, automationWindows } from "../lib/automation-schedule.ts";
import { savedStateKinds } from "../lib/automation-status.ts";

const archived = () => kinoNeighborSchema.parse(JSON.parse(readFileSync(new URL("../data/super-kino-neighbor-portfolios/2026-11-18.json", import.meta.url), "utf8")));

test("archived companion records retain 200 unique bounded variants and their original identifiers", () => {
  const snapshot = archived();
  assert.equal(snapshot.plays.length, 200);
  assert.equal(new Set(snapshot.plays.map(play => play.id)).size, 200);
  assert.equal(new Set(snapshot.plays.map(play => play.numbers.join(","))).size, 200);
  for (const play of snapshot.plays) {
    assert.deepEqual(play.numbers, play.sourceNumbers.map((number,index) => number + play.shifts[index]).sort((a,b) => a-b));
    assert.ok(play.numbers.every(number => number >= 1 && number <= 84));
  }
});

test("archived exact awards validate without generating or refreezing portfolios", () => {
  const snapshot = archived(), before = JSON.stringify(snapshot);
  assert.ok(snapshot.prizeDrawNumbers); assert.ok(snapshot.prizeSummary);
  assert.deepEqual(evaluateNeighbor(snapshot, snapshot.prizeDrawNumbers).summary, snapshot.prizeSummary);
  const tampered = structuredClone(snapshot); tampered.prizeSummary!.total++;
  assert.equal(kinoNeighborSchema.safeParse(tampered).success, false);
  assert.equal(JSON.stringify(snapshot), before);
});

test("archive validation rejects late emission, changed shifts and missing plays", () => {
  const snapshot = archived();
  assert.equal(kinoNeighborSchema.safeParse({ ...snapshot, generatedAt: new Date(neighborClose(snapshot.targetDate)).toISOString() }).success, false);
  assert.equal(kinoNeighborSchema.safeParse({ ...snapshot, plays: snapshot.plays.slice(1) }).success, false);
  const changed = structuredClone(snapshot); changed.plays[0].shifts[0] *= -1;
  assert.equal(kinoNeighborSchema.safeParse(changed).success, false);
});

test("retired companion never appears in current or expired automation windows", () => {
  for (const date of ["2026-11-17", "2026-11-18", "2026-12-24"]) {
    for (const window of automationWindows) {
      const plan = automationPlan(window.cron, new Date(`${date}T23:59:00-04:00`));
      assert.ok(plan.operations.every(operation => !JSON.stringify(operation).includes("neighbor")));
    }
  }
  assert.ok(!savedStateKinds.some(kind => String(kind).includes("neighbor")));
});
