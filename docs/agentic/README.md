# Guía persistente para agentes

> Integración autorizada en main: ver [registro posterior](integration-main.md). Las referencias a entregas locales o sin publicar corresponden al momento de cada fase.

Estado revisado el 6 de diciembre de 2026 sobre la copia local de las fases 0–10. Estas páginas describen código disponible, no una publicación ni una ejecución remota de CI. Las instrucciones del usuario y las reglas de AGENTS.md siguen siendo obligatorias.

## Lectura mínima según la tarea

1. Leer [AGENTS.md](../../AGENTS.md) y la skill correspondiente; no cargar los ocho perfiles para cada tarea.
2. Buscar la capacidad en [Feature Map](features.md). Abrir sus fuentes y pruebas; usar las anclas del [índice JSON](feature-map.json) para encontrar la implementación sin depender de líneas que cambien.
3. Consultar solo los [contratos de datos](data-contracts.md) o la [arquitectura](architecture.md) afectados.
4. Verificar con la [guía de comprobaciones](verification.md), y revisar [riesgos y límites](risks.md) antes de afirmar que una protección es completa.

El mapa es un índice, no una nueva implementación de reglas de negocio. Los módulos y snapshots son la evidencia de cantidades, semillas, versiones, fechas y fórmulas. Si el texto contradice el código, informar la discrepancia; no cambiar un algoritmo para ajustarlo al documento.

## Documentos y mantenimiento

| Documento | Uso |
| --- | --- |
| [Feature Map](features.md) / [JSON](feature-map.json) | Capacidades, responsables, fuentes, pruebas, rutas y reglas |
| [Arquitectura](architecture.md) | Flujo de lectura, trabajador y fronteras actuales |
| [Contratos de datos](data-contracts.md) | Identidad, validación, persistencia y estados históricos |
| [Verificación](verification.md) | Arranque seguro, pruebas por capacidad y alcance real de CI |
| [Revisión de skills](skills-review.md) | Responsabilidades de los ocho perfiles y ampliaciones propuestas |
| [Navegador y Verification Skills](browser-verification.md) | Ejecución aislada y evidencia por recorrido |
| [Decisiones](decisions.md) | Razones y límites de las decisiones adoptadas |
| [Riesgos](risks.md) | Problemas comprobados, hipótesis y controles aún pendientes |
| [Registro de fases](phase-status.md) | Evidencias locales y trabajo no iniciado |
| [Fases 6–10](phases-6-10.md) | Guardrails, modularización, rendimiento, evals y autonomía local |
| [Entrega de Fase 5](phase-5.md) | Verification Skills, E2E y límites |
| [Entrega de Fase 4](phase-4.md) | Objetivo, aceptación y rollback de esta fase |

Al cambiar una capacidad, actualizar su entrada en feature-map.json en el mismo cambio. Si se agrega un método HTTP, una skill o se retira una fuente/prueba, ejecutar `npm run check:docs`. El comprobador valida referencias, anclas, comandos y cobertura declarada de rutas y skills; no evalúa la verdad semántica de las descripciones ni la cobertura de pruebas. No actualiza ni repara archivos.

La guía vigente está aquí. Los documentos previos con fecha de una implementación conservan evidencia histórica y pueden describir contratos anteriores. El [README anterior](archive/README-before-phase4.md) se conserva para trazabilidad, no como receta ejecutable.
