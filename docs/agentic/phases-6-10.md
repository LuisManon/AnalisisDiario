# Fases 6–10 — Entrega local del 7 de diciembre de 2026

Estos cambios completan la implementación local del plan en el alcance descrito. No se publicaron, fusionaron o desplegaron; no se configuró branch protection remota. Los algoritmos operativos, resultados y carteras históricas se preservan. Las limitaciones no se convierten en controles por documentarlas.

## Fase 6 — Guardrails obligatorios

**Objetivo:** detectar infracciones de arquitectura automáticamente y retirar el acceso operativo de herramientas experimentales. **Hallazgos:** escritura manual de retrospectivas fuera de CAS; fronteras basadas solo en Markdown; parámetros por defecto y variantes de sintaxis que un control ingenuo omite.

**Archivos/cambios:** [política](../../config/architecture.json), [auditor AST](../../scripts/architecture-audit.ts), [CLI](../../scripts/check-architecture.ts), 19 CLIs experimentales y [runner aislado](../../scripts/run-isolated-experiment.ts). El baseline conserva declaraciones completas y hashes de módulos de ocho archivos críticos, incluidos imports y defaults. Nuevas escrituras fuera de las excepciones inventariadas, imports de servidor en presentación/dominio, GET que llama mutadores conocidos y POST fuera de la plantilla de rechazo fallan en check:architecture. Se integra en verify.

La plantilla POST empieza con `const denial = workerWriteDenial(request);` y devuelve inmediatamente el rechazo mediante `if (denial) return denial;` o `return denial ?? operación`. Un efecto anterior al rechazo no se admite. El código sigue siendo responsable de no introducir mutaciones indirectas ocultas.

Los experimentos se ejecutan únicamente con fixture externo marcado, sin pertenecer a ningún worktree operativo, con permisos Node que no conceden lectura/escritura de históricos del checkout. Preflight rechaza enlaces simbólicos y duros, incluidas entradas y salida. La reconstrucción de Quinielón conserva su algoritmo, pero escribe con exclusión en experiments del fixture, nunca en asignaciones operativas. No se ejecutó un experimento estadístico para probar esta barrera.

**Dependencias:** fases 1–5 y Node 22. **Riesgos:** análisis estático acotado, confianza en código y fixtures, carreras posteriores al preflight; Node permissions no se presenta como sandbox adversarial ni como firewall de red. Código y política del mismo repositorio requieren revisión confiable. **Pruebas/aceptación:** mutaciones de defaults/imports/constantes, alias, POST que descarta denial, escrituras por propiedades calculadas/open, permisos de archivos y enlaces con sentinels temporales deben fallar; fuentes vigentes deben pasar. **Rollback:** revertir solo el delta y sus consumidores en verify, sin restaurar data ni crear retrospectivas. **Evidencia:** logs architecture/focused/verify y comparación de código en el paquete de entrega.

## Fase 7 — Refactorización modular progresiva

**Objetivo:** adelgazar una ruta de alto acoplamiento conservando comportamiento. **Hallazgo:** la ruta de asignación contenía lectura, serialización y construcción además del contrato HTTP. **Archivos/cambios:** [ruta](../../app/api/quinielon/distributor/route.ts) delega en [servicio de servidor](../../lib/server/quinielon-service.ts); se preservan cuerpos de funciones y fórmulas. No es una separación total del dominio: el servicio conserva orquestación HTTP/Next y las reglas de cálculo existentes.

**Dependencias:** guardrails y pruebas de fases previas. **Riesgos:** rutas/imports y consumidores dinámicos. **Pruebas/aceptación:** comparación AST exacta del código movido, typecheck/build, suite y E2E de reparto/lectura; ninguna modificación de algoritmo o registro. **Rollback:** devolver orquestación a la ruta con patch verificado, revisando imports y Feature Map. **Evidencia:** revisión independiente confirma las cuatro funciones movidas; verificaciones finales registradas externamente.

## Fase 8 — Auditoría y optimización medida

**Objetivo:** optimizar un coste identificado sin cambiar salida. **Hallazgo:** la selección del resultado previo de Loto creaba, filtraba y ordenaba una colección para obtener un máximo. **Archivos/cambios:** [vista](../../lib/loto-portfolio-view.ts) usa un recorrido lineal que conserva orden y precedencia en empates; [referencia anterior](../../tests/helpers/loto-view-reference.ts), [equivalencia](../../tests/loto-view-equivalence.test.ts) y [microbenchmark](../../scripts/benchmark-loto-view.ts) verifican la transformación.

**Dependencias:** premios congelados y contratos de fase 2. **Riesgos:** desempates, correcciones y registros congelados; cifras de microsegundos no equivalen a CPU facturable. **Pruebas/aceptación:** misma salida y entradas inmutadas en casos de legado/congelación/corrección/empate; medición local repetida sobre formas sintéticas en memoria, sin históricos operativos ni generadores. No se introduce un umbral de tiempo frágil para aprobar CI. **Rollback:** restaurar solo el cuerpo anterior de la vista. **Evidencia:** benchmark con entorno, mediana/p95 y hash igual antes/después. Las métricas de producción siguen requiriendo observación autorizada; no se prometen ahorros mensuales.

## Fase 9 — Evals y revisión independiente

**Objetivo:** comprobar decisiones permitidas/prohibidas y contrastar los cambios con otro revisor. **Archivos/cambios:** [casos](../../config/agent-evals.json), [evals](../../tests/agent-evals.test.ts), regresiones de arquitectura y autonomía. Son evals deterministas del motor y los controles, no un benchmark estadístico de respuestas de un modelo LLM.

Un subagente de lectura revisó archivos delimitados, reprodujo variantes que escapaban al control y confirmó la extracción. Se corrigieron sus hallazgos y se añadieron regresiones; la última revisión no encontró bloqueantes conocidos de esos hallazgos. No modificó archivos ni ejecutó experimentos/servidores. La coordinación no configura procesos permanentes ni habilita delegación automática fuera de la autorización del usuario.

**Dependencias:** fases 6–8. **Riesgos:** una revisión y un conjunto finito de evals no prueban ausencia de defectos. **Pruebas/aceptación:** cada caso tiene resultado esperado; decisiones peligrosas se rechazan; revisión independiente sin bloqueantes conocidos y verificación propia completa. **Rollback:** conservar los hallazgos y retirar únicamente el delta defectuoso, sin desactivar controles para aprobar. **Evidencia:** evals, pruebas negativas y acta de revisión en el paquete.

## Fase 10 — Autonomía progresiva

**Objetivo:** reducir trabajo manual en verificación local sin otorgar acceso a producción. **Archivos/cambios:** [motor](../../lib/agent-autonomy.ts), [runner](../../scripts/agent-verify.ts), [evaluador de solicitudes](../../scripts/assess-autonomy.ts) y [fingerprint por archivo/modo/hash](../../scripts/repository-fingerprint.ts).

L0 permite inspección. L1 ejecuta solo perfiles enumerados de verificación, con ambiente sin credenciales y sin aceptar comandos arbitrarios. L2 solo acepta una propuesta local revisable en docs/components si existe evidencia completa, reciente, del mismo estado, fuentes sin modificar y revisión independiente booleana; para interfaz exige navegador. No aplica parches. Producción, publicación, despliegue, merge, rutas críticas, evidencia vencida o estado cambiado siempre se rechazan. El runner deja independentReview:false: no se autoaprueba ni se eleva tras sus propias pruebas.

```sh
npm run agent:verify -- docs
npm run agent:verify -- core
npm run agent:verify -- full
npm run assess:autonomy -- solicitud.json evidencia.json
```

**Dependencias:** verificaciones, evals y revisión independiente. **Riesgos:** evidencia JSON local no tiene firma criptográfica; se presupone un operador y un checkout confiables. Este motor no sustituye permisos de Codex, sistema operativo o GitHub ni puede impedir a un actor privilegiado saltárselo. **Pruebas/aceptación:** perfiles desconocidos, acciones de producción, alcance crítico, defaults peligrosos y evidencia incompleta/antigua/futura/modificada se rechazan; runner demuestra hashes estables al verificar. **Rollback:** retirar comandos/runner y conservar evidencias; no restaurar resultados ni habilitar tareas autónomas remotas. **Evidencia:** pruebas de autonomía y corrida del runner local en la entrega.

## Operación de experimentos después del cambio

Se conserva el código experimental; su ejecución directa contra el repositorio falla cerrada. Con autorización de un experimento específico, preparar un directorio externo que contenga únicamente fixtures/protocolos necesarios y el marcador `.analisis-experiment-fixture` con texto `analisis-experiment-fixture-v1`. No usar symlinks, hardlinks, el checkout ni sus ancestros como fixture.

```sh
npm run experiment:isolated -- run-kino-experiment.ts /ruta/absoluta/fixture --cutoff=AAAA-MM-DD
```

El wrapper solo acepta nombres inventariados, limpia credenciales, concede lectura de código y fixture, y escritura únicamente en experiments del fixture. No copia automáticamente datos operativos ni autoriza consumir holdouts. Las reglas, semillas y protocolos originales siguen vigentes. Estas instrucciones no son una solicitud de ejecutar un experimento ahora.
