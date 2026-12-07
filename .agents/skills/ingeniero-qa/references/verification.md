# Recetas de verificación de Análisis Diario

Leer solo la receta correspondiente a la capacidad del Feature Map. Este recurso amplía QA; no crea otro perfil ni inicia subagentes.

## Preflight común

1. Revisar estado Git y cambios existentes. Consultar AGENTS.md, docs/agentic/feature-map.json y las fuentes/pruebas de la capacidad.
2. Identificar invariante, caso de fallo, observación esperada y comando antes de ejecutarlo. Las versiones, cierres y cantidades proceden de código y snapshots, no de una suposición del agente.
3. Separar evidencia de tipos, unidad, integración, navegador e inspección visual. Un resultado favorable en una categoría no prueba las otras.

## Código y contratos históricos

Usar Node de .nvmrc y lockfile. Ejecutar las pruebas afectadas del mapa y npm run typecheck. Cambios de rutas/imports/dependencias/interfaz requieren también build; npm run verify reúne lint, docs, datos, suite, build y tipos. No omitir un fallo ni suprimir una regla para aprobar.

Para carteras y premios: comparar registros guardados antes/después, versiones, propietarios y premio congelado. Para hora: incluir borde de cierre en America/Santo_Domingo, reintento y resultado ausente. Para fuente: fixture de confirmado/provisional/error, sin importar contra operativos. Para persistencia: memoria o directorio temporal, conflicto concurrente y relectura; nunca una escritura real de diagnóstico.

## Navegador reproducible

Consultar docs/agentic/browser-verification.md. Con dependencias y Chromium instalados, ejecutar npm run verify:e2e; si el build vigente ya se comprobó, npm run test:e2e. El comando crea un servidor aparte, reloj fijo, datos copiados/sintéticos y ambiente sin credenciales operativas. No acepta URL remota ni reutiliza un servidor existente. No lanzar directamente el script del servidor como sustituto de la receta.

Comprobar el resumen Playwright y result.json con ok:true y fixture-integrity.json con unchanged:true. Los fallos, trazas, capturas y reporte se conservan en el directorio indicado; no afirmar éxito si falta evidencia de integridad. El wrapper exige que los fixtures no cambien aunque los recorridos hayan pasado.

La matriz usa Chromium a 1280×800 y 390×844: navegación, teclado, exportaciones, asignación guardada, error/reintento y rechazo de POST en el servidor de lectura. Las pruebas de happy path usan APIs reales del servidor aislado; solo el escenario de error intercepta la respuesta. Los navegadores no pueden emitir escrituras o tráfico externo dentro del fixture de pruebas. No equivale a Safari físico, accesibilidad completa ni prueba de importación de una fuente real.

## Entrega

Informar capacidad, archivos, comando/entorno, casos realmente ejecutados, conteos finales, artefactos, integridad y límites. Revisar visualmente capturas relevantes si se afirma evidencia visual; producirlas no equivale a inspeccionarlas. Un test que falla por selector o infraestructura sigue siendo un fallo hasta diagnosticarlo y repetir el caso; conservar la corrida previa. Cambios a un generador requieren autorización adicional, no una corrección oportunista para aprobar el navegador.
