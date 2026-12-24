# Carteras y resultados sin visitas

Implementación del 24 de diciembre de 2026. Horas de Santo Domingo. GitHub Actions ejecuta el trabajo y GitHub guarda los datos. Vercel sirve la web estática.

La [ejecución 51548742186](https://github.com/LuisManon/AnalisisDiario/actions/runs/51548742186) del 23 a las 22:17 comenzó el 24 a las 04:46. Solo verificó registros existentes. El éxito de una ejecución no mide la puntualidad.

| Producto | Preparación propuesta y respaldo | Consulta de resultados y reintentos |
| --- | --- | --- |
| Kino lunes a sábado | Tras confirmar el anterior, 08:37 y 10:37 | 21:17, 21:47 y 22:17 |
| Kino domingo | Igual, cierre interno 15:50 | 16:17, 16:47 y 17:17 |
| Quinielón Día | 08:37 y 10:37 | 12:17, 12:47 y 13:17 |
| Quinielón Noche | Al confirmar Día, respaldo 13:37, 15:37 y 17:37 | 19:17, 19:47 y 20:17 |
| Loto Más miércoles y sábado | Próximo sorteo abierto, 08:37 y 10:37, cierre interno 17:00 | Compartir consultas nocturnas de Kino |

## Funcionamiento y seguimiento

1. Conservar las 14 ventanas diarias. Con el validador Zod en caché, antes de instalar dependencias o compilar, comprobar el estado guardado en la rama vigente. Omitir el trabajo solo si todos los objetivos están completos, incluidos premios y asignaciones. Ante dudas ejecutar la validación completa.
2. En cada ventana vigente revisar también pendientes de las últimas 48 horas por producto, fecha y tanda. Recuperar primero resultados faltantes, validar fuente y confirmar provisionales. Ignorar días sin sorteo registrados. Una ventana vencida sigue siendo de solo lectura. Nunca convertirla en otra tanda.
3. Adelantar el reparto nocturno al confirmar Día si el generador lo permite. Exigir el histórico previo válido y volver a comprobar el cierre antes de guardar. Conservar los límites actuales, el bloqueo de concurrencia y la escritura por revisión. No recrear carteras cerradas ni alterar premios congelados.
4. Registrar por objetivo la hora prevista, inicio real, estado y retraso. Marcar fallo si falta cartera al último respaldo o resultado confirmado al último intento. Distinguir fuente caída de publicación pendiente. Las siguientes ventanas muestran si se recuperó el registro. El primer arranque o un cambio del lockfile requiere instalar las dependencias.
5. Medir durante siete días retrasos, faltantes y compilaciones evitadas. Si se repiten retrasos críticos, evaluar un disparador independiente gratuito que invoque el mismo workflow con permisos mínimos, sin exponer secretos al navegador. Un control dentro de Actions no detecta por sí solo una interrupción total del programador.

Validar con datos temporales y navegador cerrado. Cubrir duplicados, domingo, cambio de día UTC, ausencia de sorteo, fuente caída, resultado provisional y retraso superior a seis horas. Exigir una sola cartera por objetivo antes del cierre y cero regeneraciones posteriores.
