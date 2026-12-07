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

export const laPrimeraQuinielaDrawSchema = z.object({
  date: z.iso.date(),
  session: z.enum(["dia", "noche"]),
  numbers: z.tuple([
    z.number().int().min(0).max(99),
    z.number().int().min(0).max(99),
    z.number().int().min(0).max(99)
  ]),
  drawId: z.number().int().positive().optional(),
  source: z.string().optional()
});

export const laPrimeraLoto5DrawSchema = z.object({
  date: z.iso.date(),
  numbers: z.tuple([
    z.number().int().min(1).max(38),
    z.number().int().min(1).max(38),
    z.number().int().min(1).max(38),
    z.number().int().min(1).max(38),
    z.number().int().min(1).max(38)
  ]).refine((numbers) => new Set(numbers).size === numbers.length, "Los números de Loto 5 deben ser únicos."),
  plus: z.number().int().min(1).max(10),
  drawId: z.number().int().positive().optional(),
  source: z.string().optional()
});

export const lotekaRepartideraDrawSchema = z.object({
  date: z.iso.date(),
  number: z.number().int().min(0).max(99),
  source: z.string().optional()
});

export const quinielaPaleDrawSchema = z.object({
  date: z.iso.date(),
  numbers: z.tuple([
    z.number().int().min(0).max(99),
    z.number().int().min(0).max(99),
    z.number().int().min(0).max(99)
  ]),
  source: z.string().optional()
});

export const lotoResultsSchema = uniqueHistory(drawSchema, draw => draw.date);
export const quinielonResultsSchema = uniqueHistory(laPrimeraDrawSchema, draw => `${draw.date}-${draw.session}`);
