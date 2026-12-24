import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import fs from "node:fs";
import { buildKinoPlays, kinoAdaptiveMixes, kinoAlgorithmForDate, kinoDrawSchema, kinoStats, kinoGroups, kinoPrize, kinoQuickHotStats, parseKinoArchive, KINO_ANALYSIS_START, KINO_CANDIDATE_START, KINO_V91_START, KINO_V93_START, KINO_V94_START, KINO_V10_START, KINO_V12_START, KINO_V133_START } from "../lib/super-kino.ts";
const draws=kinoDrawSchema.array().parse(JSON.parse(fs.readFileSync(new URL('../data/super-kino-results.json',import.meta.url),'utf8')));
const sample=draws.filter(d=>d.date>=KINO_ANALYSIS_START);
test('archive dates and twenty distinct numbers are valid',()=>{assert.equal(new Set(draws.map(d=>d.date)).size,draws.length);assert.ok(draws.some(d=>d.date==='2026-10-05'));assert.ok(sample.length>=21);assert.equal(kinoDrawSchema.safeParse({...draws[0],numbers:Array(20).fill(1)}).success,false);});
test('frequency accounts for every ball and absent numbers',()=>{const stats=kinoStats([draws[0]]);assert.equal(stats.reduce((sum,s)=>sum+s.count,0),20);assert.equal(stats.find(s=>s.number===draws[0].numbers[0])?.gap,0);assert.equal(stats.filter(s=>s.lastDate===null).length,64);assert.equal(kinoStats([]).length,84);});
test('ten distinct reproducible exploratory plays respect group quotas',()=>{const plays=buildKinoPlays(sample);const groups=kinoGroups(sample);assert.equal(plays.length,10);assert.equal(new Set(plays.map(p=>p.numbers.join(','))).size,10);assert.deepEqual(plays,buildKinoPlays([...sample].reverse()));for(const p of plays){assert.equal(new Set(p.numbers).size,10);assert.ok(p.numbers.every(n=>n>=1&&n<=84));assert.equal(p.numbers.filter(n=>groups.hot.some(s=>s.number===n)).length,p.hot);assert.equal(p.numbers.filter(n=>groups.cold.some(s=>s.number===n)).length,p.cold);}assert.deepEqual(buildKinoPlays([]),[]);});
test('one hundred twenty exploratory plays remain distinct with thirty quick-hot reinforcements',()=>{const quick=kinoQuickHotStats(sample);const plays=buildKinoPlays(sample,'exploratoria',undefined,120,quick.map(item=>item.number),30);const quickSet=new Set(quick.map(item=>item.number));assert.equal(plays.length,120);assert.equal(new Set(plays.map(p=>p.numbers.join(','))).size,120);assert.deepEqual(plays.map(p=>p.id),Array.from({length:120},(_,index)=>index+1));assert.equal(plays.filter(p=>p.quickHot).length,30);assert.ok(plays.filter(p=>p.quickHot).every(p=>p.numbers.filter(number=>quickSet.has(number)).length===3));assert.ok(plays.every(p=>p.profile==='exploratoria'&&p.hot===3&&p.middle===3&&p.cold===4));});
test('parser rejects missing and duplicate balls',()=>{const row=(nums:number[])=>`<tr><td><a href="/resultados/2026-10-05/">Date</a></td><td class="lad-t-kino">${nums.map(n=>`<span class="b">${n}</span>`).join('')}</td></tr>`;assert.equal(parseKinoArchive(row(draws[0].numbers),draws[0].source)[0].date,'2026-10-05');assert.throws(()=>parseKinoArchive(row(Array(20).fill(1)),draws[0].source));assert.throws(()=>parseKinoArchive('<html>Error</html>',draws[0].source));});
test('official prizes include zero hits and revised nine-hit prize',()=>{assert.equal(kinoPrize(0),80);assert.equal(kinoPrize(9),200000);assert.equal(kinoPrize(10),25000000);assert.equal(kinoPrize(4),0);});
test('V13.3 generates the main 160/40 portfolio independently from draw history',async()=>{
  const {buildKinoSnapshot,kinoSnapshotSchema}=await import('../lib/super-kino.ts');
  assert.equal(kinoAlgorithmForDate(KINO_V12_START),'kino-v12');
  assert.equal(kinoAlgorithmForDate(KINO_V133_START),'kino-v13.3');
  const snapshot=buildKinoSnapshot(draws,KINO_V133_START,new Date('2026-11-01T16:00:00Z'));
  assert.equal(snapshot.algorithm,'kino-v13.3');
  assert.deepEqual(snapshot.hybridPlan,{diversified:160,directed:40,families:8,familySize:5});
  assert.equal(snapshot.plays.length,200);
  assert.equal(new Set(snapshot.plays.map(play=>play.numbers.join(','))).size,200);
  assert.equal(snapshot.coverageExposure?.reduce((sum,count)=>sum+count,0),2000);
  assert.ok(snapshot.coverageExposure?.every(count=>count===23||count===24));
  assert.equal(snapshot.excludedByDelay?.length,0);
  assert.equal(kinoSnapshotSchema.safeParse(snapshot).success,true);
});
test('saved portfolios accept legacy profiles and keep the current hybrid fully exploratory',async()=>{
  const {readKinoSnapshots}=await import('../lib/super-kino-portfolio-store.ts');
  const snapshots=await readKinoSnapshots();
  assert.equal(snapshots[0].algorithm,kinoAlgorithmForDate(snapshots[0].targetDate));
  assert.equal(snapshots[0].plays.filter(play=>play.profile==='exploratoria').length,snapshots[0].plays.length);
  assert.equal(snapshots[0].plays.filter(play=>play.quickHot).length,0);
  if(snapshots[0].algorithm==='kino-v15') {
    assert.equal(snapshots[0].coverageExposure?.filter(x=>x===24).length,68);
    assert.equal(snapshots[0].plays.length,200);
  } else if(snapshots[0].algorithm==='kino-v14') {
    assert.equal(snapshots[0].rankingModel?.targetDate,snapshots[0].targetDate);
    assert.equal(new Set(snapshots[0].rankingModel?.ranking.map(row=>row.number)).size,84);
    assert.equal(snapshots[0].plays.length,200);
  } else if(snapshots[0].algorithm==='kino-v12'||snapshots[0].algorithm==='kino-v13.3') assert.equal(snapshots[0].coverageExposure?.length,84);
  else assert.equal(snapshots[0].persistentTopNumbers?.length,20);
  assert.ok(snapshots.some(snapshot=>snapshot.algorithm==='kino-v2'));
});
test('weekly prize tracking stays frozen after it is recorded',async()=>{
  const {freezeKinoPrizeSummaries,summarizeKinoPrizes}=await import('../lib/super-kino.ts');
  const {readKinoSnapshots}=await import('../lib/super-kino-portfolio-store.ts');
  const snapshots=await readKinoSnapshots();
  const snapshot=snapshots.find(item=>item.targetDate==='2026-10-06');
  const draw=draws.find(item=>item.date==='2026-10-06');
  assert.ok(snapshot&&draw);
  const tuesday={groups:[{amount:80,count:3,total:240}],winningPlays:3,total:240};
  assert.deepEqual(summarizeKinoPrizes(snapshot,draw),tuesday);
  assert.deepEqual(snapshot.prizeSummary,tuesday);
  const wednesday=snapshots.find(item=>item.targetDate==='2026-10-07');
  const recordedWednesday={groups:[{amount:300,count:1,total:300},{amount:80,count:3,total:240},{amount:60,count:2,total:120}],winningPlays:6,total:660};
  assert.deepEqual(wednesday?.prizeSummary,recordedWednesday);
  assert.ok(wednesday?.prizeDrawNumbers?.includes(25));
  assert.equal(wednesday?.prizeDrawNumbers?.includes(27),false);
  const currentWednesdayDraw=draws.find(item=>item.date==='2026-10-07');
  assert.ok(wednesday&&currentWednesdayDraw&&wednesday.prizeDrawNumbers);
  assert.deepEqual(summarizeKinoPrizes(wednesday,{...currentWednesdayDraw,numbers:wednesday.prizeDrawNumbers}),recordedWednesday);
  const changedDraw={...draw,numbers:Array.from({length:20},(_,index)=>index+1)};
  assert.deepEqual(freezeKinoPrizeSummaries([snapshot],[changedDraw])[0].prizeSummary,tuesday);
});

test('portfolio storage keeps one bounded file per indexed draw',async()=>{
  const directory=new URL('../data/super-kino-portfolios/',import.meta.url);
  const dates=JSON.parse(fs.readFileSync(new URL('index.json',directory),'utf8')) as string[];
  const files=fs.readdirSync(directory).filter(file=>file.endsWith('.json')&&file!=='index.json').sort().reverse();
  assert.deepEqual(files,dates.map(date=>`${date}.json`));
  assert.equal(new Set(dates).size,dates.length);
  for(const date of dates){
    const file=new URL(`${date}.json`,directory);
    assert.ok(fs.statSync(file).size<1_000_000);
    assert.equal(JSON.parse(fs.readFileSync(file,'utf8')).targetDate,date);
  }
});

test('full year includes every published date and documents no-draw days',async()=>{
  const {kinoDates,isKinoNoDraw,kinoYearStart}=await import('../lib/super-kino-clock.ts');
  const known=new Set(draws.map(d=>d.date));
  assert.deepEqual(kinoDates('2025-10-06','2026-10-05').filter(date=>!known.has(date)&&!isKinoNoDraw(date)),[]);
  assert.equal(draws.filter(d=>d.date>='2025-10-06'&&d.date<='2026-10-05').length,355);
  assert.equal(kinoYearStart('2024-02-29'),'2023-02-28');
});
test('new portfolio contains 120 unique exploratory plays with at least 25 percent quick-hot',async()=>{
  const {buildKinoSnapshot,formatKinoPortfolioText,getKinoStaleNumbers}=await import('../lib/super-kino.ts');
  const snapshot=buildKinoSnapshot(draws,'2026-10-06',new Date('2026-10-06T16:00:00Z'));
  assert.equal(snapshot.algorithm,'kino-v7');
  assert.equal(snapshot.delayCutoff,'2026-09-06');
  assert.deepEqual(snapshot.excludedByDelay,[]);
  assert.deepEqual(getKinoStaleNumbers(draws,'2026-10-06'),[]);
  assert.equal(snapshot.plays.length,120);
  assert.equal(new Set(snapshot.plays.map(p=>p.numbers.join(','))).size,120);
  assert.deepEqual(snapshot.plays.map(play=>play.id),Array.from({length:120},(_,index)=>index+1));
  assert.ok(snapshot.plays.every(play=>play.profile==='exploratoria'));
  for(const play of snapshot.plays) assert.deepEqual([play.hot,play.middle,play.cold],[3,3,4]);
  assert.ok(snapshot.quickHotNumbers&&snapshot.quickHotNumbers.length>=3);
  assert.ok(snapshot.quickHotNumbers.every(item=>item.averageInterval>=1&&item.averageInterval<=2&&item.recentIntervals.length===3));
  const quickSet=new Set(snapshot.quickHotNumbers.map(item=>item.number));
  const reinforced=snapshot.plays.filter(play=>play.quickHot);
  assert.equal(reinforced.length,30);
  assert.ok(reinforced.every(play=>play.numbers.filter(number=>quickSet.has(number)).length===3));
  const text=formatKinoPortfolioText(snapshot);
  const playLines=text.split('\n').filter(line=>/^\d{3} \[/.test(line));
  assert.equal(playLines.length,120);
  assert.equal(playLines.filter(line=>line.includes('[RÁPIDA 1–2]')).length,30);
  assert.match(text,/120 JUGADAS EXPLORATORIAS/);
});
test('v9 starts on October 11 and v9.1 starts on October 12 without changing earlier portfolios',async()=>{
  const {buildKinoSnapshot,formatKinoPortfolioText,kinoSnapshotSchema}=await import('../lib/super-kino.ts');
  assert.equal(KINO_CANDIDATE_START,'2026-10-11');
  assert.equal(KINO_V91_START,'2026-10-12');
  assert.equal(kinoAlgorithmForDate('2026-10-10'),'kino-v7');
  assert.equal(kinoAlgorithmForDate('2026-10-11'),'kino-v9');
  assert.equal(kinoAlgorithmForDate('2026-10-12'),'kino-v9.1');
  const snapshot=buildKinoSnapshot(draws,'2026-10-11',new Date('2026-10-11T13:15:00Z'));
  assert.equal(snapshot.algorithm,'kino-v9');
  assert.equal(snapshot.plays.length,120);
  assert.equal(new Set(snapshot.plays.map(play=>play.numbers.join(','))).size,120);
  assert.deepEqual(snapshot.plays.map(play=>play.id),Array.from({length:120},(_,index)=>index+1));
  assert.ok(snapshot.plays.every(play=>play.profile==='exploratoria'));
  assert.ok(snapshot.plays.every(play=>play.hot===5&&play.middle===3&&play.cold===2));
  assert.deepEqual(snapshot.persistentTopNumbers,[46,12,27,69,43,49,64,11,22,24,31,59,71,74,84,5,9,16,17,19]);
  const persistent=new Set(snapshot.persistentTopNumbers);
  assert.ok(snapshot.plays.every(play=>play.numbers.filter(number=>persistent.has(number)).length>=3));
  assert.equal(createHash('sha256').update(JSON.stringify(snapshot.plays.map(play=>play.numbers))).digest('hex'),'cc26bbf41cf8a92f70b03ecacebaba82b9267bcdbd0e37e23aa2812ae1b73b00');
  assert.match(formatKinoPortfolioText(snapshot),/top 20 persistente/i);
  assert.equal(kinoSnapshotSchema.safeParse({...snapshot,persistentTopNumbers:snapshot.persistentTopNumbers.slice(0,19)}).success,false);
  const v91=buildKinoSnapshot(draws,'2026-10-12',new Date('2026-10-11T20:18:01.242Z'));
  assert.equal(v91.algorithm,'kino-v9.1');
  assert.equal(v91.plays.length,120);
  assert.equal(new Set(v91.plays.map(play=>play.numbers.join(','))).size,120);
  assert.ok(v91.plays.every(play=>play.hot===5&&play.middle===3&&play.cold===2));
  assert.equal(createHash('sha256').update(JSON.stringify(v91.plays.map(play=>play.numbers))).digest('hex'),'99bcabfbbf52e651d850958daf30b7537515fef2052656080f803704ddd82a90');
  assert.match(formatKinoPortfolioText(v91),/5 rotaciones intermedias antirredundancia/i);
  const changed=buildKinoSnapshot([...draws,{...draws[0],date:'2026-10-11'},{...draws[0],date:'2026-10-12'}],'2026-10-11',new Date('2026-10-11T13:15:00Z'));
  assert.deepEqual(changed,snapshot);
});
test('v9.3 becomes the main hybrid on October 15',async()=>{
  const {buildKinoSnapshot,kinoSnapshotSchema}=await import('../lib/super-kino.ts');
  assert.equal(KINO_V93_START,'2026-10-15');
  assert.equal(kinoAlgorithmForDate('2026-10-14'),'kino-v9.1');
  assert.equal(kinoAlgorithmForDate('2026-10-15'),'kino-v9.3');
  const snapshot=buildKinoSnapshot(draws,'2026-10-15',new Date('2026-10-15T16:00:00Z'));
  assert.equal(snapshot.algorithm,'kino-v9.3');
  assert.equal(snapshot.plays.length,120);
  const mixes=new Map<string,number>();
  snapshot.plays.forEach(play=>mixes.set(`${play.hot}/${play.middle}/${play.cold}`,(mixes.get(`${play.hot}/${play.middle}/${play.cold}`)??0)+1));
  assert.deepEqual(Object.fromEntries(mixes),{'10/0/0':25,'1/9/0':18,'0/9/1':17,'0/0/10':10,'4/3/3':20,'5/3/2':15,'3/3/4':15});
  assert.ok(snapshot.plays.every(play=>play.numbers.filter(number=>number>=1&&number<=9).length>=1&&play.numbers.filter(number=>number>=1&&number<=9).length<=3));
  let maximumOverlap=0;
  for(let left=0;left<snapshot.plays.length;left++) for(let right=left+1;right<snapshot.plays.length;right++) maximumOverlap=Math.max(maximumOverlap,snapshot.plays[left].numbers.filter(number=>snapshot.plays[right].numbers.includes(number)).length);
  assert.ok(maximumOverlap<=7);
  assert.equal(kinoSnapshotSchema.safeParse(snapshot).success,true);
  assert.deepEqual(snapshot.plays,buildKinoSnapshot([...draws].reverse(),'2026-10-15',new Date('2026-10-15T16:00:00Z')).plays);
});
test('v9.4 applies freshness, global frequency and average range allocation from October 16',async()=>{
  const {buildKinoSnapshot,kinoNineDayCutoff,kinoSnapshotSchema}=await import('../lib/super-kino.ts');
  assert.equal(KINO_V94_START,'2026-10-16');
  assert.equal(kinoAlgorithmForDate('2026-10-15'),'kino-v9.3');
  assert.equal(kinoAlgorithmForDate('2026-10-16'),'kino-v9.4');
  assert.equal(kinoNineDayCutoff('2026-10-16'),'2026-10-07');
  const snapshot=buildKinoSnapshot(draws,'2026-10-16',new Date('2026-10-16T13:00:00Z'));
  assert.equal(snapshot.algorithm,'kino-v9.4');
  assert.equal(snapshot.maximumDaysWithoutAppearance,9);
  assert.equal(snapshot.minimumGlobalAppearances,4);
  assert.equal(snapshot.recoveryPlayCount,15);
  assert.equal(snapshot.concentrationPlayCount,30);
  assert.equal(snapshot.rangeModel?.length,9);
  assert.equal(snapshot.rangeModel?.filter(range=>range.dominant).length,3);
  assert.ok(snapshot.rangeModel?.filter(range=>range.dominant).some(range=>range.range===4));
  assert.equal(snapshot.delayCutoff,'2026-10-07');
  assert.equal(snapshot.plays.length,120);
  assert.equal(new Set(snapshot.plays.map(play=>play.numbers.join(','))).size,120);
  const prior=draws.filter(draw=>draw.date>=KINO_ANALYSIS_START&&draw.date<'2026-10-16');
  const frequency=new Map<number,number>();
  prior.forEach(draw=>draw.numbers.forEach(number=>frequency.set(number,(frequency.get(number)??0)+1)));
  assert.ok(snapshot.plays.every(play=>play.numbers.every(number=>(frequency.get(number)??0)>3)));
  const recovery=new Set(snapshot.recoveryNumbers);
  assert.ok(snapshot.plays.slice(0,105).every(play=>play.numbers.every(number=>prior.some(draw=>draw.date>='2026-10-07'&&draw.numbers.includes(number)))));
  assert.ok(snapshot.plays.slice(105).every(play=>play.numbers.some(number=>recovery.has(number))));
  assert.ok(snapshot.plays.every(play=>{const counts=Array.from({length:9},(_,range)=>play.numbers.filter(number=>Math.min(8,Math.floor((number-1)/10))===range).length);return counts[0]===2&&counts[2]>=1&&counts[2]<=2&&counts[8]>=1&&counts[8]<=2&&counts.every(count=>count<=4)}));
  const dominant=new Set(snapshot.rangeModel?.filter(range=>range.dominant).map(range=>range.range));
  assert.ok(snapshot.plays.filter((_,index)=>index%4===0).every(play=>Math.max(...[...dominant].map(range=>play.numbers.filter(number=>Math.min(8,Math.floor((number-1)/10))===range).length))>=2));
  assert.equal(kinoSnapshotSchema.safeParse(snapshot).success,true);
  assert.deepEqual(snapshot.plays,buildKinoSnapshot([...draws].reverse(),'2026-10-16',new Date('2026-10-16T13:00:00Z')).plays);
});
test('v9.4 retrospective reconstruction uses only information prior to each draw',async()=>{
  const {buildKinoV94RetrospectiveSnapshot}=await import('../lib/super-kino.ts');
  const snapshot=buildKinoV94RetrospectiveSnapshot(draws,'2026-10-14');
  assert.equal(snapshot.algorithm,'kino-v9.4');
  assert.equal(snapshot.analysisTo<'2026-10-14',true);
  assert.equal(snapshot.concentrationPlayCount,30);
  assert.deepEqual(snapshot.plays,buildKinoV94RetrospectiveSnapshot(draws.filter(draw=>draw.date<'2026-10-14'),'2026-10-14').plays);
});
test('v9.4 completes the next production portfolio after the October 17 draw',async()=>{
  const {buildKinoSnapshot}=await import('../lib/super-kino.ts');
  const snapshot=buildKinoSnapshot(draws,'2026-10-19',new Date('2026-10-18T16:49:00Z'));
  assert.equal(snapshot.plays.length,120);
  assert.equal(new Set(snapshot.plays.map(play=>play.numbers.join(','))).size,120);
  assert.deepEqual(snapshot.plays.map(play=>play.id),Array.from({length:120},(_,index)=>index+1));
  assert.ok(snapshot.plays.every(play=>play.numbers.filter(number=>number<=10).length===2&&play.numbers.some(number=>number>=21&&number<=30)&&play.numbers.some(number=>number>=81)));
});
test('v9.4 completes the October 22 portfolio when the middle group has no 80-range number',async()=>{
  const {buildKinoSnapshot,kinoSnapshotSchema}=await import('../lib/super-kino.ts');
  const snapshot=buildKinoSnapshot(draws,'2026-10-22',new Date('2026-10-22T17:00:00Z'));
  assert.equal(snapshot.plays.length,120);
  assert.equal(new Set(snapshot.plays.map(play=>play.numbers.join(','))).size,120);
  assert.ok(snapshot.plays.every(play=>play.numbers.filter(number=>number<=10).length===2&&play.numbers.some(number=>number>=21&&number<=30)&&play.numbers.some(number=>number>=81)));
  assert.equal(kinoSnapshotSchema.safeParse(snapshot).success,true);
});
test('v9.4 derives nearby group mixes instead of relying on dated exceptions',()=>{
  const mixes=kinoAdaptiveMixes([1,9,0]);
  assert.deepEqual(mixes[0],[1,9,0]);
  assert.deepEqual(mixes[1],[2,8,0]);
  assert.ok(mixes.every(mix=>mix.reduce((sum,count)=>sum+count,0)===10));
  assert.ok(mixes.every(mix=>mix.reduce((sum,count,index)=>sum+Math.abs(count-[1,9,0][index]),0)<=6));
});
test('v9.4 builds every historical production cutoff and the next portfolio',async()=>{
  const {buildKinoSnapshot,kinoSnapshotSchema}=await import('../lib/super-kino.ts');
  const targets=[...new Set([...draws.filter(draw=>draw.date>=KINO_V94_START&&draw.date<KINO_V10_START).map(draw=>draw.date),'2026-10-22'])].sort();
  for(const target of targets) {
    const snapshot=buildKinoSnapshot(draws,target,new Date(`${target}T13:00:00Z`));
    assert.equal(snapshot.plays.length,120,target);
    assert.equal(new Set(snapshot.plays.map(play=>play.numbers.join(','))).size,120,target);
    assert.equal(kinoSnapshotSchema.safeParse(snapshot).success,true,target);
  }
});
test('v10 scales the v9.4 strategy to 200 unique plays without future leakage',async()=>{
  const {buildKinoV10RetrospectiveSnapshot,kinoSnapshotSchema}=await import('../lib/super-kino.ts');
  const snapshot=buildKinoV10RetrospectiveSnapshot(draws,'2026-10-22');
  assert.equal(snapshot.algorithm,'kino-v10');
  assert.equal(snapshot.plays.length,200);
  assert.equal(new Set(snapshot.plays.map(play=>play.numbers.join(','))).size,200);
  assert.deepEqual(snapshot.portfolioPlan,{core:200,recombination:0,underexposed:0,contrast:0});
  assert.equal(snapshot.recoveryPlayCount,25);
  assert.equal(snapshot.concentrationPlayCount,50);
  assert.deepEqual(snapshot.plays,buildKinoV10RetrospectiveSnapshot(draws.filter(draw=>draw.date<'2026-10-22'),'2026-10-22').plays);
  assert.equal(kinoSnapshotSchema.safeParse(snapshot).success,true);
});
test('v11 candidate diversifies strategies, keeps soft coverage and prevents future leakage',async()=>{
  const {buildKinoV11CandidatePlays,KINO_V11_CANDIDATE_PLAN}=await import('../lib/super-kino.ts');
  const candidate=buildKinoV11CandidatePlays(draws,'2026-10-31');
  assert.deepEqual(candidate.portfolioPlan,KINO_V11_CANDIDATE_PLAN);
  assert.equal(candidate.plays.length,200);
  assert.equal(new Set(candidate.plays.map(play=>play.numbers.join(','))).size,200);
  assert.deepEqual(candidate.plays,buildKinoV11CandidatePlays(draws.filter(draw=>draw.date<'2026-10-31'),'2026-10-31').plays);
  const exposure=Object.values(candidate.exposure);
  assert.ok(Math.min(...exposure)>=20);
  assert.ok(Math.max(...exposure)<=50);
  assert.ok(exposure.every(count=>count>0));
  assert.ok(candidate.plays.some(play=>play.numbers.filter(number=>number<=10).length===1));
  assert.ok(candidate.plays.some(play=>play.numbers.filter(number=>number<=10).length===2));
  assert.ok(candidate.plays.some(play=>play.numbers.includes(80)));
});
test('v12 activates on November 1 with 100/0 global coverage and no excluded numbers',async()=>{
  const {buildKinoSnapshot,kinoSnapshotSchema}=await import('../lib/super-kino.ts');
  assert.equal(kinoAlgorithmForDate(KINO_V12_START),'kino-v12');
  const snapshot=buildKinoSnapshot(draws,KINO_V12_START,new Date('2026-10-31T16:00:00Z'));
  assert.equal(snapshot.algorithm,'kino-v12');
  assert.equal(snapshot.plays.length,200);
  assert.equal(new Set(snapshot.plays.map(play=>play.numbers.join(','))).size,200);
  assert.deepEqual(snapshot.coverageBlend,{uniform:1,v10:0});
  assert.equal(snapshot.coverageExposure?.reduce((sum,value)=>sum+value,0),2000);
  assert.ok(snapshot.coverageExposure?.every(value=>value>0));
  assert.deepEqual([Math.min(...snapshot.coverageExposure!),Math.max(...snapshot.coverageExposure!)],[23,24]);
  assert.deepEqual(snapshot.excludedByDelay,[]);
  assert.equal(kinoSnapshotSchema.safeParse(snapshot).success,true);
  const withoutFuture=buildKinoSnapshot(draws.filter(draw=>draw.date<KINO_V12_START),KINO_V12_START,new Date('2026-10-31T16:00:00Z'));
  assert.deepEqual(snapshot.plays,withoutFuture.plays);
});
test('current strategy excludes low-frequency numbers delayed more than five days',async()=>{
  const {buildKinoSnapshot,KINO_STRATEGY_VERSION}=await import('../lib/super-kino.ts');
  const snapshot=buildKinoSnapshot(draws,'2026-10-26',new Date('2026-10-26T22:30:00Z'));
  const excluded=new Set(snapshot.excludedByDelay?.map(item=>item.number));
  assert.equal(snapshot.strategyVersion,KINO_STRATEGY_VERSION);
  assert.deepEqual([...excluded].sort((a,b)=>a-b),[3,15,45,52,54,56,61,66,80,83]);
  assert.ok(snapshot.plays.every(play=>play.numbers.every(number=>!excluded.has(number))));
  assert.ok(snapshot.plays.every(play=>play.numbers.filter(number=>number<=10).length===2));
});
test('v10 finishes when every eligible number is fresh and recovery is empty',async()=>{
  const {buildKinoSnapshot,kinoSnapshotSchema}=await import('../lib/super-kino.ts');
  const productionDraws=[...draws.filter(draw=>draw.date!=='2026-10-26'),{
    date:'2026-10-26',
    numbers:[1,2,10,18,19,23,24,28,31,33,34,42,44,46,54,56,58,66,69,71],
    source:'https://numeros.medios.com.do/leidsa/super-kino-tv/historial/2026-10/'
  }];
  const started=performance.now();
  const snapshot=buildKinoSnapshot(productionDraws,'2026-10-27',new Date('2026-10-27T01:25:59.000Z'));
  assert.equal(snapshot.plays.length,200);
  assert.equal(new Set(snapshot.plays.map(play=>play.numbers.join(','))).size,200);
  assert.deepEqual(snapshot.recoveryNumbers,[]);
  assert.equal(snapshot.recoveryPlayCount,0);
  assert.equal(kinoSnapshotSchema.safeParse(snapshot).success,true);
  assert.ok(performance.now()-started<10_000,'the October 27 regression must stay within the serverless CPU budget');
});
test('calendar-month cutoff handles short months and keeps numbers seen on the boundary',async()=>{
  const {getKinoStaleNumbers,kinoOneMonthCutoff}=await import('../lib/super-kino.ts');
  assert.equal(kinoOneMonthCutoff('2024-03-31'),'2024-02-29');
  assert.equal(kinoOneMonthCutoff('2026-03-31'),'2026-02-28');
  const boundaryDraw={...draws[0],date:'2026-09-06',numbers:Array.from({length:20},(_,index)=>index+1)};
  const stale=getKinoStaleNumbers([boundaryDraw],'2026-10-06');
  assert.equal(stale.some(item=>item.number===1),false);
  assert.deepEqual(stale.find(item=>item.number===21),{number:21,lastDate:null});
});
test('numbers older than one month are excluded from every generated play',async()=>{
  const {buildKinoSnapshot,kinoSnapshotSchema}=await import('../lib/super-kino.ts');
  const withoutRecent84=draws.map(draw=>{
    if(draw.date<'2026-09-06'||draw.date>='2026-10-06'||!draw.numbers.includes(84)) return draw;
    const replacement=Array.from({length:83},(_,index)=>index+1).find(number=>!draw.numbers.includes(number));
    assert.ok(replacement);
    return {...draw,numbers:draw.numbers.map(number=>number===84?replacement:number)};
  });
  const snapshot=buildKinoSnapshot(withoutRecent84,'2026-10-06',new Date('2026-10-06T16:00:00Z'));
  assert.deepEqual(snapshot.excludedByDelay,[{number:84,lastDate:null}]);
  assert.equal(snapshot.plays.some(play=>play.numbers.includes(84)),false);
  assert.equal(kinoSnapshotSchema.safeParse({...snapshot,plays:snapshot.plays.map((play,index)=>index?play:{...play,numbers:[...play.numbers.slice(0,9),84].sort((a,b)=>a-b)})}).success,false);
});
test('snapshot rejects late creation and excludes target and future outcomes',async()=>{
  const {buildKinoSnapshot}=await import('../lib/super-kino.ts');
  const now=new Date('2026-10-06T16:00:00Z');
  const original=buildKinoSnapshot(draws,'2026-10-06',now);
  const changed=buildKinoSnapshot([...draws,{...draws[0],date:'2026-10-06'},{...draws[0],date:'2026-10-07'}],'2026-10-06',now);
  assert.deepEqual(original,changed);
  assert.throws(()=>buildKinoSnapshot(draws,'2026-10-06',new Date('2026-10-07T00:55:00Z')));
});
test('award totals use saved plays and saved prizes, including zero hits',async()=>{
  const {buildKinoPostgame,buildKinoSnapshot,evaluateKinoSnapshot}=await import('../lib/super-kino.ts');
  const snapshot=buildKinoSnapshot(draws,'2026-10-06',new Date('2026-10-06T16:00:00Z'));
  const target=snapshot.plays[0];
  const other=Array.from({length:84},(_,i)=>i+1).filter(n=>!target.numbers.includes(n));
  const draw={...draws[0],date:'2026-10-06',numbers:[...target.numbers,...other.slice(0,10)]};
  const before=JSON.stringify(snapshot);
  const result=evaluateKinoSnapshot(snapshot,draw);
  assert.equal(result[0].plays[0].hits,10);assert.equal(result[0].plays[0].prize,25000000);
  assert.equal(result.length,1);assert.equal(result[0].profile,'exploratoria');assert.equal(result[0].cost,3000);
  assert.equal(result[0].net,result[0].total-3000);
  const postgame=buildKinoPostgame(snapshot,draw);
  assert.equal(postgame.maximumHits,10);assert.equal(postgame.playCount,120);assert.equal(postgame.coveredWinningNumbers.length,20);
  assert.equal(postgame.ranges.reduce((sum,range)=>sum+range.actual,0),20);assert.equal(postgame.hitDistribution.reduce((sum,item)=>sum+item.count,0),120);
  assert.equal(evaluateKinoSnapshot(snapshot,{...draw,numbers:other.slice(0,20)})[0].plays[0].prize,80);
  assert.equal(JSON.stringify(snapshot),before);
  assert.throws(()=>evaluateKinoSnapshot(snapshot,{...draw,date:'2026-10-07'}));
});
test('Dominican polling and closure boundaries work across midnight and Sundays',async()=>{
  const {kinoExpectedDate,kinoTargetDate}=await import('../lib/super-kino-clock.ts');
  assert.equal(kinoExpectedDate(new Date('2026-10-07T00:59:59Z')),'2026-10-05');
  assert.equal(kinoExpectedDate(new Date('2026-10-07T01:00:00Z')),'2026-10-06');
  assert.equal(kinoExpectedDate(new Date('2026-10-07T04:01:00Z')),'2026-10-06');
  assert.equal(kinoExpectedDate(new Date('2026-10-04T19:59:59Z')),'2026-10-03');
  assert.equal(kinoExpectedDate(new Date('2026-10-04T20:00:00Z')),'2026-10-04');
  assert.equal(kinoTargetDate(new Date('2026-10-07T00:54:00Z')),'2026-10-06');
  assert.equal(kinoTargetDate(new Date('2026-10-07T00:55:00Z')),'2026-10-07');
});
test('a malformed historical row cannot discard its valid neighbors',async()=>{
  const {parseEnloteriaKino}=await import('../lib/remote-super-kino.ts');
  const html=`Resultados de Super Kino TV del 18 de noviembre de 2025. Números ganadores: ${Array(20).fill(70).join(', ')}. Resultados de Super Kino TV del 19 de noviembre de 2025. Números ganadores: ${draws[0].numbers.join(', ')}.`;
  const parsed=parseEnloteriaKino(html,draws[0].source);assert.equal(parsed.length,1);assert.equal(parsed[0].date,'2025-11-19');
});
