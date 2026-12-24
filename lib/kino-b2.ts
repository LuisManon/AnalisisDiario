export const KINO_V15_START = "2026-12-24";
// Keep the exact namespace and shuffle order of the B2 reference (rotation zero).
export const b2Seed = (date: string) => "calor84/" + date + "/0";

function shuffleFor(date: string) {
  let state = 2166136261;
  for (const c of b2Seed(date)) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
  return (pool: number[]) => {
    const values = pool.slice();
    for (let i = values.length - 1; i > 0; i--) {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = Math.imul(state ^ (state >>> 15), state | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      const j = Math.floor(((value ^ (value >>> 14)) >>> 0) / 4294967296 * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
  };
}

export function buildB2(date: string) {
  const shuffle = shuffleFor(date);
  const order = shuffle(Array.from({length:84}, (_,i) => i+1));
  const tickets:number[][] = [];
  const used = order.map(() => [] as number[]);
  const counts = new Uint8Array(200);
  // Four rotating omissions per block give 68 numbers 24 uses, and 16 numbers 23.
  for (let block=0; block<25; block++) {
    const pool = order.filter((_,i) => (i-4*block+168)%84 >= 4);
    for (let attempt=0; ; attempt++) {
      if (attempt >= 20000) throw new Error("No se pudo completar el bloque de V15.");
      const shuffled = shuffle(pool);
      const batch = Array.from({length:8}, (_,i) => shuffled.slice(i*10,i*10+10));
      if (!batch.every(ticket => {
        counts.fill(0);
        for (const n of ticket) for (const i of used[n-1]) if (++counts[i]>4) return false;
        return true;
      })) continue;
      for (const ticket of batch) {
        for (const n of ticket) used[n-1].push(tickets.length);
        tickets.push(ticket.sort((a,b)=>a-b));
      }
      break;
    }
  }
  return {tickets,exposure:used.map(ids=>ids.length)};
}
