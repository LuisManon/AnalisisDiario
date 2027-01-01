"use client";
import { useDrawAbsences } from "./useDrawAbsences";
import { absenceKey } from "../lib/calendar-absence";
import { isQuinielonNoDraw } from "../lib/draw-schedule";
import { appFetch } from "../lib/app-fetch";
import { quinielonOutcomeTone,summarizeQuinielonOutcomes } from "../lib/quinielon-outcome-tone";

import { Fragment,useContext,useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode,type TouchEvent as ReactTouchEvent } from "react";
import { createPortal } from "react-dom";
import {
buildLaPrimeraFrequencyRanking,
formatQuinielonNumber,
formatSession,
laPrimeraSchedules
} from "../lib/la-primera";
import { calendarDelayBadgeStartDate,formatInvestment,investorPrizeStartDate,investorWinnerStartDate,numberDelayBadge,tierLabels,type InvestorWinner } from "../lib/quinielon-distributor";
import { buildQuinielonV2Rankings } from "../lib/quinielon-rankings";
import type { LaPrimeraDraw,LaPrimeraSession } from "../lib/types";
import { finishWeeklyGesture,updateWeeklyGesture,type WeeklyGesture } from "../lib/weekly-swipe";
import { AnalysisWorkspace } from "./AnalysisWorkspace";
import { DrawPublicationStatus } from "./DrawPublicationStatus";
import { NumberDistributor } from "./NumberDistributor";
import { QuinielonDecisionPanel } from "./QuinielonDecisionPanel";
import { QuinielonHistory } from "./QuinielonHistory";
import { ViewActivityContext } from "./ViewActivityContext";

type Props = {
  initialData: {
    results: LaPrimeraDraw[];
  };
};

type DelayedNumber = {
  number: number;
  lastDate: string | null;
};
const drawCutoffMinutes = {
  dia: 12 * 60,
  noche: 19 * 60
};

function formatLongDate(date: string) {
  return new Intl.DateTimeFormat("es-DO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  }).format(new Date(`${date}T00:00:00Z`));
}

function formatShortDate(date: string) {
  const [year, month, day] = date.split("-");
  return `${day}-${month}-${year}`;
}

function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function subtractMonths(date: string, months: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCMonth(value.getUTCMonth() - months);
  return value.toISOString().slice(0, 10);
}

function getDelayedRosterNumbers(
  results: LaPrimeraDraw[],
  ranking: Array<{ number: number }>,
  session: LaPrimeraSession,
  referenceDate: string,
  months = 6
): DelayedNumber[] {
  const threshold = subtractMonths(referenceDate, months);

  return ranking
    .map(({ number }) => ({
      number,
      lastDate: results.find((draw) => draw.session === session && draw.number === number)?.date ?? null
    }))
    .filter((item) => item.lastDate === null || item.lastDate <= threshold)
    .sort((a, b) => {
      if (a.lastDate === null) return b.lastDate === null ? a.number - b.number : -1;
      if (b.lastDate === null) return 1;
      return a.lastDate.localeCompare(b.lastDate) || a.number - b.number;
    });
}

function buildFrozenNumberMap(
  results: LaPrimeraDraw[],
  ranking: Array<{ number: number }>,
  sessions: readonly LaPrimeraSession[],
  referenceDate: string,
  months = 6
) {
  const frozen = new Map<number, LaPrimeraSession[]>();
  if (!referenceDate) return frozen;

  for (const session of sessions) {
    for (const item of getDelayedRosterNumbers(results, ranking, session, referenceDate, months)) {
      frozen.set(item.number, [...(frozen.get(item.number) ?? []), session]);
    }
  }

  return frozen;
}

function getDominicanClock() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
    minute: "2-digit",
    month: "2-digit",
    timeZone: "America/Santo_Domingo",
    year: "numeric"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute)
  };
}

function getExpectedLaPrimeraDraw() {
  const now = getDominicanClock();
  const yesterday = addDays(now.date, -1);
  const expectedSession: LaPrimeraSession = now.minutes >= drawCutoffMinutes.noche
    ? "noche"
    : now.minutes >= drawCutoffMinutes.dia
      ? "dia"
      : "noche";
  const expectedSessionDate = now.minutes >= drawCutoffMinutes.dia ? now.date : yesterday;
  return { expectedSession, expectedSessionDate };
}

function isQuinielonCurrent(results: LaPrimeraDraw[]) {
  const { expectedSession, expectedSessionDate } = getExpectedLaPrimeraDraw();
  return results.some(
    (draw) => draw.date === expectedSessionDate && draw.session === expectedSession
  );
}



function getLatestDateLabel(draw: LaPrimeraDraw) {
  const now = getDominicanClock();
  const yesterday = addDays(now.date, -1);
  const cutoff = drawCutoffMinutes[draw.session];

  if (draw.session === "dia") {
    if (draw.date === now.date && now.minutes >= cutoff) return "Hoy";
    if (draw.date === yesterday && now.minutes < cutoff) return "Ayer";
    if (draw.date === now.date) return "Hoy";
    if (draw.date === yesterday) return "Ayer";
  }

  if (draw.session === "noche") {
    if (draw.date === now.date && now.minutes >= cutoff) return "Esta noche";
    if (draw.date === yesterday && now.minutes < cutoff) return "Anoche";
    if (draw.date === now.date) return "Esta noche";
    if (draw.date === yesterday) return "Anoche";
  }

  return formatLongDate(draw.date);
}

function QuinielonBall({ number, tone = "red", winner = false }: { number: number; tone?: "red" | "dark" | "gold"; winner?: boolean }) {
  const toneClass = tone === "dark" ? " dark" : tone === "gold" ? " gold" : "";
  return <span className={`primeraBall${toneClass} ${winner ? "primeraBallWinner" : ""}`}>{formatQuinielonNumber(number)}</span>;
}

export function LaPrimeraDashboard({ initialData }: Props) {
  const results = initialData.results;
  const status = `Datos listos: ${results.length} sorteos guardados.`;
  const statusTone = isQuinielonCurrent(results) ? "ready" : "warning";
  return <LaPrimeraQuinielonV2View results={results} status={status} statusTone={statusTone} />;
}

type QuinielonV2Group = "nosotros" | "inversionistas" | "banca";




function quinielonV2GroupForNumber(
  rankings: ReturnType<typeof buildQuinielonV2Rankings>,
  session: LaPrimeraSession,
  number: number
): QuinielonV2Group {
  if (rankings[session].nosotros.some((item) => item.number === number)) return "nosotros";
  if (rankings[session].inversionistas.some((item) => item.number === number)) return "inversionistas";
  return "banca";
}

function buildQuinielonV2WeeklyRotations(results: LaPrimeraDraw[], monday: string) {
  const sunday = addDays(monday, 6);
  const accumulated = results.filter((draw) => draw.date < monday);
  const weeklyDraws = results
    .filter((draw) => draw.date >= monday && draw.date <= sunday)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.session === b.session ? 0 : a.session === "dia" ? -1 : 1));
  let previous = buildQuinielonV2Rankings(accumulated);
  const rotations: Array<{ date: string; session: LaPrimeraSession; number: number; from: QuinielonV2Group; to: QuinielonV2Group }> = [];

  for (const draw of weeklyDraws) {
    accumulated.push(draw);
    const next = buildQuinielonV2Rankings(accumulated);
    for (let number = 0; number <= 99; number += 1) {
      const from = quinielonV2GroupForNumber(previous, draw.session, number);
      const to = quinielonV2GroupForNumber(next, draw.session, number);
      if (from !== to) rotations.push({ date: draw.date, session: draw.session, number, from, to });
    }
    previous = next;
  }

  return rotations;
}

const quinielonV2GroupLabels: Record<QuinielonV2Group, string> = {
  nosotros: "La Casa",
  inversionistas: "Inversionistas",
  banca: "Banca"
};

function WeeklyPreviousDate({ results, number, session, date }: { results: LaPrimeraDraw[]; number: number; session: LaPrimeraSession; date: string }) {
  const previousDate = results.reduce((latest, draw) =>
    draw.number === number && draw.session === session && draw.date < date && draw.date > latest ? draw.date : latest,
  "");
  return <small>Última vez: {previousDate ? <time dateTime={previousDate}>{formatShortDate(previousDate)}</time> : "Sin registro anterior"}</small>;
}

function useWeeklyHistory(results: LaPrimeraDraw[], historyStart?: string) {
  const [today, setToday] = useState(() => getDominicanClock().date);
  const [selectedMonday, setSelectedMonday] = useState<string | null>(null);
  const start = useRef<WeeklyGesture | null>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(getDominicanClock().date), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const currentMonday = getWeekMonday(today);
  // Only include weeks with earlier results to reconstruct the Monday lineup.
  const firstDate = results.reduce((earliest, draw) => draw.date < earliest ? draw.date : earliest, today);
  const firstMonday = addDays(getWeekMonday(firstDate), 7);
  const availableMonday = historyStart && historyStart > firstMonday ? historyStart : firstMonday;
  const earliestMonday = availableMonday < currentMonday ? availableMonday : currentMonday;
  const monday = selectedMonday && selectedMonday >= earliestMonday && selectedMonday <= currentMonday ? selectedMonday : currentMonday;
  const previous = () => { const value = addDays(monday, -7); if (value >= earliestMonday) setSelectedMonday(value); };
  const next = () => { const value = addDays(monday, 7); if (value <= currentMonday) setSelectedMonday(value === currentMonday ? null : value); };
  const swipe = {
    onTouchStart: (event: ReactTouchEvent) => { start.current = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY, direction: "pending" } : null; },
    onTouchMove: (event: ReactTouchEvent) => {
      if (event.touches.length !== 1) { start.current = null; return; }
      if (start.current) start.current = updateWeeklyGesture(start.current, event.touches[0].clientX, event.touches[0].clientY);
    },
    onTouchCancel: () => { start.current = null; },
    onTouchEnd: (event: ReactTouchEvent) => {
      const point = start.current;
      start.current = null;
      if (!point || !event.changedTouches.length) return;
      const direction = finishWeeklyGesture(point, event.changedTouches[0].clientX, event.changedTouches[0].clientY);
      if (direction === "previous") previous();
      if (direction === "next") next();
    }
  };
  return { today, monday, currentMonday, earliestMonday, previous, next, reset: () => setSelectedMonday(null), swipe };
}

function WeeklyHistoryNavigation({ history, label = "Historial de pujas semanales" }: { history: ReturnType<typeof useWeeklyHistory>; label?: string }) {
  return <nav className="weeklyHistoryNavigation" aria-label={label}>
    <button type="button" aria-label="Semana anterior" disabled={history.monday <= history.earliestMonday} onClick={history.previous}>← Anterior</button>
    <div aria-live="polite"><strong>{formatShortDate(history.monday)} — {formatShortDate(addDays(history.monday, 6))}</strong><small>{history.monday === history.currentMonday ? "Semana actual" : "Semana histórica"} · Desliza para cambiar</small></div>
    <button type="button" aria-label="Semana siguiente" disabled={history.monday >= history.currentMonday} onClick={history.next}>Siguiente →</button>
    {history.monday !== history.currentMonday ? <button type="button" onClick={history.reset}>Volver a esta semana</button> : null}
  </nav>;
}

function AnimatedWeek({ monday, children }: { monday: string; children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  const previousMonday = useRef(monday);
  useLayoutEffect(() => {
    const previous = previousMonday.current;
    previousMonday.current = monday;
    if (previous === monday || !container.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const direction = monday > previous ? 1 : -1;
    const animations: Animation[] = [container.current.animate([
      { opacity: 0, transform: `translateX(${direction * 36}px) scale(.985)` },
      { opacity: 1, transform: "translateX(0) scale(1)" }
    ], { duration: 380, easing: "cubic-bezier(.16,1,.3,1)" })];
    const cards = Array.from(container.current.querySelectorAll<HTMLElement>(".weeklyDayCard"));
    cards.forEach((card, index) => {
      animations.push(card.animate([
        { opacity: 0, transform: `translate(${direction * 16}px, 10px)` },
        { opacity: 1, transform: "translate(0, 0)" }
      ], { duration: 340, delay: (direction > 0 ? index : cards.length - index - 1) * 25, fill: "backwards", easing: "cubic-bezier(.16,1,.3,1)" }));
    });
    return () => animations.forEach((animation) => animation.cancel());
  }, [monday]);
  return <div className="weeklyAnimationViewport"><div ref={container}>{children}</div></div>;
}

function QuinielonV2WeeklyChallenge({ results }: { results: LaPrimeraDraw[] }) {
  const active = useContext(ViewActivityContext);

  // Fixed starting week: keep accumulating future weeks from this date.
  const history = useWeeklyHistory(results, "2026-09-21");
  const { today, monday } = history;
  const [investorWinners, setInvestorWinners] = useState<{week:string; data:Record<string,InvestorWinner>; error:boolean}>({week:"",data:{},error:false});
  useEffect(() => {
    if (!active || addDays(monday,6) < investorWinnerStartDate) return;
    const controller = new AbortController();
    setInvestorWinners({week:monday,data:{},error:false});
    appFetch(`/api/quinielon/distributor?week=${monday}`,{signal:controller.signal,cache:"no-store"})
      .then(async response => {if (!response.ok) throw new Error("No disponible"); return response.json();})
      .then(data => {if(!controller.signal.aborted) setInvestorWinners({week:monday,data:data.winners,error:false});})
      .catch(() => {if(!controller.signal.aborted) setInvestorWinners({week:monday,data:{},error:true});});
    return () => controller.abort();
  }, [active,monday,results]);

  const absences = useDrawAbsences();
  const cancelled = (date:string,session:"dia"|"noche") => isQuinielonNoDraw(date,session) ||
    (Boolean(absences[absenceKey("quinielon",date,session)]) && !results.some(draw=>draw.date===date && draw.session===session));
  const baseResults = results.filter((draw) => draw.date < monday);
  const rankings = buildQuinielonV2Rankings(baseResults);
  const rotations = baseResults.length ? buildQuinielonV2WeeklyRotations(results, monday) : [];
  const weekDates = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  const days = weekDates.map((date) => ({
    date,
    tandas: (["dia", "noche"] as const).filter(session => !cancelled(date,session)).map((session) => {
      const draw = results.find((item) => item.date === date && item.session === session);
      const winner = investorWinners.week === monday ? investorWinners.data[`${date}-${session}`] : undefined;
      let status: QuinielonV2Group | "pendiente" = draw ? quinielonV2GroupForNumber(rankings, session, draw.number) : "pendiente";
      if ((draw) && date >= investorWinnerStartDate) {
        // A closed draw is scored only from a validated snapshot of that exact session.
        status = winner?.number === draw.number && !winner.validationError && winner.group ? winner.group : "pendiente";
      }
      const delayBadge = draw && date >= calendarDelayBadgeStartDate ? winner?.delayBadge ?? numberDelayBadge(results, draw.number, draw) : "";
      return { session, draw, status, delayBadge, outcomeTone: (quinielonOutcomeTone(draw, winner)) };
    })
  }));
  const scheduledCount = days.reduce((n,day) => n + day.tandas.length,0);
  const resolved = days.flatMap((day) => day.tandas).filter((tanda) => tanda.status !== "pendiente");
  const outcomeSummary = summarizeQuinielonOutcomes(days.flatMap(day=>day.tandas.map(tanda=>tanda.outcomeTone)));
  const pending = days.flatMap(day=>day.tandas).filter(tanda=>!tanda.draw).length;
  const awaitingValidation = days.flatMap(day=>day.tandas).filter(tanda=>tanda.draw && tanda.status === "pendiente").length;

  return (
    <section className="card weeklyTopChallenge quinielonV2Weekly" {...history.swipe}>
      <WeeklyHistoryNavigation history={history} label={("Historial del calendario de sorteos")} />
      <AnimatedWeek monday={monday}>
      <header className="weeklyTopHeader">
        <div><span className="panelLabel primeraLabel">{("Calendario de sorteos")} · {scheduledCount} tandas</span><h2>La Casa contra Inversionistas y Banca</h2><p>{("Desde el 29 de septiembre, el grupo y el ganador corresponden al reparto guardado de cada tanda. Las tandas sin un reparto validado quedan pendientes de revisión.")}</p></div>
        </header>
      <div className="quinielonCalendarOverview"><div><strong>{resolved.length}<small>/{scheduledCount}</small></strong><span>Tandas resueltas</span></div><div><strong>{awaitingValidation}</strong><span>Por validar</span></div><div><strong>{pending}</strong><span>Sin resultado</span></div><p><span className="casa">Ganador · La Casa</span><span className="inversionistas">Ganador · Inversionistas</span><span className="banca">Banca / sin ganador</span><span className="neutral">Por validar</span></p></div>
      <div className="weeklyDayGrid">
        {days.map((day) => <article className={`weeklyDayCard ${day.date === today ? "today" : ""}`} key={day.date}>
          <header><div><strong>{new Intl.DateTimeFormat("es-DO", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day.date}T00:00:00Z`))}</strong><span>{formatShortDate(day.date)}</span></div></header>
          <div className="weeklyTandas">{(["dia","noche"] as const).filter(session => cancelled(day.date,session)).map(session =>
            <div key={session} className="weeklyTanda cancelled" style={{order: session === "dia" ? -1 : 2}}><span>{formatSession(session)}</span><strong>Sorteo no realizado</strong>{!isQuinielonNoDraw(day.date,session) && <small>Sin publicación al cierre</small>}</div>
          )}{day.tandas.map((tanda) => <div className={`weeklyTanda ${tanda.status} outcome-${tanda.outcomeTone}`} key={tanda.session}>
            <span>{formatSession(tanda.session)}</span>
            <strong>{tanda.status === "pendiente" ? (tanda.draw ? "Por validar" : "Pendiente") : quinielonV2GroupLabels[tanda.status]}</strong>
            {tanda.draw ? <div className="weeklyDrawResult"><b>{formatQuinielonNumber(tanda.draw.number)}</b><small>{tanda.draw.verification==="provisional"?"Provisional · La Banca":"Quinielón confirmado"}</small></div> : <small>Esperando resultado</small>}
            {tanda.delayBadge ? <span className="weeklyDelayBadge" title={tanda.delayBadge === "🥶" ? "Antes del sorteo: más de 3 y menos de 4 meses sin salir en esta tanda" : tanda.delayBadge === "❄️" ? "Antes del sorteo: de 4 a menos de 6 meses sin salir en esta tanda" : "Antes del sorteo: 6 meses o más sin salir, o sin registro previo en esta tanda"}>{tanda.delayBadge} {tanda.delayBadge === "🥶" ? "Estaba enfriándose" : tanda.delayBadge === "❄️" ? "Era cristal de hielo" : "Era bloque de hielo"}</span> : null}
            {(tanda.draw) && day.date >= investorWinnerStartDate ? <span className="weeklyInvestorWinner">{(() => {
              const winner = investorWinners.week === monday ? investorWinners.data[`${day.date}-${tanda.session}`] : undefined;
              if (!winner || winner.number !== tanda.draw.number) return investorWinners.week === monday && investorWinners.error ? "Ganador no disponible" : "Consultando inversionista…";
              if (winner.validationError) return "Reparto por revisar";
              return winner.name ? <><span>Ganador: {winner.name}</span>{winner.simulated ? <small>Simulación retrospectiva</small> : null}{day.date < investorPrizeStartDate ? null : winner.betAmount !== undefined && winner.potentialPrize !== undefined ? <><small>{winner.tier ? tierLabels[winner.tier] : ""}</small><small>Apuesta: {formatInvestment(winner.betAmount)}</small><small className="weeklyPrizeAmount">Premio: {formatInvestment(winner.potentialPrize)}</small></> : <small>Sin apuesta registrada</small>}</> : winner.recorded ? "Sin Ganadores" : <><span>Sin reparto registrado</span><small>No se guardó esta tanda antes del cierre.</small></>;
            })()}</span> : null}
            {tanda.draw ? <WeeklyPreviousDate results={results} number={tanda.draw.number} session={tanda.session} date={tanda.draw.date} /> : null}
          </div>)}</div>
        </article>)}
      </div>
      <aside className="weeklyRotations" aria-live="polite">
        <header><div><span>Rotaciones automáticas</span><strong>{rotations.length}</strong></div><small>Se reinician cada lunes</small></header>
        {rotations.length ? <div className="weeklyRotationList">{rotations.map((rotation, index) => <div className="weeklyRotationItem" key={`${rotation.date}-${rotation.session}-${rotation.number}-${index}`}>
          <b>{formatQuinielonNumber(rotation.number)}</b>
          <span>{quinielonV2GroupLabels[rotation.from]} <i aria-hidden="true">→</i> {quinielonV2GroupLabels[rotation.to]}</span>
          <small>{formatShortDate(rotation.date)} · {formatSession(rotation.session)}</small>
        </div>)}</div> : <p>Sin cambios de grupo esta semana.</p>}
      </aside>
      <div className="weeklyTopActions">
        {((
          <div className="weeklyTopSummary quinielonOutcomeSummary">
            <div>
              <article><span>Sorteos ganados</span><strong>{outcomeSummary.wonPercentage===null?"—":`${outcomeSummary.wonPercentage}%`}</strong><small>{outcomeSummary.won} de {outcomeSummary.evaluated} evaluados</small></article>
              <article><span>Sorteos perdidos</span><strong>{outcomeSummary.lostPercentage===null?"—":`${outcomeSummary.lostPercentage}%`}</strong><small>{outcomeSummary.lost} de {outcomeSummary.evaluated} evaluados</small></article>
            </div>
            <p>Ganados: con ganador de La Casa o Inversionistas. Perdidos: Banca o sin ganador registrado en un reparto validado. Cada tanda cuenta como un sorteo. {outcomeSummary.pending ? `Sin evaluación operativa: ${outcomeSummary.pending}. Pendientes y retrospectivas se excluyen del cálculo.` : "Las 14 tandas están evaluadas."} Este indicador no mide rentabilidad.</p>
          </div>
        ))}
      </div>
      </AnimatedWeek>
    </section>
  );
}

function QuinielonV2DelayPanel({ results, ranking, session, referenceDate }: { results: LaPrimeraDraw[]; ranking: Array<{ number: number }>; session: LaPrimeraSession; referenceDate: string }) {
  const delayed = referenceDate ? getDelayedRosterNumbers(results, ranking, session, referenceDate, 6) : [];
  return <aside className="rosterDelayPanel" role="status"><strong>6 meses o más sin salir</strong><small>{formatSession(session)} · calculado hasta {formatShortDate(referenceDate)}</small>{delayed.length ? <div className="rosterDelayList">{delayed.map((item) => <span key={item.number}>{formatQuinielonNumber(item.number)}<small>{item.lastDate ? formatShortDate(item.lastDate) : "Sin registro"}</small></span>)}</div> : <p>Ninguno.</p>}</aside>;
}

function LaPrimeraQuinielonV2View({ results, status, statusTone = "ready" }: { results: LaPrimeraDraw[]; status: string; statusTone?: "ready" | "warning" }) {

  const [showSymbols, setShowSymbols] = useState(true);
  const [openInfo, setOpenInfo] = useState<string | null>(null);
  const [today, setToday] = useState(() => getDominicanClock().date);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(getDominicanClock().date), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const rankings = useMemo(() => buildQuinielonV2Rankings(results), [results]);
  const referenceDate = results[0]?.date ?? "";
  const monday = getWeekMonday(today);
  const movements = useMemo(() => {
    const rotations = results.some((draw) => draw.date < monday) ? buildQuinielonV2WeeklyRotations(results, monday) : [];
    return {
      dia: buildNumberMovements(rotations.filter((rotation) => rotation.session === "dia")),
      noche: buildNumberMovements(rotations.filter((rotation) => rotation.session === "noche"))
    };
  }, [results, monday]);
  const weeklyWinningNumbers = {
    dia: results.filter((draw) => draw.date >= monday && draw.session === "dia").map((draw) => draw.number),
    noche: results.filter((draw) => draw.date >= monday && draw.session === "noche").map((draw) => draw.number)
  };
  const latestBySession = { dia: results.find((draw) => draw.session === "dia"), noche: results.find((draw) => draw.session === "noche") };
  const frozen = (ranking: Array<{ number: number }>, session: LaPrimeraSession) => buildFrozenNumberMap(results, ranking, [session], referenceDate, 6);
  const groups: Array<{ key: QuinielonV2Group; title: string; description: string; tone: "red" | "gold" | "dark" }> = [
    { key: "nosotros", title: "La Casa", description: ("Los 40 más frecuentes y activos: ningún número con 6 meses o más de atraso."), tone: "red" },
    { key: "inversionistas", title: "Inversionistas", description: ("Plan de respaldo: recibe los frecuentes desplazados por atraso y los siguientes disponibles."), tone: "gold" },
    { key: "banca", title: "Banca", description: ("Los 20 restantes, donde se concentran los de menor frecuencia y mayor atraso."), tone: "dark" }
  ];

  return <main className={`primeraTheme analysisDashboard quinielonV2Theme${(" quinielon20Theme")}${(!showSymbols) ? " hideNumberSymbols" : ""}`}>
<section className="hero primeraHero quinielonV2Hero"><div><p className="eyebrow primeraEyebrow">La Primera · clasificación independiente</p><h1>{("El Quinielón 2.0")}</h1><p className="subcopy">La Casa, Inversionistas y Banca calculados por separado para Día y Noche.</p></div><div className="heroPanel primeraHeroPanel"><span className="panelLabel primeraLabel">Últimos sorteos</span><div className="latestSplit v2LatestSplit">{(["dia", "noche"] as const).map((session) => {
      const latest = latestBySession[session];
      return <article className={`v2LatestCard ${session}`} key={session}><i className="v2SkyIcon" aria-hidden="true" /><span>{formatSession(session)}</span><strong>{laPrimeraSchedules[session].time}</strong>{latest ? <QuinielonBall number={latest.number} tone={session === "dia" ? "red" : "dark"} /> : <b>Sin datos</b>}<small>{latest ? <>{formatShortDate(latest.date)} · <b>{latest.verification==="provisional"?"Provisional · esperando La Primera":latest.date===today||latest.date===addDays(today,-1)?getLatestDateLabel(latest):"Último cargado"}</b></> : "Sin fecha"}</small></article>;
    })}</div></div></section>
<p className={`quinielonDataStatus ${statusTone}`} role="status">{status} {("El Quinielón 2.0")} mantiene clasificaciones independientes por tanda.</p>
<DrawPublicationStatus product="quinielon" results={results} />
<AnalysisWorkspace panels={[
{ id: "analizar", label: "Analizar", description: "Compara La Casa, Inversionistas y Banca por tanda. Toca un número para ver su detalle.", content: <>
{(<div className="v2SymbolControls"><label><input type="checkbox" role="switch" checked={showSymbols} onChange={(event) => setShowSymbols(event.target.checked)} /> Mostrar coronas, enfriamiento, hielo y flechas de rotación</label><small>🥶 más de 3 y menos de 4 meses · ❄️ de 4 a menos de 6 meses · 🧊 6 meses o más</small></div>)}
{groups.map((group) => <section className={`quinielonRosterSection v2RosterSection ${group.key === "inversionistas" ? "investorSection" : group.key === "banca" ? "bankSection" : "nosotrosRosterSection"}`} key={group.key}>
      <header><span>Clasificación {("El Quinielón 2.0")}</span><h2>{group.title}</h2><p>{group.description}</p></header>
      <div className="twoColumn">{(["dia", "noche"] as const).map((session) => {
        const infoKey = `${group.key}-${session}`;
        const ranking = rankings[session][group.key];
        return <div className="v2RosterColumn" key={session}>
          <div className="v2RosterColumnTitle"><strong>{group.title} · {formatSession(session)}</strong><span className={`v2SessionIcon ${session}`} aria-hidden="true">{session === "dia" ? "☀️" : "🌙"}</span><RosterDelayButton label={`${group.title} ${formatSession(session)}`} isOpen={openInfo === infoKey} onClick={() => setOpenInfo((value) => value === infoKey ? null : infoKey)} /></div>
          {openInfo === infoKey ? <QuinielonV2DelayPanel results={results} ranking={ranking} session={session} referenceDate={referenceDate} /> : null}
          <NumberGridCard crystalReferenceDate={(referenceDate)} results={results} delaySession={session} title={group.key === "nosotros" ? "Selección de La Casa" : group.key === "inversionistas" ? (("40 números de respaldo")) : (("20 números restantes"))} ranking={ranking} winningNumbers={weeklyWinningNumbers[session]} frozenByNumber={frozen(ranking, session)} frozenMonths={6} tone={group.tone} separateRows={(ranking.length > 20)} session={session} selectionDate={today} movementByNumber={movements[session]} />
        </div>;
      })}</div>
    </section>)}
</> },
{ id: "reparto", label: "Reparto", description: "Consulta la asignación por inversionista y tanda antes de compartirla.", content: <>
{(<QuinielonDecisionPanel />)}
{(<NumberDistributor renderNumber={(number, source, badge, winner, session) => <NumberDetails results={results} number={number} session={session}><QuinielonBall number={number} tone={source === "casa" ? "red" : "gold"} winner={winner} />{badge ? <span className="frozenBallBadge" role="img" aria-label={badge === "🥶" ? "Más de 3 y menos de 4 meses sin salir" : badge === "❄️" ? "De 4 a menos de 6 meses sin salir" : "6 meses o más sin salir"}>{badge}</span> : null}</NumberDetails>} />)}
</> },
{ id: "resultados", label: "Resultados", description: "Recorre el calendario semanal y compara ganadores con los repartos guardados.", content: <>
<QuinielonV2WeeklyChallenge results={results} />
<p className="weeklyCrownNote quinielonCrownNote">Las coronas y rotaciones corresponden a la semana actual y se reinician cada lunes.</p>
</> },
{ id: "historial", label: "Historial", description: "Consulta los ganadores anteriores por fecha, tanda o número.", content: <QuinielonHistory results={results} /> }
]} />
</main>;
}

function getWeekMonday(date: string) {
  const value = new Date(`${date}T00:00:00Z`);
  const weekday = value.getUTCDay();
  value.setUTCDate(value.getUTCDate() - (weekday === 0 ? 6 : weekday - 1));
  return value.toISOString().slice(0, 10);
}

type NumberMovement = { direction: "up" | "down"; label: string };

function buildNumberMovements(rotations: Array<{ number: number; date: string; from: QuinielonV2Group; to: QuinielonV2Group }>) {
  const movements = new Map<number, NumberMovement>();
  const level = (group: string) => group.startsWith("nosotros") ? 0 : group.startsWith("inversionistas") ? 1 : 2;
  const label = (group: QuinielonV2Group) => quinielonV2GroupLabels[group];
  for (const rotation of rotations) {
    const difference = level(rotation.from) - level(rotation.to);
    // A transfer between day and night within the same group is not a promotion.
    if (!difference) {
      movements.delete(rotation.number);
      continue;
    }
    const direction = difference > 0 ? "up" : "down";
    movements.set(rotation.number, {
      direction,
      label: `${direction === "up" ? "Ascendió" : "Descendió"}: ${label(rotation.from)} → ${label(rotation.to)} · ${formatShortDate(rotation.date)}`
    });
  }
  return movements;
}

function formatNumberDelay(lastDate: string, today: string) {
  const last = new Date(`${lastDate}T00:00:00Z`);
  const current = new Date(`${today}T00:00:00Z`);
  if (current <= last) return "0 días sin salir";
  let months = (current.getUTCFullYear() - last.getUTCFullYear()) * 12 + current.getUTCMonth() - last.getUTCMonth();
  const anniversary = (offset: number) => {
    const date = new Date(Date.UTC(last.getUTCFullYear(), last.getUTCMonth() + offset, 1));
    const monthEnd = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(last.getUTCDate(), monthEnd));
    return date;
  };
  if (anniversary(months) > current) months -= 1;
  const days = Math.floor((current.getTime() - anniversary(months).getTime()) / 86_400_000);
  if (months === 0) return `${days} ${days === 1 ? "día" : "días"} sin salir`;
  return `${months} ${months === 1 ? "mes" : "meses"} y ${days} ${days === 1 ? "día" : "días"} sin salir`;
}

function NumberDetails({ results, number, session, children }: { results: LaPrimeraDraw[]; number: number; session?: LaPrimeraSession; children: ReactNode }) {
  const trigger = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const [expandedHistory, setExpandedHistory] = useState<Record<LaPrimeraSession, boolean>>({ dia: false, noche: false });
  const open = () => {
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    window.dispatchEvent(new Event("quinielon-close-details"));
    setExpandedHistory({ dia: false, noche: false });
    setPosition({ left: Math.max(12, Math.min(rect.left + rect.width / 2 - 140, window.innerWidth - 292)), top: Math.max(12, Math.min(rect.bottom + 10, window.innerHeight - (session ? 245 : 380))) });
  };
  useEffect(() => {
    if (!position) return;
    const close = () => setPosition(null);
    const onScroll = (event: Event) => { if (!(event.target instanceof Node) || !panel.current?.contains(event.target)) close(); };
    const outside = (event: PointerEvent) => { if (!panel.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) close(); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { close(); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("quinielon-close-details", close);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("quinielon-close-details", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [position]);
  const today = getDominicanClock().date;
  return <>
    <span ref={trigger} data-roster-number={number} className="rosterBallWrap rosterBallDetails" role="button" tabIndex={0} aria-label={`Ver detalles del número ${formatQuinielonNumber(number)}`} aria-haspopup="dialog" aria-expanded={Boolean(position)} onClick={open} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } }}>{children}</span>
    {position ? createPortal(<div ref={panel} className="numberDetailsPopover" role="dialog" aria-label={`Detalles del número ${formatQuinielonNumber(number)}`} style={{ ...position, maxHeight: `calc(100dvh - ${position.top + 12}px)` }}>
      <header><strong>Número {formatQuinielonNumber(number)}</strong><button type="button" aria-label="Cerrar detalles" onClick={() => { setPosition(null); trigger.current?.focus(); }}>×</button></header>
      {(session ? [session] : ["dia", "noche"] as const).map((tanda) => {
        const draws = results.filter((draw) => draw.session === tanda && draw.date <= today);
        const hits = draws.filter((draw) => draw.number === number).sort((a, b) => b.date.localeCompare(a.date));
        const rank = buildLaPrimeraFrequencyRanking(draws).findIndex((item) => item.number === number) + 1;
        const lastDate = hits.reduce((latest, draw) => draw.date > latest ? draw.date : latest, "");
        return <section key={tanda}><b>{tanda === "dia" ? "Día" : "Noche"}</b><p>Top 100 por frecuencia: <strong>#{rank} de 100</strong></p><p>Ha salido <strong>{hits.length}</strong> {hits.length === 1 ? "vez" : "veces"} en <strong>{draws.length}</strong> sorteos.</p><p>{lastDate ? formatNumberDelay(lastDate, today) : "Sin salida registrada en el historial disponible"}</p>{lastDate ? <small>Última vez: {formatShortDate(lastDate)}</small> : null}
          {hits.length ? <>
            <button type="button" className="numberHistoryToggle" aria-expanded={expandedHistory[tanda]} onClick={() => setExpandedHistory((current) => ({ ...current, [tanda]: !current[tanda] }))}>{expandedHistory[tanda] ? "Ver menos" : `Ver historial completo (${hits.length})`} <span aria-hidden="true">{expandedHistory[tanda] ? "−" : "+"}</span></button>
            <div className={`numberHistoryExpansion${expandedHistory[tanda] ? " expanded" : ""}`} aria-hidden={!expandedHistory[tanda]}><div><ol className="numberHistoryDates">{hits.map((draw, index) => <li key={`${draw.date}-${index}`}><time dateTime={draw.date}>{formatShortDate(draw.date)}</time></li>)}</ol></div></div>
          </> : null}
        </section>;
      })}
    </div>, document.body) : null}
  </>;
}

function NumberGridCard({
  results,
  delaySession,
  title,
  ranking,
  winningNumbers = [],
  frozenByNumber = new Map(),
  tone = "red",
  frozenMonths = 6,
  crystalReferenceDate,
  separateRows = false,
  session,
  selectionDate,
  movementByNumber = new Map()
}: {
  title: string;
  ranking: Array<{ number: number; count: number }>;
  winningNumbers?: readonly number[];
  frozenByNumber?: ReadonlyMap<number, readonly LaPrimeraSession[]>;
  tone?: "red" | "gold" | "dark";
  frozenMonths?: number;
  crystalReferenceDate?: string;
  separateRows?: boolean;
  session?: LaPrimeraSession;
  selectionDate?: string;
  movementByNumber?: ReadonlyMap<number, NumberMovement>;
  results: LaPrimeraDraw[];
  delaySession?: LaPrimeraSession;
}) {
  const [hideDelayed, setHideDelayed] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const previousPositions = useRef(new Map<string, DOMRect>());
  const delayBadgeFor = (number: number) => {
    const lastDate = crystalReferenceDate && delaySession
      ? results.find((draw) => draw.session === delaySession && draw.number === number)?.date
      : undefined;
    if (!crystalReferenceDate || !lastDate || lastDate <= subtractMonths(crystalReferenceDate, 6)) return "";
    if (lastDate <= subtractMonths(crystalReferenceDate, 4)) return "❄️";
    return lastDate < subtractMonths(crystalReferenceDate, 3) ? "🥶" : "";
  };
  const visibleRanking = hideDelayed && crystalReferenceDate
    ? ranking.filter((item) => !frozenByNumber.get(item.number)?.length && !delayBadgeFor(item.number))
    : ranking;
  function toggleDelayed(checked: boolean) {
    previousPositions.current.clear();
    grid.current?.querySelectorAll<HTMLElement>("[data-roster-number]").forEach((element) => {
      element.getAnimations().forEach((animation) => animation.cancel());
      previousPositions.current.set(element.dataset.rosterNumber!, element.getBoundingClientRect());
    });
    setHideDelayed(checked);
  }
  useLayoutEffect(() => {
    if (!previousPositions.current.size || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    grid.current?.querySelectorAll<HTMLElement>("[data-roster-number]").forEach((element) => {
      const before = previousPositions.current.get(element.dataset.rosterNumber!);
      const after = element.getBoundingClientRect();
      element.animate(before
        ? [{ transform: `translate(${before.left - after.left}px, ${before.top - after.top}px)` }, { transform: "translate(0, 0)" }]
        : [{ opacity: 0, transform: "scale(.75)" }, { opacity: 1, transform: "scale(1)" }],
      { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
    });
    previousPositions.current.clear();
  }, [hideDelayed]);
  return (
    <article className={`card primeraCard numberGridCard ${session ? `v2SelectionCard v2SelectionCard-${session}` : ""} ${tone === "gold" ? "investorCard" : tone === "dark" ? "bankCard" : ""}`}>
      <h3>{title}</h3>
      {session && selectionDate ? <div className="v2SelectionStamp"><span>{formatSession(session)} · {laPrimeraSchedules[session].time}</span><time dateTime={selectionDate}>{new Intl.DateTimeFormat("es-DO", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Santo_Domingo" }).format(new Date(`${selectionDate}T12:00:00-04:00`))}</time></div> : null}
      {crystalReferenceDate ? <div className="v2SymbolControls rosterFilterControls"><label><input type="checkbox" role="switch" checked={hideDelayed} onChange={(event) => toggleDelayed(event.target.checked)} /> Ocultar números con 🥶, ❄️ y 🧊</label><small aria-live="polite">{visibleRanking.length} de {ranking.length} números</small></div> : null}
      {visibleRanking.length === 0 ? <p className="muted" role="status">Todos los números de esta tarjeta tienen cristal o hielo.</p> : null}
      <div className="bankNumberGrid" ref={grid}>
        {visibleRanking.map((item, index) => {
          const movement = movementByNumber.get(item.number);
          const frozenSessions = frozenByNumber.get(item.number) ?? [];
          const delayBadge = delayBadgeFor(item.number);
          const frozenLabel = frozenSessions.length
            ? `${frozenMonths} meses o más sin salir en ${frozenSessions.map(formatSession).join(" y ")}`
            : "";
          return (
            <Fragment key={item.number}>
              {separateRows && index > 0 && index % 10 === 0 ? <span className={`numberGridDivider${index % 20 !== 0 ? " numberGridDividerMobile" : ""}`} aria-hidden="true" /> : null}
            <NumberDetails results={results} number={item.number} session={delaySession}>
              {frozenSessions.length ? <span className="frozenBallBadge" aria-label={frozenLabel}>🧊</span> : delayBadge ? <span className="frozenBallBadge" role="img" aria-label={delayBadge === "🥶" ? "Más de 3 y menos de 4 meses sin salir" : "De 4 a menos de 6 meses sin salir"}>{delayBadge}</span> : null}
              <QuinielonBall number={item.number} tone={tone} winner={winningNumbers.includes(item.number)} />
              {movement ? <span className="rosterMovementBadge" role="img" aria-label={movement.label}>{movement.direction === "up" ? "↑" : "↓"}</span> : null}
            </NumberDetails>
            </Fragment>
          );
        })}
      </div>
    </article>
  );
}

function RosterDelayButton({
  label,
  isOpen,
  onClick
}: {
  label: string;
  isOpen: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="rosterInfoButton"
      aria-label={`${isOpen ? "Ocultar" : "Mostrar"} números con seis meses o más sin salir de ${label}`}
      aria-expanded={isOpen}
      onClick={onClick}
    >
      i
    </button>
  );
}
