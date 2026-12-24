# Concentración en dos rangos · 24/12/2026

Piloto retrospectivo ejecutado, sin adopción. [Protocolo](PROTOCOLO.md) · [Resultados por fecha y semilla](cuotas-241226.json) · [Resumen](resumen.py).

70 sorteos del 15/10 al 23/12, 10 rotaciones por fecha y 200 jugadas por rotación. 140.000 jugadas por estrategia. Los porcentajes indican carteras con una o más jugadas en el umbral. Las rotaciones comparten ganador. El control cambia también el conjunto de candidatos y los pesos, así que no aísla el efecto de la cuota.

| Reserva | ≥6 | ≥7 | ≥8 | ≥9 | 10 | Diferencia ≥6 vs V14 en puntos e intervalo simultáneo aproximado |
|---|---:|---:|---:|---:|---:|---|
| V14 |59,29|20,57|3,00|0,14|0| referencia |
| 2+2 |70,00|22,71|2,71|0,14|0| +10,71 [4,31 a 17,12] |
| 1+1 |69,71|21,00|2,14|0|0| +10,43 [−0,51 a 21,37] |
| Sin reserva |68,57|21,57|2,00|0,29|0| +9,29 [−0,03 a 18,60] |
| Uniforme 84 |86,43|22,71|1,86|0,14|0| +27,14 [15,12 a 39,16] |

| Reserva | Exactos 6 / 7 / 8 / 9 / 10 | Total ≥6 | Fechas ≥6 por semilla (de 70) | ≥6 antes y desde el 08/12 (%) |
|---|---|---:|---|---|
| V14 |1649 / 252 / 26 / 1 / 0|1928|37–44|63,9 / 43,8|
| 2+2 |1427 / 225 / 19 / 1 / 0|1672|42–56|74,8 / 53,8|
| 1+1 |1355 / 182 / 16 / 0 / 0|1553|44–55|71,5 / 63,8|
| Sin reserva |1316 / 186 / 12 / 2 / 0|1516|43–54|70,6 / 61,9|
| Uniforme 84 |1257 / 169 / 13 / 1 / 0|1440|56–64|87,0 / 84,4|

La semilla original reprodujo en orden 3.200 jugadas emitidas del 08 al 23/12. En esas 16 fechas reales V14 obtuvo 34 jugadas de seis y tres de siete repartidas en seis días. Las demás carteras son simuladas. V14 acumuló aciertos en menos días. Si cada sorteo es uniforme e independiente, cada combinación individual tiene la misma probabilidad marginal. La ventaja observada en cantidad no se puede extrapolar. No se midió rentabilidad. Los intervalos suponen independencia entre fechas y no corrigen la exploración histórica previa.

Para frecuencia de días 6+, validar uniforme y 2+2 en paralelo con V14, congeladas antes de cada nuevo sorteo. Para 2+2 el límite inferior aún queda por debajo del umbral práctico de cinco puntos. Fijar tamaño con varianza pareada antes de reabrir como confirmatorio. No hay base para elegir por 8–10.

## Reproducción

Con Node 22.23.5 y el marcador externo de [aislamiento](../../../agentic/phases-6-10.md), usar la proyección del protocolo en fixture.json (array ascendente de objetos date, numbers y, desde el 08/12, saved con las matrices de plays[].numbers en orden, JSON compacto sin salto final). Incluir PROTOCOLO.md idéntico. Ejecutar npm run experiment:isolated -- study-kino-quotas.ts /ruta/absoluta/fixture. El archivo exclusivo experiments/cuotas-241226.json incluye hashes SHA-256, versión y conteos exactos 6–10 por rotación. q=0 elimina reserva, q=-1 es uniforme. Ejecutar python3 resumen.py junto al JSON para tabular.
