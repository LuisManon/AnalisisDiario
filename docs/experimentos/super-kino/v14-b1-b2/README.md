# V14 frente a B1 y B2 · 24/12/2026

Piloto ejecutado sin adopción. [Protocolo](PROTOCOLO.md) · [Registro](v14b-241226.json) · [Comprobaciones](resumen.py). Se reprodujeron los 700 bloques de B1 y B2 con sus histogramas de aciertos y frecuencias conjuntas de sorteos con 9+. Los 2.100 histogramas históricos coinciden con los estudios previos. Se usa el mismo flujo aleatorio, no una validación independiente.

## Simulación uniforme

Cada estrategia recibió los mismos siete millones de sorteos, a 200 jugadas de RD$25 cada una. Inversión teórica de RD$35.000 millones por estrategia. La tabla incluye todos los pagos, incluso por cero y cinco.

| Estrategia | 9 exactos | 10 | Sorteos con 9+ | Premios RD$ | ROI |
|---|---:|---:|---:|---:|---:|
| V14 concentrada |5567|88|5579|19719044680|−43,66%|
| B1 equilibrada con calor |5546|85|5629|19647610460|−43,86%|
| B2 equilibrada sin calor |5576|99|5670|20011735300|−42,82%|

Diferencias de sorteos con 9+ por millón e intervalos simultáneos descriptivos. B2 menos V14 +13 [−23,35 a 49,35], B1 menos V14 +7,14 [−29,13 a 43,41], B2 menos B1 +5,86 [−30,58 a 42,29]. V14 produjo 76 jugadas de 9+ adicionales a la primera del sorteo, B1 dos y B2 cinco. Los 11 dieces adicionales de B2 frente a V14 representan RD$275 millones de los RD$292.690.620 de diferencia. El ROI teórico uniforme es −43,30% para las tres por linealidad y distribución hipergeométrica marginal.

## Retrospectiva del 15 de octubre al 23 de diciembre de 2026

Los conteos suman las diez rotaciones sobre las mismas 70 fechas. Importes medios por recorrido de RD$350.000, con tabla común imputada el 21/10. No se acreditan compras.

| Estrategia | 9 | 10 | Premios medios RD$ | ROI medio | Premios medios sin 9+ | ROI rotación original |
|---|---:|---:|---:|---:|---:|---:|
| V14 |1|0|225936|−35,45%|205936|−36,06%|
| B1 |3|0|225926|−35,45%|165926|−55,12%|
| B2 |1|0|191980|−45,15%|171980|+3,98%|

B2 ganó en la rotación inicial por un nueve del 22/12. B1 obtuvo sus tres nueves en tres rotaciones diferentes. No hay evidencia suficiente para cambiar V14. Reabrir con fechas nuevas y carteras congeladas previamente.

Para reproducir, usar el fixture externo de calor-84-v1 y este protocolo como v14b.md con Node 22.23.5. Ejecutar npm run experiment:isolated -- study-kino-heat.ts /ruta/absoluta/fixture --v14. Usar resumen.py junto al JSON conservando los registros hermanos b1-b4-v1 e hibrida-100-60-40. Se archivaron las fuentes previas en b1-b4-v1 y presupuesto-v14 antes de extraer el modelo experimental compartido.
