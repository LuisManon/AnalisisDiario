# Análisis Diario

Aplicación Next.js/React/TypeScript para Super Kino TV, El Quinielón 2.0 y Loto Más. Usa resultados y carteras guardados; conserva versiones, propietarios y premios históricos. La variante Super Kino TV ±1 está retirada; sus históricos se conservan para auditoría. Los módulos internos de productos retenidos no implican que estén habilitados.

## Inicio local de lectura

Usar Node 22.23.5 de [.nvmrc](.nvmrc) y npm 10.9.9. Instalar dependencias desde el lockfile:

```sh
npm ci --ignore-scripts
npm run build
npm start
```

Abrir http://127.0.0.1:3000. Para desarrollo, `npm run dev`. Un build escribe artefactos y puede regenerar next-env.d.ts. No habilitar variables de escritura ni credenciales operativas para consultar la aplicación.

## Verificación

```sh
npm run verify
```

Ejecuta lint, check:architecture, check:docs, check:data, pruebas, build y tipos. Cada etapa falla ante errores; no desactivar controles. La [guía de verificación](docs/agentic/verification.md) explica pruebas por capacidad, arranque y límites. Los POST de escritura se prueban con fixtures o almacenamiento temporal; no usar datos operativos para hacer smoke tests.

Para cambios de interfaz, `npm run verify:e2e` añade recorridos de Chromium con un servidor de fixtures. Ver [instalación, aislamiento y evidencia](docs/agentic/browser-verification.md).

## Encontrar una funcionalidad

- [Guía persistente](docs/agentic/README.md) y [Feature Map](docs/agentic/features.md), con fuentes, pruebas y responsables.
- [Arquitectura](docs/agentic/architecture.md) y [contratos de datos](docs/agentic/data-contracts.md).
- [Riesgos conocidos](docs/agentic/risks.md), [decisiones](docs/agentic/decisions.md) y [estado de fases](docs/agentic/phase-status.md).
- [AGENTS.md](AGENTS.md) y [revisión de los ocho perfiles](docs/agentic/skills-review.md).
- [Registro de experimentos](docs/experimentos/README.md), separado de la operación.

## Lectura y trabajador

Todos los GET actuales son de lectura. La preparación e importación quedan en POST autenticados del trabajador local; Vercel bloquea escrituras. El trabajador exige flag explícito y token efímero; la persistencia compara la revisión observada. La [arquitectura](docs/agentic/architecture.md) describe los controles y sus límites, incluidos scripts manuales pendientes de aislamiento.

La definición de CI no prueba una ejecución remota ni configura branch protection. Publicar, desplegar, integrar cambios o modificar producción requiere autorización. Documentar o evaluar una estrategia no la activa.

El [README anterior](docs/agentic/archive/README-before-phase4.md) se conserva como evidencia histórica. La guía vigente está en docs/agentic; los comandos antiguos de evaluación, referencias a APIs retiradas y versiones anteriores del archivo no son recetas actuales.

La implementación local de las [fases 6–10](docs/agentic/phases-6-10.md) añade guardrails, extracción modular, benchmark, evals y verificación local enumerada. No concede permisos de publicación ni reemplaza la autorización operativa.

El [registro de integración en main](docs/agentic/integration-main.md) distingue las entregas locales originales de su publicación posterior.

## Publicación preparada para Vercel

`npm run build:vercel` genera y verifica el sitio estático en `out/`. Vercel usa Other, sin APIs ni funciones; la automatización mantiene su servidor en GitHub Actions. Los datos se consultan desde GitHub público sin reconstruir el sitio. Ver [consumo, comprobaciones y límites](docs/agentic/vercel-low-consumption.md). Preparado localmente, sin publicación remota.
