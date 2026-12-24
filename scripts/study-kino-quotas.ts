import { enterExperimentWorkspace } from "./experiment-workspace.cjs";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { rank, build, bandFor, randomFor } from "./kino-retro-model.ts";

enterExperimentWorkspace();
type Draw = {date:string;numbers:number[];saved?:number[][]};
const rows:Draw[] = JSON.parse(readFileSync("fixture.json","utf8"));
assert.equal(rows.length,100);
for(const [i,row] of rows.entries()){
  assert.equal(row.date,new Date(Date.UTC(2026,8,15+i)).toISOString().slice(0,10));
  assert.equal(new Set(row.numbers).size,20);
  assert.ok(row.numbers.length===20 && row.numbers.every(n=>Number.isInteger(n)&&n>=1&&n<=84));
}
const hybrid = process.argv[2] === "--hybrid";
const payouts = [80,0,0,0,0,60,300,1000,10000,200000,25000000];
const budget = process.argv[2] === "--budget";
const budgets=[];
function shuffled(block:number[][],random:()=>number){
  for(let i=block.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [block[i],block[j]]=[block[j],block[i]];
  }
  return block;
}
const output=[];
const financial=[];
function evaluate(tickets:number[][],winners:Set<number>,size=200) {
  assert.equal(tickets.length,size);
  const hits=Array<number>(11).fill(0);
  for(const t of tickets){
    assert.equal(new Set(t).size,10);
    hits[t.filter(n=>winners.has(n)).length]++;
  }
  return {hits,gross:hits.reduce((sum,count,k)=>sum+count*payouts[k],0)};
}
for(let i=30;i<rows.length;i++){
  const {date,numbers,saved}=rows[i];
  const model=rank(rows.slice(0,i).reverse());
  const winners=new Set(numbers);
  if(budget){
    for(let seed=0;seed<10;seed++){
      const key="ranked-ranges-v14/"+date+(seed?"/"+seed:"");
      const base=build(model,key,6);
      if(date>="2026-12-08" && seed===0) assert.deepEqual(base,saved);
      const random=randomFor(key+"/budget-v1");
      const [a,b,c]=[base.slice(0,120),base.slice(120,180),base.slice(180)].map(block=>shuffled(block,random));
      let prior=base;
      for(const size of [200,150,100,50,25]){
        const x=size*6/10, y=size===25?8-i%2:size*3/10;
        const tickets=[...a.slice(0,x),...b.slice(0,y),...c.slice(0,size-x-y)];
        assert.ok(tickets.every(t=>prior.includes(t)));
        assert.equal(new Set(tickets).size,size);
        budgets.push({date,seed,size,...evaluate(tickets,winners,size)});
        prior=tickets;
      }
    }
    continue;
  }
  if(hybrid){
    for(let seed=0;seed<10;seed++){
      const key="ranked-ranges-v14/"+date+(seed?"/"+seed:"");
      const base=build(model,key,6),four=build(model,key,4),uniform=build(model,key,-1);
      if(date>="2026-12-08" && seed===0) assert.deepEqual(base,saved);
      const mix=[...base.slice(0,60),...base.slice(120,150),...base.slice(180,190)];
      for(const [pool,limit] of [[four,160],[uniform,200]] as const){
        for(const ticket of pool){
          if(mix.length===limit) break;
          if(!mix.some(t=>t.filter(n=>ticket.includes(n)).length>8)) mix.push(ticket);
        }
        assert.equal(mix.length,limit);
      }
      financial.push({date,seed,v14:evaluate(base,winners),hybrid:evaluate(mix,winners),uniform:evaluate(uniform,winners)});
    }
    continue;
  }
  for(let seed=0;seed<10;seed++) for(const q of [6,4,2,0,-1]){
    const tickets=build(model,"ranked-ranges-v14/"+date+(seed?"/"+seed:""),q);
    if(date>="2026-12-08" && !seed && q===6) assert.deepEqual(tickets,saved);
    const hits=[0,0,0,0,0];
    for(const t of tickets){
      assert.equal(new Set(t).size,10);
      if(q>0) assert.equal(t.filter(n=>model.dominantRanges.includes(bandFor(n))).length,q);
      const k=t.filter(n=>winners.has(n)).length;
      if(k>=6) hits[k-6]++;
    }
    output.push({date,seed,q,hits});
  }
}
const hash=(path:string|URL)=>createHash("sha256").update(readFileSync(path)).digest("hex");
const meta={node:process.version,model:hash(new URL("./kino-retro-model.ts",import.meta.url)),fixture:hash("fixture.json"),protocol:hash(budget?"presupuesto.md":hybrid?"hibrida.md":"PROTOCOLO.md"),code:hash(new URL(import.meta.url)),ranking:hash(new URL("../lib/kino-ranked-ranges.ts",import.meta.url))};
if(budget) writeFileSync("experiments/presupuesto-241226.json",JSON.stringify({meta,budgets}),{flag:"wx"});
else if(hybrid) writeFileSync("experiments/hibrida-241226.json",JSON.stringify({meta,financial}),{flag:"wx"});
else writeFileSync("experiments/cuotas-241226.json",JSON.stringify({meta,output}),{flag:"wx"});
