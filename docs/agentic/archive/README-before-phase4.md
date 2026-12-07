> Archivo histórico del README anterior a Fase 4. Conserva afirmaciones y comandos desactualizados; no usar como guía operativa. Guía vigente: docs/agentic/README.md.

# Analisis Diario

App web para analizar Super Kino TV, El Quinielón 2.0 y Loto Más con historiales JSON, frecuencias, carteras y sugerencias estadísticas.

## Requisitos

- Node.js 22.23.5, fijado en `.nvmrc`; npm 10.9.9.
- macOS en la misma red Wi-Fi que los equipos que entraran a la app.

Tu Node actual puede verificarse con:

```bash
node --version
```

Si usas `nvm`:

```bash
nvm install
nvm use
```

## Instalar

```bash
npm ci --ignore-scripts
```

## Verificación técnica y CI (Fase 1)

Con Node de `.nvmrc` y dependencias instaladas desde el lockfile:

```bash
npm run verify
```

Este comando ejecuta ESLint, auditoría de datos de solo lectura, la suite completa, build y typecheck, en ese orden,
y termina con error si falla cualquier etapa. El build precede al typecheck
porque genera los tipos de rutas de Next.js en un checkout limpio. También se
pueden ejecutar `npm run lint`, `npm test`, `npm run build` y
`npm run typecheck` por separado. El tipado no escribe caché incremental.

ESLint 10 y el parser TypeScript están fijados exactamente en el lockfile. Las
20 reglas de `eslint.config.mjs` buscan errores de corrección (código
inalcanzable, ramas duplicadas, expresiones constantes, promesas y operaciones
inválidas) en JS, TS, TSX y CJS, incluidos scripts y pruebas. No son una auditoría
de seguridad ni un conjunto de reglas de estilo o hooks React. No se permiten
supresiones inline ni advertencias. Solo se excluyen dependencias y archivos
generados. Los tests de verificación comprueban con ejemplos defectuosos que
lint realmente falle, además de validar TypeScript/JSX y su alcance.

`.github/workflows/verify.yml` prepara Node desde `.nvmrc`, instala sin scripts
de ciclo de vida y ejecuta el mismo comando. Usa permisos `contents: read`,
checkout sin credenciales persistidas y acciones fijadas por SHA. No recibe
secretos de la aplicación ni publica datos o despliegues. Protege los inputs
históricos con permisos de lectura y comprueba sus hashes y el checkout al
terminar, incluso si falla una etapa. Esto no sustituye al aislamiento de red
del ejecutor local de Fase 0 ni a los guardrails arquitectónicos de fases
posteriores.

Se activa en pull requests, pushes a `main`/`codex/**` y ejecución manual,
cuando este archivo se publique con autorización. Los commits de datos hechos
con `GITHUB_TOKEN` no disparan por sí solos otro workflow de push. Crear el
workflow no configura branch protection: convertir `verify` en check obligatorio
requiere una acción autorizada en GitHub. Una ejecución local satisfactoria
no equivale a una ejecución remota de Actions.

### Alcance y aceptación de Fase 1

| Elemento | Definición |
| --- | --- |
| Objetivo | Verificación repetible, con fallos visibles, sin alterar dominio ni históricos. |
| Hallazgos abordados | Lint heredado incompatible, falta de un comando de suite/CI y test de semana pendiente ligado a JSON operativo mutable. |
| Archivos | package.json/lock, .nvmrc, .npmrc, eslint.config.mjs, verify.yml, tests/loto-portfolio-view.test.ts, tests/verification.test.ts, AGENTS.md y README. |
| Dependencias | SHA sincronizado de Fase 0, Node 22.23.5, npm 10.9.9 y dependencias fijadas por lockfile. Sin cambios de versiones de dependencias preexistentes. |
| Riesgos | Fixtures demasiado simples, plugins de lint incompatibles o diferencias Linux/macOS. Se conservan las pruebas de generadores y se añade el caso de resultado publicado sin cartera. CI remoto queda pendiente de publicación autorizada. |
| Cambios | Fixtures sintéticos estables para la vista Loto, reglas explícitas de lint, pruebas negativas de lint y workflow de lectura. Ningún cambio en lib/, componentes, APIs o algoritmo. |
| Pruebas | Suite completa, ejemplos positivos/negativos de lint, build, typecheck, validación del workflow y comparación de integridad contra Fase 0. |
| Aceptación | verify termina con código 0, no hay pruebas omitidas, lint no tiene advertencias y datos/experimentos/código operativo conservan sus hashes. El workflow no tiene pasos de publicación ni permisos de escritura. |
| Rollback | El cambio permanece en rama aislada. Volver al checkout original conserva main y sus cambios locales. Para retirar la fase, revisar el diff de estos archivos y restaurar únicamente sus versiones previas; retirar solo archivos nuevos de esta fase tras comprobar consumidores. No usar reset/clean global ni tocar data/. |
| Evidencia | Salida completa y código de npm run verify; resultado del validador de workflow; hashes antes/después y diff de dependencias. No declarar Actions aprobado antes de ejecutarlo remotamente. |

No se implementan en esta fase correcciones de premios, validadores de dominio,
seguridad de endpoints, E2E o refactorización. El workflow automático de carteras
se conserva. Los ejemplos de la vista Loto no leen JSON operativos; las pruebas
de integración y de generadores existentes continúan en la suite completa.

Referencias de herramientas: [configuración de ESLint](https://eslint.org/docs/latest/use/configure/configuration-files),
[parser TypeScript](https://typescript-eslint.io/packages/parser/),
[setup-node](https://github.com/actions/setup-node) y
[disparadores de GitHub Actions](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow).

## Integridad histórica y validación (Fase 2)

`npm run check:data` revisa los tres históricos activos, carteras Loto/Kino/±1,
asignaciones e índices públicos. Comprueba fechas civiles, identidades únicas,
rangos, estructura, exposición, correspondencia archivo/fecha y consistencia de
premios congelados. Es de solo lectura, devuelve JSON y termina con error si
hay anomalías. No consulta fuentes externas, repara archivos o genera jugadas.
No certifica la fidelidad del resultado frente a la fuente ni que estén todas
las fechas posibles: días sin sorteo y resultados pendientes requieren su
contexto. Los JSON heredados de productos retirados se conservan fuera de esta
auditoría operativa.

Loto valida ahora las carteras al leerlas y antes de escribirlas. Las carteras
nuevas capturan la tabla vigente en `prizes`, sin cambiar el generador, tasas,
semillas o versión. Al publicarse su resultado, el trabajador guarda una sola
vez `prizeRecord` con fecha de registro, resultado y resumen calculado con esa
tabla. Una corrección posterior de la fuente no cambia ese registro, los
aciertos mostrados o los premios. La lectura alojada sigue sin persistir.

Las carteras anteriores sin tabla emitida permanecen intactas. No se les asigna
una tabla actual ni un resultado congelado retrospectivamente; la auditoría
informa su número en `legacyLotoPortfolios`. Su evaluación se identifica en la
interfaz como «sin premio congelado» y sigue teniendo la limitación histórica
documentada. El registro prospectivo no reconstruye evidencia ausente.

| Elemento | Definición |
| --- | --- |
| Objetivo | Rechazar registros inválidos y preservar cartera, tabla, resultado y premio emitidos sin alterar históricos. |
| Hallazgos abordados | Fechas/números Loto inválidos aceptados, carteras leídas sin validación, premios Loto recalculables y falta de auditoría automática de índices. |
| Archivos | validation.ts, loto-snapshot.ts, portfolio-store.ts, game.ts/types.ts (metadatos de premios), data-audit.ts, lectores de históricos, validadores Kino/Quinielón, rutas results/update, vista Loto, pruebas y comandos de verificación. |
| Dependencias | Fase 1 y mismos Node/lockfile. Se reutilizan Zod y las tablas/evaluadores existentes; no se añaden dependencias. |
| Riesgos | Incompatibilidad con versiones antiguas, discrepancias de tablas o confundir evaluación heredada con registro real. Se auditan todos los archivos actuales y se mantienen casos de compatibilidad; no se rellenan registros antiguos. |
| Cambios | Validación de identidad por fecha/tanda, contratos de carteras, comprobación de transiciones cerradas, conservación prospectiva de premios y check:data dentro de verify/CI. La prioridad oficial/provisional de Quinielón se mantiene. |
| Pruebas | Datos imposibles, duplicados, archivos ausentes, alteración de premios, cierre durante generación, lectura sin escrituras, reintentos, correcciones de fuente, fuente ausente y compatibilidad heredada. Pruebas de escrituras con adaptadores en memoria o fixtures temporales. |
| Aceptación | check:data y verify terminan con código 0, los históricos conservan sus hashes, las transiciones inválidas no llaman al escritor y los registros congelados sobreviven a correcciones de fuente. Generadores, fórmulas, ponderaciones y semillas conservan sus cuerpos/constantes. |
| Rollback | Antes de publicar, recuperar solo los archivos de Fase 2 desde el respaldo de Fase 1 y retirar sus nuevos consumidores tras revisión. Después de emitir registros con prizes/prizeRecord, cualquier rollback debe conservar su lectura; volver a un lector que ignore premios congelados es inseguro. Nunca borrar metadatos ni restaurar data antigua. |
| Evidencias | JSON de check:data, salida completa de verify, pruebas de almacenamiento inyectado, comparación de cuerpos de generadores y hashes antes/después. CI remoto sigue pendiente de publicación autorizada. |

La concurrencia entre procesos y la atomicidad de los escritores se abordarán
en la Fase 3; la validación de transiciones no sustituye un compare-and-swap.
No se ejecutan endpoints operativos para verificar esta fase.

## Correr en red local

```bash
npm run dev:lan
```

Desde esta Mac:

```txt
http://localhost:3000
```

Desde otra laptop en tu casa:

```txt
http://10.0.0.49:3000
```

## Datos

Los resultados locales estan en:

```txt
data/results.json
data/la-primera-results.json
data/super-kino-results.json
```

En desarrollo local, los endpoints escriben directamente estos archivos JSON.

En Vercel, el sistema puede guardar cambios permanentemente en GitHub usando variables de entorno.

## Persistencia En Vercel

Para que los endpoints guarden nuevos resultados permanentemente en el repo, agrega estas variables en Vercel:

```txt
GITHUB_TOKEN=token_personal_de_github
GITHUB_REPOSITORY=LuisManon/AnalisisDiario
GITHUB_BRANCH=main
GITHUB_COMMITTER_NAME=Analisis Diario
GITHUB_COMMITTER_EMAIL=tu-email-de-github
```

El token necesita permiso de lectura y escritura sobre Contents del repositorio. Con un Fine-grained personal access token:

```txt
Repository access: AnalisisDiario
Permissions: Contents read and write
```

Despues de guardar las variables, redeploya el proyecto en Vercel.

## Generación automática

El flujo `.github/workflows/prepare-portfolios.yml` ejecuta `scripts/automate-portfolios.ts` sin depender de visitas a la web. Hay 14 ejecuciones programadas por día en hora dominicana:

- los repartos Día y Noche de Quinielón 2.0;
- las carteras de Super Kino TV según su versión activa;
- las 30 jugadas de Loto Más.

| Operación | Hora dominicana |
| --- | --- |
| Recuperar ganadores anteriores y preparar carteras de los tres productos | 08:37 y 10:37 |
| Consultar ganador Quinielón Día | 12:17, 12:47, 13:17 |
| Verificar/preparar reparto Quinielón Noche | 13:37, 15:37 y 17:37 |
| Consultar ganador Quinielón Noche | 19:17, 19:47, 20:17 |
| Consultar Super Kino y Loto Más (Loto solo miércoles/sábado) | 21:17, 21:47, 22:17 de lunes a sábado |
| Consultar Super Kino el domingo, en lugar del bloque nocturno | 16:17, 16:47, 17:17 |

Durante los primeros 15 minutos posteriores al sorteo, la web muestra **Sorteo en curso** con minutos restantes y los endpoints no consultan fuentes externas. La primera ventana programada queda después de ese margen. Un resultado no publicado se registra como pendiente en los primeros intentos; en el último se señala como incidencia. Cada llamada tiene un límite de 180 segundos y no hay reintentos HTTP internos; los productos restantes continúan aunque otro falle. El resumen queda en GitHub Actions.

El plan usa `github.event.schedule`, no la hora de arranque, y convierte ventanas con más de seis horas de retraso en verificaciones de registros guardados. Los cron contemplan el cambio de fecha UTC para las consultas nocturnas. Loto Más conserva el cierre de generación a las 17:00; no se crean carteras retrospectivas para un sorteo cerrado.

Para activarlo hay que publicar el workflow en la rama predeterminada, desplegar los endpoints y tener configurada la persistencia GitHub en Vercel. El workflow instala y compila la aplicación y levanta un servidor temporal en `127.0.0.1:3000` dentro de GitHub Actions: generación, importaciones y congelación de premios consumen CPU del runner, sin llamar a Vercel. Usa el `GITHUB_TOKEN` del workflow con permiso `contents: write` para persistir en la rama predeterminada; el checkout no se usa para sobrescribir datos remotos. No necesita `APP_URL` ni un token personal adicional. Los commits de datos realizados con ese token no disparan otros workflows de GitHub Actions.

En Vercel (`VERCEL`), Super Kino y Loto Más consultan carteras guardadas y los endpoints de actualización consultan resultados guardados, sin importar fuentes ni generar carteras. La vista ±1 solo consulta registros; sus evaluaciones y guardados ocurren en Actions. Las lecturas remotas y las vistas calculadas comparten ventanas de vencimiento alineadas de hasta 60 segundos por instancia. Las APIs declaran `no-store` al navegador y a la CDN para evitar que otra capa renueve datos antiguos. La página inicial estática conserva su caché de despliegue. Las carteras Kino ya validadas se reutilizan si el contenido no cambió. El reparto Quinielón existente se devuelve sin reconstruir rankings y Vercel rechaza cambios de modo que requieran generarlo. Las consultas automáticas de Kino, Loto y Quinielón se espacian a cinco minutos y se omiten cuando la pestaña está oculta. Una pausa de Vercel por cuota ya acumulada requiere que Vercel restablezca el servicio: este cambio reduce consumo futuro, no borra el uso previo. La ejecución manual solicita el cron exacto de la ventana que se desea reintentar; tampoco ejecuta todos los intentos del día. GitHub puede retrasar u omitir cron bajo alta carga: los horarios son objetivos de ejecución, no una garantía de puntualidad. Consulta [la documentación de GitHub](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

La página principal se genera estáticamente: cada producto carga su histórico al abrirse mediante `/api/results?product=kino|loto|quinielon`, sin recalcular estadísticas en ese endpoint. Las vistas públicas de carteras (`?view=compact`, también predeterminadas en Vercel) devuelven la cartera actual y resúmenes del calendario; Kino incluye además la última cartera evaluable para su postgame. El detalle histórico se consulta con `?date=YYYY-MM-DD`, leyendo exclusivamente el archivo de esa fecha. Los resúmenes respetan premios congelados; estas lecturas no crean ni modifican carteras. Las validaciones ±1 se reutilizan mientras no cambie el contenido y las vistas públicas comparten las mismas ventanas de caché de un minuto.

Actions publica al terminar cada ejecución los índices derivados `data/public-portfolios/kino.json` y `neighbor.json`, incluso si una fuente de resultados falló: solo proyecta carteras ya guardadas, sin generarlas ni modificar premios. Los índices incluyen una versión de sus fuentes. Vercel lee el índice y únicamente las carteras actual y de postgame; no recorre el archivo histórico para preparar el calendario. Si falta un índice, informa fallo de lectura en lugar de reconstruirlo dentro de Vercel. El bootstrap inicial se realiza con `node --experimental-strip-types scripts/build-public-portfolio-indexes.ts` sobre los archivos locales existentes. No requiere regenerar jugadas.

`POST /api/update`, `POST /api/super-kino-neighbor/portfolio` y `POST /api/automation/publish` devuelven 405 en Vercel antes de leer el cuerpo o tocar almacenamiento. La preparación e importación quedan en el trabajador local de Actions. Quinielón reintenta cada minuto mientras falte el reparto, sin solapar consultas del temporizador y sin consultar con la pestaña oculta. Loto usa una sola lectura de resultados y otra del historial de carteras para construir su vista; la generación del trabajador recibe ese mismo historial y las lecturas de Vercel nunca generan jugadas.

Se retiraron los endpoints antiguos `/api/virtual-ticket` y `/api/simulate`, sus almacenes sin consumidores y el esquema exclusivo de la petición de simulación. Se conservan los datos históricos y las funciones de dominio utilizadas por premios y pruebas.

## Consultas y despliegues de datos

`vercel.json` configura `node scripts/ignore-data-deployment.mjs` como Ignored Build Step. Solo omite builds de producción cuando todos los cambios desde el último despliegue correcto son resultados, carteras, asignaciones o índices leídos en GitHub y la persistencia remota está configurada. Un cambio de código, configuración, `data/super-kino-no-draws.json` (importado al compilar), una eliminación o una base Git no disponible exige build. En clones poco profundos puede faltar esa base: el script conserva el build como opción segura. Referencias: [ignoreCommand](https://vercel.com/docs/project-configuration/vercel-json#ignorecommand), [variable del despliegue previo](https://vercel.com/docs/environment-variables/system-environment-variables#vercel_git_previous_sha).

La consulta de `/api/results` calcula un ETag del texto guardado antes de validar el histórico. Si `If-None-Match` coincide, responde 304 sin cuerpo ni validación completa. `?version=1` permite consultar únicamente la versión; una corrección del resultado también la cambia aunque la fecha y cantidad de sorteos permanezcan iguales. El contenedor mantiene una sola copia de resultados por producto y comparte peticiones concurrentes; los dashboards no vuelven a consultar los endpoints de importación. El coordinador común suspende consultas ocultas, actualiza al volver a una vista desactualizada, evita solapamientos y reintenta con espera creciente. Las carteras se consultan por separado porque pueden guardarse después del resultado sin que el histórico cambie.

Los detalles históricos se conservan en memoria del navegador por fecha y versión del índice; elegir otra fecha y volver no repite la descarga. Una nueva versión invalida esa copia. Las carteras inexistentes se vuelven a comprobar después de un minuto, sin guardarse indefinidamente. Esta memoria está limitada y no utiliza almacenamiento persistente del navegador.

## Medición de rendimiento

La CPU facturable se mide en Vercel Usage/Observability. `Server-Timing: results` y los eventos JSON `results-read` registran **tiempo transcurrido**, producto, estado 200/304 y versión: no representan CPU facturable. Los 304 permiten comprobar cuántas descargas completas se evitaron. No se registran resultados, credenciales ni datos personales.

La muestra observada antes de este cambio está en `docs/performance/baseline-2026-11-23.json`. Su período es de cinco minutos y no demuestra ahorro mensual. Para medir CPU por ruta y por día, guardar lecturas reales de Vercel con `date` en America/Santo_Domingo, `windowMinutes: 1440`, el mismo `environment` y filas `{route, invocations, cpuMs}`. Comparar dos días completos de duración y entorno iguales con:

```bash
node --experimental-strip-types scripts/compare-performance-samples.ts antes.json despues.json
```

En Hobby, el panel observado permite ventanas de hasta 12 horas por función. Para obtener un día sin contratar más retención, se pueden guardar dos ventanas exactas de 12 horas (o más ventanas menores) con `from`, `to` en ISO y `complete: true` solo después de capturar todas las filas. El agregador valida que cubran las 00:00–24:00 de America/Santo_Domingo sin huecos ni solapamientos:

```bash
node --experimental-strip-types scripts/aggregate-performance-day.ts 2026-11-23 manana.json tarde.json
```

La comparación usa CPU / invocaciones por ruta, informa datos ausentes y rechaza ventanas incompatibles. No proyecta una muestra corta a todo el mes ni atribuye causalidad a diferencias de tráfico. No se ha creado una automatización ni contratado observabilidad adicional.

## Funciones incluidas

- Dashboard con ultimo sorteo.
- Filtro por todos, miercoles o sabado.
- Top 5 por posicion.
- Top 5 del numero Mas.
- Historial visual con bolitas.
- Menú directo para Super Kino TV, El Quinielón 2.0 y Loto Más.
- API para resultados, simulacion, actualizacion y persistencia.

### Super Kino TV

LEIDSA abre en Super Kino TV. El historial muestra el último año, con días sin sorteo documentados por separado. Para volver a importar el archivo histórico:

```sh
node --experimental-strip-types scripts/import-super-kino.ts
```

Las carteras diarias se guardan por fecha en `data/super-kino-portfolios/`, con un índice pequeño en `index.json`. Esta estructura evita que el historial completo dependa de un único archivo y permite que crezca sin superar los límites de lectura de GitHub. La página muestra una muestra de 30 jugadas y permite descargar la cartera completa en TXT. Las jugadas quedan fijas antes del cierre y los premios se evalúan exclusivamente sobre esas carteras guardadas, con su tabla de pagos y seguimiento congelados. No se crean evaluaciones retrospectivas y las carteras antiguas conservan la estrategia con la que fueron generadas.

Sobre las jugadas guardadas se muestra un calendario de lunes a domingo. Cada día agrupa cuántas jugadas cobraron cada monto y el total ganado, sin repetir los números del sorteo ni las combinaciones. Al llegar un resultado, el resumen y los 20 números usados para evaluarlo quedan grabados en la cartera de ese día; el calendario y el detalle reutilizan ese registro para conservar el seguimiento aunque cambien después el resultado importado o el generador. Los días pasados sin cartera guardada aparecen como `Sin registro`; los días sin resultado aparecen como `Pendiente`.

La candidata experimental Kino V11 se compara con V10 mediante una retrospectiva caminante que nunca usa el resultado del día evaluado. No se activa automáticamente en producción. Para repetir la evaluación y separar entrenamiento de validación:

```bash
npm run evaluate:kino-v11
```

Desde el 01/11/2026, Kino V12 genera 200 jugadas con cobertura global 100/0: los 84 números aparecen 23 o 24 veces y no se utiliza la señal de V10. Ningún número se excluye; el constructor equilibra cuotas, parejas repetidas y similitud entre jugadas. La comparación retrospectiva de pesos se reproduce con `npm run evaluate:kino-v12`.

Con la sección abierta y visible, se consulta cada cinco minutos si falta el sorteo esperado: desde las 21:00 de lunes a sábado y las 16:00 los domingos, hora dominicana. El cierre de generación es cinco minutos antes. Si el resultado sigue pendiente, se conservan sus jugadas y no se generan las del siguiente sorteo hasta recibirlo.

### Rotación inteligente de Quinielón 2.0

`tiers-v4` conserva los niveles del reparto previo de la misma tanda cuando hay un ganador caliente o intermedio y aplica la rotación al sorteo siguiente: caliente ganador → restante, intermedio de Casa → caliente, restante → intermedio; o intermedio ganador → restante y restante → intermedio. Si el ganador no tuvo dueño porque un indicador de hielo lo excluyó, se calcula el nivel que ocuparía al reingresar y se aplica la misma rotación antes de repartirlo. Los reemplazos elegibles siguen el ranking actual. Los cambios quedan registrados en `winnerRotation`, con apuesta mínima de RD$500 para el ganador anterior. Se mantienen los cupos, inversiones y bloqueos de propiedad; si no existe una distribución válida, se conserva el reparto anterior y se informa el impedimento. Los repartos cerrados no se modifican.

### Trabajador de escritura y concurrencia (Fase 3)

La interfaz y todos los GET de API consultan registros guardados. La preparación e importación se ejecutan con POST autenticados en un trabajador local. `npm start` escucha en `127.0.0.1`. Un reparto que aún no existe devuelve pendiente; el navegador ya no lo crea.

Las escrituras requieren `ANALISIS_ENABLE_WRITES=1`; en Vercel permanecen bloqueadas incluso con esa variable. Los POST requieren además `Authorization: Bearer <AUTOMATION_WRITE_TOKEN>` con un token aleatorio de al menos 32 caracteres, sin cabecera Origin. No uses variables NEXT_PUBLIC para credenciales. El workflow genera un token efímero por ejecución y lo comparte únicamente entre servidor y scheduler; no necesita un secreto nuevo persistente. No registres tokens ni los pongas en argumentos de línea de comandos.

El scheduler solo admite un servidor HTTP de loopback y rechaza redirecciones en peticiones de escritura. Mantiene sus ventanas, cierres, verificación previa y registros cerrados. La publicación de índices operativos forma parte del trabajador existente; desplegar la aplicación continúa requiriendo autorización.

Las escrituras locales usan bloqueo exclusivo, comparación con el contenido leído, temporal único, sincronización y rename atómico. GitHub compara contenido y SHA de una misma lectura y rechaza conflictos; no reintenta sobrescribiendo ciegamente. Resultados entrantes se mezclan con la revisión reciente mediante reintentos acotados. Los repartos de Quinielón protegen también el contexto de otros archivos: bloqueo global local o commit Git basado en la revisión observada con actualización de referencia sin force.

Si un proceso muere con un `.lock`, el sistema falla cerrado: un operador debe comprobar que no hay escritor vivo, revisar el archivo y retirar únicamente ese bloqueo. No hay borrado automático por antigüedad. Un rename atómico no equivale a una transacción entre varios archivos ni garantiza recuperación ante cualquier fallo físico; carteras e índices conservan su recuperación idempotente y auditoría. El aislamiento presupone un sistema de archivos local cooperativo y que los escritores usen estos adaptadores.

Para importar manualmente, usa el trabajador autorizado y fixtures cuando verifiques una escritura. No pruebes POST válidos contra datos operativos. Los cambios de Fase 3 no habilitan despliegues ni modifican datos históricos por sí mismos.
