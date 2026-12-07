import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLotoPortfolioView } from "../lib/loto-portfolio-view.ts";
import { referenceLotoPortfolioView } from "./helpers/loto-view-reference.ts";
import { lotoFixture, lotoDraw } from "./helpers/loto-fixture.ts";
import { freezeLotoPrizeRecords } from "../lib/loto-snapshot.ts";
test("linear previous-draw selection preserves legacy, frozen, correction and tie precedence", () => {
  const p = lotoFixture(), frozen = freezeLotoPrizeRecords([p],[lotoDraw],new Date("2026-11-26T15:00:00Z"))[0];
  const corrected = {...lotoDraw,numbers:[35,36,37,38,39,40]};
  for (const saved of [[],[p],[frozen]]) for (const results of [[],[lotoDraw],[corrected],[corrected,lotoDraw],[lotoDraw,corrected]]) for (const target of ["2026-11-25","2026-11-28"]) {
    const before = JSON.stringify({saved,results});
    assert.deepEqual(buildLotoPortfolioView(saved,results,target,"2026-11-26"),referenceLotoPortfolioView(saved,results,target,"2026-11-26"));
    assert.equal(JSON.stringify({saved,results}),before);
  }
});
