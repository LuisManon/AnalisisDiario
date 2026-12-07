# Selección sin patrones V1 — réplica diagnóstica

Estado: protocolo prospectivo para simulación sintética; no activado. Fecha: 7 de diciembre de 2026.

La observación comunicada no conserva números, fechas, número de jugadas ni premios. No puede convertirse en evidencia histórica ni recrearse. Se contrasta una interpretación limitada: selecciones uniformes sin filtros frente a V13.3 al mismo presupuesto. El control uniforme ya existe; no se presenta como un descubrimiento ni una nueva estrategia operativa.

Antecedentes: selección por rangos V3, desde-cero V1, fija100 y control de vecinos ya probaron referencias aleatorias. Esta réplica compara específicamente carteras de 200 jugadas de 10 números en 84, sin usar esos resultados para elegir semillas. Reutiliza `buildExperimentPortfolio` y el evaluador existente. No añade un segundo generador aleatorio.

## Presupuesto y parada

Tres carteras independientes por método; semillas fijas `natural-control-v1/replicate-0`, `...-1`, `...-2`. Por réplica, 20,000 sorteos nuevos uniformes de 20 números sin reemplazo; semilla de evaluación distinta `/draws`. No hay ajuste, selección de cartera ganadora ni parada anticipada. Se guardan las seis carteras antes de evaluar. La población es sintética; no hay entrenamiento, validación histórica ni reserva real nueva. Ningún histórico operativo se lee o copia.

Métrica primaria: diferencia pareada de probabilidad de al menos una jugada con 7+ aciertos por cartera de 200 jugadas; efecto mínimo exploratorio de +1 punto porcentual frente a V13.3. Secundarias descriptivas: 8+, máximo y media de aciertos. Una comparación primaria por réplica; intervalos aproximados 98.33% Bonferroni (z=2.394) condicionados a cada par de carteras. Tres semillas no permiten inferencia precisa entre todas las carteras posibles. Los 60,000 sorteos simulados no son sorteos reales.

No se dimensiona una validación confirmatoria: es un piloto de costo fijo. Para merecer seguimiento, el efecto debe ser de al menos un punto en las tres réplicas y sus límites inferiores deben ser positivos; esto no autoriza adopción. Si no se cumple, cerrar sin adopción; no declarar equivalencia ni buscar semillas favorables. Si se cumple, diseñar una validación nueva con potencia definida antes de activación.

No se infiere rentabilidad porque este ensayo mide cobertura, no costo/premios. Bajo uniformidad, redistribuir combinaciones cambia dependencia/cobertura y no mejora la esperanza marginal de una jugada. Se conservan todas las métricas, semillas, carteras, código y protocolo en una corrida inmutable del fixture externo. Versión de Node y hashes incluidos. Sin publicaciones ni modificación de versiones operativas.
