import { isDeepStrictEqual } from "node:util";
import { kinoSnapshotSchema, type KinoSnapshot } from "./super-kino.ts";
import { kinoDrawMinutes } from "./super-kino-clock.ts";

/** Validate persistence transitions; never calculate or regenerate plays here. */
export function assertKinoSnapshotTransition(previous: KinoSnapshot | null, next: KinoSnapshot, now: Date) {
  kinoSnapshotSchema.parse(next);
  const deadline = new Date(`${next.targetDate}T00:00:00-04:00`).getTime() + (kinoDrawMinutes(next.targetDate) - 5) * 60_000;
  if (previous?.prizeSummary && !isDeepStrictEqual(previous, next)) throw new Error("El premio y la cartera congelados son inmutables.");
  const base = (snapshot: KinoSnapshot) => {
    const copy = { ...snapshot }; delete copy.prizeSummary; delete copy.prizeDrawNumbers; return copy;
  };
  if (previous && (previous.algorithm==="kino-v15" || next.algorithm==="kino-v15") && !isDeepStrictEqual(base(previous),base(next))) throw new Error("Una emisión V15 no puede cambiar una cartera guardada ni regenerarse.");
  if (previous && (previous.algorithm === "kino-v14" || next.algorithm === "kino-v14") && !isDeepStrictEqual(base(previous),base(next))) throw new Error("Una cartera emitida de V14 no puede regenerarse ni sustituir una emisión anterior.");
  if ((!previous || !isDeepStrictEqual(base(previous), base(next))) && now.getTime() >= deadline) throw new Error("La cartera Kino cerró antes de guardar.");
  if (previous && next.prizeSummary && !isDeepStrictEqual(base(previous), base(next))) throw new Error("Congelar premios no autoriza cambiar la cartera.");
}
