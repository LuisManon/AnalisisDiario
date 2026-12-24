# Presupuesto V14 · piloto retrospectivo del 24/12/2026

[Protocolo](PROTOCOLO.md) · [Rotación original por día](diario.csv) · [Corrida completa](presupuesto-241226.json). Fechas del 15/10 al 23/12 de 2026. RD$25 por jugada. Premios brutos de 0, 5, 6, 7, 8, 9 y 10 aciertos. Tabla de las 69 carteras disponibles imputada también el 21/10. ROI = (premios − inversión) / inversión.

| Jugadas | Inversión | Premios originales | Neto | ROI | Exactos 6/7/8/9/10 | Días ≥6 |
|---|---:|---:|---:|---:|---|---:|
|200|350000|223800|−126200|−36,06%|175/17/5/0/0|41|
|150|262500|166560|−95940|−36,55%|130/10/4/0/0|38|
|100|175000|111440|−63560|−36,32%|87/3/3/0/0|31|
|50|87500|61000|−26500|−30,29%|45/2/2/0/0|23|
|25|43750|42060|−1690|−3,86%|22/2/2/0/0|16|

Diez rotaciones sobre los mismos 70 ganadores. Intervalos descriptivos simultáneos de diferencia de ROI frente a 200, en puntos porcentuales.

| Jugadas | Premios medios | ROI medio | ROI mediano | ROI medio sin 9+ | Intervalo | Exactos acumulados 6/7/8/9/10 en diez rotaciones |
|---|---:|---:|---:|---:|---|---|
|200|225936|−35,45%|−37,79%|−41,16%|Referencia|1649/252/26/1/0|
|150|155872|−40,62%|−41,81%|−40,62%|−20,73 a 10,38|1227/192/21/0/0|
|100|103856|−40,65%|−40,21%|−40,65%|−21,21 a 10,80|814/128/14/0/0|
|50|54022|−38,26%|−39,45%|−38,26%|−19,74 a 14,11|416/73/8/0/0|
|25|27304|−37,59%|−42,56%|−37,59%|−24,26 a 19,97|212/35/4/0/0|

Los 700 controles coinciden con el estudio híbrido. Solo las 16 carteras completas originales desde el 08/12 corresponden a emisiones V14. Las reducciones son simulaciones. La selección de 25 conservó dos ochos en la rotación original. El único nueve de toda la corrida quedó fuera de todos los recortes. No hay superioridad porcentual demostrada. Menor exposición y menor cobertura al recortar. Sin adopción. Para reabrir, usar fechas nuevas con selecciones congeladas y potencia calculada para premios raros.

Reproducir con el fixture de [cuotas V14](../cuotas-v14/README.md), agregando este protocolo como presupuesto.md. Ejecutar npm run experiment:isolated -- study-kino-quotas.ts /ruta/absoluta/fixture --budget. Ejecutar resumen.py en una copia sin diario.csv conservando la carpeta hermana hibrida-100-60-40 para el cotejo. Fuente anterior preservada en esa carpeta como fuente-original.ts.txt.
