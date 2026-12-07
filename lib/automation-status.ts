/** Validate only the minimum stored state required by the scheduler. No writes. */
import { operationReady, type AutomationOperation } from "./automation-schedule.ts";
import { kinoSnapshotSchema } from "./super-kino.ts";
import { kinoNeighborSchema } from "./super-kino-neighbor.ts";
import { validateAssignment, type Assignment } from "./quinielon-distributor.ts";
import { lotoPortfolioSchema } from "./loto-snapshot.ts";

export const savedStateKinds = ["kino-result", "loto-result", "quinielon-result", "portfolio", "neighbor-portfolio", "loto-portfolio", "assignment"] as const;
export type SavedStateKind = typeof savedStateKinds[number];
export function savedStateReady(kind: SavedStateKind, date: string, session: "dia" | "noche" | undefined, value: unknown) {
  if (kind === "loto-portfolio") {
    const parsed = lotoPortfolioSchema.safeParse(value);
    return parsed.success && parsed.data.targetDate === date;
  }
  if (kind === "neighbor-portfolio") {
    const parsed = kinoNeighborSchema.safeParse(value);
    return parsed.success && parsed.data.targetDate === date;
  }
  if (kind === "portfolio") {
    const parsed = kinoSnapshotSchema.safeParse(value);
    return parsed.success && parsed.data.targetDate === date && !parsed.data.simulation;
  }
  if (kind === "assignment") {
    const assignment = value as Assignment | null;
    return Boolean(assignment && !assignment.simulation && assignment.date === date && assignment.session === session && !validateAssignment(assignment));
  }
  const operation: AutomationOperation = {label:"Stored state",path:"",expect:kind,date,session};
  return operationReady(operation, {results:value});
}
