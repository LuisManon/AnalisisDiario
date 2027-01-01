import { isReadOnlyDeployment } from "../../../../lib/deployment-mode.ts";
import { workerWriteDenial } from "../../../../lib/write-access";
import { NextResponse } from "next/server";
import { readKinoResults, writeKinoResults } from "../../../../lib/super-kino-store";
import { fetchLatestKinoResults, missingKinoDates, fetchKinoAnchor } from "../../../../lib/remote-super-kino";
import { kinoClock, kinoExpectedDate, kinoYearStart } from "../../../../lib/super-kino-clock";
import { publicationWindow } from "../../../../lib/draw-schedule";
export const dynamic = "force-dynamic";
export const maxDuration = 180;
let pending: Promise<unknown> | null = null;
async function update() {
  const existing = await readKinoResults();
  const expectedDate = kinoExpectedDate();
  if (isReadOnlyDeployment()) return { results: existing, expectedDate, waiting: !existing.some(d => d.date === expectedDate), message: "Resultados guardados; la actualización automática se ejecuta en las ventanas programadas." };
  const window = publicationWindow("kino");
  if (window) return { results: existing, expectedDate, waiting: true, remainingMinutes: window.remainingMinutes, message: `Sorteo en curso. Debe esperar ${window.remainingMinutes} minutos.` };
  const {results:remote,calendarEvidence} = await fetchLatestKinoResults(expectedDate);
  // Repair one oldest missing block per update without refetching the entire year every minute.
  const gaps = missingKinoDates([...existing,...remote], expectedDate, kinoYearStart(kinoClock().date));
  if (gaps.length) {
    try { remote.push(...await fetchKinoAnchor(gaps[Math.min(13, gaps.length - 1)])); }
    catch { /* Keep valid current results and report outstanding gaps below. */ }
  }
  const results = await writeKinoResults(remote);
  const added = results.length-existing.length;
  const missing = missingKinoDates(results,expectedDate,kinoYearStart(kinoClock().date));
  const waiting = !results.some(d=>d.date===expectedDate);
  return {results, expectedDate, waiting, calendarEvidence, missingCount:missing.length,
    message: waiting ? `Esperando el sorteo del ${expectedDate}. Volveremos a consultar en 60 segundos.` : `${added} sorteos nuevos. Último publicado: ${results[0]?.date ?? "sin datos"}.`};
}
export async function POST(request: Request) {
  const denial = workerWriteDenial(request); if (denial) return denial;
  try {
    if (!pending) pending = update().finally(()=>{pending=null;});
    return NextResponse.json(await pending);
  } catch (error) {
    return NextResponse.json({message:error instanceof Error ? error.message : "No se pudo actualizar Kino."},{status:502});
  }
}

export async function GET() { const results = await readKinoResults(); return NextResponse.json({ results, expectedDate: kinoExpectedDate() }); }
