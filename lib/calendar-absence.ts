import { z } from "zod";
import { previousSlot } from "./quinielon-distributor.ts";
import type { LaPrimeraDraw, LaPrimeraSession } from "./types.ts";
import { drawSlots, drawTimestamp, isQuinielonNoDraw, shiftDrawDate, type ScheduledProduct } from "./draw-schedule.ts";

export const absencePath = "public-portfolios/draw-absences.json";
export const absenceSchema = z.record(z.string().regex(/^(kino|loto|quinielon)-(\d{4}-\d{2}-\d{2})(-(dia|noche))?$/),z.enum(["official","archives"]));
export type Absences = z.infer<typeof absenceSchema>;
export function absenceKey(product: ScheduledProduct,date:string,session?:string) {
  return [product,date,session].filter(Boolean).join("-");
}

// Publication evidence stays separate from the draw history. Never treat a missing publication as a draw or change a deadline.
export function absenceAfterCheck(product:ScheduledProduct, date:string, session:string|undefined, now:Date, evidence:unknown) {
  const slot = drawSlots(product,date).find(item=>item.session===session);
  if (!slot || (evidence!=="official" && evidence!=="archives")) return;
  const finalMinutes = product==="quinielon" ? 77 : 82;
  if (now.getTime() < drawTimestamp(slot) + finalMinutes*60000) return;
  return { key:absenceKey(product,date,session), evidence } as const;
}

type Slot = {date:string; session:LaPrimeraSession};
export function quinielonHistorySlots(target:Slot, results:LaPrimeraDraw[], absences:Absences) {
  const confirmed = new Set(results.filter(d=>d.verification!=="provisional").map(d=>absenceKey("quinielon",d.date,d.session)));
  const skipped = ({date,session}:Slot) => {
    const key = absenceKey("quinielon",date,session);
    return isQuinielonNoDraw(date,session) || (Boolean(absences[key]) && !confirmed.has(key));
  };
  const previous = (slot:Slot) => {
    let prior = previousSlot(slot);
    while (skipped(prior)) prior = previousSlot(prior);
    return prior;
  };
  const first = previous(target);
  const second = previous(first);
  const skippedDates:string[] = [];
  let date = shiftDrawDate(target.date,-1);
  while (skipped({date,session:target.session})) {
    skippedDates.push(date);
    date = shiftDrawDate(date,-1);
  }
  // blocks-v1 starts at the first recorded daytime allocation.
  let omittedTurns = 0;
  for (let day="2026-09-29";day<=target.date;day=shiftDrawDate(day,1)) {
    if ((day<target.date || target.session==="noche") && skipped({date:day,session:"dia"})) omittedTurns++;
    if (day<target.date && skipped({date:day,session:"noche"})) omittedTurns++;
  }
  return {first,second,source:{date,session:target.session},skippedDates,omittedTurns};
}
