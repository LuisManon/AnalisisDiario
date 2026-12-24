# Calendario Loto Más y evidencia de juego selectivo

## Loto Más

Los resultados ganadores ya están en `data/results.json`; las carteras emitidas están en `data/portfolio-history.json`. La mejora permite recorrer semanas anteriores en Resultados, sin reconstruir carteras. [El calendario](../../components/LotoResultsCalendar.tsx) consulta GET `/api/portfolio?week=AAAA-MM-DD`, con la fecha del lunes. La semana seleccionada es independiente del sorteo objetivo y la clave de caché incluye ambas fechas. Los controles permiten anterior, siguiente y volver a la semana actual, sin avanzar a semanas futuras.

[La vista](../../lib/loto-portfolio-view.ts) conserva premio congelado como autoridad, distingue legado sin congelar y ausencia de cartera de un premio cero. El estado de ausencia de una semana pasada se compara con el día actual dominicano, no con el lunes navegado. No hay migraciones ni escrituras en GET. La congelación prospectiva existente no se aplica retroactivamente a registros sin tabla emitida.

## Quinielón

[La evaluación](../../lib/quinielon-decision.ts) describe resultados del grupo completo; no elige retrospectivamente al inversionista ganador. Separa Día/Noche, versión, cantidad de números, inversión, multiplicador e igualdad de importes. Compara el siguiente resultado de la misma tanda tras una ganancia o pérdida neta teórica. Una fecha ausente corta la secuencia. Los resultados del mismo día objetivo se excluyen por prudencia: no se presupone su disponibilidad histórica antes de una decisión.

La ventana descriptiva fija es de 28 días anteriores al objetivo, como máximo 56 archivos, con seis lecturas concurrentes y caché de cinco minutos. Solo se carga al pulsar Analizar Día y Noche; no en cada navegación. No se reconstruyen repartos ausentes. Un error de lectura produce 503 y no una falsa señal de apuesta. Se excluyen simulaciones, repartos inválidos, fechas futuras, versiones/importes incompletos y resultados sin confirmación explícita. `createdAt` no acredita por sí solo publicación previa en Git, ni compra de boletos. Los datos recibidos representan el archivo actual, no una instantánea de fuentes disponibles entonces. Las tasas son descriptivas y no una validación caminante de un modelo.

Con números equiponderados, el equilibrio es cantidad/multiplicador; para 48 números y pago 80, 60%. Bajo uniformidad la cobertura es 48%, con esperanza neta negativa. Si los importes difieren no se inventa un único umbral de tasa de acierto. La referencia de pago está en [la regla oficial](https://laprimera.do/el-quinielon/) y los importes utilizados son los de cada reparto guardado. No existe evidencia nueva que pruebe un porcentaje futuro a favor por haber ganado o perdido.

La respuesta del nuevo GET `/api/quinielon/decision` permanece en **esperar**, con probabilidad futura calibrada ausente. Esto es un bloqueo por falta de evidencia, no un modelo ya capaz de recomendar apuestas positivas. No se activa escalado para recuperar pérdidas. La preparación de repartos permanece disponible y no implica recomendación ni ejecución de apuestas. No hay registro de compras reales o saldo personal; por eso no se presenta el neto teórico como dinero efectivamente ganado o perdido.

## Super Kino TV

La selección anecdótica no tiene números o sorteos recuperables. No se recrea ni se presenta como evidencia. Se abre una [réplica sintética acotada](../experimentos/super-kino/seleccion-sin-patrones-v1/PROTOCOLO.md) del control uniforme ya existente frente a V13.3, a igual número de jugadas. Reutiliza generadores y métricas; no cambia algoritmos, fórmulas, semillas operativas, versiones, premios o carteras. El piloto requiere fixture externo marcado y permisos Node mediante `experiment:isolated`; sus salidas son inmutables y no usa históricos operativos.

## Verificación y recuperación

Pruebas: `tests/loto-portfolio-view.test.ts`, `tests/loto-view-equivalence.test.ts`, `tests/quinielon-decision.test.ts` y recorridos E2E de calendario y evaluación. Ejecutar `npm run verify` y `npm run test:e2e`, exigiendo integridad de fixtures. Comparar hashes de data/experiments antes y después. Retirar los componentes y la nueva ruta revierte estas capacidades sin migrar datos. El algoritmo operativo de Kino permanece intacto. Esta entrega de código local no autoriza ni acredita publicación o despliegue.

## Evidencia descriptiva observada al 7 de diciembre de 2026

[Agregados e identidades/hashes de los archivos](quinielon-evidence-2026-12-07.json), recuperables en Git mediante la revisión indicada. Período 9 de noviembre–6 de diciembre; 54 repartos confirmados y evaluables de 56 tandas posibles. Los dos repartos ausentes no se reconstruyeron. Grupo completo, versión tiers-v6, 48 números, inversión asignada RD$40,800 y pago potencial RD$68,000 por acierto.

| Tanda | Global | Después de ganancia neta | Después de pérdida neta |
| --- | --- | --- | --- |
| Día | 15/28 = 53.57% | 7/14 = 50.00% | 7/13 = 53.85% |
| Noche | 11/26 = 42.31% | 5/9 = 55.56% | 4/14 = 28.57% |

Ninguna de estas tasas descriptivas supera el 60% de equilibrio de esta estructura. No son una prueba de probabilidades futuras ni una comparación seleccionada con reserva independiente. Neto teórico total del período: −RD$435,200; no se presenta como pérdidas efectivamente pagadas por el usuario. Cambiar de tanda tras ganar/perder no tiene aquí una ventaja validada. La respuesta de la app continúa en esperar.

El piloto sintético de Kino terminó cerrado sin adopción: [resultados y artefactos](../experimentos/super-kino/seleccion-sin-patrones-v1/README.md). Se revisaron visualmente el calendario histórico de Loto y el panel de Quinielón en capturas Chromium de escritorio y móvil, además de comprobar navegación y ausencia de desbordamiento. No es certificación de Safari físico ni evaluación de rentabilidad futura.

## Asesor y diez prospectos por tanda — 7 de diciembre de 2026

El usuario autorizó combinar salidas, frecuencia y ausencia para obtener diez prospectos, mostrarlos en Reparto y publicar. `session-top10-v1` fue un ranking inicial (sustituido por el [asesor de historial completo](../../lib/quinielon-history-advisor.ts); código inicial eliminado el 24/12/2026) y separado del distribuidor histórico: no cambia sus fórmulas, importes, propietarios ni cuotas.

Se utilizan solo resultados explícitamente confirmados de la misma tanda, con fecha anterior al objetivo. Salidas: cantidad acumulada. Frecuencia: apariciones / cantidad de sorteos en los últimos 30 confirmados (o los disponibles). Ausencia: cantidad de sorteos confirmados observados desde su última aparición; si nunca aparece, se muestra como mínimo observado, no como antigüedad conocida. Fechas ausentes no se inventan como sorteos. Muestra mínima operativa de 20, sin interpretarla como tamaño suficiente para inferencia estadística.

Los tres factores se normalizan mediante percentiles con rango medio para empates sobre los 100 números; se suman con pesos iguales de un tercio y escala de 0–100 puntos. Desempate: frecuencia reciente, salidas acumuladas y número ascendente. Mayor ausencia aporta mayor puntuación como hipótesis solicitada, no como efecto demostrado. Cantidad histórica y frecuencia reciente pueden estar correlacionadas; no son tres fuentes independientes de evidencia. Los pesos son una elección inicial reproducible, sin ajuste a ganadores ni optimización retrospectiva, y no constituyen un modelo calibrado ni garantizan los diez mejores números futuros.

GET `/api/quinielon/decision?view=prospects` devuelve ambos objetivos Día/Noche y sus diez números, métricas, factores, versión y período. Esta vista ligera consulta los resultados una vez, sin leer los 56 repartos. El análisis económico anterior se mantiene bajo el botón explícito; su muestra corresponde a los repartos históricos de 48 números, no al rendimiento del nuevo top 10. No se atribuyen sus tasas ni su equilibrio de 60% a la nueva selección. El ranking no asigna nuevas apuestas ni cambia los repartos emitidos. La ausencia de ventaja validada mantiene el estado esperar.

El asesor se muestra en Reparto. Los controles del calendario Quinielón y Kino comparten la regla de botones neutros en dashboard-refinement.css; se preservan límites, teclado y gestos previos. Se comprueba igualdad de color/fondo/borde/radio mediante estilos calculados en navegador, además de anterior/siguiente y desbordamiento móvil.

Verificación ampliada: 307 pruebas Node, 24 recorridos Chromium, lint, arquitectura, documentación, auditoría de datos, build y tipado aprobados. Los 326 archivos históricos presentes tras sincronizar main conservaron sus hashes. Se verificaron los 10 números únicos por tanda, factores, exclusión de datos futuros/provisionales, navegación y colores calculados iguales a Kino. La publicación fue autorizada explícitamente por el usuario en esta continuación; el estado remoto se comprueba por separado antes de declararlo activo.
