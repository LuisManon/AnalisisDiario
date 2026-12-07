import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { lotoResultsSchema, quinielonResultsSchema, uniqueHistory } from "./validation.ts";
import { kinoResultsSchema, kinoSnapshotSchema } from "./super-kino.ts";
import { kinoNeighborSchema } from "./super-kino-neighbor.ts";
import { lotoPortfolioHistorySchema } from "./loto-snapshot.ts";
import { validateAssignment, type Assignment } from "./quinielon-distributor.ts";
import { kinoPublicIndexSchema, neighborPublicIndexSchema } from "./portfolio-index.ts";

/** Offline and read-only: never invokes an updater, generator or storage writer. */
export async function auditDataDirectory(directory: string) {
  const issues: Array<{ path: string; message: string }> = [];
  const counts = { lotoResults: 0, quinielonResults: 0, kinoResults: 0, lotoPortfolios: 0, legacyLotoPortfolios: 0, kinoPortfolios: 0, neighborPortfolios: 0, assignments: 0 };
  const read = async <T>(relative: string, parse: (raw: unknown) => T): Promise<T | null> => {
    try {
      const file = path.join(directory, relative);
      if (!(await fs.lstat(file)).isFile()) throw new Error("Se requiere un archivo regular de datos.");
      return parse(JSON.parse(await fs.readFile(file, "utf8")));
    }
    catch (error) {
      const message = error instanceof z.ZodError ? error.issues.map(issue => `${issue.path.join(".")}: ${issue.message}`).join("; ")
        : (error as NodeJS.ErrnoException).code === "ENOENT" ? "Falta un archivo requerido."
          : error instanceof SyntaxError ? "JSON inválido." : error instanceof Error ? error.message : "Registro inválido.";
      issues.push({ path: relative, message }); return null;
    }
  };
  const files = async (relative: string) => {
    try {
      const entries = await fs.readdir(path.join(directory, relative), { withFileTypes: true });
      for (const entry of entries) if (entry.isSymbolicLink()) issues.push({ path: `${relative}/${entry.name}`, message: "Enlace inesperado en datos operativos." });
      return entries.filter(entry => entry.isFile() && entry.name.endsWith(".json")).map(entry => entry.name).sort();
    } catch { issues.push({ path: relative, message: "No se puede leer el directorio de registros." }); return []; }
  };
  counts.lotoResults = (await read("results.json", raw => lotoResultsSchema.parse(raw)))?.length ?? 0;
  counts.quinielonResults = (await read("la-primera-results.json", raw => quinielonResultsSchema.parse(raw)))?.length ?? 0;
  counts.kinoResults = (await read("super-kino-results.json", raw => kinoResultsSchema.parse(raw)))?.length ?? 0;
  const loto = await read("portfolio-history.json", raw => lotoPortfolioHistorySchema.parse(raw));
  counts.lotoPortfolios = loto?.length ?? 0;
  counts.legacyLotoPortfolios = loto?.filter(p => !p.prizes).length ?? 0;
  const indexedDates = new Map<string, Set<string>>();
  const frozenPrizes = new Map<string, string>();
  const datesSchema = uniqueHistory(z.iso.date(), date => date);
  for (const dir of ["super-kino-portfolios", "super-kino-neighbor-portfolios"] as const) {
    const dates = await read(`${dir}/index.json`, raw => datesSchema.parse(raw));
    const names = (await files(dir)).filter(name => name !== "index.json");
    const present = new Set(names.map(name => name.slice(0, -5)));
    indexedDates.set(dir, present);
    for (const date of dates ?? []) if (!present.has(date)) issues.push({ path: `${dir}/${date}.json`, message: "El índice referencia un archivo ausente." });
    for (const name of names) {
      const date = name.slice(0, -5);
      if (dates && !dates.includes(date)) issues.push({ path: `${dir}/${name}`, message: "Cartera ausente del índice." });
      const snapshot = await read(`${dir}/${name}`, raw => {
        const parsed = dir === "super-kino-portfolios" ? kinoSnapshotSchema.parse(raw) : kinoNeighborSchema.parse(raw);
        if (parsed.targetDate !== date) throw new Error("La fecha guardada no coincide con el archivo.");
        return parsed;
      });
      if (snapshot) {
        counts[dir === "super-kino-portfolios" ? "kinoPortfolios" : "neighborPortfolios"]++;
        if (snapshot.prizeSummary) frozenPrizes.set(`${dir}/${date}`, JSON.stringify(snapshot.prizeSummary));
      }
    }
  }
  for (const name of await files("quinielon-assignments")) {
    const assignment = await read(`quinielon-assignments/${name}`, raw => {
      const a = raw as Assignment;
      const error = validateAssignment(a);
      if (error) throw new Error(error);
      if (`${a.date}-${a.session}.json` !== name) throw new Error("La tanda guardada no coincide con el archivo.");
      return a;
    });
    if (assignment) counts.assignments++;
  }
  const kino = await read("public-portfolios/kino.json", raw => kinoPublicIndexSchema.parse(raw));
  const neighbor = await read("public-portfolios/neighbor.json", raw => neighborPublicIndexSchema.parse(raw));
  for (const [kind, index] of [["kino", kino], ["neighbor", neighbor]] as const) {
    const seen = new Set<string>(), dir = kind === "kino" ? "super-kino-portfolios" : "super-kino-neighbor-portfolios";
    for (const entry of index?.snapshots ?? []) {
      if (seen.has(entry.targetDate)) issues.push({ path: `public-portfolios/${kind}.json`, message: "Fecha duplicada en el calendario público." });
      seen.add(entry.targetDate);
      if (!indexedDates.get(dir)?.has(entry.targetDate)) issues.push({ path: `public-portfolios/${kind}.json`, message: "El calendario referencia una cartera ausente." });
      const frozen = frozenPrizes.get(`${dir}/${entry.targetDate}`);
      if (frozen && frozen !== JSON.stringify(entry.prizeSummary)) issues.push({ path: `public-portfolios/${kind}.json`, message: "El calendario no conserva el premio congelado." });
    }
    if (index) for (const date of indexedDates.get(dir) ?? []) if (!seen.has(date)) issues.push({ path: `public-portfolios/${kind}.json`, message: "Cartera ausente del calendario público." });
  }
  if (kino?.latestDate && !indexedDates.get("super-kino-portfolios")?.has(kino.latestDate)) issues.push({ path: "public-portfolios/kino.json", message: "La última cartera pública no existe." });
  return { ok: issues.length === 0, counts, issues, limitations: counts.legacyLotoPortfolios ? ["Las carteras Loto anteriores sin tabla emitida se conservan sin congelación retrospectiva."] : [] };
}
