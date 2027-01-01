import { isReadOnlyDeployment } from "../../../../lib/deployment-mode.ts";
import { workerWriteDenial } from "../../../../lib/write-access";
import { NextRequest, NextResponse } from "next/server";
import { isQuinielonHistoricalDraw } from "../../../../lib/la-primera";
import { readLaPrimeraResults, readStoredLaPrimeraResults, writeLaPrimeraResults } from "../../../../lib/data";
import { fetchLaPrimeraResultsSince } from "../../../../lib/remote-la-primera";
import { publicationWindow } from "../../../../lib/draw-schedule";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

function subtractDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() - days);
  return value.toISOString().slice(0, 10);
}

export async function POST(request: NextRequest) {
  const denial = workerWriteDenial(request); if (denial) return denial;
  const product = request.nextUrl.searchParams.get("product") ?? "quinielon";
  const requestedDate = request.nextUrl.searchParams.get("date");
  const targetDate = requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : null;
  try {
    const stored = await readStoredLaPrimeraResults();
    const existing = stored.filter(isQuinielonHistoricalDraw);
    if (isReadOnlyDeployment()) return NextResponse.json({ ok: true, product: "quinielon", results: existing, total: existing.length, latest: existing[0] ?? null, added: 0, message: "Resultados guardados; la actualización automática se ejecuta en las ventanas programadas." });
    const window = publicationWindow("quinielon");
    if (window) return NextResponse.json({ ok: true, results: existing, total: existing.length, latest: existing[0] ?? null, waiting: true, remainingMinutes: window.remainingMinutes, message: `Sorteo en curso. Debe esperar ${window.remainingMinutes} minutos.` });
    const latestDate = existing[0]?.date ?? "2025-07-01";
    const beforeKeys = new Set(existing.map((result) => `${result.date}-${result.session}`));
    const remote = await fetchLaPrimeraResultsSince(targetDate ?? subtractDays(latestDate, 1), targetDate ?? undefined);
    const eligible = remote.results.filter(isQuinielonHistoricalDraw);
    const added = eligible.filter((result) => !beforeKeys.has(`${result.date}-${result.session}`)).length;
    const existingByKey = new Map(stored.map((result) => [`${result.date}-${result.session}`, result]));
    const confirmationConflicts = remote.officialResults.flatMap((official) => {
      const saved = existingByKey.get(`${official.date}-${official.session}`);
      return saved?.verification === "provisional" && saved.number !== official.number
        ? [{ date: official.date, session: official.session, provisional: saved.number, official: official.number }]
        : [];
    });
    const results = eligible.length ? await writeLaPrimeraResults(eligible) : existing;
    const conflicts = [...remote.conflicts, ...confirmationConflicts];
    const provisional = remote.results.filter((result) => result.verification === "provisional").length;
    const confirmed = eligible.filter((result) => result.verification === "confirmed").length;
    const message = conflicts.length
      ? `La Primera corrigió ${conflicts.length} resultado provisional.`
      : provisional
        ? `Hay ${provisional} resultados provisionales fuera del histórico hasta que La Primera los confirme.`
        : added
          ? `Se agregaron ${added} resultados nuevos del Quinielón.`
          : "El Quinielón está actualizado y confirmado.";
    return NextResponse.json({ ok: true, product: "quinielon", added, confirmed, provisional, conflicts, calendarEvidence:remote.officialChecked ? "official" : undefined, total: results.length, latest: results[0] ?? null, results, source: remote.sourceUrl, checkedDates: remote.checkedDates, message });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        product,
        added: 0,
        message: error instanceof Error ? error.message : "No se pudo consultar La Primera."
      },
      { status: 502 }
    );
  }
}

export async function GET() { const results = await readLaPrimeraResults(); return NextResponse.json({ ok: true, product: "quinielon", results, total: results.length, latest: results[0] ?? null, added: 0 }); }
