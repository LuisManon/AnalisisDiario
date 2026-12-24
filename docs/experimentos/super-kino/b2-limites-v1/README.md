# Límites B2 · 24/12/2026

Piloto cerrado sin adopción. [Protocolo](PROTOCOLO.md) · [Resultados por bloque](limits-241226.json) · [Cálculos y cotejo](resumen.py). Cada brazo conserva 200 jugadas de diez a RD$25 y 23 o 24 usos por número. Se verificaron los 19.900 pares de cada una de las 2.800 carteras y la identidad de B2 en los 700 bloques con el ensayo V14. Para tres coincidencias se intercambian números dentro de cada bloque, por lo que también cambia la construcción.

## Siete millones de sorteos compartidos

Inversión simulada RD$35.000 millones por variante. Los conteos de boletos son exactos. Un sorteo puede premiar varias jugadas. Última columna en sorteos con 9+ por millón frente a cuatro, con intervalos pareados aproximados simultáneos.

| Máximo | 9 | 10 | Sorteos 9+ | Premios RD$ | ROI | Diferencia |
|---|---:|---:|---:|---:|---:|---|
| 3 |5358|89|5447|19712691700|−43,68%|−31,86 [−66,60 a 2,88]|
| 4 |5576|99|5670|20011735300|−42,82%|referencia|
| 5 |5604|98|5700|19990853340|−42,88%|+4,29 [−27,13 a 35,70]|
| 6 |5559|89|5645|19755419440|−43,56%|−3,57 [−35,06 a 27,92]|

## Margen matemático

Con 20 de 84 uniformes, cada boleto tiene p = [C(20,9) × 64 + C(20,10)] / C(84,10) de alcanzar 9+. La probabilidad de al menos uno en 200 boletos está entre 200p menos la suma de probabilidades conjuntas de cada par (Bonferroni) y 200p. Para cada par con k comunes, resumen.py suma las formas de elegir ganadores comunes, exclusivos y exteriores que dan 9+ a ambos. Se promedia sobre los 700 diseños por brazo. No depende del resultado observado.

| Límite | Cota inferior por millón | Cota superior por millón |
|---|---:|---:|
|3|791,9367|792,0386|
|4|791,8430|792,0386|
|5|791,7689|792,0386|
|6|791,7430|792,0386|

Las cotas son para la probabilidad media, no para los conteos observados. Frente al control, incluso alcanzar la cota superior solo añadiría como máximo 0,195666 por millón (1,37 en siete millones en esperanza). Esto descarta el efecto práctico prefijado de 50 por millón bajo el supuesto uniforme. Los intervalos de las cotas se solapan. La rentabilidad esperada es −43,30% en todos los brazos por linealidad. No hay razón para cambiar el límite en busca de más rentabilidad.

## Histórico común

70 fechas del 15/10 al 23/12, diez rotaciones por fecha. Premios medios por recorrido de RD$350.000, incluidos cero y cinco aciertos. Tabla común imputada el 21/10. Una jugada con nueve por brazo en total y ningún diez. No son compras reales.

| Límite | Fecha del nueve y rotación | Premios medios | Neto medio | ROI medio | ROI rotación 0 |
|---|---|---:|---:|---:|---:|
|3|10/11, 6|185474|−164526|−47,01%|−58,30%|
|4|22/12, 0|191980|−158020|−45,15%|+3,98%|
|5|03/12, 3|184640|−165360|−47,25%|−50,86%|
|6|03/12, 3|186708|−163292|−46,65%|−52,21%|

Al eliminar premios de 9 y 10 los cuatro promedios históricos caen RD$20.000 cada uno. Fechas ya exploradas. Reabrir solo con un objetivo distinto o nueva evidencia independiente que justifique revisar el modelo uniforme.

Para reproducir con Node 22.23.5, usar el fixture externo de calor-84-v1 y el protocolo como limits.md. Ejecutar npm run experiment:isolated -- study-kino-heat.ts /ruta/absoluta/fixture --limits. Ejecutar python3 resumen.py junto al registro manteniendo la carpeta hermana v14-b1-b2. Fuente anterior archivada en v14-b1-b2/fuente-original.ts.txt.
