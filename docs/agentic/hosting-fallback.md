# Respaldo gratuito en Render

El mismo servidor Next.js se ejecuta con Node 22.23.5, sin adaptadores ni cambios en los algoritmos. La configuración reproducible está en [render.yaml](../../render.yaml); el comando `npm run start:hosted` escucha en todas las interfaces y respeta `PORT`. `npm start` sigue reservado al trabajador local.

## Datos y seguridad

`ANALISIS_DEPLOYMENT_ROLE=reader` y las marcas de Vercel/Render/Netlify activan [el modo lector](../../lib/deployment-mode.ts). Se rechazan escrituras incluso si alguien habilita la bandera de escritura. El respaldo no recibe tokens ni genera carteras, premios o asignaciones. Los trabajos programados permanecen en GitHub Actions.

Con `GITHUB_REPOSITORY=LuisManon/AnalisisDiario` y sin token, el lector consulta exclusivamente rutas `data/` del repositorio público mediante raw.githubusercontent.com. Comparte los históricos publicados y vistas precalculadas; no mantiene una segunda copia operativa ni escribe en el disco efímero del alojamiento. Las lecturas concurrentes se agrupan durante 60 segundos. Un resultado ausente devuelve ausencia y un fallo de red falla explícitamente; no se oculta con datos antiguos empaquetados. GitHub/CDN y cachés pueden introducir retrasos; no se garantiza consistencia transaccional entre múltiples archivos durante un commit concurrente.

## Publicación y uso

Crear un servicio web Node en Virginia, plan Free, rama main, usando los comandos y variables del YAML. No añadir base de datos, disco ni trabajos de pago. Los despliegues automáticos quedan desactivados: cada publicación futura necesita autorización. Los commits diarios de datos se leen sin reconstruir la aplicación.

Abrir la URL onrender.com del servicio cuando Vercel no esté disponible. No hay conmutación DNS automática. El health check `/` comprueba el proceso; comprobar además las APIs de resultados de los tres productos, las vistas guardadas y la navegación para verificar los datos. No usar endpoints de escritura para diagnosticar producción.

## Verificación y recuperación

`npm run verify` verifica lint, arquitectura, mapa, integridad, pruebas, build y tipos. [Las pruebas del lector](../../tests/hosted-reader.test.ts) comprueban rechazo de escrituras, acceso público sin credenciales, caché, ausencia y errores. `npm run test:e2e` verifica la aplicación con fixtures aislados. Una ejecución local favorable no demuestra que Render esté publicado: comprobar el estado live y peticiones GET a la URL real.

Para recuperar una versión, volver a desplegar el commit de código previamente comprobado desde Render; no revertir el repositorio de datos ni reconstruir históricos. Para retirar el respaldo, suspender el servicio con autorización. Vercel permanece compatible y puede reutilizarse cuando su cuenta esté habilitada.

## Límites del plan gratuito

Render suspende el proceso tras 15 minutos sin tráfico; el siguiente acceso puede tardar aproximadamente un minuto en reactivarlo. El sistema de archivos es efímero. Hay cuotas mensuales compartidas de horas, compilación y transferencia: este respaldo no garantiza disponibilidad continua ni evita límites de terceros. No configurar monitores para impedir la suspensión ni activar recursos de pago sin autorización. Consultar [las condiciones vigentes](https://render.com/docs/free).
