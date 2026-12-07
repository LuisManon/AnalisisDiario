import { buildKinoSnapshot, type KinoDraw } from "../../lib/super-kino.ts";
/** Wholly synthetic history; no operational archive is loaded or copied. */
export function kinoV14History(count = 60): KinoDraw[] {
  return Array.from({ length: count }, (_,index) => ({ date: new Date(Date.UTC(2026,8,15+index)).toISOString().slice(0,10), source: "https://example.test/synthetic-kino",
    numbers: Array.from({ length: 20 }, (_,position) => (index * 7 + position * 3) % 84 + 1).sort((a,b) => a-b) }));
}
export function kinoV14Fixture() { return buildKinoSnapshot(kinoV14History(), "2026-12-08", new Date("2026-12-07T18:00:00.000Z")); }
