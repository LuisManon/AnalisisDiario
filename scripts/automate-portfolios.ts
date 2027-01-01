import { absenceAfterCheck, absencePath, absenceSchema, type Absences } from "../lib/calendar-absence.ts";
import { updateDataFile } from "../lib/data-file-store.ts";
import { recoveryPlan } from "../lib/automation-recovery.ts";
import { appendFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { automationPlan, operationReady, savedStateOperation } from "../lib/automation-schedule.ts";

export function automationWorkerUrl(value = "http://127.0.0.1:3000") {
  const url = new URL(value);
  if (url.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) || url.username || url.password) {
    throw new Error("La automatización debe ejecutarse contra el servidor local del runner, nunca contra Vercel.");
  }
  return url.origin;
}

function writeHeaders(token = process.env.AUTOMATION_WRITE_TOKEN) {
  if (!token || token.length < 32) throw new Error("Falta la autorización del trabajador.");
  return { Authorization: `Bearer ${token}` };
}
export async function publishAutomationViews(appUrl: string, request = fetch, token?: string) {
  const local = automationWorkerUrl(appUrl);
  const response = await request(new URL("/api/automation/publish", local), { method: "POST", headers: writeHeaders(token), redirect: "error", signal: AbortSignal.timeout(180_000) });
  const payload = await response.json();
  if (!response.ok || payload.ok !== true) throw new Error(payload.error ?? "No se pudieron publicar los índices de carteras.");
  return payload;
}

export async function runAutomation({ cron, appUrl, now, request = fetch, clock = () => new Date(), recover = false, writeToken }: {
  cron: string; appUrl: string; now?: Date; request?: typeof fetch; clock?: () => Date; recover?: boolean; writeToken?: string;
}) {
  appUrl = automationWorkerUrl(appUrl);
  const currentTime = () => now ?? clock();
  const plan = recover ? recoveryPlan(cron, currentTime()) : { ...automationPlan(cron, currentTime()), delayMinutes: 0 };

  const absences: Absences = {};
  const report: Array<{ label: string; state: string; detail: string }> = [];
  if (plan.expired) report.push({ label: "Ventana vencida", state: "warning", detail: "Más de seis horas de retraso: solo se verifican registros guardados; no se generan carteras ni se actualizan resultados." });
  for (const planned of plan.operations) {
    let operation = planned;
    try {
      if (operation.verifyFirst) {
        const status = savedStateOperation(operation);
        const response = await request(new URL(status.path, appUrl), {
          headers: { "Cache-Control": "no-cache" }, signal: AbortSignal.timeout(30_000)
        });
        const payload = await response.json();
        if (!response.ok || payload.error) throw new Error(payload.error ?? `HTTP ${response.status}`);
        if (operationReady(status, payload)) {
          report.push({ label: operation.label, state: "ready", detail: `${operation.date} ya guardado; sin regenerar` });
          continue;
        }
      }
      // Earlier operations can consume minutes. Recheck at execution time too.
      if (operation.expect !== "saved-state" && operation.deadline !== undefined && currentTime().getTime() >= operation.deadline) {
        operation = savedStateOperation(operation);
      }
      const response = await request(new URL(operation.path, appUrl), {
        method: operation.expect === "saved-state" ? "GET" : "POST",
        redirect: "error",
        headers: { "Content-Type": "application/json", "Cache-Control": "no-cache", "User-Agent": "AnalisisDiario-Scheduler/2.0", ...(operation.expect === "saved-state" ? {} : writeHeaders(writeToken)) },
        ...(operation.expect === "saved-state" ? {} : { body: JSON.stringify(operation.body ?? { action: "refresh" }) }),
        signal: AbortSignal.timeout(180_000)
      });
      const payload = await response.json();
      if (!response.ok || payload.ok === false || payload.error) throw new Error(payload.message ?? payload.error ?? `HTTP ${response.status}`);
      const ready = operationReady(operation, payload);
      const resultCheck = operation.expect.endsWith("-result") ||
        (operation.expect === "saved-state" && new URL(operation.path, appUrl).searchParams.get("kind")?.endsWith("-result"));
      if (operation.expect.endsWith("-result") && !Array.isArray(payload.results)) throw new Error("Respuesta de resultados inválida");
      if (operation.expect === "saved-state" && typeof payload.ready !== "boolean") throw new Error("Estado guardado inválido");
      if (!ready && (resultCheck || (operation.expect === "portfolio" && payload.waitingForResult === true && operation.deadline === undefined))) {
        if (operation.expect.endsWith("-result")) {
          const product = operation.expect === "kino-result" ? "kino" : operation.expect === "loto-result" ? "loto" : "quinielon";
          const absence = absenceAfterCheck(product,operation.date,operation.session,currentTime(),payload.calendarEvidence);
          if (absence) absences[absence.key] = absence.evidence;
        }
        report.push({label:operation.label,state:"pending",detail:`Pendiente ${operation.date} ${operation.session ?? ""} · Se conserva el histórico confirmado.`});
        continue;
      }
      report.push({ label: operation.label, state: ready ? "ready" : operation.expect === "saved-state" || plan.expired || (operation.finalAttempt ?? plan.window.final) ? "failed" : "pending", detail: ready ? `${operation.date} guardado/verificado` : `Pendiente ${operation.date}${operation.session ? ` ${operation.session}` : ""}${operation.expect === "saved-state" ? ": falta el registro guardado; no se genera fuera de plazo" : ""}` });
    } catch (error) {

      report.push({ label: operation.label, state: "failed", detail: error instanceof Error ? error.message : "Error de consulta" });
    }
  }
  return { absences, date: plan.date, expired:plan.expired, delayMinutes:plan.delayMinutes, cron, report, failed: report.some(item => item.state === "failed") };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Manual dispatch runs only the most recent applicable window, never a full day's retries.
  const cron = process.env.AUTOMATION_SCHEDULE;
  if (!cron) throw new Error("Falta AUTOMATION_SCHEDULE.");
  const result = await runAutomation({ cron, recover:true, appUrl: automationWorkerUrl(process.env.APP_URL) });
  try {
    if (!result.expired) {
    if (Object.keys(result.absences).length) {
      await updateDataFile("data/"+absencePath,raw=>absenceSchema.parse(JSON.parse(raw ?? "{}")),
        previous=>absenceSchema.parse({...previous,...result.absences}),"Update calendar after publication checks");
    }
    await publishAutomationViews(automationWorkerUrl(process.env.APP_URL));
    result.report.push({ label: "Índices públicos", state: "ready", detail: "Resúmenes publicados sin regenerar carteras." });
    }
  } catch (error) {
    result.failed = true;
    result.report.push({ label: "Índices públicos", state: "failed", detail: error instanceof Error ? error.message : "Error de publicación" });
  }
  console.log(JSON.stringify(result, null, 2));
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY,
    `## Automatización ${result.date} · ${result.delayMinutes} min de retraso · ${cron}\n\n| Operación | Estado | Detalle |\n| --- | --- | --- |\n${result.report.map(item => `| ${item.label} | ${item.state} | ${item.detail.replace(/[|\r\n]/g, " ")} |`).join("\n")}\n`);
  if (result.failed) process.exitCode = 1;
}
