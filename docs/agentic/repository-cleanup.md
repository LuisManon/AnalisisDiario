# Limpieza de código sin consumidores — 24/12/2026

Alcance solicitado: limpiar el repositorio antes de una fase separada de reducción de consumo para regresar a Vercel. No publica, no activa herramientas experimentales y no modifica algoritmos ni datos operativos.

## Retirado

- Declaraciones de interfaz inaccesibles en `LaPrimeraDashboard`: Quiniela, Loto 5, pantallas semanales anteriores y ayudas exclusivas. La selección vigente sigue siendo Quinielón 2.0.
- Generadores de Loto 5 y Quiniela/Palé, sin resultados ni snapshots locales que los necesiten; lectores, escritores, tipos y parsers exclusivos de esos productos y de Repartidera.
- Ranking `session-top10-v1` y sus pruebas exclusivas, reemplazado previamente por el asesor vigente de historial completo. No se cambia la fórmula actual ni el distribuidor.
- Generación, congelación nueva, estados de calendario y almacenamiento del producto ±1 retirado; publicación/proyección antigua de su índice. Se mantienen validación y evaluación exacta de archivos guardados.
- Configuración de Amplify que no llegó a utilizarse. La exportación estática conserva consumidores y pruebas como alternativa para la siguiente fase.
- Selectores CSS exclusivos de vistas retiradas; los selectores compartidos se conservan en las mismas reglas.

Antes de borrar se inspeccionaron imports estáticos/dinámicos, usos de símbolos, scripts, workflows, lecturas de JSON, mapa y documentación. El análisis AST detectó declaraciones sin camino desde el componente exportado y fuentes sin camino desde rutas o herramientas; los resultados se revisaron contra consumidores de pruebas y contratos. No se eliminó una fuente solo por no aparecer en el menú.

## Conservado y usado

Datos, asignaciones, carteras, índices archivados y premios congelados; esquemas e interpretación de versiones históricas de productos vigentes; esquema/evaluación de ±1 para la auditoría de archivos existentes; CAS, autenticación y bloqueo de escrituras; PWA, TXT/PDF/JSON, calendarios y navegación; importadores de resultados Kino/Quinielón/Loto.

Las herramientas estadísticas registradas tienen consumidores reproducibles (scripts, protocolos y pruebas), aunque no se ejecuten durante una visita. Se conservan con los preflight y permisos de aislamiento. Los artefactos experimentales y documentos fechados no se borran ni se reinterpretan como funcionalidades activas.

## Siguiente fase: consumo de Vercel

Pendiente, sin aplicación en esta limpieza: medir frecuencia de peticiones, CPU por ruta, memoria/tamaño de respuestas, regeneraciones y builds; comparar export estático frente al lector actual; ajustar cachés sin servir silenciosamente datos obsoletos; comprobar restricciones de la cuenta antes de publicar. Quitar código fuente no demuestra por sí solo una reducción de CPU facturable. Las tareas de generación deben continuar fuera del alojamiento de lectura.

La vuelta prevista para el 25/12/2026 es una intención del usuario, no un despliegue ni un recordatorio programado.

## Evidencia final

`npm run verify` aprobado con Node 22.23.5 y dependencias del lockfile: 322 pruebas, lint, arquitectura, documentación, auditoría de datos, build y tipado. En macOS se usó `TMPDIR=/private/tmp` para que el test de permisos de Node no atraviese el alias `/var`; no se ampliaron permisos del experimento ni se suprimieron pruebas. La primera corrida expuso ese problema del temporal y una importación obsoleta de ±1 en una prueba V14: se retiró solo la comprobación de generación del producto eliminado y se mantuvieron emisión inmutable y premios V14. La corrida final completa aprobó sin omisiones.

Build estático aprobado. Navegador: 28 casos del servidor en `.e2e-artifacts/run-d19adeff-8f31-4d66-adad-e907129ad62f` y 28 estáticos en `.e2e-artifacts/run-ac1ced87-0764-4746-8984-490a8befe2c2`, ambos con `ok:true` e integridad de fixtures. Se inspeccionaron Quinielón en escritorio y asesor de Quinielón e historial Loto en móvil. Chromium móvil no certifica Safari físico.

Los 231 archivos de `data/` conservaron sus hashes. La inspección de imports desde rutas y herramientas no dejó módulos de aplicación desconectados; las declaraciones conservadas en el dashboard tienen consumidores. Se retiraron 159 reglas CSS exclusivas y los selectores retirados de otras 13 reglas compartidas, preservando sus selectores vigentes. Los algoritmos protegidos conservaron el baseline sin actualizarlo.

La app queda levantada localmente en modo lector, con GitHub público como fuente; no se publicó ni se cambiaron cuotas de Vercel, Render o AWS. Los reportes de pruebas y logs son locales; no se añadieron al repositorio.
