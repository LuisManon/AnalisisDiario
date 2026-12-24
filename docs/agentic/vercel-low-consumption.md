# Vercel estático y consumo mínimo — preparación 24/12/2026

La vuelta solicitada para el 25/12/2026 se prepara como un sitio estático. `vercel.json` fija `framework: null` (Other), `buildCommand: npm run build:vercel` y `outputDirectory: out`. No se publican rutas API, SSR, middleware, cron ni optimización de imágenes en Vercel. El servidor Next.js completo sigue disponible para el trabajador de GitHub Actions y para el respaldo de Render, con sus reglas de autorización y CAS intactas.

## Qué consumo cambia

Las visitas y la consulta de datos dejan de invocar funciones de Vercel en esta modalidad. La CDN solo sirve HTML/CSS/JS/assets. El navegador consulta el JSON público de GitHub, sin token y sin proxy por Vercel; las tareas programadas permanecen fuera de Vercel. Siguen consumiéndose transferencia, solicitudes CDN y builds; sus cuotas dependen del plan/cuenta. Una ráfaga de tráfico puede agotarlas. Esta preparación no restablece una cuota ya gastada ni garantiza que la cuenta esté habilitada mañana.

Cada producto se carga por demanda. Cada área se monta al abrirla por primera vez y luego conserva sus filtros/selecciones. Los polls de áreas ocultas se detienen; también se mantiene la pausa por pestaña oculta y el backoff existente. No se aumenta la frecuencia ni se altera la zona America/Santo_Domingo. No se genera una cartera al navegar.

El lector estático comparte lecturas, revalida con la caché HTTP del navegador (`no-cache`, no `force-cache`), reutiliza parsing y versión cuando el contenido no cambia y entrega 304 a consumidores locales que ya tienen esa versión. Los headers condicionales sintéticos no se reenvían como cabeceras personalizadas a GitHub. Ante errores se informa fallo: no se sustituye por un histórico empaquetado ni por datos guardados silenciosamente. Se conservan los límites y posibles retrasos de GitHub/CDN, la dependencia del reloj del dispositivo y la falta de transacción entre archivos publicados.

Los JS/CSS con hash de Next se sirven con caché larga immutable. HTML, manifiesto y service worker revalidan para recibir publicaciones nuevas. El PWA mantiene su allowlist de archivos estáticos; no añade resultados a Cache Storage.

## Builds y publicación

`ignore-data-deployment.mjs` omite builds de producción cuando compara con un SHA previamente publicado y solo cambian archivos de datos reconocidos. Ya no exige `GITHUB_TOKEN` ni credenciales en Vercel. Un cambio de código, configuración, calendario compilado, eliminación o una comparación no disponible produce build conservador. No se garantiza omisión si Vercel no proporciona el SHA anterior o el checkout no contiene su historia.

`.vercelignore` reduce subidas por CLI excluyendo datos operativos (salvo el calendario compilado), experimentos, pruebas, docs, APIs del trabajador y herramientas ajenas al build estático. No equivale a configurar la integración Git ni a cambiar sus permisos.

`npm run build:vercel` exporta en staging, conserva `.next` del trabajador y ejecuta `check:static`. El guard inspecciona archivos reales de `out` y configuración: rechaza entradas de servidor, cron/proxy/reescrituras, datos operativos, sourcemaps, enlaces y fuentes no necesarias. El inventario gzip es una estimación local, no CPU/transferencia facturada. El guard tampoco sustituye comprobar las funciones creadas en un despliegue remoto.

Antes de publicar mañana: comprobar en Usage qué cuota provocó la pausa y si ya está disponible; comprobar que el proyecto toma el `vercel.json` de esta versión, usa Node 22 y no tiene integraciones/add-ons de pago añadidos; crear primero una preview y verificar tres productos, versiones de datos, descargas y **cero funciones/runtime** en el despliegue. Mantener Render como respaldo. Después de la validación y autorización, promover producción. No añadir tokens de escritura a variables públicas. Esta fase prepara archivos y verificaciones; no publica ni cambia facturación.

Revisar también los despliegues antiguos que todavía expongan funciones y las demás aplicaciones de la cuenta: cambiar el alias de producción no demuestra que sus URLs anteriores ya no reciban tráfico. Proteger o retirar esas versiones requiere una acción remota autorizada; no se borran datos de GitHub para hacerlo. El consumo previo y el de otros proyectos puede seguir afectando la disponibilidad de la cuenta.

## Evidencia reproducible

`npm run verify` comprueba la aplicación y el trabajador. `npm run build:vercel` valida el artefacto destinado a la CDN. `npm run test:e2e` y `npm run test:e2e:static` usan exclusivamente fixtures aislados y exigen integridad.

El caso de navegador `initial payload` registra peticiones y JS realmente solicitados al abrir Kino; gzip es estimado por archivo y se mide en un navegador sin caché. El caso de actividad verifica que Reparto no se monte antes de abrirse, que deje de consultar al ocultarse y que conserve selección al volver. No mide todo el tráfico de un mes ni certifica Safari físico. Los reportes se guardan en el directorio de artefactos de cada corrida.

### Resultados locales del 24/12/2026

Baseline estático anterior: `/private/tmp/analisis-consumption-baseline/run-8a5bdcb8-fc25-4407-b431-d19bbaaf3dbe`. Resultado estático: `/private/tmp/analisis-consumption-final/run-d44442ba-b3ef-4554-9630-5e81c3dfe15b`. Ambos usan el mismo recorte de datos y los proyectos Chromium escritorio/móvil; la medición inicial produjo los mismos valores en ambos tamaños.

| Apertura fría de Kino | Antes | Preparada |
| --- | ---: | ---: |
| JS solicitado, bytes sin comprimir | 710377 | 595059 |
| JS, bytes gzip estimados | 207336 | 177524 |
| Solicitudes observadas en el harness | 14 | 17 |
| Peticiones del navegador a `/api/*` en el sitio estático | 0 | 0 |

JS gzip inicial −14.4%. El intercambio por carga diferida es tres solicitudes pequeñas adicionales en la visita fría, no una reducción de todas las dimensiones de consumo. La caché immutable está configurada para reutilizar esos chunks en visitas posteriores, pero el harness bloquea service workers y no certifica caché/calendario de transferencia del proveedor. La eliminación del runtime de Vercel procede del cambio de configuración por defecto a Other/out; no debe confundirse con esta comparación entre dos exports estáticos. El baseline ya utilizaba la modalidad estática en la prueba, aunque la configuración anterior de Vercel no la seleccionaba.

`build:vercel` y `check:static` aprobados: 64 archivos, 2468757 bytes totales, 0 entradas de runtime detectadas localmente. `npm run verify` aprobó 325 pruebas, lint, arquitectura, documentación, auditoría de datos, build del trabajador y tipado. Node 22.23.5, con `TMPDIR=/private/tmp` para evitar el alias `/var` en la prueba de permisos de macOS, sin ampliar permisos experimentales. Se aprobaron 32 casos de navegador estático y 32 del servidor (`/private/tmp/analisis-consumption-server/run-1bbcb6e4-4aac-46bc-938a-cadffcb4a5d2`), ambos con integridad de fixtures y `ok:true`. Los cambios de panel conservan selección y no emiten nuevas consultas durante el período oculto observado.

La fuente pública respondió a una consulta HEAD de solo lectura con `Access-Control-Allow-Origin: *`, ETag y `Cache-Control: max-age=300`. Esto confirma acceso cruzado, no puntualidad de cada publicación; se conservan los posibles retrasos de CDN/polling. No se consultó Usage autenticado ni se creó un despliegue de Vercel: no se afirma consumo mensual medido, reapertura de cuota o publicación remota.

Referencias vigentes consultadas: [configuración Other y outputDirectory](https://vercel.com/docs/project-configuration/vercel-json), [caché de Vercel](https://vercel.com/docs/caching/cache-control-headers) y [límites de Hobby](https://vercel.com/docs/plans/hobby).

## Alertas privadas de consumo

El workflow vercel-usage.yml revisa el equipo Hobby cada seis horas a los 17 minutos de las 03, 09, 15 y 21 UTC. GitHub puede retrasarlo. Configurar VERCEL_TOKEN limitado al equipo, GMAIL_USER y GMAIL_APP_PASSWORD como secretos de Actions. Usar una contraseña de aplicación revocable y una cuenta dedicada si se desea aislar el acceso al buzón. El correo sale por SMTP con TLS hacia la misma cuenta. Probar en main con Run workflow y test_mail activado. Verificar recepción antes de retirar otro monitor.

La CLI consulta los últimos 30 días. Cada recurso se rearma al bajar de 50, 70 u 85 por ciento. Los cruces se agrupan por ejecución. El caché de Actions solo guarda etiquetas HMAC, nunca el informe ni credenciales. La expulsión del caché, una rotación de contraseña o un fallo tras entregar pueden repetir avisos. Si falta una métrica o falla SMTP, la ejecución falla sin guardar el nuevo estado. Revisar las notificaciones de ejecuciones fallidas en GitHub. Las tareas programadas de repositorios públicos pueden deshabilitarse tras 60 días de inactividad.

Pruebas locales sin red con `python3 -B -m unittest discover -s tests -p test_vercel_usage.py`.
