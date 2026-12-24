# B2 con 30 apariciones de cada número del décimo sorteo anterior

Retrospectiva exploratoria del 24/12/2026 sin adopción. [Protocolo](PROTOCOLO.md) · [Registro](boost-241226.json) · [Desglose](diario.csv) · [Auditoría del boleto](audit-boost-241226.json).

70 objetivos del 15/10 al 23/12 de 2026, 10 rotaciones comunes y 200 boletos por fecha. Las 20 bolas de referencia ocupan 600 de 2000 posiciones frente a unas 476 en B2. Se sustituyeron en promedio 123,89 posiciones y se verificó exposición, unicidad y máximo cuatro números compartidos por pareja. Los 1400 histogramas de referencia coinciden con el ensayo anterior. Premios simulados brutos incluidos 0 y 5, misma tabla imputada el 21/10. Inversión por recorrido RD$350.000.

| Método | 6/7/8/9/10 acumulados | Días 6+ de 700 carteras | Premios medios | Neto medio | ROI medio | Mediana de premios | Media sin 9+ |
|---|---|---:|---:|---:|---:|---:|---:|
| V14 |1649/252/26/1/0|415|225936|−124064|−35,45%|217750|205936|
| B2 |1241/172/19/1/0|613|191980|−158020|−45,15%|178870|171980|
| B2+10 |1333/172/20/0/1|611|2674514|2324514|+664,15%|175710|174514|

Rotación 0, conteos y ROI: V14 175/17/5/0/0, −36,06%. B2 119/10/2/1/0, +3,98%. B2+10 136/6/3/0/1, +7092,75%. Una sola sustitución 42 por 43 en el boleto 98 del 22/12 convierte el nueve de B2 en diez. El 43 pertenece al 12/12. Se reprodujo desde cero sin ranking ni resultados objetivo para la construcción y se cotejó el ganador con [RDLotto](https://rdlotto.com/leidsa/super-kino-tv/2026-12-22). La semilla y el resultado de nueve ya se conocían al diseñar el piloto. No hubo apuesta ni cobro verificados.

Sin los RD$25 millones, B2+10 recupera RD$174.514 por recorrido (−50,14%). Sus nueve rotaciones restantes pierden dinero. Los intervalos normales previstos para la diferencia media en puntos son [−877,79; 2296,38] frente a B2 y [−900,34; 2299,53] frente a V14. Son inestables ante un único extremo y no permiten inferir superioridad. No reajustar con el boleto conocido. Solo reabrir con carteras congeladas antes de fechas nuevas.

Reproducir con Node 22.23.5, fixture externo draws.json de calor-84-v1 y protocolo como boost.md. Ejecutar npm run experiment:isolated -- study-kino-heat.ts /ruta/absoluta/fixture --boost y repetir con --audit-boost. Usar resumen.py junto al resultado en una copia sin diario.csv y con la carpeta hermana v14-b1-b2. Fuente previa a la auditoría preservada en fuente-original.ts.txt.
