import { virtualPrizeTable } from "../../lib/game.ts";
import type { DrawResult, ThirtyPlayPortfolio } from "../../lib/types.ts";

export function lotoFixture(issued = true): ThirtyPlayPortfolio {
  const plays = Array.from({ length: 30 }, (_, index) => ({
    id: index % 10 + 1, numbers: Array.from({ length: 6 }, (_, offset) => index + offset + 1), plus: index % 12 + 1,
    score: 0, profile: index < 10 ? "fuerte" as const : index < 20 ? "equilibrada" as const : "exploratoria" as const,
    daySupportCount: 6, scope: "mismo-dia" as const, previousDrawRepeats: 0, previousSameDayRepeats: 0,
    inRangeCount: 6, p1p3Nearby: 0, positionalDelayAlert: null, explanation: "Synthetic fixture"
  }));
  return { targetDate: "2026-11-25", targetDay: "miercoles", generatedAt: "2026-11-24T12:37:00.000Z", algorithmVersion: "v5-independent-days", plays,
    exposure: Array.from({ length: 40 }, (_, i) => ({ number: i + 1, count: plays.filter(play => play.numbers.includes(i + 1)).length })),
    ...(issued ? { prizes: structuredClone(virtualPrizeTable) } : {}) };
}
export const lotoDraw: DrawResult = { date: "2026-11-25", day: "miercoles", numbers: [1, 2, 3, 4, 5, 6], plus: 1 };
