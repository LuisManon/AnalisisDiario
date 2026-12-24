# B1–B4 · 24 de diciembre de 2026

Piloto ejecutado sin adopción. [Protocolo](PROTOCOLO.md) · [Conteos y hashes](b14-241226.json) · [Resumen reproducible](resumen.py). Ningún brazo demostró una ventaja en frecuencia de sorteos con algún 9+. Los 700 controles B1 coinciden con el ensayo anterior.

## Siete millones de sorteos uniformes comunes

Por brazo se evaluaron 1.400 millones de jugadas. Inversión teórica RD$35.000 millones. El total de jugadas con 9 o 10 puede superar los sorteos con al menos una.

| Diseño | 9 exactos | 10 | Sorteos 9+ | Premios RD$ | ROI | Diferencia de sorteos 9+ por millón frente a B1 e intervalo simultáneo aproximado |
|---|---:|---:|---:|---:|---:|---|
| B1 calor equilibrado |5546|85|5629|19647610460|−43,86%|base|
| B2 equilibrada sin calor |5576|99|5670|20011735300|−42,82%|+5,86 [−30,58 a 42,29]|
| B3 cuota variable |5516|113|5627|20335433840|−41,90%|−0,29 [−36,52 a 35,95]|
| B4 menor repetición de tríos |5477|88|5565|19712338600|−43,68%|−9,14 [−45,40 a 27,12]|

Para cada jugada P(k)=C(20,k)C(64,10−k)/C(84,10). Se esperan 5450,59 nueves y 93,68 dieces por brazo. Pagos en RD$ por 0/5/6/7/8/9/10 de 80/60/300/1000/10000/200000/25000000. ROI esperado de −43,30% para los cuatro. Cada diez añade 0,07143 puntos de ROI simulado. La diferencia de 28 dieces entre B3 y B1 aporta 2 puntos. Ningún contraste primario excluye cero. Esto no certifica equivalencia.

## Retrospectiva de 70 fechas del 15/10 al 23/12

Las 10 rotaciones comparten resultados históricos. Los aciertos se suman y el dinero se promedia por recorrido de RD$350.000. No se acreditan compras. Misma tabla asumida para el 21/10 sin cartera guardada.

| Diseño | 9 | 10 | Premios medios | Neto medio | ROI medio | Premios rotación 0 | ROI rotación 0 |
|---|---:|---:|---:|---:|---:|---:|---:|
|B1|3|0|225926|−124074|−35,45%|157080|−55,12%|
|B2|1|0|191980|−158020|−45,15%|363920|+3,98%|
|B3|0|0|154998|−195002|−55,71%|148480|−57,58%|
|B4|0|0|162428|−187572|−53,59%|171240|−51,07%|

B1 obtuvo nueve el 20/11 (9), 26/11 (2) y 18/12 (7). B2 el 22/12 (0). Sin ese premio la rotación 0 de B2 perdería RD$186.080. Datos ya explorados, sin validación independiente. Reabrir solo con nueva hipótesis y fechas prospectivas congeladas. No seleccionar la mejor rotación tras observar el resultado.

Reproducción con Node 22.23.5, fixture externo de calor-84-v1 y este protocolo como b14.md. Ejecutar npm run experiment:isolated -- study-kino-heat.ts /ruta/absoluta/fixture --compare. Ejecutar python3 resumen.py junto al JSON, conservando la carpeta hermana calor-84-v1. El primer sorteo de cada bloque se verifica por conteo directo. La fuente anterior está preservada en calor-84-v1/fuente-original.ts.txt.
