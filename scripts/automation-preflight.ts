import { quinielonResultsSchema } from "../lib/validation.ts";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { recoveryPlan } from "../lib/automation-recovery.ts";
import { savedStateReady } from "../lib/automation-status.ts";
import { buildPublicKinoIndex } from "../lib/portfolio-index.ts";
import { kinoSnapshotSchema } from "../lib/super-kino.ts";

const read = (name:string) => JSON.parse(readFileSync("data/" + name + ".json","utf8"));
const plan = recoveryPlan(process.env.AUTOMATION_SCHEDULE ?? "", new Date());
function complete() {
  if (plan.expired) return false;
  const kino = read("super-kino-results");
  const loto = read("results");
  const quinielon = quinielonResultsSchema.parse(read("la-primera-results"));
  for (const op of plan.operations) {
    if (op.expect === "saved-state") return false;
    const value = op.expect === "kino-result" ? kino : op.expect === "loto-result" ? loto :
      op.expect === "quinielon-result" ? quinielon : op.expect === "assignment" ?
      read("quinielon-assignments/" + op.date + "-" + op.session) :
      op.expect === "portfolio" ? read("super-kino-portfolios/" + op.date) :
      read("portfolio-history").find((p:{targetDate:string}) => p.targetDate === op.date);
    if (!savedStateReady(op.expect,op.date,op.session,value)) return false;
  }
  const snapshots = read("super-kino-portfolios/index").map((date:string) =>
    kinoSnapshotSchema.parse(read("super-kino-portfolios/" + date)));
  if (snapshots.some((s: {targetDate:string;prizeSummary?:unknown}) =>
    !s.prizeSummary && kino.some((d:{date:string}) => d.date === s.targetDate))) return false;
  return isDeepStrictEqual(read("public-portfolios/kino"), JSON.parse(JSON.stringify(buildPublicKinoIndex(snapshots,kino))));
}
let skip = false;
try { skip = complete(); } catch { console.error("Registro ausente o inválido. Verificar con el trabajador."); }
const summary = [plan.date, plan.window.cron, plan.delayMinutes + " min de retraso",
  skip ? "Verificado sin compilar" : "Ejecutar trabajador"].join(" · ") + "\n";
console.error(summary);
console.log("skip=" + skip);
