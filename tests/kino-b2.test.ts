import assert from "node:assert/strict";
import test from "node:test";
import { buildB2 } from "../lib/kino-b2.ts";
import { buildKinoSnapshot,formatKinoPortfolioText,kinoSnapshotSchema,freezeKinoPrizeSummaries } from "../lib/super-kino.ts";
import { assertKinoSnapshotTransition } from "../lib/kino-snapshot-transition.ts";
import { kinoV14History } from "./helpers/kino-v14-fixture.ts";

const date="2026-12-24", now=new Date(date+"T14:00:00-04:00");
const history=kinoV14History();
const snapshot=buildKinoSnapshot(history,date,now);

test("V15 uses pure B2 by date with 84 balanced numbers and at most four shared",()=>{
  assert.equal(buildKinoSnapshot(history,"2026-12-23",new Date("2026-12-23T14:00:00Z")).algorithm,"kino-v14");
  assert.equal(snapshot.algorithm,"kino-v15");
  assert.deepEqual(snapshot.plays,buildKinoSnapshot(history.slice(1),date,now).plays);
  assert.deepEqual(snapshot.plays[0].numbers,[10,15,16,27,38,41,52,69,72,82]);
  for(const day of [date,"2026-12-25","2026-12-27","2027-01-01"]){
    const {tickets}=buildB2(day);
    assert.equal(tickets.length,200);
    const counts=Array<number>(84).fill(0);
    for(const [i,t] of tickets.entries()){
      assert.equal(new Set(t).size,10);
      for(const n of t) counts[n-1]++;
      for(const prev of tickets.slice(0,i)) assert.ok(prev.filter(n=>t.includes(n)).length<=4);
    }
    assert.equal(counts.filter(v=>v===24).length,68);
    assert.equal(counts.filter(v=>v===23).length,16);
    if(day!==date) assert.notDeepEqual(tickets[0],snapshot.plays[0].numbers);
  }
  assert.equal(formatKinoPortfolioText(snapshot).split("[V15 B2]").length,201);
});
test("V15 validates exposure, closes on time and freezes prizes without replacing plays",()=>{
  assert.equal(kinoSnapshotSchema.safeParse({...snapshot,b2Seed:"bad"}).success,false);
  assert.equal(kinoSnapshotSchema.safeParse({...snapshot,coverageExposure:Array(84).fill(24)}).success,false);
  assert.throws(()=>assertKinoSnapshotTransition(snapshot,{...snapshot,sampleSize:1},now));
  const close=new Date(date+"T20:55:00-04:00");
  assert.throws(()=>assertKinoSnapshotTransition(null,snapshot,close));
  const [frozen]=freezeKinoPrizeSummaries([snapshot],[{...history[0],date}]);
  assertKinoSnapshotTransition(snapshot,frozen,close);
  assert.deepEqual(frozen.plays,snapshot.plays);
  assert.throws(()=>assertKinoSnapshotTransition(frozen,snapshot,close));
});
