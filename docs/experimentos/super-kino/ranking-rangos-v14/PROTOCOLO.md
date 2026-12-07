# V14 — ranking histórico, rangos y rotación

7 de diciembre de 2026. Cambio solicitado directamente por el usuario: reemplazar la construcción V13.3 por ranking de recurrencia y concentración por rangos. Confirmación de alcance: **200 combinaciones de 10**, rotación dinámica en el futuro. Estado: implementación de regla por preferencia autorizada; **sin superioridad predictiva o rentabilidad demostradas**, pendiente de seguimiento prospectivo. No se atribuye la decisión a un ensayo positivo.

## Diferencia frente al trabajo anterior

Rangos V3 y pool20 ya se ensayaron sin demostrar ventaja suficiente. El control uniforme más reciente tampoco mejoró V13.3. Esta V14 no reetiqueta esas reservas como datos nuevos: emplea ranking de los 84 números del formato actual, pool base de 56, constancia en bloques y cartera completa de 200 con cuotas 3+3+4, 4+2+4 y 2+4+4. Es una definición operacional nueva solicitada, no evidencia de que una familia conocida de frecuencias funcione.

## Regla fijada antes del seguimiento

Solo fechas desde 15/09/2026 y estrictamente anteriores al objetivo. Mínimo 30 sorteos. Universo 1–84, cada ganador contiene 20 y cada jugada 10. Factores convertidos a percentiles medios sobre 84 números: salidas acumuladas 30%, frecuencia de últimos 30 sorteos 35%, presencia en seis bloques consecutivos de cinco 25%, frescura inversa de la ausencia observada 10%. No se premia un atraso suponiendo que un número deba salir. Ventanas/factores correlacionados no representan señales independientes.

Los puntos se redondean a ocho decimales. Los nueve rangos son 1–9, 10–19, …, 70–79 y 80–84. Se usa la media de puntos por número, no el total, para evitar favorecer rangos más anchos. Los dos primeros son dominantes. Candidatos: top 56 más los cuatro primeros de cada rango dominante si faltan (máximo 64).

120 jugadas con cuotas 3+3+4, 60 con 4+2+4 y 20 con 2+4+4. Las cuatro posiciones de otros rangos tienen máximo dos por rango: mínimo cuatro rangos distintos por jugada. La selección ponderada usa `(10+puntos)^2/(1+uso/12)`; la penalización de uso aporta variedad. Son pesos heurísticos fijados, no optimizados contra premios. Máximo ocho números compartidos entre jugadas, sin duplicados. 128 intentos por jugada y fallo explícito si no puede completar; sin retorno silencioso a V13.3.

Semilla `${version}/${fecha}` con PRNG FNV/Mulberry reproducible. La fecha cambia la rotación incluso con las mismas estadísticas; no se promete que jamás se repita un número o una jugada entre fechas. La cartera emitida no rota durante el mismo sorteo. Se guardan ranking completo, factores, métricas, candidatos, rangos, período, versión, semilla y jugadas. V13.3 y todos sus generadores anteriores permanecen disponibles para interpretar históricos.

## Emisión e integridad

Inicio prospectivo 08/12/2026, primer día posterior a la cartera ya emitida del 07/12. No migrar una cartera que ya exista, incluso si fue emitida con otra versión antes del cambio; primera emisión prevalece. Congelar premios no permite cambiar ranking ni jugadas. La vista ±1 mantiene 200 variantes, su propia versión y premios exactos. Se conservan tabla y precio vigentes de la cartera (200 × RD$25), sin incremento de presupuesto. No se generan datos operativos para probar el cambio.

## Evaluación y límites

Pruebas de ingeniería con históricos **sintéticos**: causalidad temporal, semillas, tamaños, cuotas, respuesta a recurrencia artificial, fraude de metadatos, congelación y compatibilidad ±1. No son una retrospectiva rentable ni un ensayo confirmatorio. No hay entrenamiento/validación/prueba final sobre archivos operativos. No se invocan los generadores contra sorteos operativos cerrados.

Para un ensayo predictivo futuro, baseline V13.3 y control uniforme al mismo presupuesto deberán congelarse **antes** de cada sorteo en un fixture explícito externo; no deducir contrafactuales después de ver ganadores. Primaria propuesta: diferencia de proporción de carteras con alguna jugada 7+; secundarias: 8+, distribución de aciertos y neto con tabla emitida. Unidad independiente: fecha/cartera; semillas de la misma fecha no crean sorteos reales nuevos. Se requiere fijar potencia, efecto mínimo, tamaño y parada antes de iniciar ese ensayo. No se ejecutó ese estudio ni se inventa una reserva intacta de datos ya explorados.

Sin ese diseño, el seguimiento de V14 es descriptivo y no demuestra causalmente mejora sobre V13.3. Bajo sorteo uniforme, cualquier jugada fija tiene la misma distribución marginal; concentrar cambia dependencia y exposición al riesgo, sin eliminar el margen de los premios. No afirmar optimalidad, rentabilidad ni probabilidades superiores porque un número esté arriba del ranking.

## Aceptación de implementación y recuperación

200 jugadas únicas, 10 números válidos por jugada, 2,000 posiciones, cuotas y diversidad exactas; mismo dato/fecha produce idéntica emisión y otra fecha cambia la cartera. Falsificar puntos/rangos/pool falla. Registros previos pasan sus pruebas y mantienen hashes. Build, tipo, arquitectura, auditoría y navegador aislado deben pasar. La vista de V14 usa una cartera futura sintética guardada; en la prueba de componente se sustituye solo la respuesta de vista para mostrarla, porque el reloj de la suite histórica sigue en noviembre. El GET de lectura por fecha sí usa el servidor y archivo reales del fixture.

Rollback después de existir una V14 exige conservar soporte lector del nuevo esquema. No desplegar un lector viejo que rechace sus registros, ni reconvertirlos a V13.3. Detener nuevas emisiones o publicar una revisión compatible para fechas aún no emitidas, con autorización. No desactivar controles ni regenerar fechas para retroceder.

## Evidencia de ingeniería de esta implementación

313 pruebas Node y 26 recorridos de navegador aprobados; lint, arquitectura, documentación, auditoría de datos, build y tipado completos. Los 326 archivos de datos/experimentos presentes en la línea base conservaron sus hashes. Se revisaron capturas de escritorio y móvil del ranking guardado sintético; no se presenta esa muestra como cartera operativa.

La autorización de reemplazo permite ampliar el esquema y el selector de versiones. En el baseline de `lib/super-kino.ts` se actualizaron exclusivamente: hash de módulo, selector por fecha, esquema de snapshot, exportación TXT, dispatch y nuevo adaptador V14. Los cuerpos de los generadores históricos y los demás módulos previamente protegidos permanecen sin cambios. El módulo nuevo tiene sus propios fingerprints y frontera de dominio puro. Las invariantes reforzadas de V14 se incorporaron antes de la verificación final; no se desactivó ningún control ni se alteraron datos para aprobar.

Los artefactos temporales de la sesión están en `/private/tmp/analisisdiario-kino-v14-20261207-01/evidence`. El protocolo, código, pruebas y sus revisiones Git conservan el diseño y las reglas para reproducción, sin incorporar los resultados operativos al ensayo.
