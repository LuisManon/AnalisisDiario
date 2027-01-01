"use client";
import { useDrawAbsences } from "./useDrawAbsences";
import { absenceKey } from "../lib/calendar-absence";
import { appFetch } from "../lib/app-fetch";
import { useState } from "react";
import { usePolling } from "./usePolling";
import { dominicanClock, drawSlots } from "../lib/draw-schedule";
import { formatMoney } from "../lib/game";
import type { ThirtyPlayPrizeSummary } from "../lib/types";

function shift(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0, 10);
}
function monday(date: string) { const day = new Date(`${date}T12:00:00Z`).getUTCDay(); return shift(date, day === 0 ? -6 : 1 - day); }
const label = (date: string) => date.split("-").reverse().join("-");
type Entry = { date: string; day: string; summary: ThirtyPlayPrizeSummary | null; recorded?: boolean; status: "missing" | "pending" };
export function LotoResultsCalendar({ results, earliestDate, version }: { results: readonly {date:string}[]; earliestDate?: string; version: string }) {
  const absences = useDrawAbsences();
  const [offset, setOffset] = useState(0);
  const today = dominicanClock().date, current = monday(today), week = shift(current, offset * 7);
  const earliest = monday(earliestDate ?? today);
  const [loaded, setLoaded] = useState<{ week: string; entries: Entry[] } | null>(null);
  const [error, setError] = useState("");
  usePolling(`loto-results-calendar:${week}:${version}`, async signal => {
    try {
      const response = await appFetch(`/api/portfolio?week=${week}`, { signal });
      if (!response.ok) throw new Error("No se pudo consultar la semana seleccionada.");
      const payload = await response.json();
      if (!Array.isArray(payload.calendar)) throw new Error("Calendario inválido.");
      if (!signal.aborted) { setLoaded({ week, entries: payload.calendar }); setError(""); }
    } catch (cause) { if (!signal.aborted) setError("No se pudieron cargar los resultados de esta semana. Reintentando…"); throw cause; }
  });
  const entries = loaded?.week === week ? loaded.entries : [];
  return <section className="card lotoPortfolioCalendar" aria-label="Calendario de resultados de Loto Más">
    <div className="lotoPortfolioCalendarHeader"><div><span className="panelLabel">Miércoles y sábados</span><h2>Ganancias de las 30 jugadas</h2></div><small>Solo carteras guardadas; no reconstruye semanas anteriores.</small></div>
    <nav className="pagination" aria-label="Semanas de resultados de Loto Más">
      <button className="secondaryButton" disabled={week <= earliest} onClick={() => setOffset(n => n - 1)}>Semana anterior</button>
      <span>{label(week)}–{label(shift(week, 6))}</span>
      <button className="secondaryButton" disabled={offset >= 0} onClick={() => setOffset(n => Math.min(0, n + 1))}>Semana siguiente</button>
      <button className="secondaryButton" disabled={offset === 0} onClick={() => setOffset(0)}>Semana actual</button>
    </nav>
    {error ? <p role="alert">{error}</p> : null}
    {!entries.length && !error ? <p role="status">Cargando resultados de la semana…</p> : null}
    <div className="lotoPortfolioCalendarGrid">{entries.map(entry => <article key={entry.date}>
      <header><strong>{entry.day === "miercoles" ? "Miércoles" : "Sábado"}</strong><span>{label(entry.date)}</span></header>
      {entry.summary ? <><small>{entry.recorded ? "Premio registrado" : "Evaluación sin premio congelado"}</small>
        {entry.summary.groups.length ? <><div className="lotoPortfolioPrizeGroups">{entry.summary.groups.map(group => <p key={`${group.matches}-${group.plusMatched}-${group.amount}`}><strong>{group.count} {group.count === 1 ? "jugada" : "jugadas"} · {group.label}</strong><span>{formatMoney(group.amount)} c/u</span></p>)}</div><footer>Total ganado <strong>{formatMoney(entry.summary.total)}</strong></footer></> : <p className="lotoPortfolioCalendarStatus">Sin premios</p>}
      </> : <p className="lotoPortfolioCalendarStatus">{!drawSlots("loto", entry.date).length ? "Sorteo no realizado" : !results.some(draw=>draw.date===entry.date) && absences[absenceKey("loto",entry.date)] ? <>Sorteo no realizado<br/><small>Sin publicación al cierre</small></> : entry.status === "missing" ? "Sin cartera guardada" : "Pendiente"}</p>}
    </article>)}</div>
  </section>;
}
