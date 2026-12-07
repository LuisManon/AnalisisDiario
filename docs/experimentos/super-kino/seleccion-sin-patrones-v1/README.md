# Selección sin patrones V1 — resultado

Fecha: 7 de diciembre de 2026. Estado: **cerrado sin adopción**. Observación anecdótica sin números ni fechas; no evaluable como dato real. Se ejecutó exclusivamente el [protocolo fijado](PROTOCOLO.md), sin datos operativos.

Tres pares de carteras de 200 jugadas y 20,000 sorteos sintéticos nuevos por par. Métrica primaria: al menos una jugada con siete o más aciertos; no equivale a rentabilidad ni porcentaje de apuestas ganadas en sorteos reales.

| Réplica | Uniforme 7+ | V13.3 7+ | Diferencia uniforme − V13.3 | IC condicional 98.33%, puntos porcentuales |
| --- | ---: | ---: | ---: | --- |
| 0 | 4,439/20,000 | 4,441/20,000 | −0.010 pp | −1.006 a +0.986 |
| 1 | 4,449/20,000 | 4,458/20,000 | −0.045 pp | −1.044 a +0.954 |
| 2 | 4,537/20,000 | 4,484/20,000 | +0.265 pp | −0.738 a +1.268 |

El agregado descriptivo es 22.375% frente a 22.305%, diferencia de +0.070 puntos. No sustituye la inferencia entre carteras: solo hay tres pares. Ninguna réplica alcanza el efecto mínimo de +1 punto con límite inferior positivo. No se demuestra que la selección uniforme sea mejor, que V13.3 sea óptimo, ni que ambos sean equivalentes. No se ajustaron semillas después de los resultados. Los resultados negativos se conservan y el algoritmo operativo permanece intacto.

La réplica no aporta base para activar otra forma de generar combinaciones. Para reabrir: una diferencia concreta no ensayada y protocolo nuevo con potencia previa, o selecciones y presupuesto registrados antes de sorteos nuevos. Repetir la anécdota sin registros no produce evidencia adicional.

## Artefactos recuperables y reproducción

[Resultado completo](runs/pilot-01/results.json) y [carteras congeladas, protocolo y fuentes utilizadas](runs/pilot-01/frozen.json). No contiene datos históricos operativos ni millones de escenarios individuales. Hashes SHA-256 de código, protocolo y carteras en ambos artefactos. Node 22.23.5. El script utilizado es `scripts/run-kino-natural-control.ts`; usa las implementaciones existentes de `uniform` y `v133-production`.

Para reproducir, crear un directorio externo sin enlaces, escribir el marcador `.analisis-experiment-fixture` con contenido `analisis-experiment-fixture-v1`, copiar únicamente PROTOCOLO.md como `protocol.md` y ejecutar desde el repositorio:

```sh
npm run experiment:isolated -- run-kino-natural-control.ts /ruta/absoluta/fixture NUEVO-ID
```

El runner bloquea históricos operativos y acceso a red. Un ID existente falla en vez de sobrescribirlo. No copiar históricos para este experimento. La fuente y el protocolo del artefacto permiten comprobar cambios posteriores de implementación; no basta comparar solo un hash.
