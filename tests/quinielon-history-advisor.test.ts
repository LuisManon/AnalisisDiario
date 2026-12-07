import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuinielonHistoryAdvisor, historicalRate } from "../lib/quinielon-history-advisor.ts";
import type { LaPrimeraDraw } from "../lib/types.ts";
const date = (index:number) => new Date(Date.UTC(2026,10,1+index)).toISOString().slice(0,10);
function history(count=40): LaPrimeraDraw[] {
  return Array.from({length:count},(_,index) => {
    const number = [7,7,8,9][index%4];
    return [{date:date(index),session:"dia" as const,number,verification:"confirmed" as const},{date:date(index),session:"noche" as const,number,verification:"confirmed" as const}];
  }).flat();
}
const target = {date:date(40),session:"dia" as const};
test("full history is retained and consecutive repeats count every opportunity rather than a 30-draw slice", () => {
  const rows=history(), before=JSON.stringify(rows), result=buildQuinielonHistoryAdvisor(rows,target), seven=result.rows.find(row=>row.number===7)!;
  assert.equal(result.historyDraws,40); assert.equal(result.confirmedDraws,40); assert.equal(result.policy.frequencyWindow,"full-history"); assert.equal(seven.appearances,20); assert.equal(seven.frequency,0.5);
  assert.deepEqual([seven.repeats.nextDay.events,seven.repeats.nextDay.cases],[10,20]);
  assert.deepEqual([seven.repeats.week.events,seven.repeats.week.cases],[5,5]);
  assert.deepEqual([seven.repeats.month.events,seven.repeats.month.cases],[1,1]);
  assert.deepEqual([seven.repeats.dayToNight.events,seven.repeats.dayToNight.cases],[20,20]);
  assert.deepEqual([seven.repeats.nightToDay.events,seven.repeats.nightToDay.cases],[10,20]);
  assert.equal(result.calibratedProbability,null); assert.notEqual(result.decision.action as string,"play");
  assert.equal(JSON.stringify(rows),before); assert.deepEqual(buildQuinielonHistoryAdvisor([...rows].reverse(),target),result);
});
test("provisional or missing dates censor repeat windows and never count as a failed repetition", () => {
  const rows=history().filter(row=>!(row.date===date(2)&&row.session==="dia"));
  const report=buildQuinielonHistoryAdvisor(rows,target), seven=report.rows.find(row=>row.number===7)!;
  assert.equal(seven.repeats.nextDay.cases,19); assert.equal(seven.repeats.nextDay.events,10); assert.equal(report.missingDays,1);
  const provisional=history().map(row=>row.date===date(2)&&row.session==="dia"?{...row,verification:"provisional" as const}:row);
  assert.deepEqual(buildQuinielonHistoryAdvisor(provisional,target),report);
});
test("the incomplete month at the right edge is excluded and zero cases are not zero probability", () => {
  const report=buildQuinielonHistoryAdvisor(history(20),{date:date(20),session:"dia"});
  assert.equal(report.rows.find(row=>row.number===7)!.repeats.month.cases,0);
  assert.equal(report.rows.find(row=>row.number===7)!.repeats.month.rate,null);
  assert.deepEqual(historicalRate(0,0),{events:0,cases:0,rate:null,interval:null,examples:[]});
  assert.throws(()=>historicalRate(2,1));
});
test("unknown verification remains identified as legacy while provisional and future winners cannot leak", () => {
  const legacy=history().map(row=>({...row,verification:undefined}));
  const expected=buildQuinielonHistoryAdvisor(legacy,target);
  assert.equal(expected.confirmedDraws,0); assert.equal(expected.legacyDraws,40); assert.equal(expected.historyDraws,40);
  const future:LaPrimeraDraw[]=[{date:target.date,session:"dia",number:99,verification:"confirmed"},{date:"2027-01-01",session:"dia",number:99,verification:"confirmed"}];
  assert.deepEqual(buildQuinielonHistoryAdvisor([...legacy,...future],target),expected);
  assert.throws(()=>buildQuinielonHistoryAdvisor([...legacy,legacy[0]],target),/duplicados/);
});
test("same-day prior session becomes available only after its physical draw and no target result is consumed", () => {
  const input=[...history(),{date:date(40),session:"dia" as const,number:34,verification:"confirmed" as const},{date:date(40),session:"noche" as const,number:34,verification:"confirmed" as const}];
  const slot={date:date(40),session:"noche" as const};
  const before=buildQuinielonHistoryAdvisor(input,slot,new Date(`${date(40)}T11:00:00-04:00`));
  const after=buildQuinielonHistoryAdvisor(input,slot,new Date(`${date(40)}T13:00:00-04:00`));
  assert.equal(before.predecessor,null); assert.equal(after.predecessor?.number,34);
  assert.equal(after.historyDraws,40); assert.equal(after.sourceThrough,date(39));
  assert.equal(before.decision.rules.find(rule=>rule.code==="previous-result")!.triggered,true);
});
function longHistory():LaPrimeraDraw[] {
  return Array.from({length:244},(_,index)=>({date:new Date(Date.UTC(2025,0,1+index)).toISOString().slice(0,10),session:"noche",number:1,verification:"confirmed"}));
}
test("first observed cold winners are censored until six complete calendar months exist", () => {
  const short=buildQuinielonHistoryAdvisor(history(),target);
  assert.equal(short.population.find(row=>row.number===99)!.band,"unknown"); assert.equal(short.cold.history.counts.frozen,0);
  const rows=longHistory(); rows[200]={...rows[200],number:99};
  const report=buildQuinielonHistoryAdvisor(rows,{date:"2025-09-02",session:"noche"});
  assert.equal(report.cold.history.counts.frozen,1); assert.equal(report.population.find(row=>row.number===98)!.band,"frozen");
  const hole=rows.filter(row=>row.date!=="2025-06-15");
  assert.equal(buildQuinielonHistoryAdvisor(hole,{date:"2025-09-02",session:"noche"}).population.find(row=>row.number===98)!.band,"unknown");
});
test("cold regime conditions pause rather than interpreting icy winners as a license to bet", () => {
  const rows=longHistory(); for(let i=0;i<7;i++)rows[rows.length-7+i]={...rows[rows.length-7+i],number:70+i};
  const report=buildQuinielonHistoryAdvisor(rows,{date:"2025-09-02",session:"noche"});
  assert.equal(report.cold.lastSeven.cold.events,7); assert.equal(report.cold.lastSeven.cold.cases,7); assert.equal(report.cold.stress,true);
  assert.equal(report.decision.action,"wait"); assert.equal(report.decision.rules.find(rule=>rule.code==="cold-regime")!.triggered,true);
});
test("month thresholds use the existing calendar boundaries without calling unseen records frozen", () => {
  const start=Date.UTC(2025,10,1), end=Date.UTC(2026,4,30), rows:LaPrimeraDraw[]=[];
  for(let stamp=start;stamp<=end;stamp+=86_400_000){const d=new Date(stamp).toISOString().slice(0,10);rows.push({date:d,session:"noche",number:d==="2025-11-30"?89:d==="2026-01-31"?88:d==="2026-02-28"?90:1,verification:"confirmed"});}
  const report=buildQuinielonHistoryAdvisor(rows,{date:"2026-05-31",session:"noche"});
  assert.equal(report.population.find(row=>row.number===89)!.band,"frozen"); assert.equal(report.population.find(row=>row.number===88)!.band,"ice"); assert.equal(report.population.find(row=>row.number===90)!.band,"active");
});
test("Wilson intervals are bounded, match a 26/200 reference and do not turn zero observed events into certainty", () => {
  const result=historicalRate(26,200); assert.ok(result.interval); assert.ok(Math.abs(result.interval.lower-0.09028)<0.0002); assert.ok(Math.abs(result.interval.upper-0.18366)<0.0002);
  const none=historicalRate(0,100); assert.equal(none.rate,0); assert.ok(none.interval!.upper>0);
  const all=historicalRate(100,100); assert.equal(all.rate,1); assert.ok(all.interval!.lower<1);
});
