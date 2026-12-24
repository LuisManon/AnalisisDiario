import { summarizeKinoPrizes, type KinoDraw, type KinoSnapshot } from "./super-kino.ts";

export type KinoCalendarEntry = Pick<KinoSnapshot, "targetDate" | "prizes" | "prizeSummary" | "simulation">;

/** Frozen prizes always win over a subsequently corrected source result. */
export function compactKinoPortfolio(portfolio: { current: KinoSnapshot | null; snapshots: KinoSnapshot[]; waitingForResult?: boolean }, results: KinoDraw[]) {
  const snapshots: KinoCalendarEntry[] = portfolio.snapshots.map(s => {
    const draw = results.find(d => d.date === s.targetDate);
    return { targetDate: s.targetDate, prizes: s.prizes, simulation: s.simulation,
      prizeSummary: s.prizeSummary ?? (draw ? summarizeKinoPrizes(s, s.prizeDrawNumbers ? { ...draw, numbers: s.prizeDrawNumbers } : draw) : undefined) };
  });
  const latest = portfolio.snapshots.find(s => results.some(d => d.date === s.targetDate)) ?? null;
  return { current: portfolio.current, latest, snapshots, waitingForResult: portfolio.waitingForResult };
}
