import { enterExperimentWorkspace } from "./experiment-workspace.cjs";
import { readFileSync,writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
enterExperimentWorkspace();
const draws:[string,number[]][]=JSON.parse(readFileSync("draws.json","utf8"));
assert.equal(draws.length,434);
assert.ok(draws.every(([day],i)=>!i||day>draws[i-1][0]));
function choose(n:number,k:number){
  let v=1;
  for(let j=1;j<=k;j++) v=v*(n-j+1)/j;
  return v;
}
const tests:{N:number;key:string;value:number;p:number;holm:number}[]=[];
function study(N:number){
  const part=draws.filter(([day])=>(day<"2026-09-15")===(N===80));
  const n=part.length;
  assert.equal(n,N===80?334:100);
  const real=part.map(([,balls])=>{
    assert.ok(balls.length===20&&new Set(balls).size===20&&balls.every(x=>Number.isInteger(x)&&x>=1&&x<=N));
    return Uint8Array.from(balls,x=>x-1).sort();
  });
  let a=241226,b=N,c=434,d=1729;
  function next(){
    const t=(a+b+d)|0;
    d=(d+1)|0;a=b^(b>>>9);b=(c+(c<<3))|0;
    c=(((c<<21)|(c>>>11))+t)|0;
    return (t>>>0)/4294967296;
  }
  for(let i=0;i<32;i++) next();
  const deck=Uint8Array.from({length:N},(_,i)=>i);
  const fake=real.map(()=>new Uint8Array(20));
  const f=new Uint16Array(N),g=new Uint16Array(choose(N,2)),h=new Uint16Array(choose(N,3));
  const p2=deck.map(x=>x); // index list in ascending order
  const two=Uint32Array.from(p2,x=>choose(x,2)),three=Uint32Array.from(p2,x=>choose(x,3));
  const prob=Array.from({length:21},(_,k)=>choose(20,k)*choose(N-20,20-k)/choose(N,20));
  const overlap=new Uint16Array(21),last=new Int32Array(N);
  function stats(rows:Uint8Array[]){
    f.fill(0);g.fill(0);h.fill(0);last.fill(-2);overlap.fill(0);
    let sum=0;
    for(let i=0;i<n;i++){
      const row=rows[i];
      let shared=0;
      for(let j=0;j<20;j++){
        const x=row[j];f[x]++;
        if(last[x]===i-1) shared++;
        last[x]=i;
        for(let k=0;k<j;k++){
          const y=row[k];g[two[x]+y]++;
          const index=three[x]+two[y];
          for(let l=0;l<k;l++) h[index+row[l]]++;
        }
      }
      if(i) overlap[shared]++;
      sum+=shared;
    }
    const values=[];
    for(const arr of [f,g,h]){
      let min=n,max=0,sq=0;
      for(let i=0;i<arr.length;i++){
        const x=arr[i];if(x>max) max=x;if(x<min) min=x;sq+=x*x;
      }
      values.push(max,-min,sq);
    }
    values.splice(7,1);
    values.push(Math.abs(sum*N-400*(n-1)),prob.reduce((s,v,k)=>s+(overlap[k]-(n-1)*v)**2,0));
    return values;
  }
  const observed=stats(real);
  const histogram=Array.from(overlap);
  const freq=f.slice(),pairs=g.slice();
  const detail=[f,g,h].map((arr,i)=>{
    assert.equal(arr.reduce((s,v)=>s+v,0),n*choose(20,i+1));
    const counts=Array<number>(n+1).fill(0);
    for(const x of arr) counts[x]++;
    const lo=counts.findIndex(x=>x>0),hi=n-counts.slice().reverse().findIndex(x=>x>0);
    const low:number[][]=[],high:number[][]=[];
    function record(index:number,key:number[]){
      if(arr[index]===hi)high.push(key);
      if(arr[index]===lo&&low.length<10)low.push(key);
    }
    for(let x=0;x<N;x++){
      if(!i)record(x,[x+1]);
      for(let y=0;y<x;y++){
        if(i===1)record(two[x]+y,[y+1,x+1]);
        if(i===2)for(let z=0;z<y;z++)record(three[x]+two[y]+z,[z+1,y+1,x+1]);
      }
    }
    return {expected:n*choose(20,i+1)/arr.length,lo,hi,low,high,counts:counts.slice(0,hi+1)};
  });
  const joint=(x:number,y:number)=>x===y?freq[x]:pairs[two[Math.max(x,y)]+Math.min(x,y)];
  const expectation=Array.from({length:N*N},(_,k)=>{
    const x=Math.floor(k/N),y=k%N;
    return freq[x]*freq[y]-joint(x,y);
  });
  const center=freq.reduce((s,v)=>s+v*(v-1),0)/(n*(n-1));
  const order=Array.from(real.keys()),shared=new Uint8Array(n*n);
  for(let i=0;i<n;i++)for(let j=0;j<i;j++){
    const count=real[i].filter(x=>real[j].includes(x)).length;
    shared[i*n+j]=shared[j*n+i]=count;
  }
  const trans=new Uint16Array(N*N),half=new Uint16Array(N);
  function temporal(){
    const means=[];
    for(let lag=1;lag<=10;lag++){
      let total=0;
      for(let i=lag;i<n;i++)total+=shared[order[i]*n+order[i-lag]];
      means.push(total/(n-lag));
    }
    trans.fill(0);half.fill(0);
    for(let i=0;i<n;i++){
      const row=real[order[i]];
      if(i<n/2)for(const x of row)half[x]++;
      if(!i)continue;
      const prev=real[order[i-1]];
      for(let j=0;j<20;j++){
        const offset=prev[j]*N;
        for(let k=0;k<20;k++)trans[offset+row[k]]++;
      }
    }
    let stay=0,move=0,change=0;
    for(let i=0;i<N;i++){
      change=Math.max(change,Math.abs(2*half[i]-freq[i]));
      for(let j=0;j<N;j++){
        const k=i*N+j,delta=Math.abs(n*trans[k]-expectation[k]);
        if(i===j)stay=Math.max(stay,delta);else move=Math.max(move,delta);
      }
    }
    return {means,values:[Math.max(...means.map(v=>Math.abs(v-center))),stay/n,move/n,change]};
  }
  const actual=temporal();
  observed.push(...actual.values);
  const keys=["max1","negMin1","sq1","max2","negMin2","sq2","max3","sq3","adjMeanAbsScaled","adjDistribution","lags","stay","move","halves"];
  const ge=keys.map(()=>1),le=keys.map(()=>1);
  const maxima:number[][]=[[],[],[]];
  for(let run=1;run<=9999;run++){
    for(const row of fake){
      for(let i=0;i<20;i++){
        const j=i+Math.floor(next()*(N-i));row[i]=deck[j];deck[j]=deck[i];deck[i]=row[i];
      }
      row.sort();
    }
    for(let i=n-1;i>0;i--){
      const j=Math.floor(next()*(i+1));[order[i],order[j]]=[order[j],order[i]];
    }
    const values=stats(fake).concat(temporal().values);
    for(let k=0;k<3;k++) maxima[k].push(values[3*k]);
    values.forEach((v,k)=>{if(v>=observed[k]) ge[k]++;if(v<=observed[k]) le[k]++;});
    if(run%2500===0) console.log(N,run);
  }
  keys.forEach((key,i)=>tests.push({N,key,value:observed[i],p:key.startsWith("sq")?Math.min(1,2*Math.min(ge[i],le[i])/10000):ge[i]/10000,holm:0}));
  return {N,n,from:part[0][0],to:part[n-1][0],freq:Array.from(freq),detail,histogram,center,lags:actual.means,referenceMax:maxima.map(arr=>{arr.sort((x,y)=>x-y);return [arr[249],arr[4999],arr[9749]];})};
}
const results=[study(80),study(84)];
assert.equal(tests.length,28);
let previous=0;
tests.sort((a,b)=>a.p-b.p).forEach((t,i)=>{previous=t.holm=Math.min(1,Math.max(previous,t.p*(28-i)));});
const hash=(p:string|URL)=>createHash("sha256").update(readFileSync(p)).digest("hex");
const meta={node:process.version,code:hash(new URL(import.meta.url)),data:hash("draws.json"),protocol:hash("azar.md")};
writeFileSync("experiments/azar-replica-241226.json",JSON.stringify({meta,results,tests},null,2),{flag:"wx"});
