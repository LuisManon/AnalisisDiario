# Ejecución y verificación

## Arranque de lectura

Usar Node de [.nvmrc](../../.nvmrc), npm de [package.json](../../package.json) y el lockfile. Verificar el estado de Git antes de trabajar. Una instalación y un build escriben dependencias y artefactos: realizar un diagnóstico estrictamente de lectura sin esos comandos si no existe autorización de escritura.

```sh
node --version
npm ci --ignore-scripts
npm run build
npm run typecheck
npm start
```

`npm start` escucha en 127.0.0.1:3000. Para desarrollo `npm run dev`; `dev:lan` abre explícitamente la interfaz en la red y no se necesita para la verificación local. No establecer flags de escritura ni credenciales operativas al revisar vistas. Los GET leen datos guardados y un reparto ausente puede responder 409. No usar endpoints de actualización para verificar escritura ni lanzar el scheduler como smoke test.

## Comprobaciones disponibles

```sh
npm run check:docs
npm run check:data
npm run lint
npm test
npm run build
npm run typecheck
npm run verify
```

`verify` ejecuta lint → check:architecture → check:docs → check:data → pruebas → build → typecheck y falla en la primera etapa errónea. El build genera los tipos de rutas de Next.js; un checkout limpio necesita build antes de ejecutar typecheck por separado. Puede regenerar next-env.d.ts; distinguir su cambio de las modificaciones intencionales.

Para una tarea acotada, tomar las pruebas de su entrada del [mapa](feature-map.json), por ejemplo:

```sh
node --test --experimental-strip-types tests/loto-snapshot.test.ts tests/loto-portfolio-view.test.ts
node --test --experimental-strip-types tests/storage-concurrency.test.ts tests/write-access.test.ts
node --test --experimental-strip-types tests/automation.test.ts
```

Las pruebas de escritura usan memoria o directorios temporales. Nunca enviar POST válidos contra históricos operativos para demostrar que una función funciona. No desactivar pruebas ni supresiones de lint para aprobar. Cambios de rutas, imports, dependencias o interfaz requieren build, además de tipado y pruebas afectadas.

## Qué comprueba cada evidencia

| Evidencia | Demuestra | No demuestra |
| --- | --- | --- |
| check:docs | Esquema del mapa, archivos/anclas, comandos npm, métodos API, inventario de skills y enlaces locales de esta guía | Que una descripción sea semánticamente correcta, un algoritmo sea equivalente o exista cobertura suficiente |
| check:data | Consistencia offline de los esquemas e índices contemplados | Veracidad de la fuente externa o permiso para reparar |
| Suite Node | Casos automatizados concretos y regresiones existentes | Cobertura porcentual total, interacción visual o permisos de GitHub real |
| build y typecheck | Compilación y contratos de tipos | Corrección completa de negocio ni experiencia móvil |
| HTTP local de Fase 3 | GET de registros y rechazo temprano de POST sin token | Prueba de escritura autenticada remota ni E2E de navegador |
| verify.yml | Definición de CI de lectura y comprobaciones de integridad | Ejecución remota exitosa, branch protection o despliegue |

[verify.yml](../../.github/workflows/verify.yml) ejecuta el comando común con permisos de lectura y verifica integridad; esta fase no lo publicó ni configuró checks obligatorios remotos. Las evidencias locales anteriores se registran en [estado de fases](phase-status.md). No hay porcentaje de cobertura medido. La Fase 5 incorpora [E2E de navegador aislado](browser-verification.md), con alcance y límites explícitos.

## Diagnóstico seguro

Si falla una fuente, revisar su parser y fixture. Si falla un esquema, informar producto, clave y regla sin volcar credenciales ni payloads completos. Si aparece un conflicto CAS, volver a leer: no usar force ni reemplazar el historial con el candidato viejo. Si queda un .lock, comprobar que no haya escritor vivo y revisar el estado antes de retirar únicamente el bloqueo bajo autorización operativa; no hay limpieza por antigüedad. Conservar logs de fallos y el comando exacto.

## Navegador

Para interfaz y contratos públicos usa [Verification Skills y navegador](browser-verification.md). `npm run verify:e2e` compila y ejecuta los recorridos aislados; `test:e2e` reutiliza un build verificado. CI los ejecuta como etapa adicional a verify. No probar contra producción.

## Actualizar documentación

Al agregar una capacidad, incluir responsable, fuentes con anclas estables, pruebas y reglas en feature-map.json. Agregar todos los métodos exportados de sus route.ts con acceso correcto. El comprobador inspecciona declaraciones exportadas de funciones o constantes: si se introduce reexportación o una convención distinta, ampliar el comprobador y su prueba antes de usarla. No interpretar su parser acotado como análisis completo del lenguaje.

Las páginas históricas y el archivo del README anterior están fuera de la validación de enlaces narrativos: se conservan como evidencia fechada. La guía vigente y los archivos referenciados por el mapa sí se comprueban. Las anclas son texto literal existente, no prueba de que una función cumpla la descripción.

## Guardrails, evals y autonomía local

`npm run check:architecture` se ejecuta obligatoriamente en verify. `npm run test:agents` comprueba escenarios y barreras; `npm run agent:verify -- core` produce evidencia nueva en un temporal con fingerprint, sin autorizar publicaciones. Ver [fases 6–10](phases-6-10.md).
