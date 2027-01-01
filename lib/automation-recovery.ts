import { automationPlan, type AutomationOperation } from "./automation-schedule.ts";
import { dominicanClock, drawSlots, drawTimestamp, PUBLICATION_DELAY_MINUTES, shiftDrawDate } from "./draw-schedule.ts";

export function recoveryPlan(cron: string, now: Date) {
  const plan = automationPlan(cron, now);
  const clock = dominicanClock(now);
  const delayMinutes = clock.minutes - plan.window.minute + (clock.date === plan.date ? 0 : 1440);
  if (plan.expired) return { ...plan, delayMinutes };
  const results: AutomationOperation[] = [];
  const work = plan.operations.filter(op => !op.expect.endsWith("-result"));
  for (let offset = -2; offset <= 0; offset++) {
    const date = shiftDrawDate(clock.date, offset);
    for (const product of ["quinielon", "kino", "loto"] as const) {
      for (const slot of drawSlots(product, date)) {
        const age = (now.getTime() - drawTimestamp(slot)) / 60000;
        if (age < PUBLICATION_DELAY_MINUTES || age > 2880) continue;
        const path = product === "quinielon" ? "/api/la-primera/update?date=" + date :
          product === "kino" ? "/api/super-kino/update" : "/api/update";
        results.push({ label: [product,date,slot.session].filter(Boolean).join(" "), path,
          date, session: slot.session, expect: `${product}-result`, verifyFirst: true,
          finalAttempt: age >= (product === "quinielon" ? 77 : 82) });
      }
    }
  }
  // Loto can be more than two days old. Keep the morning prerequisite.
  for (const op of plan.operations) {
    if (op.expect.endsWith("-result") && !results.some(r => r.expect === op.expect && r.date === op.date && r.session === op.session))
      results.push({ ...op, verifyFirst: true });
  }
  // A missed morning run can be recovered by later windows until sales close.
  const kino = drawSlots("kino", clock.date)[0];
  if (kino && clock.minutes >= 517 && clock.minutes < kino.minutes - 5 && !work.some(op => op.expect === "portfolio")) {
    work.push({ label:"Recuperar cartera Super Kino", path:"/api/super-kino/portfolio", expect:"portfolio",
      date:clock.date, verifyFirst:true, deadline:drawTimestamp(kino) - 5 * 60_000, finalAttempt:true });
  }
  if (clock.minutes >= 735 && clock.minutes < 1140 && drawSlots("quinielon", clock.date).some(slot => slot.session === "noche") && !work.some(op => op.expect === "assignment")) {
    work.push({ label:"Reparto noche", path:"/api/quinielon/distributor", body:{session:"noche"},
      expect:"assignment", date:clock.date, session:"noche", verifyFirst:true,
      deadline:drawTimestamp({date:clock.date,minutes:1140}), finalAttempt:clock.minutes >= 1057 });
  }
  return { ...plan, delayMinutes, operations:[...results,...work] };
}
