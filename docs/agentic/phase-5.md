# Fase 5 — Verification Skills y E2E

## Objetivo y hallazgos

Hacer ejecutables las recetas de verificación y añadir recorridos reales de navegador aislados de los datos operativos. Antes había pruebas Node y comprobaciones HTTP, pero no un runner de navegador versionado ni una receta compartida de evidencia visual. La revisión de las ocho skills de Fase 4 determinó ampliar cuatro perfiles, sin crear otro QA.

## Cambios, dependencias y riesgos

Se amplían QA, software, datos y UX con un recurso común de QA. Se añade Playwright Test fijado en el lockfile, dos proyectos Chromium, fixture fechado y servidor separado con reloj fijo. El producto y sus algoritmos no tienen modo de prueba nuevo ni modificaciones. La etapa E2E se añade a la definición local de CI, después del build de verify; no se publicó ni ejecutó en GitHub.

Depende de Node y verificación de Fase 1, contratos de Fase 2, lectura/autorización de Fase 3 y mapa de Fase 4. Instalar Chromium requiere descarga; el comando no instala navegadores silenciosamente en cada prueba. Los snapshots copiados al fixture conservan procedencia y transformaciones explícitas; no representan una reconstrucción operativa. La ejecución presupone código de prueba confiable; no es un sandbox de código hostil.

## Pruebas y aceptación

274 pruebas Node y la cadena lint/docs/datos/build/tipos aprobadas; 16 casos Chromium aprobados en escritorio y móvil, sin reintentos ni omitidos. Los 14 archivos de datos del servidor de fixtures conservaron hashes. Cuatro skills ampliadas validaron su formato con el validador de skill-creator; los otros cuatro perfiles siguen intactos. Se produjeron ocho capturas de navegación y se inspeccionaron dos: Quinielón en escritorio y ±1 en móvil. Esa revisión limitada no equivale a revisar todas las pantallas ni Safari físico.

Las corridas iniciales fallidas se conservan: una suposición incorrecta de áreas de ±1, estáticos Date.parse/UTC requeridos por Next en el reloj de prueba y permisos de descarga del temporal nativo de macOS. Se corrigió el harness y su perfil temporal, sin modificar exportadores ni debilitar reglas del producto. Los controles sintéticos distinguen fallo del entorno de fallo del aplicativo.

## Evidencias y rollback

La entrega externa en /private/tmp/analisisdiario-phase5-20261206-01 contiene logs, reportes Playwright, trazas de fallos, capturas, hashes, resultados de skills y patch de esta fase. El informe final detalla los archivos y verificaciones. La guía reproducible está en [browser-verification](browser-verification.md).

El patch inverso solo comprende Fase 5 y debe comprobarse antes de aplicarlo al estado exacto entregado. Para otro estado comparar primero; no restaurar lockfile o skills a ciegas sobre cambios nuevos. Revisar consumidores de scripts y comandos al retirarlos. No tocar históricos ni revertir fases anteriores. No hubo despliegue, merge, push, importación remota ni experimento operativo. Fase 6 no iniciada.
