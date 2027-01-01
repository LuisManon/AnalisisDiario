import { isReadOnlyDeployment } from "../../../lib/deployment-mode.ts";
import { absencePath, absenceSchema } from "../../../lib/calendar-absence";
import { readDataFile } from "../../../lib/data-file-store";
import { NextResponse } from "next/server";
import { createReadCache } from "../../../lib/read-cache";
import { readStoredResultsText } from "../../../lib/data";
import { lotoResultsSchema, quinielonResultsSchema } from "../../../lib/validation";
import { kinoResultsSchema } from "../../../lib/super-kino";
import { createResultsDocument } from "../../../lib/results-document";

const cached = createReadCache<ReturnType<typeof createResultsDocument>>(60_000, 3);
export async function GET(request: Request) {
  const started = performance.now();
  const product = new URL(request.url).searchParams.get("product") ?? "loto";
  if (product !== "kino" && product !== "loto" && product !== "quinielon") return NextResponse.json({ error: "Producto inválido." }, { status: 400 });
  try {
    if (new URL(request.url).searchParams.get("view") === "absences") {
      const raw = await readDataFile("data/" + absencePath,true);
      return NextResponse.json(absenceSchema.parse(JSON.parse(raw ?? "{}")), {headers:{"Cache-Control":"no-store"}});
    }
    const load = async () => createResultsDocument(await readStoredResultsText(product), raw => {
      const parsed = product === "kino" ? kinoResultsSchema.parse(JSON.parse(raw)) : product === "quinielon" ? quinielonResultsSchema.parse(JSON.parse(raw)) : lotoResultsSchema.parse(JSON.parse(raw));
      return parsed.sort((a,b) => b.date.localeCompare(a.date) || ("session" in a && "session" in b ? String(a.session).localeCompare(String(b.session)) : 0));
    });
    const document = isReadOnlyDeployment() ? await cached.read(product, load) : await load();
    const response = document.respond(request);
    const elapsedMs = Math.round((performance.now() - started) * 100) / 100;
    response.headers.set("Server-Timing", `results;dur=${elapsedMs}`);
    if (isReadOnlyDeployment()) console.info(JSON.stringify({ event: "results-read", product, status: response.status, elapsedMs, version: document.version }));
    return response;
  } catch { return NextResponse.json({ error: "No se pudieron consultar los resultados guardados." }, { status: 503 }); }
}
