import { isQuinielonNoDraw } from "./draw-schedule.ts";
import { z } from "zod";

const lotoNumbers = z.array(z.number().int().min(1).max(40)).length(6)
  .refine(numbers => new Set(numbers).size === numbers.length, "Los seis números deben ser distintos.");

export function uniqueHistory<T extends z.ZodType>(schema: T, key: (record: z.output<T>) => string) {
  return z.array(schema).superRefine((records, ctx) => {
    const seen = new Set<string>();
    records.forEach((record, index) => {
      const id = key(record);
      if (seen.has(id)) ctx.addIssue({ code: "custom", path: [index], message: `Registro duplicado: ${id}.` });
      seen.add(id);
    });
  });
}

export const drawSchema = z.object({
  date: z.iso.date(),
  day: z.enum(["miercoles", "sabado"]),
  numbers: lotoNumbers,
  plus: z.number().int().min(1).max(12),
  source: z.string().optional()
}).superRefine((draw, ctx) => {
  const weekday = new Date(`${draw.date}T12:00:00Z`).getUTCDay();
  if (weekday !== (draw.day === "miercoles" ? 3 : 6)) ctx.addIssue({ code: "custom", path: ["day"], message: "La fecha no corresponde al día del sorteo." });
});

export const playSchema = z.object({
  id: z.number().int().positive(),
  numbers: lotoNumbers,
  plus: z.number().int().min(1).max(12)
});

export const laPrimeraDrawSchema = z.object({
  date: z.iso.date(),
  session: z.enum(["dia", "noche"]),
  number: z.number().int().min(0).max(99),
  drawId: z.number().int().positive().optional(),
  source: z.string().optional(),
  verification: z.enum(["provisional", "confirmed"]).optional(),
  provisionalSource: z.string().optional()
});

export const lotoResultsSchema = uniqueHistory(drawSchema, draw => draw.date);
export const storedQuinielonSchema = uniqueHistory(laPrimeraDrawSchema, draw => `${draw.date}-${draw.session}`);
// Retain the raw provisional record for audit, but never count it as a winner.
export const quinielonResultsSchema = storedQuinielonSchema.transform(rows =>
  rows.filter(draw => draw.verification !== "provisional" || !isQuinielonNoDraw(draw.date, draw.session)));
