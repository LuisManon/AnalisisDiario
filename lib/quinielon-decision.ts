import { assignmentDeadline, historicalWager, validateAssignment, type Assignment } from "./quinielon-distributor.ts";
import type { LaPrimeraDraw, LaPrimeraSession } from "./types.ts";

type Outcome = { date: string; session: LaPrimeraSession; version: string; cost: number; gross: number; net: number; hit: boolean; numbers: number; multiplier: number; equalStakes: boolean };
function summary(rows: Outcome[]) {
  const cost = rows.reduce((n, row) => n + row.cost, 0), gross = rows.reduce((n, row) => n + row.gross, 0);
  const hits = rows.filter(row => row.hit).length;
  return { count: rows.length, hits, hitRate: rows.length ? hits / rows.length : null, cost, gross, net: gross - cost, roi: cost ? (gross - cost) / cost : null };
}
/** Descriptive evidence only. No fitted probability, bankroll escalation or live strategy activation. */
export function assessQuinielonDecision(assignments: Assignment[], results: LaPrimeraDraw[], target: { date: string; session: LaPrimeraSession }) {
  const identities = new Set<string>(), outcomes: Outcome[] = [];
  const excluded = { retrospective: 0, invalid: 0, unconfirmed: 0, missingEconomics: 0, future: 0 };
  for (const assignment of assignments) {
    const key = `${assignment.date}:${assignment.session}`;
    if (identities.has(key)) throw new Error("Repartos duplicados en el análisis.");
    identities.add(key);
    // Do not assume a historical same-day result was already published at decision time.
    if (assignment.date >= target.date) { excluded.future++; continue; }
    if (assignment.simulation) { excluded.retrospective++; continue; }
    if (validateAssignment(assignment)) { excluded.invalid++; continue; }
    const matching = results.filter(draw => draw.date === assignment.date && draw.session === assignment.session);
    if (matching.length > 1) throw new Error("Resultados duplicados en el análisis.");
    const draw = matching[0];
    if (!draw || draw.verification !== "confirmed") { excluded.unconfirmed++; continue; }
    const items = assignment.investors.flat(), wagers = items.map(item => historicalWager(item, assignment));
    if (!items.length || wagers.some(wager => !wager) || !assignment.algorithmVersion) { excluded.missingEconomics++; continue; }
    const cost = wagers.reduce((n, wager) => n + wager!.betAmount, 0);
    const winnerIndex = items.findIndex(item => item.number === draw.number);
    const gross = winnerIndex < 0 ? 0 : wagers[winnerIndex]!.potentialPrize;
    outcomes.push({ date: assignment.date, session: assignment.session, version: assignment.algorithmVersion, cost, gross, net: gross - cost, hit: winnerIndex >= 0, numbers: items.length, multiplier: assignment.prizeMultiplier!, equalStakes: wagers.every(wager => wager!.betAmount === wagers[0]!.betAmount) });
  }
  outcomes.sort((a, b) => assignmentDeadline(a) - assignmentDeadline(b));
  const groups = new Map<string, Outcome[]>();
  for (const row of outcomes) {
    const key = `${row.session}:${row.version}:${row.numbers}:${row.cost}:${row.multiplier}:${row.equalStakes}`;
    const group = groups.get(key) ?? []; group.push(row); groups.set(key, group);
  }
  const cohorts = [...groups.values()].map(rows => {
    const first = rows[0], afterWin: Outcome[] = [], afterLoss: Outcome[] = [];
    for (let i = 1; i < rows.length; i++) {
      const previous = rows[i - 1], next = rows[i];
      // A missing day, version or stake change breaks the chain; never bridge it.
      if (Date.parse(`${next.date}T12:00:00Z`) - Date.parse(`${previous.date}T12:00:00Z`) !== 86_400_000) continue;
      (previous.net > 0 ? afterWin : previous.net < 0 ? afterLoss : []).push(next);
    }
    return { session: first.session, version: first.version, numbers: first.numbers, costPerDraw: first.cost,
      uniformHitRate: first.numbers / 100, breakEvenHitRate: first.equalStakes ? first.numbers / first.multiplier : null,
      uniformExpectedNet: first.cost * (first.multiplier / 100 - 1), overall: summary(rows), afterWin: summary(afterWin), afterLoss: summary(afterLoss) };
  });
  return { decision: "wait" as const, reason: "No hay una ventaja predictiva validada para autorizar apostar. Ganar o perder antes no cambia por sí solo la siguiente probabilidad.",
    target, informationBefore: target.date, scope: "Grupo completo de inversionistas; importes teóricos guardados, sin comprobante de compra o cobro.",
    calibratedProbability: null, evidenceStatus: "descriptive-only" as const, cohorts, excluded, evaluated: outcomes.length,
    latest: outcomes.filter(row => row.session === target.session).at(-1) ?? null };
}
export type QuinielonDecision = ReturnType<typeof assessQuinielonDecision> & { coverage?: { from:string|null; through:string|null; filesFound:number; filesMissing:number } };
