# Riesgos y límites conocidos

Este registro describe la copia local; no es una nueva auditoría de infraestructura externa. Las protecciones y pruebas concretas están en feature-map.json. No hay evidencia aquí de explotación real ni de filtración.

| Severidad | Estado y evidencia | Implicación / trabajo posterior |
| --- | --- | --- |
| Alta | Comprobado: [reconstruct-quinielon-retrospective.ts](../../scripts/reconstruct-quinielon-retrospective.ts), antes escribía retrospectivas fuera de CAS | Fase 6 ahora bloquea ejecución operativa y fuerza fixture/permisos; preservar límites de preflight y revisión de políticas |
| Alta | Comprobado: los guardrails de permisos de publicación son parciales; [verify.yml](../../.github/workflows/verify.yml) es una definición local y [AGENTS.md](../../AGENTS.md) exige autorización | No afirmar branch protection remota ni publicación segura automática; no se configuraron en esta sesión |
| Media | Comprobado: [almacén Kino](../../lib/super-kino-portfolio-store.ts) y el antiguo almacén ±1 (retirado; conserva su [esquema de archivo](../../lib/super-kino-neighbor.ts)) persistían snapshot e índice por separado | CAS por archivo no es transacción global; auditar y recuperar idempotentemente sin regenerar carteras cerradas |
| Media | Comprobado: [withLocalDataLock](../../lib/local-data-store.ts) no borra locks por antigüedad | Puede quedar un bloqueo tras caída; falla cerrado y requiere revisar procesos y contenido |
| Media | Comprobado: [Loto](../../lib/loto-snapshot.ts) distingue legado sin tabla y registros prospectivos | No fabricar premios congelados anteriores. Mostrar evaluación sin registro por separado |
| Media | Pendiente de verificación externa: [adaptador GitHub](../../lib/github-data-store.ts) probado con mocks, no con escrituras remotas reales | No se certifican permisos reales, ramas protegidas, latencia ni recuperación del proveedor |
| Media | Comprobado: suite Node y E2E Chromium en Fase 5, sin informe porcentual de cobertura | E2E aislado no certifica Safari/iPhone, service worker instalado, todas las fuentes o cobertura total |
| Media | Límite comprobado: [check-feature-map](../../scripts/check-feature-map.ts) comprueba referencias y declaraciones exportadas conocidas | Puede pasar con una descripción incorrecta, una prueba insuficiente o una convención no reconocida; revisión humana y pruebas semánticas siguen necesarias |
| Baja | Comprobado: documentos fechados de implementaciones previas conservan instrucciones y cifras históricas | Consultar la guía vigente; no ejecutar comandos del archivo del README ni confundir cifras antiguas con medición actual |

Las fases 6–10 tienen implementación local descrita en [su entrega](phases-6-10.md); su alcance no equivale a blindaje total ni activación remota. No se ejecutaron experimentos, reconstrucciones, instaladores de cron externo ni cambios de infraestructura al elaborar este mapa. Las hipótesis operativas deben convertirse en pruebas autorizadas sobre fixtures o entornos aislados antes de declararlas resueltas.
