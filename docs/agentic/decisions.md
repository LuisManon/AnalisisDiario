# Decisiones arquitectónicas registradas

Fecha de registro: 6 de diciembre de 2026. Estado: aplicadas en la copia local, con límites explícitos. Una decisión aquí no autoriza un cambio de negocio.

## D-01 — Guía mínima más mapa verificable

Problema: onboarding dependía de leer README extenso y notas con contratos viejos. Decisión: AGENTS.md enlaza la guía; feature-map.json identifica capacidad, responsable, fuente, pruebas, reglas y HTTP. check:docs detecta referencias rotas y omisiones de rutas/skills. Consecuencia: menos búsqueda repetida, con mantenimiento obligatorio por cambio. No se ha medido ahorro de tokens y no se afirma un porcentaje.

## D-02 — Snapshots como evidencia histórica

Problema: volver a calcular con datos o tablas actuales altera el significado de una cartera histórica. Decisión: leer carteras guardadas y premios congelados; conservar versiones y separar retrospectivas. Loto legado sin tabla no se congela inventando una procedencia. Evidencia: [contratos](data-contracts.md) y sus pruebas enlazadas. Límite: no certifica automáticamente todos los scripts manuales.

## D-03 — Lectura pública y trabajador autorizado

Problema: navegación podía activar mutaciones. Decisión: GET de lectura y POST autenticados del trabajador; bloqueo de escritura en Vercel, token efímero del workflow, loopback para el servidor operativo. Consecuencia: visitar una pantalla no prepara datos; un registro ausente permanece ausente hasta su ventana. [Autorización](../../lib/write-access.ts). Límite: el flag de bajo nivel no es una frontera frente a código local arbitrario.

## D-04 — Comparación de revisión y bloqueo

Problema: escrituras concurrentes podían perder cambios. Decisión: CAS local y GitHub; relectura en reintentos acotados, bloqueo global local o revisión de rama para el contexto Quinielón. [Adaptadores](../../lib/data-file-store.ts). Consecuencia: un conflicto se informa en vez de forzar un candidato viejo. Límite: no hay transacción global de cartera más índice; un bloqueo huérfano requiere revisión operativa.

## D-05 — Verificación común sin publicar

Problema: compilar no demuestra reglas históricas y distintas recetas omitían comprobaciones. Decisión: npm run verify reúne lint, docs, datos, pruebas, build y tipos; CI usa el mismo comando con permisos de lectura. Consecuencia: falla en la primera etapa errónea. Límite: definir el workflow no configura branch protection ni prueba un despliegue remoto.

## D-06 — Conservar evidencia anterior sin usarla como guía vigente

Problema: borrar notas antiguas pierde procedencia; ejecutarlas como recetas actuales conduce a errores. Decisión: conservar el README previo en [archivo](archive/README-before-phase4.md), marcar notas de automatización como históricas y mantener la guía actual separada. No se eliminó código antiguo ni se reactivaron productos retirados. [Riesgos](risks.md) distingue lo comprobado de lo pendiente.
