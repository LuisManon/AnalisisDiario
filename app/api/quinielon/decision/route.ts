import { NextResponse } from "next/server";
import { readQuinielonDecision, readQuinielonProspects } from "../../../../lib/server/quinielon-decision-service.ts";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const session = params.get("session") ?? "auto";
  const view = params.get("view");
  if (view !== null && view !== "prospects") return NextResponse.json({ error: "Vista inválida." }, { status: 400 });
  if (session !== "auto" && session !== "dia" && session !== "noche") return NextResponse.json({ error: "Tanda inválida." }, { status: 400 });
  try { return NextResponse.json(view === "prospects" ? { prospects: await readQuinielonProspects() } : await readQuinielonDecision(session), { headers: { "Cache-Control": "no-store" } }); }
  catch { return NextResponse.json({ error: "No se pudo verificar la evidencia guardada. Esperar; no hay decisión disponible." }, { status: 503 }); }
}
