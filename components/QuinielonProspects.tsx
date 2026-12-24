"use client";
import { appFetch } from "../lib/app-fetch";
import { useState } from "react";
import { usePolling } from "./usePolling";
import { gapLabels, type QuinielonHistoryAdvisor as Advisor, type ColdState } from "../lib/quinielon-history-advisor";
const percent = (value: number | null) => value === null ? "Sin casos" : `${(value*100).toFixed(2)}%`;
const dateLabel = (value: string | null) => value ? value.split("-").reverse().join("-") : "—";
const stateLabels: Record<ColdState,string> = { active:"Activo",cold:"🥶 Frío",ice:"❄️ Hielo",frozen:"🧊 Congelado",unknown:"Sin base" };
type Rate = Advisor["sameDayRepeats"];
function RateRow({ label, value }: { label:string; value:Rate }) {
  return <tr><th scope="row">{label}</th><td>{value.events}/{value.cases}</td><td>{percent(value.rate)}</td><td>{value.interval ? `${percent(value.interval.lower)}–${percent(value.interval.upper)}` : "Sin base"}</td></tr>;
}
export function QuinielonProspects() {
  const [items,setItems] = useState<Advisor[] | null>(null), [error,setError] = useState("");
  const [selection,setSelection] = useState<{session:string;number:number} | null>(null);
  usePolling("quinielon-full-history", async signal => {
    try {
      const response = await appFetch("/api/quinielon/decision?view=prospects",{signal});
      if (!response.ok) throw new Error("Lectura no disponible");
      const payload = await response.json(); if (!Array.isArray(payload.prospects)) throw new Error("Respuesta inválida");
      if (!signal.aborted) { setItems(payload.prospects); setError(""); }
    } catch (cause) { if (!signal.aborted) { setItems(null); setError("No se pudo verificar el historial. Esperar; reintentando…"); } throw cause; }
  },60_000);
  const next = items?.reduce((a,b) => a.targetTime < b.targetTime ? a : b);
  const selectedSession = items?.find(item => item.target.session === selection?.session && item.rows.some(row => row.number === selection.number)) ?? next;
  const selected = selectedSession?.rows.find(row => row.number === selection?.number) ?? selectedSession?.rows[0];
  return <div className="quinielonProspects">
    <h3>10 prospectos por tanda · historial completo</h3>
    <p className="quinielonAdvisorIntro">Toca un número para ver sus repeticiones y condiciones. Los puntos ordenan evidencia histórica; no son probabilidades futuras.</p>
    {error ? <p role="alert">{error}</p> : !items ? <p role="status">Analizando el historial completo…</p> : null}
    <div className="quinielonProspectSessions">{items?.map(item => <section key={item.target.session} aria-label={`Prospectos ${item.target.session === "dia" ? "Día" : "Noche"}`}>
      <header><h4>{item.target.session === "dia" ? "Día" : "Noche"} · {dateLabel(item.target.date)}</h4><strong className={`advisorState ${item.decision.action}`}>{item.decision.action === "wait" ? "Esperar" : "Observar · no apostar aún"}</strong></header>
      <p className="quinielonAdvisorMeta">{item.historyDraws} sorteos · {dateLabel(item.sourceFrom)}–{dateLabel(item.sourceThrough)} · {item.confirmedDraws} confirmados + {item.legacyDraws} heredados · {item.missingDays} huecos</p>
      {item.rows.length ? <div className="quinielonProspectScroller"><ol className="quinielonProspectList">{item.rows.map(row => <li key={row.number}>
        <button type="button" className="quinielonProspectPick" aria-label={`Analizar el ${String(row.number).padStart(2,"0")} de ${item.target.session === "dia" ? "Día" : "Noche"}`} aria-pressed={selectedSession?.target.session === item.target.session && selected?.number === row.number} title={`${stateLabels[row.state]} · ${row.reason}`} onClick={() => setSelection({session:item.target.session,number:row.number})}>
          <b>{String(row.number).padStart(2,"0")}</b><small>{row.score.toFixed(0)} p</small><span>{row.state === "active" ? "●" : row.state === "cold" ? "🥶" : row.state === "ice" ? "❄️" : row.state === "frozen" ? "🧊" : "?"}</span>
        </button>
      </li>)}</ol></div> : <p>Sin historial suficiente para emitir diez prospectos.</p>}
      <p className="quinielonAdvisorMeta">Frecuencia: todo el historial de la tanda. Ausencia: solo períodos comprobables. Últimas siete: {item.cold.lastSeven.cold.events}/{item.cold.lastSeven.cold.cases} ganadores fríos, con hielo o congelados; {item.cold.lastSeven.counts.unknown} sin base.</p>
    </section>)}</div>
    {selectedSession && selected ? <section className="quinielonConditionalDetail" aria-label="Detalle histórico del número seleccionado">
      <header><h4>{String(selected.number).padStart(2,"0")} · {selectedSession.target.session === "dia" ? "Día" : "Noche"}</h4><span>{stateLabels[selected.state]} · {selected.reason}</span></header>
      <p><b>{selected.appearances}</b> salidas / {selectedSession.historyDraws} sorteos ({percent(selected.frequency)}) · Última: {dateLabel(selected.lastDate)} · {selected.absence} sorteos observados de ausencia.</p>
      <p><strong>Condición actual:</strong> {gapLabels[selected.band]}. {selectedSession.predecessor ? `Resultado previo: ${String(selectedSession.predecessor.number).padStart(2,"0")} (${selectedSession.predecessor.session}). ${selected.samePreviousNumber ? "Se evalúa si repite ese número." : "Se evalúa un número distinto al previo."}` : "Falta el resultado de la tanda inmediatamente anterior."}</p>
      <div className="advisorTableScroll"><table><thead><tr><th>Evento histórico</th><th>Veces/casos</th><th>Tasa</th><th>Intervalo 95%</th></tr></thead><tbody>
        <RateRow label="Misma condición de ausencia y tanda previa" value={selected.condition} />
        <RateRow label="Repite al día siguiente · misma tanda" value={selected.repeats.nextDay} />
        <RateRow label="Reaparece dentro de 7 días · misma tanda" value={selected.repeats.week} />
        <RateRow label="Reaparece dentro de 1 mes · misma tanda" value={selected.repeats.month} />
        <RateRow label="Día → Noche · mismo día" value={selected.repeats.dayToNight} />
        <RateRow label="Noche → Día · día siguiente" value={selected.repeats.nightToDay} />
      </tbody></table></div>
      <p className="quinielonAdvisorMeta">Las tasas a siete días o un mes describen ventanas completas; no son la probabilidad del próximo sorteo. Esas ventanas no se solapan. Un hueco o una ventana sin terminar no cuenta como fracaso.</p>
      <details><summary>Ejemplos de repeticiones registradas</summary><p>{Object.values(selected.repeats).flatMap(value => value.examples).slice(0,8).join(" · ") || "No hay ejemplos completos de repetición para este número."}</p></details>
    </section> : null}
    {selectedSession ? <section className="quinielonConditionRules" aria-label="Reglas para la próxima tanda"><h4>Si ocurre esto, hacemos esto</h4>
      <ul>{selectedSession.decision.rules.map(rule => <li key={rule.code}><strong>{rule.triggered ? rule.action === "wait" ? "Esperar" : "Solo observar" : "Comprobado"}:</strong> {rule.detail}.</li>)}</ul>
      <p className="quinielonAdvisorMeta">Con 10 números e importes iguales, el pago de 80 por peso exige superar 12.5% de aciertos del conjunto antes de otros costos. Estas tasas por número no se suman como una probabilidad conjunta calibrada.</p>
      <details><summary>Frío, hielo y congelados · {selectedSession.target.session === "dia" ? "Día" : "Noche"}</summary><div className="advisorTableScroll"><table><thead><tr><th>Estado antes del sorteo</th><th>Historial</th><th>Últimas siete</th></tr></thead><tbody>{(["active","cold","ice","frozen","unknown"] as const).map(state => <tr key={state}><th>{stateLabels[state]}</th><td>{selectedSession.cold.history.counts[state]}</td><td>{selectedSession.cold.lastSeven.counts[state]}</td></tr>)}</tbody></table></div><p>Fríos/hielo/congelados: {percent(selectedSession.cold.history.cold.rate)} del historial clasificable frente a {percent(selectedSession.cold.lastSeven.cold.rate)} de las últimas siete. La pausa por fríos exige siete fechas completas e intervalos separados; no se deduce una tendencia de una sola noche.</p></details>
      <details><summary>Descartados por condiciones: {selectedSession.excluded.length}</summary><p className="quinielonExcluded">{selectedSession.excluded.map(row => <span key={row.number} title={row.reason}>{String(row.number).padStart(2,"0")} · {row.reason}</span>)}</p></details>
    </section> : null}
    <details className="quinielonAdvisorMethods"><summary>Qué calcula y qué falta para recomendar jugar</summary><p>Se usa todo el archivo anterior al objetivo y disponible al momento de consulta, separado por tanda. Se excluyen resultados provisionales; los heredados permanecen identificados. Los fríos se clasifican antes de conocer el ganador: más de tres meses, hielo desde cuatro y congelado desde seis. Sin seis meses observables o con huecos relevantes, la ausencia queda sin base.</p><p>El orden usa la tasa de la condición actual suavizada hacia la frecuencia de todo el historial de ese número, con 50 casos de referencia. Cantidad de salidas y frecuencia no se ponderan dos veces como señales distintas. Al menos 20 casos permiten analizar una condición, pero no prueban ventaja. El intervalo de Wilson es descriptivo e individual; no corrige todas las comparaciones ni demuestra estabilidad futura.</p><p>Las reglas pueden descartar un número, pedir esperar o dejarlo en observación. Una recomendación de apostar requiere validar fuera de estos mismos datos que la selección supera su punto de equilibrio. No se aumenta la apuesta por pérdidas ni se reconstruyen jugadas históricas.</p></details>
  </div>;
}
