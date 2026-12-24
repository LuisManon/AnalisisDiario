import { KINO_RANKED_BANDS, KINO_RANKED_WEIGHTS, type KinoRankedModel } from "../lib/kino-ranked-ranges.ts";
type Draw = {date:string;numbers:number[]};
// Frozen experimental replica permits pre-launch dates without relaxing production validation.
export const bandFor = (number: number) => KINO_RANKED_BANDS.findIndex(([from,to]) => number >= from && number <= to);
const percentile = (value: number, population: number[]) => (population.filter(item => item < value).length + (population.filter(item => item === value).length - 1) / 2) / (population.length - 1);
const scoreFor = (f: KinoRankedModel["ranking"][number]["factors"]) => Number((100 * (f.global * KINO_RANKED_WEIGHTS.global + f.recent * KINO_RANKED_WEIGHTS.recent + f.recurrence * KINO_RANKED_WEIGHTS.recurrence + f.freshness * KINO_RANKED_WEIGHTS.freshness)).toFixed(8));
const rowOrder = (a: KinoRankedModel["ranking"][number], b: KinoRankedModel["ranking"][number]) => b.score - a.score || b.recentCount - a.recentCount || b.appearances - a.appearances || a.number - b.number;
function rangeScores(ranking: KinoRankedModel["ranking"]) {
  return KINO_RANKED_BANDS.map(([from,to], index) => ({ index, from, to, score: Number((ranking.filter(row => row.number >= from && row.number <= to).reduce((sum,row) => sum + row.score,0) / (to - from + 1)).toFixed(8)) }));
}
function candidateNumbers(ranking: KinoRankedModel["ranking"], dominant: number[]) {
  return [...new Set([...ranking.slice(0,56).map(row => row.number), ...dominant.flatMap(index => ranking.filter(row => bandFor(row.number) === index).slice(0,4).map(row => row.number))])].sort((a,b) => a-b);
}
export function rank(sample:Draw[]){
  const recent = sample.slice(0,30);
  const rows = Array.from({ length: 84 }, (_,index) => {
    const number = index + 1, last = sample.findIndex(draw => draw.numbers.includes(number));
    return { number, appearances: sample.filter(draw => draw.numbers.includes(number)).length, recentCount: recent.filter(draw => draw.numbers.includes(number)).length,
      recurringBlocks: Array.from({ length: 6 }, (_,block) => recent.slice(block*5,block*5+5).some(draw => draw.numbers.includes(number))).filter(Boolean).length,
      gap: last < 0 ? sample.length : last, lastDate: last < 0 ? null : sample[last].date };
  });
  const ranking = rows.map(row => {
    const factors = { global: percentile(row.appearances,rows.map(r => r.appearances)), recent: percentile(row.recentCount,rows.map(r => r.recentCount)), recurrence: percentile(row.recurringBlocks,rows.map(r => r.recurringBlocks)), freshness: 1-percentile(row.gap,rows.map(r => r.gap)) };
    return { ...row, factors, score: scoreFor(factors) };
  }).sort(rowOrder);
  const ranges = rangeScores(ranking), dominantRanges = [...ranges].sort((a,b) => b.score-a.score || a.index-b.index).slice(0,2).map(range => range.index);
  return {ranking,dominantRanges,candidateNumbers:candidateNumbers(ranking,dominantRanges)};
}
export function randomFor(seed: string) {
  let state = 2166136261;
  for (const c of seed) state = Math.imul(state ^ c.charCodeAt(0),16777619);
  return () => { state = (state + 0x6d2b79f5) >>> 0; let value = Math.imul(state ^ (state >>> 15),state | 1); value ^= value + Math.imul(value ^ (value >>> 7),value | 61); return ((value ^ (value >>> 14)) >>> 0) / 4294967296; };
}
const pattern = (index: number) => index < 120 ? [3,3] : index < 180 ? [4,2] : [2,4];
export function build(model:ReturnType<typeof rank>,seed:string,q:number){
  const random=randomFor(seed),candidates=model.ranking.filter(row=>model.candidateNumbers.includes(row.number));
  const usage = Array<number>(85).fill(0), tickets: number[][] = [], seen = new Set<string>();
  for (let index = 0; index < 200; index++) {
    const quotas = q===6 ? pattern(index) : [q/2,q/2];
    let accepted = false;
    for (let attempt = 0; attempt < 128; attempt++) {
      const chosen: number[] = [], outsideUsage = Array<number>(9).fill(0);
      const pick = (rows: typeof candidates, count: number, outside = false) => {
        for (let position = 0; position < count; position++) {
          const available = rows.filter(row => !chosen.includes(row.number) && (!outside || outsideUsage[bandFor(row.number)] < 2));
          if (!available.length) throw new Error("V14 no tiene candidatos suficientes por rango.");
          const weights = available.map(row => (10 + row.score) ** 2 / (1 + usage[row.number] / 12));
          let point = random() * weights.reduce((sum,value) => sum+value,0), selected = available.at(-1)!;
          for (let i = 0; i < available.length; i++) { point -= weights[i]; if (point <= 0) { selected = available[i]; break; } }
          chosen.push(selected.number); if (outside) outsideUsage[bandFor(selected.number)]++;
        }
      };
      if(q<0){
        while(chosen.length<10){
          const n=1+Math.floor(random()*84);
          if(!chosen.includes(n)) chosen.push(n);
        }
      } else if(q===0) pick(candidates,10,true);
      else {
      model.dominantRanges.forEach((range,i) => pick(candidates.filter(row => bandFor(row.number) === range),quotas[i]));
      pick(candidates.filter(row => !model.dominantRanges.includes(bandFor(row.number))),10-q,true);
      }
      chosen.sort((a,b) => a-b);
      const key = chosen.join(",");
      if (seen.has(key) || tickets.some(ticket => ticket.every((number,i) => chosen[i]===number) || ticket.filter(number => chosen.includes(number)).length > 8)) continue;
      tickets.push(chosen); seen.add(key); chosen.forEach(number => usage[number]++); accepted = true; break;
    }
    if (!accepted) throw new Error(`V14 no pudo emitir la jugada ${index+1}; no se sustituye silenciosamente su estrategia.`);
  }
  return tickets;
}
