import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeLaPrimeraResults, parseLaBancaQuinielon } from "../lib/la-primera-result-sources.ts";
import { fetchLaPrimeraResultsForDate } from "../lib/remote-la-primera.ts";

test("official import keeps Quinielon sessions and ignores retired games from the same response", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (_input, init) => {
      assert.equal(init?.method, "POST");
      return Response.json({ data: { lotteries: { la_primera: [
        { juego_id: 83, juego_nombre: "EL QUINIELON", hora_sorteo: "12:00pm", resultado: ["07"], sorteo_numero: 10 },
        { juego_id: 83, juego_nombre: "EL QUINIELON", hora_sorteo: "07:00pm", resultado: ["76"], sorteo_numero: 11 },
        { juego_id: 37, resultado: ["1", "2", "3", "4", "5", "6"] },
        { juego_id: 5, hora_sorteo: "12:00pm", resultado: ["12", "34", "56"] }
      ] } } });
    };
    const result = await fetchLaPrimeraResultsForDate("2026-12-23", "fixture-nonce");
    assert.deepEqual(result.map(draw => ({ number: draw.number, session: draw.session, verification: draw.verification })), [
      { number: 7, session: "dia", verification: "confirmed" },
      { number: 76, session: "noche", verification: "confirmed" }
    ]);
  } finally { globalThis.fetch = originalFetch; }
});

test("La Banca Quinielón pages become clearly marked provisional results", () => {
  const html = "<p>El número ganador de Quinielón Día La Primera del 17 de octubre de 2026 fue 32.</p>";
  assert.deepEqual(parseLaBancaQuinielon(html, "2026-10-17", "dia", "https://example.test/day"), {
    date: "2026-10-17",
    session: "dia",
    number: 32,
    source: "https://example.test/day",
    verification: "provisional"
  });
});

test("La Banca parser requires the requested date and session", () => {
  const html = "El número ganador de Quinielón Noche La Primera del 17 de octubre de 2026 fue 04.";
  assert.equal(parseLaBancaQuinielon(html, "2026-10-17", "dia"), null);
  assert.equal(parseLaBancaQuinielon(html, "2026-10-18", "noche"), null);
  assert.equal(parseLaBancaQuinielon(html, "fecha-invalida", "noche"), null);
  assert.equal(parseLaBancaQuinielon(html, "2026-10-17", "noche")?.number, 4);
});

test("official La Primera result always replaces a provisional result", () => {
  const provisional = { date: "2026-10-17", session: "noche" as const, number: 4, source: "https://labanca.do/example", verification: "provisional" as const };
  const confirmed = { date: "2026-10-17", session: "noche" as const, number: 14, source: "https://laprimera.do/resultados/", verification: "confirmed" as const };

  assert.deepEqual(mergeLaPrimeraResults([provisional, confirmed]), [confirmed]);
  assert.deepEqual(mergeLaPrimeraResults([confirmed, provisional]), [confirmed]);
});
