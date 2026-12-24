# Equipo de desarrollo de Análisis Diario

## Alcance del producto

Los productos vigentes son Super Kino TV, El Quinielón 2.0 y Loto Más, en ese orden en el menú principal. La Primera sigue siendo la fuente de Quinielón; los nombres internos `la-primera` no implican que sus demás productos estén habilitados.

Super Kino TV ±1 fue retirado el 24 de diciembre de 2026: no tiene vista, API ni preparación automática activas. Sus carteras, premios e índices existentes se conservan como archivo auditable; no regenerarlos ni reconstruir fechas.

Aplicación Next.js/React/TypeScript. La interfaz está en `components/`, los endpoints en `app/api/`, la lógica en `lib/` y los históricos en `data/`. La persistencia usa archivos locales o GitHub según el entorno. Las ventanas automáticas están en `.github/workflows/prepare-portfolios.yml`.

## Contexto persistente

Antes de una tarea, usa `docs/agentic/README.md` y busca su capacidad en `docs/agentic/feature-map.json`: abre solo las fuentes, pruebas y contratos afectados. El mapa no autoriza cambiar reglas de negocio. Actualiza su entrada si cambian fuentes, pruebas, métodos HTTP o responsabilidad y ejecuta `npm run check:docs`. Este control valida referencias y anclas, no corrección semántica ni cobertura total. Los documentos históricos fechados no son la guía operativa vigente.

## Selección de especialista

Lee la skill del perfil que corresponda antes de trabajar. El perfil principal se responsabiliza del resultado; combina perfiles cuando la tarea cruce sus áreas.

| Tarea | Skill del proyecto |
| --- | --- |
| Arquitectura, funcionalidades, APIs y almacenamiento | `.agents/skills/ingeniero-software/SKILL.md` |
| Fuentes, importaciones y calidad del historial | `.agents/skills/ingeniero-datos/SKILL.md` |
| Métricas, consultas e interpretación de resultados | `.agents/skills/analista-datos/SKILL.md` |
| Estrategias, simulaciones y experimentos estadísticos | `.agents/skills/cientifico-datos/SKILL.md` |
| Registro, planificación y cierre de líneas experimentales | `.agents/skills/gestion-experimentos/SKILL.md` |
| Combinatoria, probabilidad, límites de cobertura y objetivos de optimización | `.agents/skills/matematico-aplicado/SKILL.md` |
| Regresiones y verificación de reglas | `.agents/skills/ingeniero-qa/SKILL.md` |
| Navegación, dashboards y experiencia móvil | `.agents/skills/disenador-ux-ui/SKILL.md` |

Los perfiles son capacidades de desarrollo, no funciones visibles del aplicativo. No se ejecutan todos para cada cambio. Pueden aplicarse en el agente actual; su configuración no inicia procesos ni tareas en segundo plano. Usa subagentes únicamente cuando el usuario solicite delegación o trabajo paralelo, con archivos y entregables delimitados.

## Reglas compartidas

- Usa `America/Santo_Domingo` para ventanas y cierres. Evita depender de la zona horaria del servidor.
- Conserva carteras, asignaciones, propietarios, premios y versiones congeladas de sorteos cerrados. Una corrección del resultado no autoriza regenerar su cartera.
- Calcula decisiones previas a un sorteo solo con información disponible antes de ese sorteo. Distingue retrospectivas de registros reales.
- Mantén reproducibilidad por fecha, semilla y versión. Inspecciona las reglas vigentes en código y snapshots antes de fijar cantidades o versiones en documentación.
- Los reintentos de generación deben ser idempotentes. Distingue resultado pendiente, fallo de fuente y resultado provisional.
- Preserva cambios existentes del usuario. Antes de eliminar un archivo, comprueba consumidores en imports, scripts, workflow, documentación y lectura dinámica de JSON. Conserva pruebas de reglas vigentes.
- Un diagnóstico o revisión entrega hallazgos; implementa cambios cuando la solicitud los incluya. Publicar, desplegar o cambiar datos de producción requiere estar dentro de la autorización del usuario.

## Verificación y entrega

Usa la versión de Node fijada en `.nvmrc` y las dependencias de `package-lock.json` con `npm ci --ignore-scripts`. Para cambios de código ejecuta `npm run typecheck` y las pruebas afectadas con `node --test --experimental-strip-types tests/<archivo>.test.ts`. Para cambios de rutas, imports, dependencias o interfaz ejecuta también `npm run build`. La suite completa usa `npm test`; Super Kino puede tardar por sus generadores. `npm run verify` ejecuta lint, comprobación del mapa/documentación, auditoría de datos de solo lectura, suite, build y tipado, y se detiene ante cualquier fallo. `npm run check:data` valida los históricos y sus índices sin corregirlos ni generar carteras. En un checkout limpio ejecuta el build antes del typecheck para generar los tipos de rutas de Next.js.

`npm run lint` ejecuta ESLint con cero advertencias permitidas y reglas de corrección sobre JS/TS, incluidos scripts y pruebas. No uses supresiones para aprobarlo. El build puede regenerar `next-env.d.ts`; distingue esos cambios de los intencionales. El workflow `verify.yml` verifica sin publicar; no equivale a tener branch protection configurada en GitHub.

No uses endpoints que escriben datos para hacer una comprobación de lectura. Prueba escrituras con fixtures o almacenamiento temporal.

Entrega cambios o hallazgos, evidencia de verificación y limitaciones concretas. No declares completa una limpieza si solo ocultaste navegación o si quedan consumidores de los módulos retirados.

## Controles de escritura

Los GET son de solo lectura. No añadas mutaciones a la navegación. Los POST del trabajador deben llamar a `workerWriteDenial` antes de leer cuerpos, fuentes o almacenamiento. Usa los adaptadores CAS en `lib/data-file-store.ts`; no escribas directamente con fs ni omitas la revisión observada. Un conflicto exige volver a leer, nunca forzar. `VERCEL` prohíbe escrituras. Verifica autorizaciones y carreras con fixtures y almacenamiento temporal; no habilites escrituras en una comprobación del histórico operativo.

## Verificación de navegador

Para cambios de interfaz o recorridos públicos consulta `docs/agentic/browser-verification.md` y las recetas de QA. `npm run verify:e2e` compila y prueba el servidor aislado; `npm run test:e2e` requiere un build vigente. Usa fixtures y exige reporte de integridad, sin URLs de producción ni credenciales. Chromium móvil no equivale a Safari físico.

## Guardrails y autonomía local

Ejecuta `npm run check:architecture` (incluido en verify). No actualices el baseline de algoritmos para ocultar un cambio no autorizado. Las herramientas experimentales solo se usan con `experiment:isolated` sobre fixtures externos y permisos restringidos; no eludas su preflight ni copies históricos automáticamente. Consulta `docs/agentic/phases-6-10.md`. El runner agent:verify acepta perfiles enumerados y no se autopromueve; aprobar pruebas no autoriza merge, publicación ni producción.
