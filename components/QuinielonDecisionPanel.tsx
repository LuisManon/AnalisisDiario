"use client";
import { appFetch } from "../lib/app-fetch";
import { QuinielonProspects } from "./QuinielonProspects";
import { useState } from "react";
import type { QuinielonDecision } from "../lib/quinielon-decision";
import { formatMoney } from "../lib/game";
const percent = (value: number | null) => value === null ? "No estimada" : `${(value * 100).toFixed(1)}%`;
export function QuinielonDecisionPanel() {
  const [evidence, setEvidence] = useState<QuinielonDecision | null>(null);
  const [loading, setLoading] = useState(false), [error, setError] = useState("");
  async function load() {
    setLoading(true); setError(""); setEvidence(null);
    try {
      const response = await appFetch("/api/quinielon/decision");
      if (!response.ok) throw new Error("No se pudo consultar la evidencia. Esperar; decisión no disponible.");
      setEvidence(await response.json());
    } catch { setError("No se pudo consultar la evidencia. Esperar; decisión no disponible."); }
    finally { setLoading(false); }
  }
  return <section className="card" aria-label="Evaluación para jugar Quinielón">
    <span className="panelLabel">Quinielón · Día y Noche</span><h2>Asesor de juego</h2>
    <QuinielonProspects />
    <details className="quinielonLegacyEvidence"><summary>Auditoría económica de todos los repartos guardados</summary>
    <p>Esta sección audita las carteras anteriores, no el rendimiento de los nuevos diez prospectos. No acredita compras ni cobros reales.</p>
    <button className="secondaryButton" disabled={loading} onClick={load}>{loading ? "Consultando repartos guardados…" : "Analizar Día y Noche"}</button>
    {error ? <p role="alert">{error}</p> : null}
    {evidence ? <><p role="status">{evidence.evaluated} repartos evaluables. Probabilidad futura calibrada: no disponible.</p>
      <p>{evidence.reason}</p>
      {evidence.coverage ? <p>Archivo {evidence.coverage.from}–{evidence.coverage.through} · {evidence.coverage.filesFound} archivos · {evidence.coverage.filesMissing} ausentes.</p> : null}
      {evidence.latest ? <p>Último neto teórico evaluable en {evidence.target.session === "dia" ? "Día" : "Noche"}: {formatMoney(evidence.latest.net)} · {evidence.latest.date}.</p> : null}
      {evidence.cohorts.map(group => <article key={`${group.session}-${group.version}-${group.numbers}-${group.costPerDraw}-${group.breakEvenHitRate}`}>
        <h3>{group.session === "dia" ? "Día" : "Noche"} · {group.version} · {group.numbers} números</h3>
        <p>Equilibrio: {percent(group.breakEvenHitRate)} de aciertos, bajo importes iguales. Referencia uniforme: {percent(group.uniformHitRate)}. Neto esperado bajo uniformidad: {formatMoney(group.uniformExpectedNet)} por tanda.</p>
        <p>Total: {group.overall.hits}/{group.overall.count} aciertos · Neto teórico {formatMoney(group.overall.net)}.</p>
        <p>Tras ganar: {group.afterWin.hits}/{group.afterWin.count} aciertos ({percent(group.afterWin.hitRate)}). Tras perder: {group.afterLoss.hits}/{group.afterLoss.count} ({percent(group.afterLoss.hitRate)}).</p>
      </article>)}
      <p className="muted">Son frecuencias históricas exploratorias, sin reserva independiente; no son porcentajes futuros a favor. Se excluyen simulaciones, registros inválidos, importes incompletos y resultados sin confirmación. La secuencia se corta si falta una fecha o cambian las condiciones. Sin ventaja validada, la decisión permanece en esperar.</p>
    </> : null}
    </details>
  </section>;
}
