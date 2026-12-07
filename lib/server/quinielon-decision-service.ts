import { readDataFile } from "../data-file-store.ts";
import { readLaPrimeraResults } from "../data.ts";
import { createReadCache } from "../read-cache.ts";
import { selectedAssignmentSlot, investorWinnerStartDate, type Assignment, type AssignmentSessionChoice } from "../quinielon-distributor.ts";
import { assessQuinielonDecision, type QuinielonDecision } from "../quinielon-decision.ts";
import { buildQuinielonHistoryAdvisor } from "../quinielon-history-advisor.ts";
const prospectsCache = createReadCache<ReturnType<typeof buildQuinielonHistoryAdvisor>[]>(60_000, 4);
export function readQuinielonProspects(now = new Date()) {
  const targets = (["dia", "noche"] as const).map(session => selectedAssignmentSlot(session, now));
  return prospectsCache.read(targets.map(target => `${target.date}:${target.session}`).join("/"), async () => {
    const results = await readLaPrimeraResults();
    return targets.map(target => buildQuinielonHistoryAdvisor(results, target, now));
  });
}
const cache = createReadCache<QuinielonDecision>(300_000, 4);
/** All available assignment dates since the product start; six concurrent reads on explicit request. */
export function readQuinielonDecision(choice: AssignmentSessionChoice = "auto", now = new Date()) {
  const target = selectedAssignmentSlot(choice, now);
  return cache.read(`${target.date}:${target.session}`, async () => {
    const results = await readLaPrimeraResults();
    const dates = [...new Set(results.filter(row => row.date >= investorWinnerStartDate && row.date < target.date).map(row => row.date))].sort();
    const slots = dates.flatMap(date => (["dia", "noche"] as const).map(session => ({ date, session })));
    const assignments: Assignment[] = [];
    let cursor = 0;
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (cursor < slots.length) {
        const slot = slots[cursor++];
        const raw = await readDataFile(`data/quinielon-assignments/${slot.date}-${slot.session}.json`);
        if (raw === null) continue;
        const saved = JSON.parse(raw) as Assignment;
        if (saved.date !== slot.date || saved.session !== slot.session) throw new Error("El reparto no corresponde a su archivo.");
        assignments.push(saved);
      }
    }));
    return { ...assessQuinielonDecision(assignments, results, target), coverage: { from:dates[0] ?? null, through:dates.at(-1) ?? null, filesFound:assignments.length, filesMissing:slots.length-assignments.length } };
  });
}
