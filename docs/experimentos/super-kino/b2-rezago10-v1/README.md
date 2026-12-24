# B2 con rezago de diez sorteos · 24/12/2026

Piloto cerrado sin adopción. [Protocolo](PROTOCOLO.md) · [Desglose](diario.csv) · [Registro](lag10-241226.json) · [Resumen](resumen.py).

70 fechas del 15/10 al 23/12 de 2026, diez rotaciones compartiendo ganadores. Se observaron 5,157 coincidencias por sorteo con el décimo anterior en este subconjunto. En B2-10 unas 76,1 jugadas por cartera tomaron tres de los veinte números y el resto dos. Se comprobó igualdad exacta de exposición con B2 y reproducción de los 1400 histogramas de los controles. Solo se probó la agrupación, no sobreponderar los números anteriores.

| Método | 6 / 7 / 8 / 9 / 10 acumulados | Carteras con 6+ | Premios medios | Neto medio | ROI | Mediana premios | Premios medios sin 9+ |
|---|---|---:|---:|---:|---:|---:|---:|
|V14|1649/252/26/1/0|415|225936|−124064|−35,45%|217750|205936|
|B2|1241/172/19/1/0|613|191980|−158020|−45,15%|178870|171980|
|B2-10|1275/168/18/0/0|615|170220|−179780|−51,37%|169120|170220|

Inversión teórica RD$350.000 por recorrido, premios brutos de todas las categorías, tabla común asumida el 21/10. Rotación 0, aciertos exactos 6 a 10 y ROI: V14 175/17/5/0/0 y −36,06%, B2 119/10/2/1/0 y +3,98%, B2-10 124/19/1/0/0 y −53,13%. No se acreditan compras.

Diferencia de ROI en puntos de B2-10 frente a B2 −6,22 [−20,13 a 7,70] y frente a V14 −15,92 [−39,89 a 8,05]. Intervalos descriptivos simultáneos por fecha, aproximación sensible a premios raros y dependencia temporal. La diferencia frente a B2 sin premios de 9+ baja a RD$1.760 por recorrido. Sin evidencia para adoptar la regla. El rezago fue elegido con estas fechas ya vistas. Reabrir solo si una muestra nueva confirma independientemente la señal.

Reproducir con el fixture de calor-84-v1 y este protocolo como lag10.md. Usar npm run experiment:isolated -- study-kino-heat.ts /ruta/absoluta/fixture --lag10. Ejecutar resumen.py junto al JSON en una copia sin diario.csv y conservando la carpeta hermana v14-b1-b2. La fuente anterior se conserva en b2-limites-v1/fuente-original.ts.txt.
