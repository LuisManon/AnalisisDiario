const fs = require("node:fs");
const path = require("node:path");
if (!process.env.ANALISIS_E2E_FIXTURE_ROOT || fs.realpathSync(process.cwd()) !== fs.realpathSync(process.env.ANALISIS_E2E_FIXTURE_ROOT) || !fs.existsSync(path.join(process.cwd(), ".e2e-fixture"))) throw new Error("El reloj fijo solo puede cargarse en el servidor aislado E2E.");
const OriginalDate = Date;
const stamp = OriginalDate.parse("2026-11-25T17:00:00.000Z");
class FixtureDate extends OriginalDate {
  constructor(...args) { if (!args.length) super(stamp); else super(...args); }
  static parse(value) { return OriginalDate.parse(value); }
  static UTC(...args) { return OriginalDate.UTC(...args); }
  static now() { return stamp; }
}
globalThis.Date = FixtureDate;
