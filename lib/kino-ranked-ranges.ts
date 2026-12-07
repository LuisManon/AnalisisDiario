import { z } from "zod";
import type { KinoDraw } from "./super-kino.ts";

export const KINO_V14_START = "2026-12-08";
export const KINO_RANKED_VERSION = "ranked-ranges-v14";
export const KINO_RANKED_WEIGHTS = { global: 0.30, recent: 0.35, recurrence: 0.25, freshness: 0.10 } as const;
export const KINO_RANKED_BANDS = [[1,9],[10,19],[20,29],[30,39],[40,49],[50,59],[60,69],[70,79],[80,84]] as const;
const bandFor = (number: number) => KINO_RANKED_BANDS.findIndex(([from,to]) => number >= from && number <= to);
const percentile = (value: number, population: number[]) => (population.filter(item => item < value).length + (population.filter(item => item === value).length - 1) / 2) / (population.length - 1);
const seedFor = (date: string) => `${KINO_RANKED_VERSION}/${date}`;
const factorsSchema = z.object({ global: z.number().min(0).max(1), recent: z.number().min(0).max(1), recurrence: z.number().min(0).max(1), freshness: z.number().min(0).max(1) });
const rowSchema = z.object({ number: z.number().int().min(1).max(84), appearances: z.number().int().nonnegative(), recentCount: z.number().int().min(0).max(30), recurringBlocks: z.number().int().min(0).max(6), gap: z.number().int().nonnegative(), lastDate: z.iso.date().nullable(), factors: factorsSchema, score: z.number().min(0).max(100) });
const bandSchema = z.object({ index: z.number().int().min(0).max(8), from: z.number().int(), to: z.number().int(), score: z.number().min(0).max(100), dominant: z.boolean() });
const modelBase = z.object({ version: z.literal(KINO_RANKED_VERSION), seed: z.string(), targetDate: z.iso.date(), historyStart: z.iso.date(), analysisFrom: z.iso.date(), analysisTo: z.iso.date(), sampleSize: z.number().int().min(30), recentSize: z.literal(30),
  weights: z.object({ global: z.literal(0.30), recent: z.literal(0.35), recurrence: z.literal(0.25), freshness: z.literal(0.10) }), ranking: z.array(rowSchema).length(84), ranges: z.array(bandSchema).length(9), dominantRanges: z.array(z.number().int().min(0).max(8)).length(2), candidateNumbers: z.array(z.number().int().min(1).max(84)).min(56).max(64) });
export type KinoRankedModel = z.infer<typeof modelBase>;
const scoreFor = (f: z.infer<typeof factorsSchema>) => Number((100 * (f.global * KINO_RANKED_WEIGHTS.global + f.recent * KINO_RANKED_WEIGHTS.recent + f.recurrence * KINO_RANKED_WEIGHTS.recurrence + f.freshness * KINO_RANKED_WEIGHTS.freshness)).toFixed(8));
const rowOrder = (a: z.infer<typeof rowSchema>, b: z.infer<typeof rowSchema>) => b.score - a.score || b.recentCount - a.recentCount || b.appearances - a.appearances || a.number - b.number;
const close = (a: number, b: number) => Math.abs(a - b) < 1e-8;
function rangeScores(ranking: KinoRankedModel["ranking"]) {
  return KINO_RANKED_BANDS.map(([from,to], index) => ({ index, from, to, score: Number((ranking.filter(row => row.number >= from && row.number <= to).reduce((sum,row) => sum + row.score,0) / (to - from + 1)).toFixed(8)) }));
}
function candidateNumbers(ranking: KinoRankedModel["ranking"], dominant: number[]) {
  return [...new Set([...ranking.slice(0,56).map(row => row.number), ...dominant.flatMap(index => ranking.filter(row => bandFor(row.number) === index).slice(0,4).map(row => row.number))])].sort((a,b) => a-b);
}
export const kinoRankedModelSchema = modelBase.superRefine((model, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: "custom", message });
  if (model.targetDate < KINO_V14_START || model.analysisFrom < model.historyStart || model.analysisFrom > model.analysisTo || model.analysisTo >= model.targetDate || model.seed !== seedFor(model.targetDate)) fail("Modelo V14 fuera de su período o semilla.");
  if (new Set(model.ranking.map(row => row.number)).size !== 84) fail("Ranking V14 incompleto o duplicado.");
  const counts = model.ranking.map(row => row.appearances), recent = model.ranking.map(row => row.recentCount), blocks = model.ranking.map(row => row.recurringBlocks), gaps = model.ranking.map(row => row.gap);
  if (counts.reduce((sum,value) => sum+value,0) !== model.sampleSize * 20 || recent.reduce((sum,value) => sum+value,0) !== 600) fail("Las salidas V14 no corresponden a sorteos de 20 números.");
  for (const row of model.ranking) {
    const expected = { global: percentile(row.appearances,counts), recent: percentile(row.recentCount,recent), recurrence: percentile(row.recurringBlocks,blocks), freshness: 1 - percentile(row.gap,gaps) };
    if (row.appearances > model.sampleSize || row.recentCount > row.appearances || row.recurringBlocks > Math.min(6,row.recentCount) || row.recurringBlocks < Math.ceil(row.recentCount/5) || (row.gap < 30) !== (row.recentCount > 0) || (row.gap === 0) !== (row.lastDate === model.analysisTo) || row.gap > model.sampleSize || (row.lastDate !== null && (row.lastDate < model.analysisFrom || row.lastDate > model.analysisTo || row.gap >= model.sampleSize)) || ((row.appearances === 0) !== (row.lastDate === null)) || (row.lastDate === null && row.gap !== model.sampleSize)) fail("Métricas V14 inconsistentes.");
    if (!Object.keys(expected).every(key => close(row.factors[key as keyof typeof expected], expected[key as keyof typeof expected])) || !close(row.score, scoreFor(expected))) fail("Puntuación V14 no corresponde a sus factores.");
  }
  if ([...model.ranking].sort(rowOrder).some((row,index) => row.number !== model.ranking[index].number)) fail("Ranking V14 desordenado.");
  const expectedRanges = rangeScores(model.ranking), dominant = [...expectedRanges].sort((a,b) => b.score-a.score || a.index-b.index).slice(0,2).map(range => range.index);
  if (model.dominantRanges.join() !== dominant.join()) fail("Rangos dominantes V14 incorrectos.");
  if (model.ranges.some((range,index) => range.index !== index || range.from !== expectedRanges[index].from || range.to !== expectedRanges[index].to || !close(range.score,expectedRanges[index].score) || range.dominant !== dominant.includes(index))) fail("Puntuación por rangos V14 incorrecta.");
  if (model.candidateNumbers.join() !== candidateNumbers(model.ranking,dominant).join()) fail("Pool V14 no corresponde al ranking.");
});

/** Scores describe observed recurrence; they are not future winning probabilities. */
export function buildKinoRankedModel(draws: KinoDraw[], targetDate: string, historyStart = "2026-09-15"): KinoRankedModel {
  z.iso.date().parse(targetDate);
  const sample = draws.filter(draw => draw.date >= historyStart && draw.date < targetDate).sort((a,b) => b.date.localeCompare(a.date));
  if (sample.length < 30) throw new Error("V14 requiere al menos 30 sorteos anteriores del formato de 84 números.");
  if (new Set(sample.map(draw => draw.date)).size !== sample.length || sample.some(draw => draw.numbers.length !== 20 || new Set(draw.numbers).size !== 20 || draw.numbers.some(number => !Number.isInteger(number) || number < 1 || number > 84))) throw new Error("Historial V14 inválido o duplicado.");
  const recent = sample.slice(0,30);
  const rows = Array.from({ length: 84 }, (_,index) => {
    const number = index + 1, last = sample.findIndex(draw => draw.numbers.includes(number));
    return { number, appearances: sample.filter(draw => draw.numbers.includes(number)).length, recentCount: recent.filter(draw => draw.numbers.includes(number)).length,
      recurringBlocks: Array.from({ length: 6 }, (_,block) => recent.slice(block*5,block*5+5).some(draw => draw.numbers.includes(number))).filter(Boolean).length,
      gap: last < 0 ? sample.length : last, lastDate: last < 0 ? null : sample[last].date };
  });
  const ranking = rows.map(row => {
    const factors = { global: percentile(row.appearances,rows.map(r => r.appearances)), recent: percentile(row.recentCount,rows.map(r => r.recentCount)), recurrence: percentile(row.recurringBlocks,rows.map(r => r.recurringBlocks)), freshness: 1-percentile(row.gap,rows.map(r => r.gap)) };
    return { ...row, factors, score: scoreFor(factors) };
  }).sort(rowOrder);
  const ranges = rangeScores(ranking), dominantRanges = [...ranges].sort((a,b) => b.score-a.score || a.index-b.index).slice(0,2).map(range => range.index);
  return kinoRankedModelSchema.parse({ version: KINO_RANKED_VERSION, seed: seedFor(targetDate), targetDate, historyStart, analysisFrom: sample.at(-1)!.date, analysisTo: sample[0].date, sampleSize: sample.length, recentSize: 30,
    weights: KINO_RANKED_WEIGHTS, ranking, ranges: ranges.map(range => ({ ...range, dominant: dominantRanges.includes(range.index) })), dominantRanges, candidateNumbers: candidateNumbers(ranking,dominantRanges) });
}
function randomFor(seed: string) {
  let state = 2166136261;
  for (const c of seed) state = Math.imul(state ^ c.charCodeAt(0),16777619);
  return () => { state = (state + 0x6d2b79f5) >>> 0; let value = Math.imul(state ^ (state >>> 15),state | 1); value ^= value + Math.imul(value ^ (value >>> 7),value | 61); return ((value ^ (value >>> 14)) >>> 0) / 4294967296; };
}
const pattern = (index: number) => index < 120 ? [3,3] : index < 180 ? [4,2] : [2,4];
/** Rotates all 200 tickets by date; no winning outcome is available to construction. */
export function buildKinoRankedPortfolio(draws: KinoDraw[], targetDate: string, historyStart = "2026-09-15") {
  const model = buildKinoRankedModel(draws,targetDate,historyStart), random = randomFor(model.seed), candidates = model.ranking.filter(row => model.candidateNumbers.includes(row.number));
  const usage = Array<number>(85).fill(0), tickets: number[][] = [], seen = new Set<string>();
  for (let index = 0; index < 200; index++) {
    const quotas = pattern(index);
    let accepted = false;
    for (let attempt = 0; attempt < 128; attempt++) {
      const chosen: number[] = [], outsideUsage = Array<number>(9).fill(0);
      const pick = (rows: typeof candidates, count: number, outside = false) => {
        for (let position = 0; position < count; position++) {
          const available = rows.filter(row => !chosen.includes(row.number) && (!outside || outsideUsage[bandFor(row.number)] < 2));
          if (!available.length) throw new Error("V14 no tiene candidatos suficientes por rango.");
          const weights = available.map(row => (10 + row.score) ** 2 / (1 + usage[row.number] / 12));
          let point = random() * weights.reduce((sum,value) => sum+value,0), selected = available.at(-1)!;
          for (let i = 0; i < available.length; i++) { point -= weights[i]; if (point <= 0) { selected = available[i]; break; } }
          chosen.push(selected.number); if (outside) outsideUsage[bandFor(selected.number)]++;
        }
      };
      model.dominantRanges.forEach((range,i) => pick(candidates.filter(row => bandFor(row.number) === range),quotas[i]));
      pick(candidates.filter(row => !model.dominantRanges.includes(bandFor(row.number))),4,true);
      chosen.sort((a,b) => a-b);
      const key = chosen.join(",");
      if (seen.has(key) || tickets.some(ticket => ticket.filter(number => chosen.includes(number)).length > 8)) continue;
      tickets.push(chosen); seen.add(key); chosen.forEach(number => usage[number]++); accepted = true; break;
    }
    if (!accepted) throw new Error(`V14 no pudo emitir la jugada ${index+1}; no se sustituye silenciosamente su estrategia.`);
  }
  return { model, tickets };
}
export function kinoRankedPortfolioIssues(model: KinoRankedModel, tickets: number[][]) {
  const issues: string[] = [];
  if (tickets.length !== 200 || new Set(tickets.map(ticket => [...ticket].sort((a,b)=>a-b).join(","))).size !== 200) issues.push("V14 requiere 200 combinaciones únicas.");
  tickets.forEach((ticket,index) => {
    const counts = KINO_RANKED_BANDS.map((_,band) => ticket.filter(number => bandFor(number) === band).length), quotas = pattern(index);
    if (ticket.length !== 10 || new Set(ticket).size !== 10 || ticket.some(number => !model.candidateNumbers.includes(number))) issues.push("Jugada V14 fuera del ranking permitido.");
    if (counts[model.dominantRanges[0]] !== quotas[0] || counts[model.dominantRanges[1]] !== quotas[1] || counts.filter(Boolean).length < 4 || Math.max(...counts) > 4 || counts.some((count,range) => !model.dominantRanges.includes(range) && count > 2)) issues.push("La concentración o variedad V14 no corresponde al plan.");
    if (tickets.slice(0,index).some(other => other.filter(number => ticket.includes(number)).length > 8)) issues.push("V14 contiene jugadas demasiado similares.");
  });
  return issues;
}
