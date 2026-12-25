import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { drawSchema, playSchema, lotoResultsSchema, quinielonResultsSchema } from "../lib/validation.ts";
import { kinoResultsSchema, kinoSnapshotSchema } from "../lib/super-kino.ts";
import { validateAssignment } from "../lib/quinielon-distributor.ts";
import { lotoDraw } from "./helpers/loto-fixture.ts";

test("Loto rejects impossible civil dates, weekday mismatch, repeated balls and invalid ranges", () => {
  assert.ok(drawSchema.safeParse(lotoDraw).success);
  for (const change of [{ date: "2026-02-31" }, { date: "2026-11-26" }, { day: "sabado" }, { numbers: [1, 1, 2, 3, 4, 5] }, { numbers: [0, 1, 2, 3, 4, 5] }, { plus: 13 }]) {
    assert.equal(drawSchema.safeParse({ ...lotoDraw, ...change }).success, false);
  }
  assert.equal(playSchema.safeParse({ id: 1, numbers: [1, 1, 1, 1, 1, 1], plus: 1 }).success, false);
  assert.ok(drawSchema.safeParse({ ...lotoDraw, date: "2024-02-28" }).success);
});

test("history identities distinguish Quinielon sessions but reject duplicate dates or slots", () => {
  assert.equal(lotoResultsSchema.safeParse([lotoDraw, lotoDraw]).success, false);
  const day = { date: "2026-11-25", session: "dia", number: 0 };
  assert.ok(quinielonResultsSchema.safeParse([day, { ...day, session: "noche" }]).success);
  assert.equal(quinielonResultsSchema.safeParse([day, day]).success, false);
  assert.equal(quinielonResultsSchema.safeParse([{ ...day, date: "2026-02-30" }]).success, false);
  const kino = { date: "2026-11-25", numbers: Array.from({ length: 20 }, (_, i) => i + 1), source: "https://example.test" };
  assert.equal(kinoResultsSchema.safeParse([kino, kino]).success, false);
});

test("stored Kino prizes must match their saved balls, plays and table; duplicate prize rows fail", () => {
  const snapshot = JSON.parse(fs.readFileSync(new URL("../data/super-kino-portfolios/2026-11-08.json", import.meta.url), "utf8"));
  assert.ok(kinoSnapshotSchema.safeParse(snapshot).success);
  const bad = structuredClone(snapshot); bad.prizeSummary.total++;
  assert.equal(kinoSnapshotSchema.safeParse(bad).success, false);
  const duplicate = structuredClone(snapshot); duplicate.prizes[0].hits = duplicate.prizes[1].hits;
  assert.equal(kinoSnapshotSchema.safeParse(duplicate).success, false);
});

test("assignment validation rejects a normalized nonexistent date before considering saved quotas", () => {
  const assignment = JSON.parse(fs.readFileSync(new URL("../data/quinielon-assignments/2026-11-08-dia.json", import.meta.url), "utf8"));
  assert.equal(validateAssignment(assignment), null);
  assert.ok(validateAssignment({ ...assignment, date: "2026-02-30" }));
});

test("Quinielón keeps provisional and cancelled sessions out of history and frequency rankings", async () => {
  const { buildLaPrimeraFrequencyRanking } = await import("../lib/la-primera.ts");
  const day = { date: "2026-12-24", session: "dia" as const, number: 46 };
  const cancelled = { ...day, session: "noche" as const, number: 31 };
  const pending = { ...cancelled, date: "2026-12-31", verification: "provisional" as const };
  const raw = [day, cancelled, pending];
  assert.deepEqual(quinielonResultsSchema.parse(raw), [day]);
  assert.deepEqual(buildLaPrimeraFrequencyRanking(raw), buildLaPrimeraFrequencyRanking([day]));
  const official = { ...pending, number: 0, verification: "confirmed" as const };
  assert.deepEqual(quinielonResultsSchema.parse([day, cancelled, official]), [day, official]);
});
