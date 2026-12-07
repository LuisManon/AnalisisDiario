import { readDataFile, updateDataFile } from "./data-file-store.ts";
import { mergeLaPrimeraResults } from "./la-primera-result-sources";
import { drawSchema, laPrimeraDrawSchema, lotoResultsSchema, quinielonResultsSchema, laPrimeraLoto5DrawSchema, laPrimeraQuinielaDrawSchema, lotekaRepartideraDrawSchema, quinielaPaleDrawSchema } from "./validation";
import type { DrawResult, LaPrimeraDraw, LaPrimeraLoto5Draw, LaPrimeraQuinielaDraw, LotekaRepartideraDraw, QuinielaPaleDraw } from "./types";

type Parser<T> = { parse: (input: unknown) => T[] };
const loto = "data/results.json", quinielon = "data/la-primera-results.json";
async function readResultsFile<T extends { date: string }>(file: string, schema: Parser<T>) {
  const raw = await readDataFile(file, true);
  if (raw === null) throw new Error(`Falta el historial ${file}.`);
  return schema.parse(JSON.parse(raw)).sort(byDate);
}
function byDate(a: { date: string; session?: string }, b: { date: string; session?: string }) {
  return b.date.localeCompare(a.date) || (a.session ?? "").localeCompare(b.session ?? "");
}
function mergeResults<T extends { date: string; session?: string }>(file: string, incoming: T[], schema: Parser<T>) {
  const valid = schema.parse(incoming);
  return updateDataFile(file, raw => schema.parse(JSON.parse(raw ?? "[]")), previous => {
    const unique = new Map([...previous, ...valid].map(draw => [`${draw.date}:${draw.session ?? ""}`, draw]));
    return [...unique.values()].sort(byDate);
  }, `Update results ${file}`);
}
export async function readStoredResultsText(product: "kino" | "loto" | "quinielon") {
  const file = product === "kino" ? "data/super-kino-results.json" : product === "quinielon" ? quinielon : loto;
  const raw = await readDataFile(file, true);
  if (raw === null) throw new Error(`Falta el historial ${file}.`);
  return raw;
}
export const readResults = (): Promise<DrawResult[]> => readResultsFile(loto, lotoResultsSchema);
export const writeResults = (incoming: DrawResult[]) => mergeResults(loto, incoming, drawSchema.array());
export const readLaPrimeraResults = (): Promise<LaPrimeraDraw[]> => readResultsFile(quinielon, quinielonResultsSchema);
export function writeLaPrimeraResults(incoming: LaPrimeraDraw[]) {
  const valid = laPrimeraDrawSchema.array().parse(incoming);
  return updateDataFile(quinielon, raw => quinielonResultsSchema.parse(JSON.parse(raw ?? "[]")), previous => mergeLaPrimeraResults([...previous, ...valid]), "Update La Primera results");
}
export const readLaPrimeraQuinielaResults = (): Promise<LaPrimeraQuinielaDraw[]> => readResultsFile("data/la-primera-quiniela-results.json", laPrimeraQuinielaDrawSchema.array());
export const writeLaPrimeraQuinielaResults = (incoming: LaPrimeraQuinielaDraw[]) => mergeResults("data/la-primera-quiniela-results.json", incoming, laPrimeraQuinielaDrawSchema.array());
export const readLaPrimeraLoto5Results = (): Promise<LaPrimeraLoto5Draw[]> => readResultsFile("data/la-primera-loto5-results.json", laPrimeraLoto5DrawSchema.array());
export const writeLaPrimeraLoto5Results = (incoming: LaPrimeraLoto5Draw[]) => mergeResults("data/la-primera-loto5-results.json", incoming, laPrimeraLoto5DrawSchema.array());
export const readLotekaRepartideraResults = (): Promise<LotekaRepartideraDraw[]> => readResultsFile("data/loteka-repartidera-results.json", lotekaRepartideraDrawSchema.array());
export const writeLotekaRepartideraResults = (incoming: LotekaRepartideraDraw[]) => mergeResults("data/loteka-repartidera-results.json", incoming, lotekaRepartideraDrawSchema.array());
export const readQuinielaPaleResults = (): Promise<QuinielaPaleDraw[]> => readResultsFile("data/quiniela-pale-results.json", quinielaPaleDrawSchema.array());
export const writeQuinielaPaleResults = (incoming: QuinielaPaleDraw[]) => mergeResults("data/quiniela-pale-results.json", incoming, quinielaPaleDrawSchema.array());
