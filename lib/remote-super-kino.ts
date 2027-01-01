import { kinoDrawSchema, parseKinoArchive, type KinoDraw } from "./super-kino.ts";
import { isKinoNoDraw, kinoDates, kinoExpectedDate, kinoYearStart, shiftKinoDate } from "./super-kino-clock.ts";
const months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export function parseEnloteriaKino(html: string, source: string): KinoDraw[] {
  const draws: KinoDraw[] = [];
  const pattern = /Resultados de Super Kino TV del (\d{1,2}) de ([a-z]+) de (\d{4})\. Números ganadores: ([\d,\s]+)\./gi;
  for (const match of html.matchAll(pattern)) {
    const month = months.indexOf(match[2].toLowerCase()) + 1;
    const date = `${match[3]}-${String(month).padStart(2,"0")}-${match[1].padStart(2,"0")}`;
    const parsed = kinoDrawSchema.safeParse({date, numbers: match[4].split(",").map(Number), source});
    // Reject the malformed row without discarding other valid dates in the archive.
    if (parsed.success) draws.push(parsed.data);
  }
  if (!draws.length) throw new Error("El archivo no contiene sorteos válidos de Super Kino TV.");
  return draws;
}
async function fetchHtml(url: string) {
  const response = await fetch(url, {cache: "no-store", signal: AbortSignal.timeout(15_000)});
  if (!response.ok) throw new Error(`Fuente de Kino: HTTP ${response.status}`);
  return response.text();
}
export async function fetchKinoAnchor(date: string) {
  const url = `https://enloteria.com/resultados-super-kino-tv-${date}`;
  return parseEnloteriaKino(await fetchHtml(url), url).filter(d => d.date <= date && !isKinoNoDraw(d.date));
}
export function parseOfficialKino(html:string) {
  const section = html.replace(/\\"/g,'"').split('"slug":"leidsa-kinotv"')[1]?.split('"slug":')[0];
  const details = section?.match(/"previousDrawDetails":(\{[^{}]+\})/)?.[1];
  if (!details) throw new Error("LEIDSA no publicó un bloque de Kino reconocible.");
  const draw = JSON.parse(details);
  const date = new Date(Date.parse(draw.drawTimestamp)-4*3600000).toISOString().slice(0,10);
  return [kinoDrawSchema.parse({date,numbers:draw.drawnValues,source:"https://www.leidsa.com/results"})];
}
export async function fetchLatestKinoResults(expected = kinoExpectedDate()) {
  const source = `https://numeros.medios.com.do/leidsa/super-kino-tv/historial/${expected.slice(0,7)}/`;
  const attempts = await Promise.allSettled([
    fetchHtml("https://www.leidsa.com/results").then(parseOfficialKino),
    fetchHtml(source).then(html => parseKinoArchive(html, source)),
    fetchKinoAnchor(expected)
  ]);
  const merged = new Map<string, KinoDraw>();
  // Prefer the official draw over the monthly archive and the individual page.
  for (const attempt of [...attempts].reverse()) if (attempt.status === "fulfilled") {
    for (const draw of attempt.value) if (draw.date <= expected && !isKinoNoDraw(draw.date)) merged.set(draw.date, draw);
  }
  if (!merged.size) throw new Error("Las fuentes todavía no responden con resultados válidos.");
  const calendarEvidence = attempts[0].status==="fulfilled" ? "official" :
    attempts.slice(1).some(a=>a.status==="fulfilled" && a.value.some(draw=>draw.date>=shiftKinoDate(expected,-2) && draw.date<=expected)) ? "archives" : undefined;
  return {results:[...merged.values()].sort((a,b) => b.date.localeCompare(a.date)),calendarEvidence};
}
export function missingKinoDates(draws: KinoDraw[], end = kinoExpectedDate(), start = kinoYearStart(end)) {
  const known = new Set(draws.map(d => d.date));
  return kinoDates(start, end).filter(d => !known.has(d) && !isKinoNoDraw(d));
}
