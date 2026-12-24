# Calor de rangos · piloto ejecutado sin adopción

[Protocolo](PROTOCOLO.md) · [Carteras y ranking del 24/12](carteras-241226.json) · [Conteos por fecha y rotación](calor-241226.json). Muestra ya estudiada del 15/10 al 23/12/2026. No son apuestas verificadas ni una prueba prospectiva. El corte 80/84 es una hipótesis por primera aparición observada. Los tres rangos superiores del 24/12 son 01–12, 37–48 y 49–60, con desviaciones estandarizadas 0,98, 0,46 y 0,32. Ninguna es extrema. La cartera A usa todos los números de 9 a 47 veces. La B los usa 23 o 24 veces. En ambas se comprobó un máximo de cuatro números compartidos por par.

Resultados acumulados en diez rotaciones de 200 jugadas por fecha. Premios medios por recorrido de RD$350.000, incluidos 0 y 5 aciertos. La tabla del 21/10 se imputa como en el estudio anterior.

| Método | 6 / 7 / 8 / 9 / 10 exactos | Carteras 6+ de 700 | Premios medios | ROI medio | Premios semilla 0 |
|---|---|---:|---:|---:|---:|
| A calor |1271 / 168 / 9 / 1 / 0|597|180500|−48,43%|154100|
| B equilibrada |1277 / 169 / 12 / 3 / 0|617|225926|−35,45%|157080|
| V14 |1649 / 252 / 26 / 1 / 0|415|225936|−35,45%|223800|
| Uniforme |1257 / 169 / 13 / 1 / 0|605|185644|−46,96%|185940|

Los nueves de B ocurrieron el 20/11 (semilla 9), 26/11 (2) y 18/12 (7). El de A el 13/12 (1). Ninguna semilla original obtuvo nueve o diez. En B, siete rotaciones no alcanzaron nueve. Sin los premios de nueve, B promedia RD$165.926 y V14 RD$205.936. No hay evidencia suficiente de ventaja en el objetivo primario. No reabrir ajustando fechas o semillas. Para validar, congelar por separado antes de nuevos sorteos y planificar con potencia suficiente.

En sorteo uniforme de 20 entre 84, P(X=k)=C(20,k)C(64,10−k)/C(84,10). La unión para 200 jugadas queda acotada por 200 veces la probabilidad individual, 0,079204% para 9+ y 0,0013384% para 10. Las 70 fechas no bastan para resolver diferencias tan raras. Evitar repetir subconjuntos de cinco reduce redundancia, no demuestra más probabilidad de nueve.

Reproducir con Node 22.23.5 y fixture externo marcado según phases-6-10, con draws.json y PROTOCOLO.md según protocolo. Ejecutar npm run experiment:isolated -- study-kino-heat.ts /ruta/absoluta/fixture. Usar resumen.py junto a las dos salidas en una carpeta nueva con la carpeta hermana hibrida-100-60-40 para las referencias. El script de resumen crea los CSV sin sobrescribir archivos.
