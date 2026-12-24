# B2 frente a B2+10 · 24/12/2026

Elegida B2 como referencia por simplicidad y cobertura observada. Sin superioridad demostrada ni activación. [Protocolo](PROTOCOLO.md) · [Registro](duel-241226.json) · [Comparación reproducible](resumen.py). Coincidieron los 700 bloques simulados de B2 con b2-limites-v1 y los 1400 histogramas históricos con b2-exposicion10-v1.

| Método | 9 exactos | 10 exactos | Sorteos 9+ | Premios simulados RD$ | ROI |
|---|---:|---:|---:|---:|---:|
| B2 |5576|99|5670|20011735300|−42,82%|
| B2+10 |5516|112|5628|20319468580|−41,94%|

Siete millones de sorteos comunes, RD$35.000 millones por brazo. Las dos acertaron 9+ en 3520 sorteos, solo B2 en 2150 y solo B2+10 en 2108. Diferencia B2+10 menos B2 por millón −6 [−24,27 a 12,27], intervalo pareado 95% descriptivo. Los trece premios máximos adicionales aportan RD$325 millones, más que los RD$307.733.280 de diferencia total. La esperanza uniforme es −43,30% en ambas. Los números reforzados vienen de fechas históricas previas, no de la secuencia simulada.

| Método | 6/7/8/9/10 históricos acumulados | Premios medios | ROI medio | ROI mediano | ROI medio sin el 22/12 |
|---|---|---:|---:|---:|---:|
| B2 |1241/172/19/1/0|191980|−45,15%|−48,89%|−50,99%|
| B2+10 |1333/172/20/0/1|2674514|+664,15%|−49,80%|−50,21%|

70 fechas del 15/10 al 23/12, 10 rotaciones sobre los mismos sorteos. RD$350.000 por recorrido completo. Solo una rotación rentable por brazo por el boleto ya conocido del 22/12. Al retirar esa fecha completa, RD$345.000 de inversión por recorrido y ninguna rotación rentable. No hay reserva independiente ni cobro real. Reabrir solo con nuevos datos y reglas fijadas de antemano.

Usar Node 22.23.5 y el fixture externo de calor-84-v1 con este protocolo como duel.md. Ejecutar npm run experiment:isolated -- study-kino-heat.ts /ruta/absoluta/fixture --duel y python3 resumen.py junto al JSON con los registros hermanos de referencia. La fuente previa se archivó en b2-exposicion10-v1/fuente-auditoria.ts.txt.
