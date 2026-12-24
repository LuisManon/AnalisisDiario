import { assertWritesEnabled } from "../lib/write-access.ts";
import { compareAndSwapLocalDataFile, readLocalDataFile } from "../lib/local-data-store.ts";
/** Bootstrap only derived calendar indexes from local saved records. */
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { buildPublicKinoIndex } from "../lib/portfolio-index.ts";
import { kinoSnapshotSchema, kinoDrawSchema } from "../lib/super-kino.ts";

export async function buildLocalPublicIndexes(root = process.cwd()) {
  assertWritesEnabled();
  const previousKino = await readLocalDataFile(root, "data/public-portfolios/kino.json");
  const read = async (file: string) => JSON.parse(await fs.readFile(path.join(root, file), "utf8"));
  const dates: string[] = await read("data/super-kino-portfolios/index.json");
  const kino = await Promise.all(dates.map(async date => kinoSnapshotSchema.parse(await read(`data/super-kino-portfolios/${date}.json`))));
  const results = kinoDrawSchema.array().parse(await read("data/super-kino-results.json"));
  const index = buildPublicKinoIndex(kino, results);
  await compareAndSwapLocalDataFile(root, "data/public-portfolios/kino.json", `${JSON.stringify(index, null, 2)}\n`, previousKino);
  return { kino: kino.length };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.VERCEL) throw new Error("Ejecuta el bootstrap fuera de Vercel.");
  console.log(await buildLocalPublicIndexes());
}
