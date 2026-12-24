# Verification Skills y navegador — Fase 5

Las [recetas de QA](../../.agents/skills/ingeniero-qa/references/verification.md) son el procedimiento común. Se ampliaron software, datos, QA y UX; siguen existiendo ocho perfiles, sin un segundo QA ni agentes en segundo plano.

## Comandos

Con Node de .nvmrc y dependencias del lockfile:

```sh
npm ci --ignore-scripts
npm exec --no -- playwright install chromium
npm run verify:e2e
```

`verify:e2e` compila y ejecuta `test:e2e`; el segundo puede usarse solo cuando el build vigente ya se verificó. El CI instala también las dependencias de sistema de Chromium. La definición local se amplió, pero no se publicó ni ejecutó remotamente en esta fase. La cadena `verify` conserva sus comprobaciones de código/datos y el navegador es una etapa adicional explícita, sin descarga implícita en cada test.

## Aislamiento

Para el alojamiento estático, compilar primero con `npm run build:static` y ejecutar `npm run test:e2e:static`. El runner conserva fixtures e integridad, sirve el export real sin Next.js y redirige únicamente las lecturas del origen público conocido a los archivos aislados. Ver [contrato y límites estáticos](static-hosting.md).

[run-e2e](../../scripts/run-e2e.ts) crea artefactos por corrida y limpia el ambiente del proceso de pruebas. [e2e-server](../../scripts/e2e-server.ts) crea un directorio temporal con fixtures y sirve el build real en 127.0.0.1:3185, sin reutilizar un servidor existente. No se puede configurar una URL de producción. El hijo recibe ambiente explícito, sin tokens operativos, con Vercel de solo lectura y flag de escritura apagado. El reloj fijo se precarga únicamente en un directorio marcado de fixture, sin modificar el runtime del producto.

El [escenario](../../tests/e2e/fixtures/scenario.json) conserva hashes de procedencia de snapshots versionados, recortes temporales y la transformación explícita de los premios pendientes del día simulado. No genera jugadas. Loto reutiliza su fixture sintético existente. Los archivos de datos se crean con permisos de lectura; los hashes antes/después se exigen al finalizar. Los artefactos van a .e2e-artifacts (ignorado) o a un directorio externo, nunca a data o experiments mediante el override del runner.

Los recorridos de navegador usan APIs reales del servidor aislado. Se bloquean peticiones externas y métodos de escritura del navegador. El test negativo de API usa exclusivamente el servidor de fixtures y verifica que Vercel rechace POST incluso con un token ficticio. Una prueba intercepta un error de lectura para comprobar Reintentar. No se probaron importaciones remotas ni escrituras operativas.

## Matriz y evidencia

[application.spec.ts](../../tests/e2e/application.spec.ts) cubre tres productos y sus áreas, teclado, desbordamiento del documento, TXT Kino, PDF/JSON Loto, lectura de reparto Quinielón, error/reintento, premio congelado y siete POST rechazados y ausencia de la API retirada ±1. Dos proyectos Chromium: escritorio 1280×800 y móvil 390×844. Sin reintentos automáticos que oculten inestabilidad; las corridas previas se conservan.

Revisar report.json, result.json y fixture-integrity.json; `ok:true` requiere éxito de Playwright y datos idénticos. Capturas y trazas de fallo ayudan al diagnóstico. La producción de capturas no demuestra revisión visual: el agente debe abrir las relevantes y describir qué inspeccionó.

Límites: Chromium móvil no es Safari instalado ni dispositivo físico; service workers se bloquean para controlar la red, por lo que la instalación PWA/offline sigue requiriendo sus pruebas existentes y revisión específica. No se añade un umbral porcentual de cobertura ni comparación visual con baseline aprobado. El aislamiento del runner local de esta sesión añadió bloqueo de red externa y escrituras de fuentes/datos; los comandos del repositorio por sí solos no son un sandbox para código hostil.

Fuentes primarias: [servidor de Playwright](https://playwright.dev/docs/test-webserver), [CI](https://playwright.dev/docs/ci). La versión exacta procede del lockfile; no usar una descarga flotante para reproducir la corrida.
