import { createHash } from "node:crypto";
import { type KinoDraw, type KinoSnapshot } from "./super-kino.ts";
import { compactKinoPortfolio } from "./portfolio-view.ts";

import { kinoPublicIndexSchema } from "./public-portfolio-schema.ts";
export { kinoPublicIndexSchema, neighborPublicIndexSchema } from "./public-portfolio-schema.ts";
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

/** Current public projection; the retired companion is never read or published here. */
export function buildPublicKinoIndex(kino: KinoSnapshot[], results: KinoDraw[]) {
  const sorted = [...kino].sort((a,b) => b.targetDate.localeCompare(a.targetDate));
  const compact = compactKinoPortfolio({ current: null, snapshots: sorted }, results);
  return kinoPublicIndexSchema.parse({ version: 1, sourceVersion: hash({ kino: sorted, results: [...results].sort((a,b) => b.date.localeCompare(a.date)) }), latestDate: compact.latest?.targetDate ?? null, snapshots: compact.snapshots });
}

type IndexStorage = { read: (file: string) => Promise<string | null>; write: (file: string, content: string, previous: string | null) => Promise<void> };
export function createPublicIndexStore(storage: IndexStorage) {
  const files = { kino: "data/public-portfolios/kino.json" } as const;
  return {
    async publishKino(index: ReturnType<typeof buildPublicKinoIndex>) {
      const previous = await storage.read(files.kino);
      const content = `${JSON.stringify(index, null, 2)}\n`;
      if (previous !== content) await storage.write(files.kino, content, previous);
    },
    async readKino() {
      const raw = await storage.read(files.kino);
      if (raw === null) throw new Error("El índice de Kino aún no está publicado por la automatización.");
      return kinoPublicIndexSchema.parse(JSON.parse(raw));
    }
  };
}
