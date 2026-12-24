import { z } from "zod";
import { createReadCache } from "./read-cache.ts";
import { kinoResultsSchema, kinoSnapshotSchema } from "./super-kino.ts";
import { lotoResultsSchema, quinielonResultsSchema } from "./validation.ts";
import { lotoPortfolioDisplayDate } from "./loto-portfolio-date.ts";
import { dominicanClock, drawSlots } from "./draw-schedule.ts";
import { isKinoNoDraw, kinoClock, kinoDrawMinutes, kinoExpectedDate, kinoTargetDate, shiftKinoDate } from "./super-kino-clock.ts";
import { investorWinnerStartDate, selectedAssignmentSlot, resolveInvestorWinner, shiftDate, validateAssignment, type Assignment, type AssignmentSessionChoice } from "./quinielon-distributor.ts";
import { kinoPublicIndexSchema } from "./public-portfolio-schema.ts";

/** Browser-only, credential-free projection of published records. Never generates records. */
export function createStaticReader(base: string, request: typeof fetch = fetch, now = () => new Date()) {
  const source = new URL(base);
  if (source.username || source.password || source.search || source.hash || !["https:", "http:"].includes(source.protocol)) throw new Error("Origen público inválido.");
  if (!source.pathname.endsWith("/")) source.pathname += "/";
  const cache = createReadCache<string | null>(60_000, 512, () => now().getTime());
  type ResultsDocument = { results: ReturnType<typeof kinoResultsSchema.parse> | ReturnType<typeof quinielonResultsSchema.parse> | ReturnType<typeof lotoResultsSchema.parse>; version: string };
  const documents = new Map<string, { text: string; value: Promise<ResultsDocument> }>();
  async function raw(file: string, optional = false) {
    const text = await cache.read(file, async () => {
      const response = await request(new URL(file, source), { cache: "no-cache", credentials: "omit" });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error("No se pudieron consultar los datos publicados.");
      return response.text();
    });
    if (text === null && !optional) throw new Error(`Falta el archivo publicado ${file}.`);
    return text;
  }
  async function json(file: string, optional = false): Promise<unknown> {
    const text = await raw(file, optional);
    return text === null ? null : JSON.parse(text);
  }
  const results = async (product: string) => {
    const file = product === "kino" ? "super-kino-results.json" : product === "quinielon" ? "la-primera-results.json" : "results.json";
    const text = (await raw(file))!;
    const previous = documents.get(file);
    if (previous?.text === text) return previous.value;
    const value = (async () => {
      const rows = product === "kino" ? kinoResultsSchema.parse(JSON.parse(text)) : product === "quinielon" ? quinielonResultsSchema.parse(JSON.parse(text)) : lotoResultsSchema.parse(JSON.parse(text));
      rows.sort((a,b) => b.date.localeCompare(a.date) || ("session" in a && "session" in b ? a.session.localeCompare(b.session) : 0));
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return { results: rows, version: Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,"0")).join("") };
    })();
    documents.set(file, { text, value });
    value.catch(() => { if (documents.get(file)?.value === value) { documents.delete(file); cache.clear(); } });
    return value;
  };
  const quinielonResults = async () => quinielonResultsSchema.parse((await results("quinielon")).results);
  async function snapshot(date: string) {
    const value = await json(`super-kino-portfolios/${date}.json`, true);
    if (value === null) return null;
    const parsed = kinoSnapshotSchema.parse(value);
    if (parsed.targetDate !== date) throw new Error("La cartera no corresponde a su fecha.");
    return parsed;
  }
  async function assignment(slot: { date: string; session: string }) {
    const value = await json(`quinielon-assignments/${slot.date}-${slot.session}.json`, true) as Assignment | null;
    if (value && (value.date !== slot.date || value.session !== slot.session)) throw new Error("Reparto guardado inválido.");
    return value;
  }
  const failure = (message: string, status = 400) => Response.json({ error: message, message }, { status });
  return async function read(input: string, init?: RequestInit): Promise<Response> {
    init?.signal?.throwIfAborted();
    if (init?.method && init.method.toUpperCase() !== "GET") return failure("El sitio estático solo permite lecturas.", 405);
    const url = new URL(input, "https://static.invalid"), params = url.searchParams, clock = now();
    const date = params.get("date"), requested = params.get("drawDate"), week = params.get("week");
    for (const value of [date, requested, week]) if (value !== null && !z.iso.date().safeParse(value).success) return failure("Fecha inválida.");
    let payload: unknown;
    if (url.pathname === "/api/results") {
      const product = params.get("product") ?? "loto";
      if (!["kino", "loto", "quinielon"].includes(product)) return failure("Producto inválido.");
      payload = await results(product);
    } else if (url.pathname === "/api/super-kino/portfolio") {
      if (date) payload = { current: await snapshot(date) };
      else {
        const index = kinoPublicIndexSchema.parse(await json("public-portfolios/kino.json"));
        const draws = kinoResultsSchema.parse((await results("kino")).results);
        const local = kinoClock(clock);
        const pendingDate = !isKinoNoDraw(local.date) && local.minutes >= kinoDrawMinutes(local.date) - 5 ? local.date : kinoExpectedDate(clock);
        const waitingForResult = !draws.some(draw => draw.date === pendingDate);
        let target = kinoTargetDate(clock);
        if (draws.some(draw => draw.date === target)) target = shiftKinoDate(target, 1);
        const [current, latest] = await Promise.all([snapshot(waitingForResult ? pendingDate : target), index.latestDate ? snapshot(index.latestDate) : null]);
        payload = { current, latest, snapshots: index.snapshots, waitingForResult, sourceVersion: index.sourceVersion, expectedDate: kinoExpectedDate(clock) };
      }
    } else if (url.pathname === "/api/portfolio") {
      if (week && new Date(`${week}T12:00:00Z`).getUTCDay() !== 1) return failure("Semana inválida: utiliza la fecha del lunes.");
      if (requested && !drawSlots("loto", requested).length) return failure("Fecha de Loto Más inválida.");
      const [{ lotoPortfolioHistorySchema }, { buildLotoPortfolioView }] = await Promise.all([import("./loto-snapshot.ts"), import("./loto-portfolio-view.ts")]);
      const [draws, stored] = await Promise.all([results("loto"), json("portfolio-history.json", true)]);
      const saved = stored === null ? [] : stored;
      lotoPortfolioHistorySchema.parse(saved);
      const rows = lotoResultsSchema.parse(draws.results), today = dominicanClock(clock).date;
      payload = buildLotoPortfolioView(saved as Parameters<typeof buildLotoPortfolioView>[0], rows, requested ?? lotoPortfolioDisplayDate(rows, clock), week ?? today, today);
    } else if (url.pathname === "/api/quinielon/distributor" || url.pathname === "/api/quinielon/decision") {
      const session = params.get("session") ?? "auto";
      if (!["auto", "dia", "noche"].includes(session)) return failure("Tanda inválida.");
      const target = selectedAssignmentSlot(session as AssignmentSessionChoice, clock);
      if (url.pathname.endsWith("distributor") && !week) {
        const saved = await assignment(target);
        if (saved && validateAssignment(saved)) throw new Error("Reparto guardado inválido.");
        if (!saved) return failure("El reparto todavía no está guardado; espera la próxima ventana automática.", 409);
        payload = saved;
      } else {
        const draws = await quinielonResults();
        if (url.pathname.endsWith("distributor")) {
          const end = shiftDate(week!, 6);
          const selected = draws.filter(draw => draw.date >= week! && draw.date <= end && draw.date >= investorWinnerStartDate);
          payload = { winners: Object.fromEntries(await Promise.all(selected.map(async draw => [`${draw.date}-${draw.session}`, resolveInvestorWinner(draw, await assignment(draw), draws)]))) };
        } else if (params.get("view") === "prospects") {
          const { buildQuinielonHistoryAdvisor } = await import("./quinielon-history-advisor.ts");
          payload = { prospects: (["dia", "noche"] as const).map(choice => buildQuinielonHistoryAdvisor(draws, selectedAssignmentSlot(choice, clock), clock)) };
        } else {
          if (params.has("view")) return failure("Vista inválida.");
          const { assessQuinielonDecision } = await import("./quinielon-decision.ts");
          const dates = [...new Set(draws.filter(draw => draw.date >= investorWinnerStartDate && draw.date < target.date).map(draw => draw.date))].sort();
          const slots = dates.flatMap(value => (["dia", "noche"] as const).map(tanda => ({ date: value, session: tanda })));
          const saved: Assignment[] = [];
          let cursor = 0;
          // Same bounded historical reads as the server; never load the full archive for the landing page.
          await Promise.all(Array.from({ length: 6 }, async () => {
            while (cursor < slots.length) { const value = await assignment(slots[cursor++]); if (value) saved.push(value); }
          }));
          payload = { ...assessQuinielonDecision(saved, draws, target), coverage: { from: dates[0] ?? null, through: dates.at(-1) ?? null, filesFound: saved.length, filesMissing: slots.length - saved.length } };
        }
      }
    } else return failure("Consulta no disponible en el sitio estático.", 404);
    init?.signal?.throwIfAborted();
    if (payload && typeof payload === "object" && "version" in payload && typeof payload.version === "string" && "results" in payload) {
      const etag = `"${payload.version}"`;
      const headers = { ETag: etag };
      if (new Headers(init?.headers).get("if-none-match")?.split(",").some(value => value.trim() === etag)) return new Response(null, { status: 304, headers });
      return Response.json(payload, { headers });
    }
    return Response.json(payload);
  };
}
