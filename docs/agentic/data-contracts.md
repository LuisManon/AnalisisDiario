# Contratos de datos e integridad

Los esquemas y funciones enlazados son la definición ejecutable. Esta guía no sustituye una tabla histórica de pagos ni autoriza cambiar cantidades o versiones. Las fuentes se consultan mediante parsers del trabajador; no se consultaron servicios externos para escribir este documento.

| Producto/registro | Identidad y ubicación | Validación y consumidores |
| --- | --- | --- |
| Loto Más, resultado | Fecha; data/results.json | [lotoResultsSchema y drawSchema](../../lib/validation.ts), [lectores y merge](../../lib/data.ts) |
| Quinielón, resultado | Fecha + tanda; data/la-primera-results.json | [quinielonResultsSchema](../../lib/validation.ts), [precedencia de fuentes](../../lib/la-primera-result-sources.ts) |
| Kino, resultado | Fecha; data/super-kino-results.json | [kinoResultsSchema](../../lib/super-kino.ts), [almacén](../../lib/super-kino-store.ts) |
| Loto, cartera | targetDate; data/portfolio-history.json | [lotoPortfolioHistorySchema](../../lib/loto-snapshot.ts), [transiciones y almacén](../../lib/portfolio-store.ts) |
| Kino, cartera | targetDate; data/super-kino-portfolios/AAAA-MM-DD.json + index.json | [kinoSnapshotSchema](../../lib/super-kino.ts), [almacén](../../lib/super-kino-portfolio-store.ts), [transición](../../lib/kino-snapshot-transition.ts) |
| Kino ±1, cartera archivada (retirado) | targetDate; data/super-kino-neighbor-portfolios/AAAA-MM-DD.json + index.json | [esquema y evaluación exacta](../../lib/super-kino-neighbor.ts) (sin almacén ni generador; archivo de solo lectura) |
| Quinielón, reparto | Fecha + tanda; data/quinielon-assignments/AAAA-MM-DD-dia\|noche.json | [validateAssignment y reglas](../../lib/quinielon-distributor.ts), [orquestación](../../app/api/quinielon/distributor/route.ts) |
| Índice público derivado | Producto; data/public-portfolios/kino.json y neighbor.json | [proyección e índices](../../lib/portfolio-index.ts), [lectura/publicación](../../lib/public-portfolio-store.ts) |

## Antes y después del cierre

La zona de negocio es America/Santo_Domingo. [draw-schedule](../../lib/draw-schedule.ts), [super-kino-clock](../../lib/super-kino-clock.ts) y las funciones de deadline por producto definen ventanas; no tomar el reloj local del servidor ni copiar horarios de notas antiguas. En Kino, las selecciones por fecha se encuentran en kinoAlgorithmForDate y kinoStrategyVersionForDate; en Loto, thirtyPlayAlgorithmVersion; en Quinielón, smartDistributionVersion y blockRotationVersion. No existe una única versión válida para toda la historia.

La consulta lee la cartera guardada, no vuelve a ejecutar el generador. Una corrección de resultado no autoriza cambiar jugadas, propietarios ni premios congelados. Kino conserva prizeSummary y prizeDrawNumbers; Loto prospectivo conserva prizes y prizeRecord con resultado, resumen y fecha. Las carteras Loto heredadas sin tabla permanecen sin congelación retroactiva; su evaluación sin registro congelado debe distinguirse del rendimiento registrado. Los registros marcados como retrospectivos no representan apuestas guardadas antes del cierre.

El archivo retirado ±1 comienza en KINO_NEIGHBOR_START, en [su módulo de constantes](../../lib/super-kino-neighbor-schedule.ts); no reconstruye fechas anteriores y evalúa aciertos exactos de las variantes guardadas. Preservar esa separación de la cartera original.

## Estados que deben permanecer distintos

| Estado | Interpretación |
| --- | --- |
| Pendiente | No hay resultado publicado/confirmado o el proceso espera su ventana; no equivale a cero aciertos |
| Provisional | Resultado de una fuente aún pendiente de confirmación; respetar precedencia de Quinielón |
| Confirmado | Resultado aceptado por la regla de fuente vigente; no es permiso para alterar premios congelados |
| Sin registro | No existe cartera/reparto guardado para la fecha; no reconstruirlo para rellenar el calendario |
| Sin sorteo | Fecha reconocida en el calendario de negocio, incluida la lista de no-sorteos de Kino |
| Error de fuente/almacenamiento | Fallo explícito; no tratarlo como historial vacío ni como resultado pendiente válido |
| Retrospectivo | Simulación marcada como tal; no mezclarla con registros reales |

## Persistencia

[readDataFile, compareAndSwapDataFile y updateDataFile](../../lib/data-file-store.ts) seleccionan backend. El merge de resultados vuelve a leer la revisión tras un conflicto; no borra fechas ajenas a la entrada. CAS no determina cuál fuente contradictoria dice la verdad. GitHub requerido y ausente no debe sustituirse silenciosamente por una copia local antigua.

La cartera y sus índices no forman una transacción global. [check:data](../../scripts/check-data-integrity.ts) valida offline sin reparar. Los adaptadores no son una barrera ante un script que los eluda: esa excepción está registrada en [riesgos](risks.md). No modificar datos para hacer pasar una auditoría.

## Kino V14: nueva emisión prospectiva

[Ranking y rangos V14](../experimentos/super-kino/ranking-rangos-v14/PROTOCOLO.md) comienza el 08/12/2026 para nuevas carteras de 200 combinaciones de 10. Conserva ranking, factores, candidatos, rangos y semilla por fecha. No sustituye una emisión ya existente, ni convierte carteras V13.3 a V14. Cada reintento conserva el registro emitido, aunque cambie el historial disponible. Los lectores y premios siguen admitiendo las versiones anteriores y el archivo retirado ±1 conserva su contrato histórico.

Desde el 24/12/2026, ±1 no participa en navegación, APIs ni planificación/publicación automática. Sus archivos e índices se conservan sin escrituras; ver [retirada](retired-kino-neighbor.md).

## Kino V15 · B2 pura

Desde el sorteo del 24/12/2026, 200 jugadas de diez con 68 números usados 24 veces y 16 usados 23 veces. Máximo cuatro coincidencias por pareja. Semilla calor84/AAAA-MM-DD/0, idéntica al control B2 del laboratorio. Se barajan los 84 números y se omiten cuatro de forma circular por bloque de ocho jugadas. Cada bloque se baraja hasta respetar el límite. Sin señal histórica ni refuerzo de diez sorteos. El historial solo identifica el período de referencia. Por compatibilidad los contadores hot/middle/cold guardan 0/10/0 como grupo neutral.

La V14 del 24/12 se retiró antes del cierre por solicitud explícita. El original se conserva sin cambios en data/super-kino-archive/2026-12-24-v14.json, fuera del índice de carteras activas. Solo la V15 se evalúa para esa fecha. No hay reemplazo automático de emisiones existentes. Las versiones anteriores permanecen legibles.
