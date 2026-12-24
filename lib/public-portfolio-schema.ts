import { z } from "zod";
import { kinoSnapshotSchema } from "./super-kino.ts";
import { kinoNeighborSchema } from "./super-kino-neighbor.ts";

const date = z.iso.date();
const common = { version: z.literal(1), sourceVersion: z.string().regex(/^[a-f0-9]{64}$/) };
export const kinoPublicIndexSchema = z.object({ ...common, latestDate: date.nullable(), snapshots: z.array(z.object({
  targetDate: date, prizes: kinoSnapshotSchema.shape.prizes,
  prizeSummary: kinoSnapshotSchema.shape.prizeSummary, simulation: kinoSnapshotSchema.shape.simulation
})) });
export const neighborPublicIndexSchema = z.object({ ...common, startDate: date, snapshots: z.array(z.object({
  targetDate: date, playCount: z.number().int().positive(), prizeSummary: kinoNeighborSchema.shape.prizeSummary
})) });
