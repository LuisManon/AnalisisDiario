# Super Kino TV · uniformidad y dependencia · 24/12/2026

Piloto cerrado sin señal para adopción. [Frecuencias](frecuencias.csv) · [28 contrastes, histogramas y rezagos](azar-241226.json) · [Protocolo](PROTOCOLO.md).

Se verificaron 434 combinaciones distintas, fechas únicas, 20 valores distintos válidos por sorteo y diez ausencias, todas listadas en el calendario sin sorteo. El primer 84 observado el 15/09 define un corte empírico, sin verificación de la fecha reglamentaria. No se imputa ni cruza el cambio de universo. Las comparaciones temporales son por sorteos celebrados, no días naturales. No se auditó cada fuente externa.

| Medida | 06/10/2025–14/09/2026, 334 de 80 | 15/09–23/12/2026, 100 de 84 |
|---|---|---|
| Frecuencia individual esperada |83,50|23,81|
| Mayor / menor |23 con 101 / 20 con 63|27 con 34 / 62 con 12|
| Parejas posibles, media por pareja |3160, 20,08|3486, 5,45|
| Mayor pareja |23–71 con 36|27–84 con 15|
| Tríos posibles, media por trío |82160, 4,63|95284, 1,20|
| Mayor trío |40–70–79 con 16|04–56–84 con 9|
| Tríos nunca vistos |807|28653|
| Repetidos consecutivos observados / esperados |5,081 / 5|4,848 / 4,762|

Para k números concretos la media es n × C(20,k)/C(N,k). Un máximo elegido entre miles exige compararlo con máximos. Rangos centrales empíricos del 95% del máximo en 9999 historiales por formato y p de cola superior con ajuste interno por búsqueda del máximo.

| Familia | 80 rango y p | 84 rango y p |
|---|---|---|
| Números |97–112, 0,7755|31–39, 0,7117|
| Parejas |34–41, 0,7868|13–18, 0,6379|
| Tríos |15–19, 0,8192|7–10, 0,2725|

Ninguna dispersión global por suma de cuadrados ni mínimo individual o de parejas resultó anómalo. En 84 salieron cero veces 19 parejas. Los ceros en tríos son habituales. No se encontró evidencia de que una combinación atrasada deba aparecer.

## Dependencia

Valores p de Monte Carlo antes de Holm. Se contrastó primero el solapamiento con extracciones uniformes y luego la secuencia original con 9999 permutaciones de las filas completas por formato. Estas conservan todas las asociaciones del mismo sorteo y las frecuencias marginales.

| Contraste | 80 | 84 |
|---|---:|---:|
| Media consecutiva |0,3942|0,6010|
| Distribución consecutiva |0,5151|0,2208|
| Mayor desviación a 1–10 sorteos |0,6522|0,0773|
| Persistencia del mismo número |0,8750|0,4803|
| Transición dirigida entre números distintos |0,3624|0,2134|
| Mayor cambio entre mitades |0,0997|0,1191|

En 84, la mayor desviación se dio a diez sorteos con 5,222 coincidencias entre 90 pares frente a 4,772 al permutar. En 80, a dos sorteos con 5,157 frente a 5,004. Ninguna de las 28 pruebas alcanzó 0,05 aun antes de Holm. El p mínimo fue 0,0773 (error Monte Carlo aproximado 0,0027), todos los ajustados fueron 1. No se demuestra aleatoriedad perfecta ni se excluyen sesgos pequeños. No elegir el rezago más llamativo para pronosticar con los mismos datos. Reabrir ante datos independientes suficientes o un cambio documentado del formato.

## Reproducción

Fixture externo y permisos de experiment:isolated. Proyección draws.json de calor-84-v1 (Git 47f57ac, filas [fecha,números] en orden ascendente), protocolo como azar.md. Node 22.23.5. Usar npm run experiment:isolated -- study-kino-randomness.ts /ruta/absoluta/fixture. La primera fuente se conserva en fuente-original.ts.txt. La réplica usa una búsqueda del máximo compatible con el TypeScript del proyecto y otro nombre de salida exclusivo. Se comprobó igualdad completa de results y tests. El registro conserva hashes, conteos por frecuencia, extremos, histogramas, cuantiles de máximos y métricas. Las claves negMin invierten el mínimo y adjMeanAbsScaled escala el desvío absoluto por N(n−1).
