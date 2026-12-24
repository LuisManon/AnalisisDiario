# Alojamiento estático gratuito

`npm run build:static` genera `out/` con HTML, CSS y JavaScript, sin servidor, funciones ni APIs publicadas. No publica automáticamente. El build se realiza en un directorio temporal, excluyendo `app/api/`; conserva el build `.next` del trabajador y solo sustituye `out` después de una compilación satisfactoria. Requiere Node de `.nvmrc` y `npm ci --ignore-scripts`.

El navegador usa `appFetch` para consultar únicamente JSON del repositorio público. El origen compilado predeterminado es `https://raw.githubusercontent.com/LuisManon/AnalisisDiario/main/data/`. Se puede fijar `NEXT_PUBLIC_STATIC_DATA_BASE` al compilar: debe ser una URL HTTPS pública, sin credenciales, query ni fragmento. No poner tokens en variables `NEXT_PUBLIC_*`. Las peticiones omiten credenciales.

Las tareas de GitHub Actions y las APIs del trabajador permanecen vigentes. Las publicaciones diarias de datos se consultan sin recompilar el sitio. El navegador valida los históricos y reutiliza las funciones de consulta, selección de fechas dominicanas, premios congelados, calendarios y evidencia de Quinielón; nunca genera ni guarda carteras o repartos. Una cartera ausente sigue ausente, un fallo de red sigue siendo error. No existe fallback a históricos empaquetados. Los consumidores no visibles de productos retirados no se habilitan por esta adaptación.

Las lecturas de archivos concurrentes se agrupan con vencimientos alineados de hasta 60 segundos. El índice de Kino conserva su `sourceVersion`. Los datos siguen sujetos a cachés/CDN de GitHub, disponibilidad de red y ausencia de transacción entre archivos durante una publicación concurrente, igual que el lector remoto anterior. El reloj del dispositivo debe ser correcto; la zona se fija en America/Santo_Domingo. Las excepciones de días sin sorteo están compiladas y requieren una nueva publicación cuando cambien.

La auditoría económica de Quinielón carga repartos históricos solo cuando se solicita, con seis lecturas concurrentes y caché acotada; puede tardar más en la primera consulta y generar múltiples peticiones a GitHub. Los prospectos consultan el historial de resultados y se calculan localmente. El navegador asume el trabajo de las vistas; conviene comprobar rendimiento en móviles reales. El contenido estático no entra en suspensión por un proceso Node inactivo; esto no garantiza disponibilidad ilimitada del alojamiento o de GitHub.

## Publicación preparada

### Destino preparado: Vercel estático

El 24/12/2026 el usuario cambió la prioridad a reducir consumo y regresar a Vercel el 25/12/2026. Se eliminó `amplify.jsonc`, que no llegó a publicarse, y se conserva `build:static` como alternativa evaluable para reducir CPU. La fase posterior prepara Vercel Other con `build:vercel` y salida `out`: ver [modo de consumo mínimo](vercel-low-consumption.md). No cambia aún la cuenta o las automatizaciones remotas, ni demuestra ahorro facturable. La adaptación estática conserva sus pruebas y admite publicación a nivel de raíz sin funciones de servidor. Antes de la siguiente fase se deben medir consultas, tamaño de archivos y builds, y confirmar disponibilidad/cuotas de la cuenta.

### Alternativas conservadas

Se puede publicar el contenido de `out/` en un alojamiento estático gratuito a nivel de raíz de dominio, por ejemplo Cloudflare Pages o un **Static Site** de Render. No reutilizar un Web Service que ejecute `npm start`: volvería a requerir servidor. No configurar funciones, bases de datos ni recursos de pago. No se soportan subrutas como `/AnalisisDiario/` de GitHub Pages sin adaptar también los paths absolutos del manifiesto/PWA y los recursos; `.nojekyll` por sí solo no resuelve eso.

En una integración Git, usar comando `npm run build:static`, directorio `out`, Node de `.nvmrc` y ninguna credencial operativa. Evitar despliegues por commits que solo cambian datos, o utilizar publicación manual para no gastar compilaciones. Confirmar condiciones del plan gratuito antes de publicar. Mantener Render anterior como respaldo hasta validar el nuevo sitio. Publicación y cambios de producción requieren autorización; la carpeta generada localmente no prueba despliegue remoto.

Configuración preparada para un nuevo **Static Site** de Render (no convertir el respaldo existente):

| Campo | Valor |
| --- | --- |
| Nombre propuesto | `analisisdiario-estatico` |
| Repositorio | `LuisManon/AnalisisDiario` |
| Build command | `npm ci --include=dev --ignore-scripts --no-audit --no-fund && npm run build:static` |
| Publish directory | `out` |
| Node | `NODE_VERSION=22.23.5` |
| Instalación | `SKIP_INSTALL_DEPS=true` |
| Publicación automática | Desactivada |
| Start command, discos y tokens | Ninguno |

Las cuotas de transferencia y compilación siguen aplicando. Antes de crear el sitio, comprobar facturación y controles de gasto del workspace para respetar el requisito de costo cero; no habilitar cobros por exceso. No hace falta una reescritura global a `index.html`: la aplicación está en `/` y las rutas inexistentes, incluidas `/api/*`, deben seguir devolviendo ausencia.

Guías de alojamiento: [Cloudflare Pages: exportación estática Next.js](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/) y [Render Static Sites](https://render.com/docs/static-sites).

## Verificación

Ejecutar `npm run build:static`, `npm run typecheck`, pruebas `static-reader`, `client-resource-cache` y `portfolio-index`, lint, arquitectura y mapa. El build convencional y el navegador del servidor comprueban que las tareas previas siguen disponibles.

`npm run test:e2e:static` prueba `out/` ya compilado con los mismos recorridos de escritorio y móvil. La infraestructura sirve archivos estáticos y fixtures aislados en loopback; intercepta solamente el origen público compilado conocido para redirigir sus GET a esos fixtures. No consulta GitHub real, producción ni credenciales. Rechaza tráfico inesperado y escrituras del navegador. Los casos de contratos HTTP del servidor se sustituyen por ausencia de APIs y rechazo de escrituras; fechas, ausencia y fallos se cubren además en las pruebas del lector. Se exige `fixture-integrity.json` sin cambios y `result.json` con `ok:true`, igual que en el servidor. Chromium móvil no certifica Safari físico, instalación PWA ni CORS del proveedor real.

Verificación local del 21 de diciembre de 2026: builds estático y servidor aprobados; lint, tipado, arquitectura, mapa y auditoría de datos aprobados. 19 pruebas afectadas de Node aprobadas; 28 recorridos Chromium aprobados para cada modalidad (escritorio/móvil), con integridad de fixtures. Reportes estáticos: `.e2e-artifacts/run-e0597dc5-25c9-4059-8632-c0e69952088b`; servidor: `.e2e-artifacts/run-5c49074a-b01d-49a0-8f67-5dc121f05808`. Inspección visual de Kino en escritorio y de Quinielón/Loto en móvil: contenido y navegación legibles, sin desbordamiento observado. No se ejecutó la suite completa ni se publicó el sitio. Los artefactos son locales e ignorados por Git.
