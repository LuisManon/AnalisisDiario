import { performance } from "node:perf_hooks";
import { createHash } from "node:crypto";
import { buildLotoPortfolioView } from "../lib/loto-portfolio-view.ts";
import { referenceLotoPortfolioView } from "../tests/helpers/loto-view-reference.ts";
import { lotoFixture } from "../tests/helpers/loto-fixture.ts";
import type { DrawResult } from "../lib/types.ts";
const rows = [];
for (const size of [100,10000]) {
  const results: DrawResult[] = Array.from({length:size},(_,i) => ({date:new Date(Date.UTC(1990,0,1+i)).toISOString().slice(0,10),day:"miercoles",numbers:[1,2,3,4,5,6],plus:1}));
  const saved=[{...lotoFixture(),targetDate:results.at(-1)!.date}];
  const measure = (fn: typeof buildLotoPortfolioView) => {
    for(let i=0;i<10;i++)fn(saved,results,"2050-01-01","2026-11-25");
    const ms = Array.from({length:51},()=>{const start=performance.now();fn(saved,results,"2050-01-01","2026-11-25");return performance.now()-start;}).sort((a,b)=>a-b);
    const output=fn(saved,results,"2050-01-01","2026-11-25");return {medianMs:ms[25],p95Ms:ms[48],outputHash:createHash("sha256").update(JSON.stringify(output)).digest("hex")};
  };
  const before=measure(referenceLotoPortfolioView),after=measure(buildLotoPortfolioView);
  if(before.outputHash!==after.outputHash)throw new Error("El benchmark detectó una diferencia de comportamiento.");
  rows.push({size,before,after});
}
console.log(JSON.stringify({environment:{node:process.version,platform:process.platform,arch:process.arch},kind:"Synthetic in-memory microbenchmark; not production CPU or a lottery experiment",iterations:51,rows},null,2));
