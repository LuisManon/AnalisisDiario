"use client";
import { useState } from "react";
import { usePolling } from "./usePolling";
import type { QuinielonProspects as Prospects } from "../lib/quinielon-prospects";
export function QuinielonProspects() {
  const [items, setItems] = useState<Prospects[] | null>(null), [error, setError] = useState("");
  usePolling("quinielon-top10", async signal => {
    try {
      const response = await fetch("/api/quinielon/decision?view=prospects", { signal });
      if (!response.ok) throw new Error("Lectura no disponible");
      const payload = await response.json();
      if (!Array.isArray(payload.prospects)) throw new Error("Respuesta inválida");
      if (!signal.aborted) { setItems(payload.prospects); setError(""); }
    } catch (cause) { if (!signal.aborted) { setItems(null); setError("No se pudieron verificar los prospectos. Reintentando…"); } throw cause; }
  }, 60_000);
  return <div className="quinielonProspects">
    <h3>10 prospectos por tanda</h3>
    <p>Mejor puntuación combinada de salidas, frecuencia reciente y ausencia. Los puntos no son un porcentaje de probabilidad de ganar.</p>
    {error ? <p role="alert">{error}</p> : !items ? <p role="status">Calculando prospectos por tanda…</p> : null}
    <div className="quinielonProspectSessions">{items?.map(item => <section key={item.target.session} aria-label={`Prospectos ${item.target.session === "dia" ? "Día" : "Noche"}`}>
      <header><h4>{item.target.session === "dia" ? "Día" : "Noche"}</h4><span>Sorteo objetivo: {item.target.date.split("-").reverse().join("-")}</span></header>
      <p>{item.confirmedDraws} sorteos confirmados · Frecuencia reciente: últimos {item.recentDraws}.</p>
      {item.status === "insufficient-data" ? <p>Sin muestra suficiente: se requieren {item.policy.minimumDraws} sorteos confirmados de esta tanda.</p> : <ol className="quinielonProspectList">{item.rows.map(row => <li key={row.number}>
        <strong className="quinielonProspectNumber">{String(row.number).padStart(2, "0")}</strong>
        <div><b>{row.score.toFixed(1)} puntos</b><span>{row.appearances} salidas · Frecuencia {row.recentCount}/{item.recentDraws} ({(row.recentFrequency * 100).toFixed(1)}%)</span><small>Ausencia: {row.neverSeen ? `al menos ${row.absence}` : row.absence} sorteos confirmados{row.neverSeen ? " · sin salida en la muestra" : ""}</small></div>
      </li>)}</ol>}
    </section>)}</div>
    <details><summary>Cómo se eligen los 10 prospectos</summary><p>Se ordenan 00–99 por tres factores con el mismo peso: salidas acumuladas, frecuencia en los últimos 30 sorteos y mayor ausencia observada. Cada factor se convierte a una posición relativa entre los 100 números. Los empates reciben el mismo valor; se desempata por frecuencia reciente, salidas y número ascendente.</p><p>Solo se usan resultados confirmados de esa tanda anteriores a su fecha objetivo. La ausencia cuenta sorteos confirmados observados, no días ni sorteos que falten en el archivo. Más ausencia no demuestra que un número esté por salir. Los pesos son una regla inicial, sin ventaja predictiva validada.</p></details>
  </div>;
}
