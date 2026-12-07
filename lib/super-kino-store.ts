import { kinoDrawSchema, kinoResultsSchema, type KinoDraw } from "./super-kino.ts";
import { readDataFile, updateDataFile } from "./data-file-store.ts";
const file = "data/super-kino-results.json";
export async function readKinoResults(): Promise<KinoDraw[]> {
  const raw = await readDataFile(file, true);
  if (raw === null) throw new Error("Falta el historial Super Kino TV.");
  return kinoResultsSchema.parse(JSON.parse(raw)).sort((a,b)=>b.date.localeCompare(a.date));
}
export async function writeKinoResults(draws: KinoDraw[]) {
  const valid = kinoDrawSchema.array().parse(draws);
  return updateDataFile(file, raw => kinoResultsSchema.parse(JSON.parse(raw ?? "[]")), previous => [...new Map([...previous, ...valid].map(d => [d.date,d])).values()].sort((a,b)=>b.date.localeCompare(a.date)), "Update Super Kino TV results");
}
