import { z } from "zod";
import { drawSchema, playSchema, uniqueHistory } from "./validation.ts";
import { summarizeThirtyPlayPrizes } from "./game.ts";
import { canGenerateLotoPortfolio, drawSlots, drawTimestamp, PUBLICATION_DELAY_MINUTES } from "./draw-schedule.ts";
import type { DrawResult, ThirtyPlayPortfolio } from "./types.ts";

function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, item) => item && typeof item === "object" && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
}
const rule = z.object({ matches: z.number().int().min(0).max(6), plus: z.boolean(), amount: z.number().nonnegative(), label: z.string().min(1) });
const summary = z.object({
  groups: z.array(z.object({ matches: z.number().int().min(0).max(6), plusMatched: z.boolean(), amount: z.number().nonnegative(), label: z.string(), count: z.number().int().positive(), total: z.number().nonnegative() })),
  winningPlays: z.number().int().nonnegative(), total: z.number().nonnegative()
});
const portfolioPlay = z.object({
  ...playSchema.shape, score: z.number(), profile: z.enum(["fuerte", "equilibrada", "exploratoria"]), daySupportCount: z.number().int().min(0).max(6),
  scope: z.enum(["mismo-dia", "historial-completo"]), previousDrawRepeats: z.number().int().min(0).max(6), previousSameDayRepeats: z.number().int().min(0).max(6),
  inRangeCount: z.number().int().min(0).max(6), p1p3Nearby: z.number().int().nonnegative(), positionalDelayAlert: z.string().nullable(), explanation: z.string()
}).passthrough();
const base = z.object({
  targetDate: z.iso.date(), targetDay: z.enum(["miercoles", "sabado"]), generatedAt: z.iso.datetime(), algorithmVersion: z.string().optional(),
  plusTopFive: z.array(z.number().int().min(1).max(12)).length(5).refine(numbers => new Set(numbers).size === 5, "Top Más duplicado.").optional(), plays: z.array(portfolioPlay).length(30),
  exposure: z.array(z.object({ number: z.number().int().min(1).max(40), count: z.number().int().nonnegative() })).length(40),
  prizes: z.array(rule).min(1).optional(), prizeRecord: z.object({ recordedAt: z.iso.datetime(), draw: drawSchema, summary }).optional()
}).passthrough();

export const lotoPortfolioSchema = base.superRefine((p, ctx) => {
  const invalid = (message: string) => ctx.addIssue({ code: "custom", message });
  const weekday = new Date(`${p.targetDate}T12:00:00Z`).getUTCDay();
  if (weekday !== (p.targetDay === "miercoles" ? 3 : 6)) invalid("La cartera no corresponde al día objetivo.");
  if (new Set(p.plays.map(play => [...play.numbers].sort((a,b) => a-b).join(","))).size !== p.plays.length) invalid("Combinaciones duplicadas en la cartera.");
  if (new Set(p.plays.map(play => `${play.profile}:${play.id}`)).size !== p.plays.length) invalid("Identificadores duplicados dentro de un perfil.");
  if (new Set(p.exposure.map(item => item.number)).size !== 40 || p.exposure.some(item => item.count !== p.plays.filter(play => play.numbers.includes(item.number)).length)) invalid("La exposición no coincide con las jugadas guardadas.");
  if (p.prizes && new Set(p.prizes.map(item => `${item.matches}:${item.plus}`)).size !== p.prizes.length) invalid("Tabla de premios duplicada.");
  // Additional issuance/recording metadata is prospective. Legacy records are
  // validated structurally without inventing a historical prize table or result.
  if (p.prizes && !canGenerateLotoPortfolio(p.targetDate, new Date(p.generatedAt))) invalid("La tabla debe guardarse antes del cierre de generación.");
  if (p.prizeRecord) {
    if (!p.prizes || p.prizeRecord.draw.date !== p.targetDate) { invalid("Premio registrado sin tabla o con resultado de otra fecha."); return; }
    const slot = drawSlots("loto", p.targetDate)[0];
    if (!slot || Date.parse(p.prizeRecord.recordedAt) < drawTimestamp(slot) + PUBLICATION_DELAY_MINUTES * 60_000) invalid("El premio registrado precede a la publicación del sorteo.");
    const expected = summarizeThirtyPlayPrizes({ ...p, prizeRecord: undefined }, p.prizeRecord.draw);
    if (canonical(expected) !== canonical(p.prizeRecord.summary)) invalid("El premio no coincide con la tabla, jugadas y resultado guardados.");
  }
});
export const lotoPortfolioHistorySchema = uniqueHistory(lotoPortfolioSchema, p => p.targetDate);

export function freezeLotoPrizeRecords(portfolios: ThirtyPlayPortfolio[], results: DrawResult[], now = new Date()) {
  return portfolios.map(portfolio => {
    if (!portfolio.prizes || portfolio.prizeRecord) return portfolio;
    const slot = drawSlots("loto", portfolio.targetDate)[0];
    if (!slot || now.getTime() < drawTimestamp(slot) + PUBLICATION_DELAY_MINUTES * 60_000) return portfolio;
    const draw = results.find(result => result.date === portfolio.targetDate);
    if (!draw) return portfolio;
    const frozen = { ...portfolio, prizeRecord: { recordedAt: now.toISOString(), draw: structuredClone(draw), summary: summarizeThirtyPlayPrizes(portfolio, draw) } };
    lotoPortfolioSchema.parse(frozen);
    return frozen;
  });
}

/** Immutable records are checked before a storage adapter is allowed to write. */
export function assertLotoHistoryTransition(previous: ThirtyPlayPortfolio[], next: ThirtyPlayPortfolio[], now = new Date()) {
  lotoPortfolioHistorySchema.parse(next);
  for (const old of previous) {
    const current = next.find(p => p.targetDate === old.targetDate);
    if (!current) throw new Error("No se permite eliminar una cartera guardada.");
    if (old.prizes && canonical(old.prizes) !== canonical(current.prizes)) throw new Error("La tabla de premios emitida es inmutable.");
    if (old.prizeRecord && canonical(old) !== canonical(current)) throw new Error("El premio registrado y su cartera son inmutables.");
    if (!canGenerateLotoPortfolio(old.targetDate, now) && canonical({ ...old, prizeRecord: undefined }) !== canonical({ ...current, prizeRecord: undefined })) throw new Error("No se permite cambiar una cartera cerrada.");
    if (!old.prizes && current.prizeRecord) throw new Error("No se permite congelar retrospectivamente una cartera sin tabla emitida.");
  }
  for (const current of next) {
    if (!previous.some(p => p.targetDate === current.targetDate) && !canGenerateLotoPortfolio(current.targetDate, now)) throw new Error("No se permite crear una cartera cerrada.");
  }
}
