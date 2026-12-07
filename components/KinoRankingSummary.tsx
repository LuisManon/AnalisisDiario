import type { KinoRankedModel } from "../lib/kino-ranked-ranges";
export function KinoRankingSummary({ model }: { model: KinoRankedModel }) {
  const dominant = model.dominantRanges.map(index => model.ranges[index]);
  return <section className="kinoRankingSummary" aria-label="Ranking guardado de Kino V14">
    <header><div><span className="panelLabel">V14 · Ranking y rotación por fecha</span><h3>Prospectos y rangos de esta cartera</h3></div><small>{model.sampleSize} sorteos · {model.analysisFrom} a {model.analysisTo}</small></header>
    <p>200 combinaciones diferentes de 10 números. Seis números de los dos rangos dominantes y cuatro de otros rangos; al menos cuatro rangos por jugada.</p>
    <div className="kinoRankingRanges">{dominant.map((range,index) => <span key={range.index}><b>Rango {index+1}: {range.from}–{range.to}</b><small>{range.score.toFixed(1)} puntos medios por número</small></span>)}</div>
    <h4>Los 10 números con mayor puntuación</h4>
    <ol className="kinoRankingList">{model.ranking.slice(0,10).map(row => <li key={row.number}><strong>{String(row.number).padStart(2,"0")}</strong><div><b>{row.score.toFixed(1)} puntos</b><span>{row.appearances} salidas · {row.recentCount}/30 recientes</span><small>Presente en {row.recurringBlocks}/6 bloques · {row.gap} sorteos de ausencia</small></div></li>)}</ol>
    <p>Las jugadas rotan dentro de {model.candidateNumbers.length} candidatos. El top 10 es un ranking, no una combinación repetida 200 veces.</p>
    <details><summary>Cómo se construye y rota la cartera</summary><p>Salidas históricas 30%, frecuencia en 30 sorteos 35%, constancia en seis bloques de cinco sorteos 25% y presencia reciente 10%. Los rangos se ordenan por puntuación media de sus números, para comparar bandas de distinto tamaño.</p><p>120 jugadas usan 3+3 números de los rangos dominantes; 60 usan 4+2 y 20 usan 2+4. Las cuatro posiciones restantes se reparten por otros rangos. Cada fecha utiliza una semilla nueva y conserva la misma cartera en sus reintentos. Mayor ausencia reduce la puntuación de presencia reciente.</p><p>Son puntuaciones descriptivas, no probabilidades calibradas ni rentabilidad demostrada. El ranking y la semilla quedan guardados con esta cartera.</p><small>Semilla: {model.seed}</small></details>
  </section>;
}
