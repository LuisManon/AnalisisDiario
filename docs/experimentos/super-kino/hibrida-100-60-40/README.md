# Rentabilidad de la híbrida frente a V14

Piloto retrospectivo, sin adopción. [Protocolo](PROTOCOLO.md) · [Desglose diario](diario.csv) · [Corrida](hibrida-241226.json). Cada recorrido de 70 sorteos cuesta RD$350,000 por estrategia. La recuperación incluye pagos de cero y cinco aciertos. ROI = (premios − inversión) / inversión.

| Estrategia | Original RD$ | Promedio RD$ | Mediana RD$ | ROI promedio | Días con ganancia promedio |
|---|---:|---:|---:|---:|---:|
| V14 |223800|225936|217750|−35,45%|7,4|
| Híbrida |237300|215006|199500|−38,57%|5,2|
| Uniforme |185940|185644|164600|−46,96%|1,5|

Híbrida supera a V14 en 3 de 10 rotaciones (0, 3 y 9). Diferencia media de ROI −3,12 puntos, intervalo descriptivo del 95% de −8,72 a +2,48. Ambas comparten el único premio de nueve del 27/11 en la rotación 7. Sin él, los promedios bajan RD$20,000 en ambas. Sin decenas ganadoras. Del 08 al 23/12 la semilla original reproduce los 16 importes congelados V14, RD$38,260 frente a RD$33,900 simulados de híbrida con RD$80,000 presupuestados. No acredita compras. No sustituir V14 por esta mezcla con esta evidencia. Reabrir con fechas nuevas y carteras congeladas antes del sorteo.

Reproducción con el fixture de [cuotas V14](../cuotas-v14/README.md), misma huella de entradas y este protocolo como hibrida.md. Usar npm run experiment:isolated -- study-kino-quotas.ts /ruta/absoluta/fixture --hybrid y python3 resumen.py junto al resultado. La versión original del estudio previo queda en su carpeta como fuente-original.ts.txt.
