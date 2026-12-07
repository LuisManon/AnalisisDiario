import { assignmentDeadline, previousSlot, shiftDate, subtractMonths } from "./quinielon-distributor.ts";
import type { LaPrimeraDraw, LaPrimeraSession } from "./types.ts";

export const QUINIELON_HISTORY_VERSION = "full-history-conditions-v2";
export const QUINIELON_HISTORY_POLICY = { count: 10, minimumDraws: 20, minimumConditionCases: 20, smoothingCases: 50, payout: 80, frequencyWindow: "full-history" } as const;
export type GapBand = "next-day" | "week" | "month" | "active" | "cold" | "ice" | "frozen" | "unknown";
export const gapLabels: Record<GapBand,string> = { "next-day": "Salió en la tanda de ayer", week: "2–7 días sin salir", month: "8 días–1 mes sin salir", active: "1–3 meses sin salir", cold: "🥶 Más de 3 y menos de 4 meses", ice: "❄️ De 4 a menos de 6 meses", frozen: "🧊 6 meses o más", unknown: "Ausencia no comprobable" };
export type ColdState = "active" | "cold" | "ice" | "frozen" | "unknown";
const dayNumber = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
const identity = (slot: {date:string;session:LaPrimeraSession}) => `${slot.date}:${slot.session}`;
/** Wilson intervals are descriptive, not a calibration of a selected betting rule. */
export function historicalRate(events: number, cases: number, examples: string[] = []) {
  if (!Number.isInteger(events) || !Number.isInteger(cases) || events < 0 || cases < events) throw new Error("Conteos históricos inválidos.");
  if (!cases) return { events, cases, rate: null, interval: null, examples };
  const p = events/cases, z = 1.96, divisor = 1+z*z/cases;
  const center = (p+z*z/(2*cases))/divisor, radius = z*Math.sqrt(p*(1-p)/cases+z*z/(4*cases*cases))/divisor;
  return { events, cases, rate: p, interval: { lower: Math.max(0,center-radius), upper: Math.min(1,center+radius) }, examples };
}
function calendarCoverage(rows: LaPrimeraDraw[]) {
  const first = rows[0]?.date, last = rows.at(-1)?.date;
  const base = first ? dayNumber(first) : 0, end = last ? dayNumber(last) : -1;
  if (end-base > 36_600) throw new Error("Cobertura temporal fuera de límite.");
  const dates = new Set(rows.map(row => row.date)), missing = [0];
  for (let day = base; day <= end; day++) missing.push(missing.at(-1)! + Number(!dates.has(new Date(day*86_400_000).toISOString().slice(0,10))));
  return {
    missingDays: end >= base ? missing.at(-1)! : 0,
    complete(from: string, to: string) {
      const a = dayNumber(from), b = dayNumber(to);
      if (a > b) return true;
      return a >= base && b <= end && missing[b-base+1]-missing[a-base] === 0;
    }
  };
}
function thresholds(date: string) { return { date, previous: shiftDate(date,-1), week: shiftDate(date,-7), month: subtractMonths(date,1), three: subtractMonths(date,3), four: subtractMonths(date,4), six: subtractMonths(date,6) }; }
function bandBefore(last: string | null, cuts: ReturnType<typeof thresholds>, coverage: ReturnType<typeof calendarCoverage>): GapBand {
  // A missing result could hide an appearance. Left-censored histories are never called frozen.
  const from = last && last > cuts.six ? shiftDate(last,1) : cuts.six;
  if (!coverage.complete(from,cuts.previous)) return "unknown";
  if (!last || last <= cuts.six) return "frozen";
  if (last <= cuts.four) return "ice";
  if (last < cuts.three) return "cold";
  if (last === cuts.previous) return "next-day";
  if (last >= cuts.week) return "week";
  if (last >= cuts.month) return "month";
  return "active";
}
const coldState = (band: GapBand): ColdState => ["cold","ice","frozen","unknown"].includes(band) ? band as ColdState : "active";
type Tally = { cases: number; events: number };
function tally() { return { cases: 0, events: 0 }; }
function recurrentWindows(rows: LaPrimeraDraw[], number: number, horizon: "day"|"week"|"month", coverage: ReturnType<typeof calendarCoverage>) {
  const dates = rows.filter(row => row.number === number).map(row => row.date);
  let cases = 0, events = 0, occupiedThrough = "";
  const examples: string[] = [];
  dates.forEach((date,index) => {
    if (horizon !== "day" && date <= occupiedThrough) return;
    const end = horizon === "month" ? subtractMonths(date,-1) : shiftDate(date,horizon === "day" ? 1 : 7);
    if (!coverage.complete(shiftDate(date,1),end)) return;
    occupiedThrough = end; cases++;
    const next = dates[index+1];
    if (next && next <= end) { events++; if (examples.length < 3) examples.push(`${date} → ${next}`); }
  });
  return historicalRate(events,cases,examples);
}
function crossRepeats(available: LaPrimeraDraw[], bySlot: Map<string,LaPrimeraDraw>, sourceSession: LaPrimeraSession, number?: number) {
  let cases = 0, events = 0; const examples: string[] = [];
  for (const source of available) {
    if (source.session !== sourceSession || (number !== undefined && source.number !== number)) continue;
    const target = sourceSession === "dia" ? { date: source.date, session: "noche" as const } : { date: shiftDate(source.date,1), session: "dia" as const };
    const outcome = bySlot.get(identity(target)); if (!outcome) continue;
    cases++;
    if (source.number === outcome.number) { events++; if (examples.length < 3) examples.push(`${source.date} ${sourceSession} → ${outcome.date} ${outcome.session}`); }
  }
  return historicalRate(events,cases,examples);
}

/** Whole-archive conditional frequencies; no historical portfolios or bets are generated. */
export function buildQuinielonHistoryAdvisor(results: LaPrimeraDraw[], target: {date:string;session:LaPrimeraSession}, asOf = new Date(assignmentDeadline(target))) {
  const cutoff = Math.min(asOf.getTime(),assignmentDeadline(target));
  const available = results.filter(row => row.verification !== "provisional" && assignmentDeadline(row) < cutoff).sort((a,b) => assignmentDeadline(a)-assignmentDeadline(b));
  if (!Number.isFinite(cutoff) || available.some(row => !Number.isInteger(row.number) || row.number < 0 || row.number > 99 || !/^\d{4}-\d{2}-\d{2}$/.test(row.date) || !Number.isFinite(Date.parse(`${row.date}T00:00:00Z`)) || new Date(`${row.date}T00:00:00Z`).toISOString().slice(0,10) !== row.date || !["dia","noche"].includes(row.session))) throw new Error("Historial de condiciones inválido.");
  const bySlot = new Map(available.map(row => [identity(row),row]));
  if (bySlot.size !== available.length) throw new Error("Resultados duplicados por fecha y tanda.");
  const rows = available.filter(row => row.session === target.session), coverage = calendarCoverage(rows);
  const lastDates: (string|null)[] = Array(100).fill(null), lastIndex: number[] = Array(100).fill(-1), appearances = Array<number>(100).fill(0);
  const base = Array.from({length:100},() => new Map<GapBand,Tally>()), joint = Array.from({length:100},() => new Map<string,Tally>());
  const observations: {date:string;number:number;state:ColdState}[] = [];
  rows.forEach((draw,index) => {
    const cuts = thresholds(draw.date), predecessor = bySlot.get(identity(previousSlot(draw)));
    let winnerBand: GapBand = "unknown";
    for (let number = 0; number < 100; number++) {
      const band = bandBefore(lastDates[number],cuts,coverage);
      if (number === draw.number) winnerBand = band;
      const cell = base[number].get(band) ?? tally(); cell.cases++; cell.events += Number(number === draw.number); base[number].set(band,cell);
      if (predecessor) {
        const key = `${band}:${predecessor.number === number}`;
        const cell = joint[number].get(key) ?? tally(); cell.cases++; cell.events += Number(number === draw.number); joint[number].set(key,cell);
      }
    }
    observations.push({ date: draw.date, number: draw.number, state: coverage.complete(cuts.six,cuts.previous) ? coldState(winnerBand) : "unknown" });
    lastDates[draw.number] = draw.date; lastIndex[draw.number] = index; appearances[draw.number]++;
  });
  const predecessorSlot = previousSlot(target), predecessor = bySlot.get(identity(predecessorSlot)) ?? null, cuts = thresholds(target.date);
  const raw = Array.from({length:100},(_,number) => {
    const band = bandBefore(lastDates[number],cuts,coverage), samePreviousNumber = predecessor ? predecessor.number === number : null;
    const cell = (predecessor ? joint[number].get(`${band}:${samePreviousNumber}`) : base[number].get(band)) ?? tally();
    const condition = historicalRate(cell.events,cell.cases), frequency = rows.length ? appearances[number]/rows.length : 0;
    // Shrink a sparse condition toward that number's whole-history frequency; not a calibrated forecast.
    const rankingIndex = (cell.events+QUINIELON_HISTORY_POLICY.smoothingCases*frequency)/(cell.cases+QUINIELON_HISTORY_POLICY.smoothingCases);
    const eligible = band !== "unknown" && cell.cases >= QUINIELON_HISTORY_POLICY.minimumConditionCases;
    const signal = band === "unknown" ? "discard" : !eligible ? "limited" : condition.interval!.upper < 1/QUINIELON_HISTORY_POLICY.payout ? "discard" : "observe";
    const reason = band === "unknown" ? "Ausencia no comprobable por inicio o huecos del archivo" : !eligible ? "Pocos casos de esta condición" : signal === "discard" ? "El límite histórico superior no alcanza 1/80" : "Condición con muestra; falta validación futura";
    return { number, appearances: appearances[number], frequency, absence: lastIndex[number] < 0 ? rows.length : rows.length-lastIndex[number]-1, lastDate:lastDates[number], band, state:coldState(band), samePreviousNumber, condition, rankingIndex, eligible, signal, reason };
  });
  const sorted = [...raw].sort((a,b) => Number(b.eligible && b.signal!=="discard")-Number(a.eligible && a.signal!=="discard") || Number(b.band!=="unknown")-Number(a.band!=="unknown") || b.rankingIndex-a.rankingIndex || b.condition.cases-a.condition.cases || a.number-b.number);
  const selected = rows.length >= QUINIELON_HISTORY_POLICY.minimumDraws ? sorted.slice(0,10) : [];
  const prospects = selected.map((row,index) => ({ ...row, score: Number((100*(raw.filter(other => other.rankingIndex < row.rankingIndex).length+(raw.filter(other => other.rankingIndex === row.rankingIndex).length-1)/2)/99).toFixed(4)), rank:index+1,
    repeats: { nextDay: recurrentWindows(rows,row.number,"day",coverage), week: recurrentWindows(rows,row.number,"week",coverage), month: recurrentWindows(rows,row.number,"month",coverage), dayToNight: crossRepeats(available,bySlot,"dia",row.number), nightToDay: crossRepeats(available,bySlot,"noche",row.number) } }));
  const stateCounts = (list: typeof observations) => {
    const counts = { active:0,cold:0,ice:0,frozen:0,unknown:0 };
    list.forEach(row => counts[row.state]++);
    return { counts, total:list.length, cold:historicalRate(counts.cold+counts.ice+counts.frozen,list.length-counts.unknown) };
  };
  const coldHistory = stateCounts(observations), lastSeven = observations.slice(-7), coldRecent = stateCounts(lastSeven);
  const recentComplete = lastSeven.length === 7 && coverage.complete(lastSeven[0].date,lastSeven[6].date) && !coldRecent.counts.unknown;
  const coldStress = Boolean(recentComplete && coldRecent.cold.interval && coldHistory.cold.interval && coldRecent.cold.interval.lower > coldHistory.cold.interval.upper);
  const eligibleCount = prospects.filter(row => row.eligible && row.signal!=="discard").length;
  const contextComplete = coverage.complete(shiftDate(target.date,-7),shiftDate(target.date,-1));
  const rules = [
    { code:"recent-coverage", triggered:!contextComplete, action:"wait", detail:contextComplete ? "Las siete fechas anteriores del contexto están completas" : "Falta parte del contexto de siete fechas anteriores; no se inventan ausencias ni repeticiones" },
    { code:"previous-result", triggered:!predecessor, action:"wait", detail:predecessor ? `Resultado previo conocido: ${predecessor.date} ${predecessor.session} · ${String(predecessor.number).padStart(2,"0")}` : `Esperar resultado previo de ${predecessorSlot.date} ${predecessorSlot.session}` },
    { code:"cold-regime", triggered:coldStress, action:"wait", detail:coldStress ? "Los fríos de las últimas siete tandas superan la referencia histórica con intervalos separados; pausa de precaución" : "Sin aumento concluyente de fríos en las últimas siete tandas" },
    { code:"condition-sample", triggered:eligibleCount<10, action:"wait", detail:`${eligibleCount}/10 prospectos tienen al menos ${QUINIELON_HISTORY_POLICY.minimumConditionCases} casos de su condición` },
    { code:"out-of-sample", triggered:true, action:"observe", detail:"Las condiciones son exploratorias: falta validación prospectiva independiente para recomendar apostar" }
  ];
  const wait = rules.some(rule => rule.triggered && rule.action === "wait");
  return { version:QUINIELON_HISTORY_VERSION, target, targetTime:assignmentDeadline(target), status:rows.length>=20 ? "ready" as const : "insufficient-data" as const, policy:QUINIELON_HISTORY_POLICY,
    historyDraws:rows.length, confirmedDraws:rows.filter(row=>row.verification==="confirmed").length, legacyDraws:rows.filter(row=>!row.verification).length,
    sourceFrom:rows[0]?.date??null, sourceThrough:rows.at(-1)?.date??null, missingDays:coverage.missingDays, contextComplete, calibratedProbability:null,
    predecessor, predecessorSlot, rows:prospects, population:raw.map(row=>({number:row.number,band:row.band,state:row.state,signal:row.signal,reason:row.reason})), excluded:raw.filter(row=>row.signal==="discard").map(row=>({number:row.number,reason:row.reason,band:row.band})),
    cold:{history:coldHistory,lastSeven:coldRecent,stress:coldStress,recentComplete}, sameDayRepeats:crossRepeats(available,bySlot,"dia"), overnightRepeats:crossRepeats(available,bySlot,"noche"),
    decision:{ action:wait ? "wait" as const : "observe" as const, rules, equalStakeBreakEven:10/QUINIELON_HISTORY_POLICY.payout, winningProbability:null, validation:"not-validated" as const } };
}
export type QuinielonHistoryAdvisor = ReturnType<typeof buildQuinielonHistoryAdvisor>;
