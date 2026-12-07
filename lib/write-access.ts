import { isReadOnlyDeployment } from "./deployment-mode.ts";
import { createHash, timingSafeEqual } from "node:crypto";

export function assertWritesEnabled() {
  if (isReadOnlyDeployment() || process.env.ANALISIS_ENABLE_WRITES !== "1") throw new Error("Escrituras deshabilitadas: utiliza el trabajador autorizado.");
}
export function workerWriteDenial(request: Request): Response | null {
  if (isReadOnlyDeployment()) return Response.json({ error: "Este entorno es de solo lectura." }, { status: 405 });
  const token = process.env.AUTOMATION_WRITE_TOKEN;
  if (process.env.ANALISIS_ENABLE_WRITES !== "1" || !token || token.length < 32) return Response.json({ error: "Trabajador de escritura no configurado." }, { status: 503 });
  if (request.method !== "POST" || request.headers.has("origin")) return Response.json({ error: "Solicitud no autorizada." }, { status: 403 });
  const hash = (value: string) => createHash("sha256").update(value).digest();
  if (!timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${token}`))) return Response.json({ error: "Autorización requerida." }, { status: 401 });
  return null;
}
