import { z } from "zod";
import { drawSlots, drawTimestamp, type ScheduledProduct } from "./draw-schedule.ts";

export const absencePath = "public-portfolios/draw-absences.json";
export const absenceSchema = z.record(z.string().regex(/^(kino|loto|quinielon)-(\d{4}-\d{2}-\d{2})(-(dia|noche))?$/),z.enum(["official","archives"]));
export type Absences = z.infer<typeof absenceSchema>;
export function absenceKey(product: ScheduledProduct,date:string,session?:string) {
  return [product,date,session].filter(Boolean).join("-");
}

// Calendar projection only. Never treat a missing publication as a draw or change a deadline.
export function absenceAfterCheck(product:ScheduledProduct, date:string, session:string|undefined, now:Date, evidence:unknown) {
  const slot = drawSlots(product,date).find(item=>item.session===session);
  if (!slot || (evidence!=="official" && evidence!=="archives")) return;
  const finalMinutes = product==="quinielon" ? 77 : 82;
  if (now.getTime() < drawTimestamp(slot) + finalMinutes*60000) return;
  return { key:absenceKey(product,date,session), evidence } as const;
}
