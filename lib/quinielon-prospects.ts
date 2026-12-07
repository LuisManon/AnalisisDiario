import type { LaPrimeraDraw, LaPrimeraSession } from "./types.ts";
export const QUINIELON_PROSPECTS_VERSION = "session-top10-v1";
export const QUINIELON_PROSPECTS_POLICY = { recentDraws: 30, minimumDraws: 20, count: 10, weights: { appearances: 1 / 3, frequency: 1 / 3, absence: 1 / 3 } } as const;
/** Midrank percentile: tied observations receive identical factor scores. */
function percentile(value: number, population: number[]) {
  return (population.filter(item => item < value).length + (population.filter(item => item === value).length - 1) / 2) / (population.length - 1);
}
/** Experimental ranking, never a calibrated chance or an activation of betting. */
export function buildQuinielonProspects(results: LaPrimeraDraw[], target: { date: string; session: LaPrimeraSession }) {
  const scope = results.filter(draw => draw.session === target.session && draw.date < target.date && draw.verification === "confirmed").sort((a, b) => b.date.localeCompare(a.date));
  if (new Set(scope.map(draw => draw.date)).size !== scope.length) throw new Error("Resultados confirmados duplicados en la tanda.");
  if (scope.some(draw => !Number.isInteger(draw.number) || draw.number < 0 || draw.number > 99)) throw new Error("Número confirmado inválido.");
  const recent = scope.slice(0, QUINIELON_PROSPECTS_POLICY.recentDraws);
  const appearances = Array<number>(100).fill(0), frequency = Array<number>(100).fill(0);
  scope.forEach(draw => appearances[draw.number]++); recent.forEach(draw => frequency[draw.number]++);
  const absence = Array.from({ length: 100 }, (_, number) => { const last = scope.findIndex(draw => draw.number === number); return last < 0 ? scope.length : last; });
  const ready = scope.length >= QUINIELON_PROSPECTS_POLICY.minimumDraws;
  const all = Array.from({ length: 100 }, (_, number) => {
    const factors = { appearances: percentile(appearances[number], appearances), frequency: percentile(frequency[number], frequency), absence: percentile(absence[number], absence) };
    const weights = QUINIELON_PROSPECTS_POLICY.weights;
    const score = 100 * (weights.appearances * factors.appearances + weights.frequency * factors.frequency + weights.absence * factors.absence);
    const last = scope.find(draw => draw.number === number);
    return { number, appearances: appearances[number], recentCount: frequency[number], recentFrequency: recent.length ? frequency[number] / recent.length : 0,
      absence: absence[number], lastDate: last?.date ?? null, neverSeen: !last, factors, score };
  });
  const rows = ready ? all.sort((a, b) => b.score - a.score || b.recentCount - a.recentCount || b.appearances - a.appearances || a.number - b.number).slice(0, QUINIELON_PROSPECTS_POLICY.count) : [];
  return { version: QUINIELON_PROSPECTS_VERSION, target, status: ready ? "ready" as const : "insufficient-data" as const,
    policy: QUINIELON_PROSPECTS_POLICY, confirmedDraws: scope.length, recentDraws: recent.length,
    sourceFrom: scope.at(-1)?.date ?? null, sourceThrough: scope[0]?.date ?? null,
    calibratedProbability: null, rows };
}
export type QuinielonProspects = ReturnType<typeof buildQuinielonProspects>;
