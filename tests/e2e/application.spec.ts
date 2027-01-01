import { test as base, expect, type APIRequestContext } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { createStaticReader } from "../../lib/static-reader.ts";
import scenario from "./fixtures/scenario.json" with { type: "json" };
import { artifactsDirectory, fixtureClock, fixtureUrl } from "./support/safety.ts";

const staticMode = process.env.E2E_STATIC === "1";
const staticSource = "https://raw.githubusercontent.com/LuisManon/AnalisisDiario/main/data/";
async function contractGet(request: APIRequestContext, url: string) {
  if (!staticMode) return request.get(url);
  const read = createStaticReader(`${fixtureUrl}/data/`, async input => {
    const response = await request.get(String(input));
    return new Response(await response.text(), { status: response.status() });
  }, () => new Date(fixtureClock));
  const response = await read(url);
  return { status: () => response.status, ok: () => response.ok, json: () => response.json(), text: () => response.text() };
}
const test = base.extend<{ audit: void }>({
  audit: [async ({ page, context }, use) => {
    const violations: string[] = [], errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.clock.install({ time: new Date(fixtureClock) });
    await context.route("**/*", async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.protocol === "blob:") { await route.continue(); return; }
      if (staticMode && request.url().startsWith(staticSource) && request.method() === "GET") {
        const result = await route.fetch({ url: `${fixtureUrl}/data/${url.pathname.slice(new URL(staticSource).pathname.length)}` });
        await route.fulfill({ response: result }); return;
      }
      if (url.origin !== fixtureUrl || !["GET", "HEAD"].includes(request.method())) {
        violations.push(`${request.method()} ${url.origin}${url.pathname}`); await route.abort(); return;
      }
      await route.continue();
    });
    await use();
    expect(violations, "browser attempted external traffic or a write").toEqual([]);
    expect(errors, "unhandled browser errors").toEqual([]);
  }, { auto: true }]
});

test("initial payload records actual browser requests and script sizes", async ({ page }, info) => {
  const requests: string[] = [], scripts: Array<{ path: string; bytes: number; gzipBytes: number }> = [];
  const pending: Promise<void>[] = [];
  page.on("request", request => requests.push(request.url()));
  page.on("response", response => {
    if (response.request().resourceType() !== "script") return;
    pending.push(response.body().then(body => { scripts.push({ path: new URL(response.url()).pathname, bytes: body.length, gzipBytes: gzipSync(body).length }); }));
  });
  await page.goto("/");
  await expect(page.getByRole("tablist", { name: "Áreas de análisis" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await Promise.all(pending);
  const report = { mode: staticMode ? "static" : "server", project: info.project.name, browserRequests: requests.length,
    apiRequests: requests.filter(value => new URL(value).pathname.startsWith("/api/")),
    dataRequests: requests.filter(value => value.startsWith(staticSource)).map(value => new URL(value).pathname),
    scriptBytes: scripts.reduce((sum,row) => sum + row.bytes, 0), gzipScriptBytes: scripts.reduce((sum,row) => sum + row.gzipBytes, 0), scripts };
  const file = path.join(artifactsDirectory(process.cwd(), process.env.E2E_ARTIFACTS_DIR), `initial-load-${info.project.name}.json`);
  await fs.writeFile(file, JSON.stringify(report, null, 2)+"\n");
  await info.attach("initial-load", { path: file, contentType: "application/json" });
  if (staticMode) expect(report.apiRequests).toEqual([]);
});
test("fixture API contracts are available before interaction", async ({ request }) => {
  expect((await request.get("/api/super-kino-neighbor/portfolio")).status()).toBe(404);
  if (staticMode) { expect((await request.get("/api/results")).status()).toBe(404); return; }
  for (const endpoint of ["/api/portfolio", "/api/quinielon/distributor?session=auto"]) {
    const response = await request.get(endpoint); expect(response.status(), endpoint + " " + await response.text()).toBe(200);
  }
});
const products = ["Super Kino TV", "El Quinielón 2.0", "Loto Más"];

test("three products retain accessible workspace navigation at desktop and mobile sizes", async ({ page }, info) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Super Kino TV ±1", exact: true })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Secciones de analisis" }).getByRole("button")).toHaveCount(3);
  for (const product of products) {
    await page.getByRole("button", { name: product, exact: true }).click();
    const tabs = page.getByRole("tablist", { name: "Áreas de análisis" });
    await expect(tabs).toBeVisible();
    for (const name of ["Resultados", "Analizar", product === "El Quinielón 2.0" ? "Reparto" : "Jugadas", "Historial"]) {
      const tab = tabs.getByRole("tab", { name, exact: true }); await tab.click();
      await expect(tab).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("tabpanel")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `${product}/${name} horizontal document overflow`).toBe(true);
    }
    await info.attach(product, { body: await page.screenshot(), contentType: "image/png" });
  }
});

test("workspace keyboard navigation changes selection and focus", async ({ page }) => {
  await page.goto("/");
  const tabs = page.getByRole("tablist", { name: "Áreas de análisis" });
  const first = tabs.getByRole("tab", { name: "Resultados", exact: true }); await first.focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Analizar", exact: true })).toBeFocused();
  await expect(tabs.getByRole("tab", { name: "Analizar", exact: true })).toHaveAttribute("aria-selected", "true");
});

test("saved Kino portfolio downloads its original TXT plays", async ({ page }) => {
  await page.goto("/");
  for (const [product, folder] of [["Super Kino TV", "super-kino-portfolios"]] as const) {
    await page.getByRole("button", { name: product, exact: true }).click();
    await page.getByRole("tab", { name: "Jugadas", exact: true }).click();
    const button = page.getByRole("button", { name: /Descargar cartera/ }); await expect(button).toBeEnabled();
    const downloadEvent = page.waitForEvent("download"); await button.click(); const download = await downloadEvent;
    expect(download.suggestedFilename()).toContain("2026-11-25"); expect(download.suggestedFilename()).toMatch(/\.txt$/);
    const text = await fs.readFile((await download.path())!, "utf8");
    const snapshot = scenario.files[`data/${folder}/2026-11-25.json`];
    expect(text).toContain("2026-11-25");
    for (const number of snapshot.plays[0].numbers) expect(text).toContain(String(number).padStart(2, "0"));
    expect(text.split("\n").length).toBeGreaterThanOrEqual(snapshot.plays.length);
  }
});

test("Loto saved portfolio exports PDF and history exports JSON", async ({ page }) => {
  await page.goto("/"); await page.getByRole("button", { name: "Loto Más", exact: true }).click();
  await page.getByRole("tab", { name: "Jugadas", exact: true }).click();
  const pdf = page.getByRole("button", { name: /Descargar PDF/ }); await expect(pdf).toBeEnabled();
  const event = page.waitForEvent("download"); await pdf.click(); const download = await event;
  const raw = await fs.readFile((await download.path())!); expect(raw.subarray(0, 4).toString()).toBe("%PDF"); expect(download.suggestedFilename()).toContain("2026-11-25");
  await page.getByRole("tab", { name: "Analizar", exact: true }).click();
  const historyEvent = page.waitForEvent("download"); await page.getByRole("button", { name: /Descargar JSON/ }).click();
  const history = await historyEvent; const data = JSON.parse(await fs.readFile((await history.path())!, "utf8"));
  expect(data).toEqual(scenario.files["data/results.json"]);
});

test("saved Quinielon allocation is read without creating another assignment", async ({ page }) => {
  await page.goto("/"); await page.getByRole("button", { name: "El Quinielón 2.0", exact: true }).click();
  await page.getByRole("tab", { name: "Reparto", exact: true }).click();
  const section = page.getByRole("region", { name: "Asignador de números por tanda" });
  await expect(section.getByRole("heading", { name: "Cuatro inversionistas" })).toBeVisible();
  await expect(section.getByRole("button", { name: "Compartir · Copiar WhatsApp" })).toBeEnabled();
  await expect(section).toContainText("25-11-2026");
});

test("a source-read error is visible and the retry restores the dashboard", async ({ page }) => {
  const source = staticMode ? `${staticSource}super-kino-results.json` : "**/api/results?product=kino";
  await page.route(source, route => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "fixture read unavailable" }) }));
  await page.goto("/"); await expect(page.getByRole("button", { name: "Reintentar", exact: true })).toBeVisible();
  await page.unroute(source); await page.getByRole("button", { name: "Reintentar", exact: true }).click();
  await expect(page.getByRole("tablist", { name: "Áreas de análisis" })).toBeVisible();
});

test("real APIs retain frozen awards and refuse writes even with a supplied token", async ({ request }) => {
  if (staticMode) {
    expect((await request.post("/api/portfolio")).status()).toBe(405);
    const saved = await request.get("/data/super-kino-portfolios/2026-11-24.json");
    expect((await saved.json()).prizeSummary).toEqual(scenario.files["data/super-kino-portfolios/2026-11-24.json"].prizeSummary); return;
  }
  const response = await contractGet(request, "/api/super-kino/portfolio?date=2026-11-24"); expect(response.ok()).toBe(true);
  expect((await response.json()).current.prizeSummary).toEqual(scenario.files["data/super-kino-portfolios/2026-11-24.json"].prizeSummary);
  for (const endpoint of ["/api/update", "/api/la-primera/update", "/api/super-kino/update", "/api/portfolio", "/api/super-kino/portfolio", "/api/quinielon/distributor", "/api/automation/publish"]) {
    const rejected = await request.post(endpoint, { headers: { Authorization: "Bearer fixture-worker-token-with-32-characters" }, data: { action: "refresh" } }); expect(rejected.status()).toBe(405);
  }
});

test("Loto results calendar navigates past weeks and returns to today without rebuilding portfolios", async ({ page, request }, info) => {
  if (!staticMode) {
  const bad = await contractGet(request, "/api/portfolio?week=2026-11-25"); expect(bad.status()).toBe(400);
  const invalid = await contractGet(request, "/api/portfolio?week=2026-02-30"); expect(invalid.status()).toBe(400);
  }
  await page.goto("/"); await page.getByRole("button", { name: "Loto Más", exact: true }).click();
  await page.getByRole("tab", { name: "Resultados", exact: true }).click();
  const calendar = page.getByRole("region", { name: "Calendario de resultados de Loto Más" });
  await expect(calendar).toContainText("25-11-2026");
  await calendar.getByRole("button", { name: "Semana anterior", exact: true }).click();
  await expect(calendar).toContainText("21-11-2026");
  await expect(calendar).toContainText("Evaluación sin premio congelado");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  await info.attach("loto-week-history", { body: await page.screenshot(), contentType: "image/png" });
  await calendar.getByRole("button", { name: "Semana anterior", exact: true }).click();
  await expect(calendar).toContainText("14-11-2026"); await expect(calendar).toContainText("Sin cartera guardada");
  await calendar.getByRole("button", { name: "Semana actual", exact: true }).click();
  await expect(calendar).toContainText("25-11-2026"); await expect(calendar.getByRole("button", { name: "Semana siguiente", exact: true })).toBeDisabled();
});
test("Quinielon decision exposes exploratory evidence without claiming a winning signal", async ({ page }, info) => {
  await page.goto("/"); await page.getByRole("button", { name: "El Quinielón 2.0", exact: true }).click();
  await page.getByRole("tab", { name: "Reparto", exact: true }).click();
  const panel = page.getByRole("region", { name: "Evaluación para jugar Quinielón" });
  await expect(panel).toContainText("Si ocurre esto, hacemos esto");
  await panel.getByText("Auditoría económica de todos los repartos guardados", { exact: true }).click();
  await panel.getByRole("button", { name: "Analizar Día y Noche" }).click();
  await expect(panel).toContainText("Probabilidad futura calibrada: no disponible");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  await info.attach("quinielon-selective-evidence", { body: await page.screenshot(), contentType: "image/png" });
});

test("Reparto adviser presents exactly ten prospects for each session with transparent factors", async ({ page, request }, info) => {
  expect((await contractGet(request, "/api/quinielon/decision?view=unknown")).status()).toBe(400);
  const response = await contractGet(request, "/api/quinielon/decision?view=prospects"); expect(response.status()).toBe(200);
  const payload = await response.json(); expect(payload.prospects.map((item: { target: { session: string } }) => item.target.session)).toEqual(["dia","noche"]);
  await page.goto("/"); await page.getByRole("button", { name: "El Quinielón 2.0", exact: true }).click();
  await page.getByRole("tab", { name: "Reparto", exact: true }).click();
  const adviser = page.getByRole("region", { name: "Evaluación para jugar Quinielón" });
  await expect(adviser.getByRole("heading", { name: "Asesor de juego", exact: true })).toBeVisible();
  for (const session of ["Día","Noche"]) {
    const prospects = adviser.getByRole("region", { name: `Prospectos ${session}`, exact: true });
    await expect(prospects.getByRole("listitem")).toHaveCount(10);
    await expect(prospects).toContainText("Frecuencia"); await expect(prospects).toContainText("Ausencia");
    const boxes = await prospects.getByRole("listitem").evaluateAll(rows => rows.map(row => row.getBoundingClientRect().top));
    expect(Math.max(...boxes)-Math.min(...boxes)).toBeLessThan(2);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  await info.attach("quinielon-top10", { body: await page.screenshot(), contentType: "image/png" });
});
test("Quinielon weekly navigation matches Kino colors and retains previous/next week behavior", async ({ page }, info) => {
  await page.goto("/");
  const kinoButton = page.locator(".kinoWeekNavigation button").first();
  const kinoStyle = await kinoButton.evaluate(button => { const s = getComputedStyle(button); return { color: s.color, background: s.backgroundColor, border: s.borderColor, radius: s.borderRadius }; });
  await page.getByRole("button", { name: "El Quinielón 2.0", exact: true }).click();
  await page.getByRole("tab", { name: "Resultados", exact: true }).click();
  const nav = page.getByRole("navigation", { name: "Historial del calendario de sorteos", exact: true });
  const previous = nav.getByRole("button", { name: "Semana anterior", exact: true });
  expect(await previous.evaluate(button => { const s = getComputedStyle(button); return { color: s.color, background: s.backgroundColor, border: s.borderColor, radius: s.borderRadius }; })).toEqual(kinoStyle);
  await expect(nav.getByRole("button", { name: "Semana siguiente", exact: true })).toBeDisabled();
  await previous.click(); await expect(nav).toContainText("Semana histórica");
  await nav.getByRole("button", { name: "Semana siguiente", exact: true }).click(); await expect(nav).toContainText("Semana actual");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  await info.attach("quinielon-calendar-neutral", { body: await page.screenshot(), contentType: "image/png" });
});

test("future V14 saved fixture exposes ranked ranges and 200 original plays without creating a portfolio", async ({ page, request }, info) => {
  const response = await contractGet(request, "/api/super-kino/portfolio?date=2026-12-08"); expect(response.status()).toBe(200);
  const snapshot = (await response.json()).current;
  expect(snapshot.algorithm).toBe("kino-v14"); expect(snapshot.plays).toHaveLength(200); expect(snapshot.rankingModel.ranking).toHaveLength(84);
  // Component integration: the server clock remains November for the legacy suite.
  // Supply the real saved future fixture as the current view, without a product test mode.
  if (staticMode) await page.clock.setFixedTime(new Date("2026-12-09T01:00:00.000Z"));
  else await page.route("**/api/super-kino/portfolio?view=compact", route => route.fulfill({ contentType: "application/json", body: JSON.stringify({ current: snapshot, latest: null, snapshots: [], waitingForResult: false }) }));
  await page.goto("/"); await page.getByRole("tab", { name: "Jugadas", exact: true }).click();
  const summary = page.getByRole("region", { name: "Ranking guardado de Kino V14", exact: true });
  await expect(summary).toBeVisible(); await expect(summary.getByRole("listitem")).toHaveCount(10); await expect(summary).toContainText("200 combinaciones diferentes");
  await summary.getByRole("heading", { name: "Los 10 números con mayor puntuación" }).scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  const downloadEvent = page.waitForEvent("download"); await page.getByRole("button", { name: /Descargar cartera/ }).click();
  const downloaded = await downloadEvent, text = await fs.readFile((await downloaded.path())!, "utf8");
  expect(text).toContain("V14 ranking dinámico"); expect(text).toContain(snapshot.rankingModel.seed);
  expect(text).toContain(snapshot.plays[0].numbers.map((number: number) => String(number).padStart(2,"0")).join(" "));
  await summary.scrollIntoViewIfNeeded();
  await info.attach("kino-v14-ranking", { body: await page.screenshot(), contentType: "image/png" });
});

test("history adviser shows conditional counts, repeat windows and cold rules in compact selectable rows", async ({ page, request }, info) => {
  const payload = await (await contractGet(request, "/api/quinielon/decision?view=prospects")).json();
  for (const item of payload.prospects) {
    expect(item.version).toBe("full-history-conditions-v2"); expect(item.policy.frequencyWindow).toBe("full-history");
    expect(item.historyDraws).toBe(item.confirmedDraws+item.legacyDraws); expect(item.calibratedProbability).toBeNull();
    expect(["wait","observe"]).toContain(item.decision.action);
  }
  await page.goto("/"); await page.getByRole("button", { name: "El Quinielón 2.0", exact: true }).click(); await page.getByRole("tab", { name: "Reparto", exact: true }).click();
  const panel = page.getByRole("region", { name: "Evaluación para jugar Quinielón" });
  await expect(panel).toContainText("historial completo");
  const night = panel.getByRole("region", { name: "Prospectos Noche", exact: true });
  await night.getByRole("button").first().click();
  const detail = panel.getByRole("region", { name: "Detalle histórico del número seleccionado", exact: true });
  await expect(detail).toContainText("Día → Noche"); await expect(detail).toContainText("7 días"); await expect(detail).toContainText("1 mes");
  await expect(detail).toContainText("Veces/casos"); await expect(detail).toContainText("Intervalo 95%");
  await expect(panel.getByRole("region", { name: "Reglas para la próxima tanda" })).toContainText("falta validación prospectiva");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth+1)).toBe(true);
  await night.scrollIntoViewIfNeeded(); await info.attach("quinielon-compact-history", { body: await page.screenshot(), contentType: "image/png" });
});

test("unvisited areas make no requests and hidden Reparto stops polling without losing selection", async ({ page }) => {
  const reads: string[] = [];
  page.on("request", request => reads.push(request.url()));
  await page.goto("/");
  await page.getByRole("button", { name: "El Quinielón 2.0", exact: true }).click();
  await expect(page.getByRole("tablist", { name: "Áreas de análisis" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("region", { name: "Evaluación para jugar Quinielón" })).toHaveCount(0);
  expect(reads.some(url => url.includes("view=prospects") || url.endsWith("/quinielon-assignments/2026-11-25-noche.json") || url.includes("distributor?session"))).toBe(false);
  await page.getByRole("tab", { name: "Reparto", exact: true }).click();
  const panel = page.getByRole("region", { name: "Evaluación para jugar Quinielón" });
  const number = panel.getByRole("button", { name: /Analizar el .* de Noche/ }).first();
  await number.click();
  await expect(number).toHaveAttribute("aria-pressed", "true");
  await page.waitForLoadState("networkidle");
  const count = reads.length;
  await page.getByRole("tab", { name: "Historial", exact: true }).click();
  await page.clock.runFor(65_000);
  await page.waitForLoadState("networkidle");
  expect(reads.length).toBe(count);
  await page.getByRole("tab", { name: "Reparto", exact: true }).click();
  await expect(number).toHaveAttribute("aria-pressed", "true");
});

test("V15 displays and downloads all saved B2 tickets without a ranking", async ({page,request})=>{
  const response=await contractGet(request,"/api/super-kino/portfolio?date=2026-12-26");
  expect(response.status()).toBe(200);
  const snapshot=(await response.json()).current;
  expect(snapshot.algorithm).toBe("kino-v15");
  expect(snapshot.plays).toHaveLength(200);
  if(staticMode) await page.clock.setFixedTime(new Date("2026-12-27T01:00:00Z"));
  else await page.route("**/api/super-kino/portfolio?view=compact",route=>route.fulfill({json:{current:snapshot,latest:null,snapshots:[],waitingForResult:false}}));
  await page.goto("/");
  await page.getByRole("tab",{name:"Jugadas",exact:true}).click();
  await expect(page.getByText(/V15 distribuye los 84 números/)).toBeVisible();
  await expect(page.getByRole("region",{name:"Ranking guardado de Kino V14"})).toHaveCount(0);
  const event=page.waitForEvent("download");
  await page.getByRole("button",{name:/Descargar cartera/}).click();
  const text=await fs.readFile((await (await event).path())!,"utf8");
  expect(text.split("[V15 B2]")).toHaveLength(201);
  for(const play of snapshot.plays) expect(text).toContain(play.numbers.map((n:number)=>String(n).padStart(2,"0")).join(" "));
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
});

test("Dominican night mode switches while open and restores daytime after sleep",async({page},info)=>{
  await page.clock.setFixedTime(new Date("2026-12-24T22:59:59Z"));
  await page.goto("/");
  const root=page.locator("html");
  await expect(root).toHaveAttribute("data-theme","day");
  await expect(page.getByText(/Hoy no hay sorteo de Super Kino TV/)).toBeVisible();
  await page.clock.setFixedTime(new Date("2026-12-24T23:00:00Z"));
  await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
  await expect(root).toHaveAttribute("data-theme","night");
  await expect(page.locator(".appShell")).toHaveCSS("background-color","rgb(12, 20, 35)");
  await info.attach("night-kino",{body:await page.screenshot(),contentType:"image/png"});
  await page.getByRole("tab",{name:"Resultados",exact:true}).click();
  const cancelled = page.locator(".kinoWeekStatus").filter({hasText:"Sorteo no realizado"});
  await expect(cancelled).toHaveCount(2);
  await info.attach("kino-cancelled", {body:await cancelled.first().locator("..").screenshot(), contentType:"image/png"});
  await page.getByRole("button",{name:"El Quinielón 2.0",exact:true}).click();
  await page.getByRole("tab",{name:"Resultados",exact:true}).click();
  const night = page.locator(".weeklyTanda").filter({hasText:"Sorteo no realizado"});
  await expect(night).toHaveCount(1);
  await expect(night).toContainText("Noche");
  await info.attach("quinielon-cancelled",{body:await night.screenshot(),contentType:"image/png"});
  await page.clock.setFixedTime(new Date("2026-12-25T11:00:00Z"));
  await page.evaluate(()=>window.dispatchEvent(new Event("pageshow")));
  await expect(root).toHaveAttribute("data-theme","day");
});

test("delayed calendar notices are distinct from confirmed cancellations and pending draws",async({page},info)=>{
  await page.clock.setFixedTime(new Date("2027-01-01T17:10:00Z"));
  await page.route(staticMode ? staticSource+"public-portfolios/draw-absences.json" : "**/api/results?view=absences",
    route=>route.fulfill({json:{"kino-2026-12-31":"archives","quinielon-2026-12-31-noche":"official","loto-2026-12-30":"official"}}));
  await page.goto("/");
  for (const [i,selector] of [".kinoWeekStatus",".weeklyTanda",".lotoPortfolioCalendarStatus"].entries()) {
    await page.getByRole("button",{name:products[i],exact:true}).click();
    await page.getByRole("tab",{name:"Resultados",exact:true}).click();
    const notice=page.locator(selector).filter({hasText:"Sin publicación al cierre"});
    await expect(notice).toHaveCount(1);
    await expect(notice).toContainText("Sorteo no realizado");
    await info.attach("absence-"+i,{body:await notice.screenshot(),contentType:"image/png"});
  }
});
