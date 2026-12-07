import { NextResponse } from "next/server";
import { readQuinielonDecision } from "../../../../lib/server/quinielon-decision-service.ts";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const session = new URL(request.url).searchParams.get("session") ?? "auto";
  if (session !== "auto" && session !== "dia" && session !== "noche") return NextResponse.json({ error: "Tanda inválida." }, { status: 400 });
  try { return NextResponse.json(await readQuinielonDecision(session), { headers: { "Cache-Control": "no-store" } }); }
  catch { return NextResponse.json({ error: "No se pudo verificar la evidencia guardada. Esperar; no hay decisión disponible." }, { status: 503 }); }
}
