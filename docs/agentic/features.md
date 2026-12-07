# Feature Map

Índice revisado el 6 de diciembre de 2026: 21 capacidades y 17 contratos HTTP. [JSON verificable](feature-map.json) es la entrada del comprobador; las fuentes son evidencia, no una autorización de cambio de negocio. `active` es funcionalidad de usuario, `support` es soporte técnico, `experimental` no está adoptado y `retained` es código conservado.

| ID | Capacidad | Estado | Responsable |
| --- | --- | --- | --- |
| [navigation](#navigation) | Navegación de productos y áreas | active | disenador-ux-ui |
| [results-read](#results-read) | Resultados compartidos y consulta condicional | active | ingeniero-software |
| [polling](#polling) | Actualización visible y caché del navegador | support | ingeniero-software |
| [kino-analysis](#kino-analysis) | Análisis estadístico de Super Kino TV | active | analista-datos |
| [kino-portfolios](#kino-portfolios) | Carteras, premios y calendario Kino | active | ingeniero-software |
| [kino-neighbor](#kino-neighbor) | Vista paralela Super Kino TV ±1 | active | ingeniero-software |
| [quinielon-analysis](#quinielon-analysis) | Rankings e historial de Quinielón | active | analista-datos |
| [quinielon-assignments](#quinielon-assignments) | Repartos, propiedad y rotación Quinielón | active | ingeniero-software |
| [loto-analysis](#loto-analysis) | Análisis y recomendaciones Loto Más | active | analista-datos |
| [loto-portfolios](#loto-portfolios) | Carteras, premios y PDF Loto Más | active | ingeniero-software |
| [source-imports](#source-imports) | Fuentes e importación de resultados | support | ingeniero-datos |
| [storage](#storage) | Persistencia local y GitHub | support | ingeniero-software |
| [automation](#automation) | Ventanas automáticas y estado guardado | support | ingeniero-software |
| [public-indexes](#public-indexes) | Índices públicos derivados | support | ingeniero-software |
| [pwa](#pwa) | Instalación y reconexión PWA | active | disenador-ux-ui |
| [verification](#verification) | Verificación técnica y auditoría de datos | support | ingeniero-qa |
| [performance](#performance) | Medición de rendimiento | support | ingeniero-software |
| [experiments](#experiments) | Laboratorio estadístico y matemático | experimental | cientifico-datos |
| [retained-code](#retained-code) | Código retenido y herramientas históricas | retained | ingeniero-software |

## navigation

Shell, cuatro vistas vigentes, navegación de análisis, historial y gestos.

Fuentes: [app/page.tsx](../../app/page.tsx) (`AppShell`); [components/AppShell.tsx](../../components/AppShell.tsx) (`SuperKinoNeighborDashboard`); [lib/analysis-navigation.ts](../../lib/analysis-navigation.ts) (`export `); [lib/history-pagination.ts](../../lib/history-pagination.ts) (`export `); [lib/weekly-swipe.ts](../../lib/weekly-swipe.ts) (`export `).

Pruebas: [analysis-navigation.test.ts](../../tests/analysis-navigation.test.ts), [history-pagination.test.ts](../../tests/history-pagination.test.ts), [weekly-swipe.test.ts](../../tests/weekly-swipe.test.ts).

Reglas: worker.

## results-read

Históricos por producto, ETag, versión y cachés; consultas sin importación.

Fuentes: [app/api/results/route.ts](../../app/api/results/route.ts) (`createResultsDocument`); [lib/results-document.ts](../../lib/results-document.ts) (`export `); [lib/client-resource-cache.ts](../../lib/client-resource-cache.ts) (`export `).

Pruebas: [results-document.test.ts](../../tests/results-document.test.ts), [client-resource-cache.test.ts](../../tests/client-resource-cache.test.ts), [read-cache.test.ts](../../tests/read-cache.test.ts).

Reglas: worker, validation. Contratos: `GET /api/results` (read-only).

## polling

Coordinación de peticiones, pestañas ocultas, invalidación y memoria acotada.

Fuentes: [lib/polling.ts](../../lib/polling.ts) (`export `); [components/usePolling.ts](../../components/usePolling.ts) (`export `); [components/useSavedSnapshot.ts](../../components/useSavedSnapshot.ts) (`export `).

Pruebas: [polling.test.ts](../../tests/polling.test.ts), [client-resource-cache.test.ts](../../tests/client-resource-cache.test.ts), [portfolio-view.test.ts](../../tests/portfolio-view.test.ts).

Reglas: worker.

## kino-analysis

Frecuencias, grupos, rangos y evaluación de resultados; sin cambiar el generador.

Fuentes: [components/SuperKinoDashboard.tsx](../../components/SuperKinoDashboard.tsx) (`export function`); [lib/super-kino.ts](../../lib/super-kino.ts) (`export function kinoStats`).

Pruebas: [super-kino.test.ts](../../tests/super-kino.test.ts), [kino-math.test.ts](../../tests/kino-math.test.ts).

Reglas: temporal, reproducibility.

## kino-portfolios

Snapshots por fecha, detalle, calendario derivado, postgame y exportación TXT.

Fuentes: [lib/super-kino.ts](../../lib/super-kino.ts) (`buildKinoSnapshot`); [lib/super-kino-portfolio-store.ts](../../lib/super-kino-portfolio-store.ts) (`getKinoPortfolio`); [lib/kino-snapshot-transition.ts](../../lib/kino-snapshot-transition.ts) (`assertKinoSnapshotTransition`); [components/SuperKinoDashboard.tsx](../../components/SuperKinoDashboard.tsx) (`function download`).

Pruebas: [super-kino.test.ts](../../tests/super-kino.test.ts), [kino-recorded-result.test.ts](../../tests/kino-recorded-result.test.ts), [portfolio-index.test.ts](../../tests/portfolio-index.test.ts), [storage-concurrency.test.ts](../../tests/storage-concurrency.test.ts).

Reglas: history, temporal, cas, reproducibility. Contratos: `GET /api/super-kino/portfolio` (read-only), `POST /api/super-kino/portfolio` (worker-only).

## kino-neighbor

Variantes guardadas desde su inicio, aciertos exactos, premios y TXT; sin reconstrucción previa.

Fuentes: [lib/super-kino-neighbor.ts](../../lib/super-kino-neighbor.ts) (`buildNeighborSnapshot`); [lib/super-kino-neighbor-schedule.ts](../../lib/super-kino-neighbor-schedule.ts) (`KINO_NEIGHBOR_START`); [lib/super-kino-neighbor-store.ts](../../lib/super-kino-neighbor-store.ts) (`createKinoNeighborStore`); [components/SuperKinoNeighborDashboard.tsx](../../components/SuperKinoNeighborDashboard.tsx) (`const download`).

Pruebas: [super-kino-neighbor.test.ts](../../tests/super-kino-neighbor.test.ts), [portfolio-index.test.ts](../../tests/portfolio-index.test.ts).

Reglas: history, temporal, worker, cas. Contratos: `GET /api/super-kino-neighbor/portfolio` (read-only), `POST /api/super-kino-neighbor/portfolio` (worker-only).

## quinielon-analysis

Frecuencias, atrasos, rankings y estados oficial/provisional por fecha y tanda.

Fuentes: [components/LaPrimeraDashboard.tsx](../../components/LaPrimeraDashboard.tsx) (`export function`); [components/QuinielonHistory.tsx](../../components/QuinielonHistory.tsx) (`export function`); [lib/quinielon-rankings.ts](../../lib/quinielon-rankings.ts) (`buildQuinielonV2Rankings`); [lib/la-primera.ts](../../lib/la-primera.ts) (`buildLaPrimeraFrequencyRanking`).

Pruebas: [quinielon-distributor.test.ts](../../tests/quinielon-distributor.test.ts), [quinielon-outcome-tone.test.ts](../../tests/quinielon-outcome-tone.test.ts), [remote-la-primera.test.ts](../../tests/remote-la-primera.test.ts).

Reglas: temporal, validation.

## quinielon-assignments

Consulta guardada, preparación del trabajador, cuotas, propietarios y consulta semanal de ganadores.

Fuentes: [lib/server/quinielon-service.ts](../../lib/server/quinielon-service.ts) (`async function prepare`); [lib/quinielon-distributor.ts](../../lib/quinielon-distributor.ts) (`smartDistributionVersion`); [components/NumberDistributor.tsx](../../components/NumberDistributor.tsx) (`export function NumberDistributor`).

Pruebas: [quinielon-distributor.test.ts](../../tests/quinielon-distributor.test.ts), [storage-concurrency.test.ts](../../tests/storage-concurrency.test.ts), [automation.test.ts](../../tests/automation.test.ts).

Reglas: history, temporal, cas, worker, reproducibility. Contratos: `GET /api/quinielon/distributor` (read-only), `POST /api/quinielon/distributor` (worker-only).

## loto-analysis

Filtros por día, frecuencias, posiciones, Más, historial y exportación JSON.

Fuentes: [components/DashboardClient.tsx](../../components/DashboardClient.tsx) (`function downloadHistory`); [lib/stats.ts](../../lib/stats.ts) (`export `); [lib/game.ts](../../lib/game.ts) (`buildRecommendedPlays`).

Pruebas: [loto-mas.test.ts](../../tests/loto-mas.test.ts), [loto-days-report.test.ts](../../tests/loto-days-report.test.ts).

Reglas: temporal, reproducibility.

## loto-portfolios

Carteras guardadas, vista por fecha, premios prospectivos congelados y distinción de legado sin congelar.

Fuentes: [lib/portfolio-store.ts](../../lib/portfolio-store.ts) (`createLotoPortfolioStore`); [lib/loto-snapshot.ts](../../lib/loto-snapshot.ts) (`assertLotoHistoryTransition`); [lib/loto-portfolio-view.ts](../../lib/loto-portfolio-view.ts) (`buildLotoPortfolioView`); [components/DashboardClient.tsx](../../components/DashboardClient.tsx) (`downloadThirtyPlayPortfolioPdf`).

Pruebas: [loto-snapshot.test.ts](../../tests/loto-snapshot.test.ts), [loto-portfolio-view.test.ts](../../tests/loto-portfolio-view.test.ts), [loto-portfolio-date.test.ts](../../tests/loto-portfolio-date.test.ts).

Reglas: history, temporal, cas, worker, reproducibility. Contratos: `GET /api/portfolio` (read-only), `POST /api/portfolio` (worker-only).

## source-imports

Parsers, fallos de fuente, publicación pendiente y precedencia oficial/provisional. Los GET leen; los POST importan.

Fuentes: [lib/remote-results.ts](../../lib/remote-results.ts) (`fetchRemoteResults`); [lib/remote-super-kino.ts](../../lib/remote-super-kino.ts) (`fetchLatestKinoResults`); [lib/remote-la-primera.ts](../../lib/remote-la-primera.ts) (`fetchLaPrimeraResultsSince`); [lib/la-primera-result-sources.ts](../../lib/la-primera-result-sources.ts) (`mergeLaPrimeraResults`).

Pruebas: [remote-la-primera.test.ts](../../tests/remote-la-primera.test.ts), [data-validation.test.ts](../../tests/data-validation.test.ts), [super-kino.test.ts](../../tests/super-kino.test.ts).

Reglas: worker, validation, temporal. Contratos: `GET /api/update` (read-only), `POST /api/update` (worker-only), `GET /api/la-primera/update` (read-only), `POST /api/la-primera/update` (worker-only), `GET /api/super-kino/update` (read-only), `POST /api/super-kino/update` (worker-only).

## storage

CAS local/remoto, errores explícitos, bloqueos e índices; sin transacción global entre todos los archivos.

Fuentes: [lib/data-file-store.ts](../../lib/data-file-store.ts) (`updateDataFile`); [lib/local-data-store.ts](../../lib/local-data-store.ts) (`withLocalDataLock`); [lib/github-data-store.ts](../../lib/github-data-store.ts) (`writeGitHubAssignment`); [lib/storage-conflict.ts](../../lib/storage-conflict.ts) (`retryStorageConflict`).

Pruebas: [storage-concurrency.test.ts](../../tests/storage-concurrency.test.ts), [github-read-cache.test.ts](../../tests/github-read-cache.test.ts), [loto-snapshot.test.ts](../../tests/loto-snapshot.test.ts).

Reglas: history, cas, worker, validation.

## automation

Plan por cron original, preflight, vencimientos y rechazo de generación fuera de plazo.

Fuentes: [lib/automation-schedule.ts](../../lib/automation-schedule.ts) (`automationWindows`); [lib/draw-schedule.ts](../../lib/draw-schedule.ts) (`PUBLICATION_DELAY_MINUTES`); [scripts/automate-portfolios.ts](../../scripts/automate-portfolios.ts) (`runAutomation`); [.github/workflows/prepare-portfolios.yml](../../.github/workflows/prepare-portfolios.yml) (`cancel-in-progress: false`).

Pruebas: [automation.test.ts](../../tests/automation.test.ts), [free-scheduler.test.ts](../../tests/free-scheduler.test.ts), [write-access.test.ts](../../tests/write-access.test.ts).

Reglas: history, temporal, worker, release. Contratos: `GET /api/automation/status` (read-only).

## public-indexes

Proyección de carteras guardadas para calendario compacto, con versiones y recuperación idempotente.

Fuentes: [lib/portfolio-index.ts](../../lib/portfolio-index.ts) (`buildPublicPortfolioIndexes`); [lib/public-portfolio-store.ts](../../lib/public-portfolio-store.ts) (`publishPortfolioIndexes`); [scripts/build-public-portfolio-indexes.ts](../../scripts/build-public-portfolio-indexes.ts) (`buildLocalPublicIndexes`).

Pruebas: [portfolio-index.test.ts](../../tests/portfolio-index.test.ts), [data-audit.test.ts](../../tests/data-audit.test.ts).

Reglas: history, cas, worker. Contratos: `POST /api/automation/publish` (worker-only).

## pwa

Interfaz móvil y service worker con allowlist estática; resultados y APIs requieren conexión.

Fuentes: [components/PwaRuntime.tsx](../../components/PwaRuntime.tsx) (`export `); [public/sw.js](../../public/sw.js) (`const ASSETS`); [public/manifest.webmanifest](../../public/manifest.webmanifest) (`standalone`).

Pruebas: [pwa-cache.test.ts](../../tests/pwa-cache.test.ts), [analysis-navigation.test.ts](../../tests/analysis-navigation.test.ts).

Reglas: worker.

## verification

Lint, pruebas, build, tipado, auditoría offline, navegador aislado y CI sin publicación; cobertura porcentual no medida.

Fuentes: [scripts/check-data-integrity.ts](../../scripts/check-data-integrity.ts) (`audit`); [lib/data-audit.ts](../../lib/data-audit.ts) (`export `); [eslint.config.mjs](../../eslint.config.mjs) (`noInlineConfig`); [.github/workflows/verify.yml](../../.github/workflows/verify.yml) (`contents: read`).

Pruebas: [verification.test.ts](../../tests/verification.test.ts), [data-audit.test.ts](../../tests/data-audit.test.ts), [data-validation.test.ts](../../tests/data-validation.test.ts), [write-access.test.ts](../../tests/write-access.test.ts).

Reglas: history, validation, release.

Navegador: [receta E2E](browser-verification.md), [runner](../../scripts/run-e2e.ts), [configuración](../../playwright.config.ts) y [pruebas de aislamiento](../../tests/e2e-safety.test.ts).

## performance

Comparación y agregación de muestras de CPU; Server-Timing representa tiempo transcurrido, no CPU facturable.

Fuentes: [lib/performance-sample.ts](../../lib/performance-sample.ts) (`export `); [scripts/compare-performance-samples.ts](../../scripts/compare-performance-samples.ts) (`import`); [scripts/aggregate-performance-day.ts](../../scripts/aggregate-performance-day.ts) (`import`).

Pruebas: [performance-sample.test.ts](../../tests/performance-sample.test.ts), [ignore-data-deployment.test.ts](../../tests/ignore-data-deployment.test.ts).

Reglas: release.

## experiments

Protocolos, simulaciones y métricas fuera del histórico operativo; ninguna candidata se activa por documentarla.

Fuentes: [docs/experimentos/README.md](../../docs/experimentos/README.md) (`#`); [lib/kino-math.ts](../../lib/kino-math.ts) (`export `); [scripts/run-kino-experiment.ts](../../scripts/run-kino-experiment.ts) (`import`).

Pruebas: [kino-math.test.ts](../../tests/kino-math.test.ts), [kino-experiment-runner.test.ts](../../tests/kino-experiment-runner.test.ts), [kino-experiment-data.test.ts](../../tests/kino-experiment-data.test.ts).

Reglas: experiments, temporal, reproducibility, release.

## retained-code

Módulos y scripts conservados no implican producto habilitado ni permiso para reconstruir registros cerrados.

Fuentes: [lib/la-primera-loto5.ts](../../lib/la-primera-loto5.ts) (`export `); [lib/quiniela-pale.ts](../../lib/quiniela-pale.ts) (`export `); [scripts/reconstruct-quinielon-retrospective.ts](../../scripts/reconstruct-quinielon-retrospective.ts) (`fs.writeFileSync`).

Pruebas: [data-validation.test.ts](../../tests/data-validation.test.ts).

Reglas: history, experiments.

## Reglas transversales

`automatic` indica un control concreto con pruebas, `partial` requiere límites adicionales y `manual` depende de autorización/revisión. Ningún estado certifica seguridad total.

| ID | Regla | Control actual |
| --- | --- | --- |
| history | Conservar carteras, propietarios, versiones y premios congelados de sorteos cerrados. | partial |
| temporal | Decisiones previas solo con información disponible antes del sorteo; distinguir retrospectivas. | partial |
| worker | GET de solo lectura; POST del trabajador autenticados y escrituras bloqueadas en Vercel. | automatic |
| cas | Guardar contra la revisión observada y volver a leer ante conflicto; nunca forzar. | partial |
| validation | Validar fechas, cardinalidades, unicidad, índices y premios contra snapshots. | partial |
| reproducibility | Preservar fecha, semilla, versión y reglas; ningún cambio de algoritmo sin autorización. | partial |
| experiments | Experimentos fuera de datos operativos; evaluación no autoriza adopción. | manual |
| release | Publicaciones, despliegues, merges y cambios de producción requieren autorización. | manual |

Consultar [riesgos](risks.md) y [verificación](verification.md) antes de concluir que una capacidad está cubierta de extremo a extremo.

## architecture-guards

Control de imports, escrituras, handlers y algoritmos: [implementación](../../scripts/architecture-audit.ts), [política](../../config/architecture.json) y [pruebas](../../tests/architecture.test.ts). Experimentos: [barrera de fixture](../../scripts/experiment-workspace.cjs) y [regresiones](../../tests/experiment-workspace.test.ts). [Alcance y límites](phases-6-10.md).

## agent-governance

[Política de autonomía](../../lib/agent-autonomy.ts), [runner enumerado](../../scripts/agent-verify.ts), [pruebas](../../tests/agent-autonomy.test.ts) y [evals](../../tests/agent-evals.test.ts). No otorga permisos de producción ni modifica archivos por aprobar una propuesta. [Evidencias y límites](phases-6-10.md).
