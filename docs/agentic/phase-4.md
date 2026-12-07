# Fase 4 — Feature Map y documentación persistente

## Objetivo y hallazgos

Reducir búsquedas repetidas y ambigüedad mediante un índice verificable de capacidades y una guía vigente. Se comprobaron referencias obsoletas del README a comandos npm retirados, simulación API retirada y versión de rotación anterior; las notas de automatización describían un plan antiguo. Los algoritmos y cantidades vigentes se enlazan al código, sin copiarlos como una nueva definición.

## Cambios y dependencias

Se agregaron el mapa JSON, índice humano, arquitectura, contratos, runbook de verificación, revisión de las ocho skills, decisiones, riesgos y registro de fases. README y AGENTS enlazan la guía; el README previo se conserva en archivo. Las notas antiguas de automatización se marcan como históricas. check:docs se integra en verify para validar referencias, comandos, rutas y skills. Usa Node y Zod ya existentes; no añade dependencias.

Depende de las fases 1–3 y conserva su estado. No crea Verification Skills, pruebas de navegador, reglas de importación arquitectónica ni evals de fases posteriores. Los ocho SKILL.md se mantienen sin cambios.

## Riesgos y aceptación objetiva

El mapa puede quedar semánticamente obsoleto aunque sus anclas existan; no medir ahorro de tokens sin evidencia. Las notas históricas permanecen fuera del control de enlaces narrativos. Los criterios son: mapa válido con todas las rutas/métodos y skills inventariados; comandos existentes; archivos/anclas y enlaces locales vigentes; casos negativos del comprobador rechazados; tipado y pruebas afectados aprobados; integridad de código operativo, lockfile e históricos conservada. La verificación final y sus resultados se anotan en el informe de entrega.

## Verificación y evidencias

Ejecutar `npm run check:docs`, `npm run typecheck` y `node --test --experimental-strip-types tests/feature-map.test.ts`. verify incorpora el nuevo control al flujo común. Los cambios no modifican rutas/imports/dependencias/interfaz de producto; un build de producto no es la evidencia específica del mapa. El informe externo de Fase 4 registra comandos, salidas, hashes, delta y límites, sin afirmar CI remoto o prueba visual.

## Rollback

El paquete externo incluye phase4.patch y contenido previo de archivos modificados. Comprobar el inverso con `git apply --reverse --check` antes de aplicarlo sobre el estado exacto entregado; no restaurar a ciegas sobre cambios posteriores. El delta de Fase 4 excluye las fases anteriores y todos los datos. Al retirar el comprobador revisar primero su consumidor en verify y el mapa. No usar reset ni tocar asignaciones, resultados o cambios locales del usuario.

## Resultado local registrado

La cadena completa terminó con 269 pruebas aprobadas, sin fallos, omisiones ni cancelaciones, y con check:docs, check:data, lint, build y tipos aprobados. El mapa contiene 19 capacidades y los 17 contratos HTTP exportados actuales. Se añadieron seis pruebas del comprobador, con mutaciones negativas en memoria; no se escribieron datos operativos. El informe externo distingue esta evidencia de una ejecución remota y conserva hashes y rollback del delta.
