import { isQuinielonNoDraw } from "./draw-schedule.ts";
import type { LaPrimeraDraw, LaPrimeraFilter, LaPrimeraSession } from "./types";

export const laPrimeraSchedules: Record<LaPrimeraSession, { label: string; time: string; days: string }> = {
  dia: { label: "Quinielon Dia", time: "12:00 PM", days: "Lunes a domingo" },
  noche: { label: "Quinielon Noche", time: "7:00 PM", days: "Lunes a domingo" }
};

export function formatQuinielonNumber(number: number) {
  return String(number).padStart(2, "0");
}

export function formatSession(session: LaPrimeraFilter) {
  if (session === "dia") return "Dia";
  if (session === "noche") return "Noche";
  return "Todos";
}

// Legacy draws predate verification metadata. Secondary reports require confirmation.
export function isQuinielonHistoricalDraw(draw: LaPrimeraDraw) {
  return draw.verification !== "provisional" && !isQuinielonNoDraw(draw.date, draw.session);
}

function getFrequency(results: LaPrimeraDraw[]) {
  const counts = Array.from({ length: 100 }, (_, number) => ({ number, count: 0 }));
  for (const result of results) {
    if (!isQuinielonHistoricalDraw(result)) continue;
    if (Number.isInteger(result.number) && result.number >= 0 && result.number <= 99) {
      counts[result.number].count += 1;
    }
  }
  return counts;
}

export function buildLaPrimeraFrequencyRanking(results: LaPrimeraDraw[]) {
  return getFrequency(results).sort((a, b) => b.count - a.count || a.number - b.number);
}
