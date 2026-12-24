# Arquitectura actual

Next.js App Router, React y TypeScript. Las versiones instalables proceden de package-lock.json; Node y npm se fijan en .nvmrc y package.json. No se añadió un framework de agentes, base de datos ni servicio nuevo.

## Lectura de usuario

```mermaid
flowchart LR
  Page[app/page.tsx] --> Shell[AppShell]
  Shell --> Results[GET /api/results]
  Shell --> Dash[Dashboards de productos]
  Dash --> Views[GET carteras y repartos guardados]
  Results --> Store[Lectores locales o GitHub]
  Views --> Store
  Store --> Saved[Resultados y snapshots en data]
  Dash --> Export[TXT, PDF o JSON en navegador]
```

[AppShell](../../components/AppShell.tsx) abre Kino, Quinielón y Loto; ±1 está retirado, con históricos archivados. La Primera es una fuente de Quinielón; conservar módulos con nombres antiguos no habilita otros productos. [client-resource-cache](../../lib/client-resource-cache.ts), [polling](../../lib/polling.ts) y los hooks coordinan lecturas y visibilidad. Las rutas GET no importan ni preparan registros. El PWA cachea únicamente su allowlist estática; las APIs y los resultados requieren red.

## Trabajador de escritura

```mermaid
flowchart LR
  Cron[Workflow y cron original] --> Plan[automationPlan]
  Plan --> Preflight[GET estado guardado]
  Plan --> Auth[POST local autenticado]
  Auth --> Denial[workerWriteDenial]
  Denial --> Import[Importar o preparar]
  Import --> Domain[Dominio y validaciones]
  Domain --> CAS[Adaptador CAS]
  CAS --> Local[Bloqueo y rename local]
  CAS --> Remote[GitHub con revisión observada]
```

[prepare-portfolios.yml](../../.github/workflows/prepare-portfolios.yml) inicia servidor y scheduler en el runner. Usa un token efímero compartido por ambiente, flag de escritura y loopback; no expone ese token al navegador. Vercel rechaza escrituras. El [planificador](../../lib/automation-schedule.ts) conserva el cron original y transforma ventanas vencidas en consultas de estado; una ventana perdida no autoriza reconstrucción histórica. Los contratos HTTP completos están en el [mapa](feature-map.json).

La separación es una arquitectura lógica dentro del mismo repositorio, no servicios desplegados de forma independiente. La orquestación Quinielón está ahora en lib/server/quinielon-service.ts, con ruta HTTP delgada. El resto conserva acoplamiento; Fase 7 es una extracción progresiva, no una separación total del dominio.

## Responsabilidades por directorio

| Ruta | Responsabilidad y límite |
| --- | --- |
| app/ | Entrada, layout, estilos y rutas HTTP; no debe convertirse en almacén histórico |
| components/ | Presentación, navegación, consultas y exportación de vistas guardadas |
| lib/ | Dominio, fuentes, validación, vistas, cachés y adaptadores; su separación aún es parcial |
| data/ | Resultados, snapshots, asignaciones e índices operativos; no usar para experimentos |
| tests/ | Pruebas Node y fixtures, incluidos contratos históricos y concurrencia |
| scripts/ | Herramientas heterogéneas: auditoría, automatización, importadores y experimentos; no todas son seguras para ejecutar |
| experiments/ | Artefactos experimentales existentes; conservar procedencia y no sobrescribir corridas |
| docs/experimentos/ | Protocolos y registro de evidencia experimental |
| .agents/skills/ | Ocho perfiles de trabajo; no son procesos ni funcionalidades del producto |
| .github/workflows/ | Verificación sin publicación y trabajador operativo con permisos de escritura diferenciados |
| public/ | Assets, manifest y service worker; sin caché persistente de datos sensibles |

## Acoplamiento y decisiones pendientes

El dominio conserva generadores históricos necesarios para interpretar snapshots. Persistencia local y remota comparten CAS, pero no hay una transacción global de cartera e índice. La concurrencia de asignaciones usa una frontera mayor: bloqueo local de asignación o revisión de rama GitHub. No eliminar versiones por antigüedad ni deducir que un archivo sin import estático carece de consumidores: hay JSON y scripts leídos dinámicamente. Ver [riesgos](risks.md) y [decisiones](decisions.md).
