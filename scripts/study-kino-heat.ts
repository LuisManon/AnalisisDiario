import { rank, build } from "./kino-retro-model.ts";
import { enterExperimentWorkspace } from "./experiment-workspace.cjs";
import { readFileSync,writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
enterExperimentWorkspace();
const draws:[string,number[]][]=JSON.parse(readFileSync("draws.json","utf8"));
assert.equal(draws.length,434);
const universe=(date:string)=>date<"2026-09-15"?80:84;
draws.forEach(([date,balls],i)=>{
  assert.ok(!i||date>draws[i-1][0]);
  assert.ok(balls.length===20&&new Set(balls).size===20&&balls.every(n=>Number.isInteger(n)&&n>=1&&n<=universe(date)));
});
const numbers=Array.from({length:84},(_,i)=>i+1);
const band=(n:number)=>Math.floor((n-1)/12);
function heat(date:string){
  return Array.from({length:7},(_,id)=>{
    let observed=0,expected=0,variance=0;
    for(const [day,balls] of draws){
      if(day>=date) break;
      const N=universe(day),p=Math.min(12,N-id*12)/N;
      observed+=balls.filter(n=>band(n)===id).length;
      expected+=20*p;
      variance+=20*p*(1-p)*(N-20)/(N-1);
    }
    return {id,observed,expected,z:(observed-expected)/Math.sqrt(variance)};
  }).sort((a,b)=>b.z-a.z||a.id-b.id);
}
function randomFor(seed: string) {
  let state = 2166136261;
  for (const c of seed) state = Math.imul(state ^ c.charCodeAt(0),16777619);
  return () => { state = (state + 0x6d2b79f5) >>> 0; let value = Math.imul(state ^ (state >>> 15),state | 1); value ^= value + Math.imul(value ^ (value >>> 7),value | 61); return ((value ^ (value >>> 14)) >>> 0) / 4294967296; };
}
function make(date:string,seed:number,balanced:boolean,ranking:ReturnType<typeof heat>,mode=1,limit=4,lag?:Set<number>){
  const random=randomFor("calor84/"+date+"/"+seed);
  function shuffle(pool:number[]){
    const a=pool.slice();
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  const top=ranking.slice(0,3).map(r=>r.id);
  const hot=(n:number)=>lag ? lag.has(n) : top.includes(band(n));
  const order=shuffle(numbers),tickets:number[][]=[];
  const used=numbers.map(()=>[] as number[]);
  const counts=new Uint8Array(200);
  let penalty=0;
  const valid=(ticket:number[])=>{
    counts.fill(0);
    for(const n of ticket) for(const i of used[n-1]) {
      const k=++counts[i];
      if(k>limit) return false;
      if(k>=3) penalty+=k===3?1:3;
    }
    return true;
  };
  function repair(batch:number[][]){
    function conflicts(t:number[]){
      counts.fill(0);
      let bad=0;
      for(const n of t) for(const i of used[n-1]) if(++counts[i]>limit) bad++;
      return bad;
    }
    const costs=batch.map(conflicts);
    for(let step=0;step<1600;step++){
      const i=costs.findIndex(v=>v>0);
      if(i<0) return true;
      const j=(i+1+Math.floor(random()*7))%8;
      const x=Math.floor(random()*10),y=Math.floor(random()*10);
      const swap=()=>{[batch[i][x],batch[j][y]]=[batch[j][y],batch[i][x]];};
      swap();
      const u=conflicts(batch[i]),v=conflicts(batch[j]);
      if(u+v<=costs[i]+costs[j]){costs[i]=u;costs[j]=v;}
      else swap();
    }
    return false;
  }
  for(let block=0;block<(balanced?25:200);block++){
    const pool=balanced?order.filter((_,i)=>(i-4*block+168)%84>=4):numbers;
    const h=pool.filter(hot),c=pool.filter(n=>!hot(n));
    let best:number[][]=[],score=Infinity,validCount=0;
    for(let attempt=0;;attempt++){
      assert.ok(attempt<20000);
      let batch:number[][]=[];
      if(lag){
        const a=shuffle(h),b=shuffle(c);
        const extra=a.length-16;
        assert.ok(extra>=0&&extra<=4);
        batch=Array.from({length:8},(_,i)=>{
          const q=i<extra?3:2;
          return a.splice(0,q).concat(b.splice(0,10-q));
        });
      }else if(mode===2||mode===4){
        const rest=shuffle(pool);
        while(rest.length) batch.push(rest.splice(0,10));
      }else{
        const a=shuffle(h),b=shuffle(c);
        const quota=mode===3?(ranking[0].z<1?4:ranking[0].z<1.5?5:6):6;
        batch=Array.from({length:balanced?4:1},()=>a.splice(0,quota).concat(b.splice(0,10-quota)));
        if(balanced){
          const rest=shuffle(a.concat(b));
          while(rest.length) batch.push(rest.splice(0,10));
        }
      }
      if(limit===3&&!repair(batch)) continue;
      penalty=0;
      if(!batch.every(valid)) continue;
      if(penalty<score){best=batch;score=penalty;}
      if(++validCount<(mode===4?8:1)) continue;
      if(balanced) assert.equal(new Set(best.flat()).size,80);
      for(const t of best){
        assert.equal(new Set(t).size,10);
        for(const n of t) used[n-1].push(tickets.length);
        tickets.push(t.sort((x,y)=>x-y));
      }
      break;
    }
  }
  assert.equal(tickets.length,200);
  if(balanced) assert.ok(used.every(a=>a.length===23||a.length===24));
  return tickets;
}
const hash=(p:string|URL)=>createHash("sha256").update(readFileSync(p)).digest("hex");
const audit=process.argv[2]==="--audit-boost";
const boost=audit||process.argv[2]==="--boost";
function reinforce(base:number[][],lag:Set<number>,key:string){
  const random=randomFor("exposicion10/"+key);
  function shuffled(pool:number[]){
    for(let i=pool.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    return pool;
  }
  const lower=new Set(shuffled(numbers.filter(n=>!lag.has(n))).slice(0,8));
  const goal=numbers.map(n=>lag.has(n)?30:lower.has(n)?21:22);
  for(let attempt=0;attempt<100;attempt++){
    const tickets=base.map(t=>t.slice());
    const index=numbers.map(()=>new Set<number>());
    tickets.forEach((t,i)=>t.forEach(n=>index[n-1].add(i)));
    const wants=shuffled(numbers.flatMap(n=>Array<number>(Math.max(0,goal[n-1]-index[n-1].size)).fill(n)));
    const donors=shuffled(numbers.flatMap(n=>Array<number>(Math.max(0,index[n-1].size-goal[n-1])).fill(n)));
    assert.equal(wants.length,donors.length);
    let ok=true;
    for(const n of wants){
      const from=donors.pop()!;
      const options=shuffled([...index[from-1]]);
      const i=options.find(j=>{
        if(index[n-1].has(j))return false;
        // Only tickets containing the new number can gain an intersection.
        for(const k of index[n-1]){
          let common=0;
          for(const v of tickets[j]) if(v!==from&&index[v-1].has(k)&&++common>=4)return false;
        }
        return true;
      });
      if(i===undefined){ok=false;break;}
      tickets[i][tickets[i].indexOf(from)]=n;
      index[from-1].delete(i);index[n-1].add(i);
    }
    if(!ok)continue;
    assert.deepEqual(index.map(group=>group.size),goal);
    const counts=new Uint8Array(200);
    tickets.forEach((t,i)=>{
      assert.equal(new Set(t).size,10);
      counts.fill(0);
      for(const n of t)for(const j of index[n-1])if(j<i)assert.ok(++counts[j]<=4);
    });
    return {tickets,changes:wants.length};
  }
  throw new Error("No se completó la exposición reforzada.");
}
const lag10=boost||process.argv[2]==="--lag10";
const replay=process.argv[2]==="--v14";
const limits=process.argv[2]==="--limits";
const duel=process.argv[2]==="--duel";
const compare=duel||limits||replay||process.argv[2]==="--compare";
const meta={node:process.version,code:hash(new URL(import.meta.url)),data:hash("draws.json"),model:hash(new URL("./kino-retro-model.ts",import.meta.url)),ranking:hash(new URL("../lib/kino-ranked-ranges.ts",import.meta.url)),protocol:hash(duel?"duel.md":boost?"boost.md":lag10?"lag10.md":limits?"limits.md":replay?"v14b.md":compare?"b14.md":"PROTOCOLO.md")};
const target="2026-12-24",ranking=heat(target);
assert.equal(draws.at(-1)?.[0],"2026-12-23");
const save=(name:string,value:unknown)=>writeFileSync("experiments/"+name+".json",JSON.stringify(value),{flag:"wx"});
if(audit){
  const date="2026-12-22",i=draws.findIndex(([day])=>day===date);
  const [source,prior]=draws[i-10];
  assert.equal(source,"2026-12-12");
  const original=make(date,0,true,[],2);
  const rebuilt=reinforce(original,new Set(prior),date+"/0").tickets;
  const winners=draws[i][1];
  const matches=rebuilt.flatMap((t,j)=>t.every(x=>winners.includes(x))?[{ticket:j+1,before:original[j],after:t}]:[]);
  assert.equal(matches.length,1);
  save("audit-boost-241226",{meta,date,source,prior,winners,matches});
}else if(lag10){
  const records=[];
  const exposure=(tickets:number[][])=>{
    const uses=Array<number>(85).fill(0);
    for(const t of tickets) for(const n of t) uses[n]++;
    return uses;
  };
  for(let i=draws.length-70;i<draws.length;i++){
    const [date,balls]=draws[i];
    const [source,prior]=draws[i-10];
    const lag=new Set(prior),ranks=heat(date);
    const model=rank(draws.slice(0,i).filter(([day])=>day>="2026-09-15").reverse().map(([day,numbers])=>({date:day,numbers})));
    for(let seed=0;seed<10;seed++){
      const b2=make(date,seed,true,ranks,2);
      const enriched=boost?reinforce(b2,lag,date+"/"+seed):undefined;
      const variant=enriched?.tickets??make(date,seed,true,ranks,2,4,lag);
      if(!boost) assert.deepEqual(exposure(variant),exposure(b2));
      const triple=variant.filter(t=>t.filter(n=>lag.has(n)).length===3).length;
      if(!boost) assert.ok(variant.every(t=>[2,3].includes(t.filter(n=>lag.has(n)).length)));
      const v14=build(model,"ranked-ranges-v14/"+date+(seed?"/"+seed:""),6);
      const hist=[v14,b2,variant].map(tickets=>{
        const hits=Array<number>(11).fill(0);
        for(const t of tickets) hits[t.filter(n=>balls.includes(n)).length]++;
        return hits;
      });
      records.push({date,source,seed,triple,changes:enriched?.changes,repeats:balls.filter(n=>lag.has(n)).length,hist});
    }
  }
  save(boost?"boost-241226":"lag10-241226",{meta,records});
}else if(!compare){
save("carteras-241226",{meta,target,ranking,hot:make(target,0,false,ranking),balanced:make(target,0,true,ranking)});
const results=[];
for(const [date,balls] of draws.slice(-70)){
  const ranks=heat(date);
  for(let seed=0;seed<10;seed++) for(const balanced of [false,true]){
    const tickets=make(date,seed,balanced,ranks);
    const hits=Array<number>(11).fill(0);
    for(const t of tickets) hits[t.filter(n=>balls.includes(n)).length]++;
    const gross=hits.reduce((sum,count,k)=>sum+count*[80,0,0,0,0,60,300,1000,10000,200000,25000000][k],0);
    results.push({date,seed,balanced,hits,gross});
  }
}
save("calor-241226",{meta,results});
}
if(compare){
  let a=241226,b=840020,c=104729,d=314159;
  function next(){
    const t=(a+b+d)|0;
    d=(d+1)|0;
    a=b^(b>>>9);
    b=(c+(c<<3))|0;
    c=(((c<<21)|(c>>>11))+t)|0;
    return t>>>0;
  }
  for(let i=0;i<32;i++) next();
  const deck=Uint8Array.from({length:84},(_,i)=>i);
  function count(x:number){
    x-=(x>>>1)&0x55555555;
    x=(x&0x33333333)+((x>>>2)&0x33333333);
    return (((x+(x>>>4))&0x0f0f0f0f)*0x01010101)>>>24;
  }
  const records=[];
  for(const [date,balls] of draws.slice(-70)){
    const ranks=heat(date);
    const model=replay?rank(draws.filter(([day])=>day>="2026-09-15"&&day<date).reverse().map(([day,numbers])=>({date:day,numbers}))):null;
    for(let seed=0;seed<10;seed++){
      const portfolios=duel?[make(date,seed,true,ranks,2)]:limits?[3,4,5,6].map(cap=>make(date,seed,true,ranks,2,cap)):(replay?[1,2]:[1,2,3,4]).map(mode=>make(date,seed,true,ranks,mode));
      if(duel){
        const i=draws.findIndex(([day])=>day===date);
        assert.ok(i>=10);
        portfolios.push(reinforce(portfolios[0],new Set(draws[i-10][1]),date+"/"+seed).tickets);
      }
      if(model) portfolios.push(build(model,"ranked-ranges-v14/"+date+(seed?"/"+seed:""),6));
      const codes=new Int32Array(600*portfolios.length);
      portfolios.flat().forEach((ticket,i)=>{
        for(const n of ticket) codes[3*i+((n-1)>>>5)]|=1<<((n-1)&31);
      });
      const overlaps=limits?portfolios.map((_,m)=>{
        const bins=Array<number>(11).fill(0);
        for(let i=m*600;i<(m+1)*600;i+=3) for(let j=m*600;j<i;j+=3){
          const k=count(codes[i]&codes[j])+count(codes[i+1]&codes[j+1])+count(codes[i+2]&codes[j+2]);
          assert.ok(k<=m+3);
          bins[k]++;
        }
        return bins;
      }):undefined;
      const hist=portfolios.map(tickets=>{
        const hits=Array<number>(11).fill(0);
        for(const t of tickets) hits[t.filter(n=>balls.includes(n)).length]++;
        return hits;
      });
      const freq=new Uint32Array(11*portfolios.length),events=new Uint32Array(1<<portfolios.length);
      for(let run=0;run<10000;run++){
        let x=0,y=0,z=0;
        for(let i=0;i<20;i++){
          const j=i+Math.floor(next()/4294967296*(84-i)),v=deck[j];
          deck[j]=deck[i];deck[i]=v;
          if(v<32)x|=1<<v;
          else if(v<64)y|=1<<(v-32);
          else z|=1<<(v-64);
        }
        let mask=0;
        for(let m=0;m<portfolios.length;m++){
          for(let i=m*600;i<(m+1)*600;i+=3){
            const k=count(x&codes[i])+count(y&codes[i+1])+count(z&codes[i+2]);
            freq[m*11+k]++;
            if(k>=9) mask|=1<<m;
            if(run===0) assert.equal(k,portfolios[m][i/3-m*200].filter(n=>deck.subarray(0,20).includes(n-1)).length);
          }
        }
        events[mask]++;
      }
      records.push({date,seed,hist,overlaps,freq:Array.from(freq),events:Array.from(events)});
    }
    if(records.length%100===0) console.log(records.length*10000);
  }
  save(duel?"duel-241226":limits?"limits-241226":replay?"v14b-241226":"b14-241226",{meta,records});
}
