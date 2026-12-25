import { z } from "zod";
import { isKinoNoDraw } from "./super-kino-clock.ts";
import { KINO_NEIGHBOR_START, KINO_NEIGHBOR_VERSION } from "./super-kino-neighbor-schedule.ts";
export { KINO_NEIGHBOR_START, KINO_NEIGHBOR_VERSION } from "./super-kino-neighbor-schedule.ts";

export function neighborClose(date: string) { return new Date(`${date}T${new Date(`${date}T12:00:00Z`).getUTCDay() === 0 ? "15" : "20"}:55:00-04:00`).getTime(); }
export function neighborScheduled(date: string) { return date >= KINO_NEIGHBOR_START && !isKinoNoDraw(date); }
const numbers = z.array(z.number().int().min(1).max(84)).length(10).refine(n => new Set(n).size === 10);
const summarySchema = z.object({
  groups: z.array(z.object({ hits: z.number().int().min(0).max(10), amount: z.number().nonnegative(), count: z.number().int().positive(), total: z.number().nonnegative() })),
  total: z.number().nonnegative(), winningPlays: z.number().int().nonnegative(), maxHits: z.number().int().min(0).max(10), histogram: z.array(z.number().int().nonnegative()).length(11)
});
const baseSchema = z.object({
  version: z.literal(KINO_NEIGHBOR_VERSION), targetDate: z.iso.date(), generatedAt: z.iso.datetime(), seed: z.string().min(1),
  source: z.object({ generatedAt: z.iso.datetime(), algorithm: z.string().min(1), sha256: z.string().regex(/^[a-f0-9]{64}$/) }),
  plays: z.array(z.object({ id: z.number().int().min(1).max(200), sourceNumbers: numbers, shifts: z.array(z.union([z.literal(-1), z.literal(1)])).length(10), numbers })).length(200),
  prizes: z.array(z.object({ hits: z.number().int().min(0).max(10), amount: z.number().nonnegative() })).length(7),
  prizeDrawNumbers: z.array(z.number().int().min(1).max(84)).length(20).refine(n => new Set(n).size === 20).optional(),
  prizeSummary: summarySchema.optional()
});
export type KinoNeighborSnapshot = z.infer<typeof baseSchema>;
export function evaluateNeighbor(snapshot: KinoNeighborSnapshot, winning: number[]) {
  const winners = new Set(winning), histogram = Array<number>(11).fill(0);
  const plays = snapshot.plays.map(play => {
    const matches = play.numbers.filter(n => winners.has(n)), hits = matches.length, prize = snapshot.prizes.find(p => p.hits === hits)?.amount ?? 0;
    histogram[hits]++; return { ...play, matches, hits, prize };
  });
  const groups = snapshot.prizes.flatMap(p => histogram[p.hits] && p.amount > 0 ? [{ hits: p.hits, amount: p.amount, count: histogram[p.hits], total: histogram[p.hits] * p.amount }] : []);
  return { plays, summary: { groups, total: groups.reduce((s, g) => s + g.total, 0), winningPlays: groups.reduce((s, g) => s + g.count, 0), maxHits: Math.max(...plays.map(p => p.hits)), histogram } };
}
export const kinoNeighborSchema = baseSchema.superRefine((s, ctx) => {
  const invalid = (message: string) => ctx.addIssue({ code: "custom", message });
  // The retired companion was already issued before the cancellation was reported.
  const archivedChristmas = s.targetDate === "2026-12-24" && s.generatedAt === "2026-12-24T01:17:56.640Z"
    && s.source.sha256 === "1b462ea713354dbaa47a8a22888e3763ed0cbd0cce19f986100d383a3cd4bbe9" && !s.prizeSummary;
  if (!neighborScheduled(s.targetDate) && !archivedChristmas) invalid("Fecha anterior al inicio de Super Kino TV ±1 o sin sorteo.");
  if (Date.parse(s.generatedAt) >= neighborClose(s.targetDate) || Date.parse(s.source.generatedAt) >= neighborClose(s.targetDate)) invalid("La cartera y su origen deben guardarse antes del cierre.");
  if (Date.parse(s.generatedAt) < Date.parse(s.source.generatedAt)) invalid("La variante no puede preceder a su origen.");
  if (new Set(s.plays.map(p => p.id)).size !== 200 || new Set(s.plays.map(p => [...p.numbers].sort((a, b) => a - b).join(","))).size !== 200) invalid("Se requieren 200 jugadas únicas y sus identificadores originales.");
  if (new Set(s.prizes.map(p => p.hits)).size !== s.prizes.length) invalid("Tabla de premios duplicada.");
  const originals = new Set(s.plays.map(p => [...p.sourceNumbers].sort((a, b) => a - b).join(",")));
  for (const p of s.plays) {
    const shifted = p.sourceNumbers.map((n, i) => n + p.shifts[i]).sort((a, b) => a - b);
    if (shifted.some(n => n < 1 || n > 84) || shifted.join(",") !== [...p.numbers].sort((a, b) => a - b).join(",")) invalid("Cada número debe desplazarse exactamente ±1, sin circularidad.");
    if (originals.has([...p.numbers].sort((a, b) => a - b).join(","))) invalid("La variante debe ser diferente de las jugadas originales.");
  }
  if (Boolean(s.prizeSummary) !== Boolean(s.prizeDrawNumbers)) invalid("El resultado y resumen deben congelarse juntos.");
  if (s.prizeDrawNumbers && s.prizeSummary && JSON.stringify(evaluateNeighbor(s, s.prizeDrawNumbers).summary) !== JSON.stringify(s.prizeSummary)) invalid("El premio congelado no corresponde a los aciertos exactos guardados.");
});
