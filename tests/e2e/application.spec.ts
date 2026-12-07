import { test as base, expect } from "@playwright/test";
import fs from "node:fs/promises";
import scenario from "./fixtures/scenario.json" with { type: "json" };
import { fixtureClock, fixtureUrl } from "./support/safety.ts";

const test = base.extend<{ audit: void }>({
  audit: [async ({ page, context }, use) => {
    const violations: string[] = [], errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.clock.setFixedTime(new Date(fixtureClock));
    await context.route("**/*", async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.protocol === "blob:") { await route.continue(); return; }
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
test("fixture API contracts are available before interaction", async ({ request }) => {
  for (const endpoint of ["/api/portfolio", "/api/super-kino-neighbor/portfolio?view=compact", "/api/quinielon/distributor?session=auto"]) {
    const response = await request.get(endpoint); expect(response.status(), endpoint + " " + await response.text()).toBe(200);
  }
});
const products = ["Super Kino TV", "Super Kino TV ±1", "El Quinielón 2.0", "Loto Más"];

test("four products retain accessible workspace navigation at desktop and mobile sizes", async ({ page }, info) => {
  await page.goto("/");
  for (const product of products) {
    await page.getByRole("button", { name: product, exact: true }).click();
    const tabs = page.getByRole("tablist", { name: "Áreas de análisis" });
    await expect(tabs).toBeVisible();
    for (const name of product === "Super Kino TV ±1" ? ["Resultados", "Jugadas"] : ["Resultados", "Analizar", product === "El Quinielón 2.0" ? "Reparto" : "Jugadas", "Historial"]) {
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

test("saved Kino and neighbor portfolios download their original TXT plays", async ({ page }) => {
  await page.goto("/");
  for (const [product, folder] of [["Super Kino TV", "super-kino-portfolios"], ["Super Kino TV ±1", "super-kino-neighbor-portfolios"]] as const) {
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
  await page.route("**/api/results?product=kino", route => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "fixture read unavailable" }) }));
  await page.goto("/"); await expect(page.getByRole("button", { name: "Reintentar", exact: true })).toBeVisible();
  await page.unroute("**/api/results?product=kino"); await page.getByRole("button", { name: "Reintentar", exact: true }).click();
  await expect(page.getByRole("tablist", { name: "Áreas de análisis" })).toBeVisible();
});

test("real APIs retain frozen awards and refuse writes even with a supplied token", async ({ request }) => {
  const response = await request.get("/api/super-kino/portfolio?date=2026-11-24"); expect(response.ok()).toBe(true);
  expect((await response.json()).current.prizeSummary).toEqual(scenario.files["data/super-kino-portfolios/2026-11-24.json"].prizeSummary);
  for (const endpoint of ["/api/update", "/api/la-primera/update", "/api/super-kino/update", "/api/portfolio", "/api/super-kino/portfolio", "/api/super-kino-neighbor/portfolio", "/api/quinielon/distributor", "/api/automation/publish"]) {
    const rejected = await request.post(endpoint, { headers: { Authorization: "Bearer fixture-worker-token-with-32-characters" }, data: { action: "refresh" } }); expect(rejected.status()).toBe(405);
  }
});

test("Loto results calendar navigates past weeks and returns to today without rebuilding portfolios", async ({ page, request }, info) => {
  const bad = await request.get("/api/portfolio?week=2026-11-25"); expect(bad.status()).toBe(400);
  const invalid = await request.get("/api/portfolio?week=2026-02-30"); expect(invalid.status()).toBe(400);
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
  expect((await request.get("/api/quinielon/decision?view=unknown")).status()).toBe(400);
  const response = await request.get("/api/quinielon/decision?view=prospects"); expect(response.status()).toBe(200);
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
  const response = await request.get("/api/super-kino/portfolio?date=2026-12-08"); expect(response.status()).toBe(200);
  const snapshot = (await response.json()).current;
  expect(snapshot.algorithm).toBe("kino-v14"); expect(snapshot.plays).toHaveLength(200); expect(snapshot.rankingModel.ranking).toHaveLength(84);
  // Component integration: the server clock remains November for the legacy suite.
  // Supply the real saved future fixture as the current view, without a product test mode.
  await page.route("**/api/super-kino/portfolio?view=compact", route => route.fulfill({ contentType: "application/json", body: JSON.stringify({ current: snapshot, latest: null, snapshots: [], waitingForResult: false }) }));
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
  const payload = await (await request.get("/api/quinielon/decision?view=prospects")).json();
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
