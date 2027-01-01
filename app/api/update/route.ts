import { isReadOnlyDeployment } from "../../../lib/deployment-mode.ts";
import { workerWriteDenial } from "../../../lib/write-access";
import { NextResponse } from "next/server";
import { readResults, writeResults } from "../../../lib/data";
import { fetchRemoteResults } from "../../../lib/remote-results";
import { drawSchema } from "../../../lib/validation";
import { publicationWindow } from "../../../lib/draw-schedule";
import { recordLotoPrizes } from "../../../lib/portfolio-store";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

export async function POST(request: Request) {
  const denial = workerWriteDenial(request); if (denial) return denial;
  const body = await request.json().catch(() => null);
  if (body?.action === "refresh") return refresh();
  const parsed = drawSchema.array().safeParse(Array.isArray(body) ? body : [body]);
  if (!parsed.success) return NextResponse.json({ error: "Resultado inválido: comprueba fecha, día y seis números distintos." }, { status: 400 });
  const incoming = parsed.data;
  const existing = await readResults();
  const before = existing.length;
  const results = await writeResults(incoming);
  await recordLotoPrizes(results);

  return NextResponse.json({
    ok: true,
    added: results.length - before,
    total: results.length,
    latest: results[0] ?? null
  });
}

async function refresh() {
  try {
    const existing = await readResults();
    if (isReadOnlyDeployment()) return NextResponse.json({ ok: true, results: existing, total: existing.length, latest: existing[0] ?? null, added: 0, message: "Resultados guardados; la actualización automática se ejecuta en las ventanas programadas." });
    const window = publicationWindow("loto");
    if (window) return NextResponse.json({ ok: true, results: existing, total: existing.length, latest: existing[0] ?? null, waiting: true, remainingMinutes: window.remainingMinutes, message: `Sorteo en curso. Debe esperar ${window.remainingMinutes} minutos.` });
    const remote = await fetchRemoteResults();
    const existingDates = new Set(existing.map((result) => result.date));
    const added = remote.results.filter((result) => !existingDates.has(result.date)).length;
    const results = await writeResults(remote.results);
    await recordLotoPrizes(results);

    return NextResponse.json({
      ok: true,
      added,
      total: results.length,
      latest: results[0] ?? null,
      results,
      calendarEvidence: remote.calendarEvidence,
      source: remote.sourceUrl,
      message: added
        ? `Se agregaron ${added} sorteos nuevos.`
        : "La data local ya contiene el resultado mas reciente disponible."
    });
  } catch (error) {
    const results = await readResults();
    return NextResponse.json(
      {
        ok: false,
        added: 0,
        total: results.length,
        latest: results[0] ?? null,
        results,
        message: error instanceof Error ? error.message : "No se pudo consultar la fuente remota."
      },
      { status: 502 }
    );
  }
}

export async function GET() { const results = await readResults(); return NextResponse.json({ ok: true, results, total: results.length, latest: results[0] ?? null, added: 0 }); }
