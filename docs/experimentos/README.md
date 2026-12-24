# Histórico de experimentos

Cierre documental: 14 de noviembre de 2026, America/Santo_Domingo. Estas líneas no aportaron evidencia suficiente para incorporarlas al producto. No se activan estrategias ni se cambian históricos operativos.

| Sorteo / algoritmo | Resultado que evita repetir trabajo | Registro |
| --- | --- | --- |
| Quinielón V6, filtros y concentración | Quitar atraso: 22/39 frente a 18/39; ROI aún −5.98%, evidencia insuficiente. Concentrar en 10: +2.56% exploratorio, sensible a un acierto y mayor riesgo. | [Informe](quinielon/seleccion-v6/README.md) |
| Super Kino pool20 y núcleo7 | 28 fechas, cero carteras con 7+; ROI −74.1%. Concentración sin ventaja demostrada. | [Informe](super-kino/pool20-v1/README.md) |
| Super Kino guiado / rangos V3 | Ocho fechas guiadas: media 4.50/20. Benchmark V3 de 58 fechas: 5.000 frente a 4.762 uniforme; diferencia con intervalo que incluye cero. | [Informe](super-kino/seleccion-rangos-v3/README.md) |
| Super Kino cuatro jugadas | Construcción equilibrada, sin ensayo de rendimiento concluido. | [Ficha](super-kino/cuatro-jugadas-v1/README.md) |

## Cómo usar este histórico

Antes de proponer una variante, revisar la lógica y las fechas ya exploradas. Repetirlas no crea evidencia independiente. Registrar qué cambia y por qué, congelar reglas y usar resultados nuevos para confirmación. Preferencias de forma, cobertura y predicción son objetivos distintos.

Los informes originales conservan parámetros, presupuestos, cortes, referencias y limitaciones. Las instrucciones de continuación incluidas en ellos son historia de sesiones cerradas. Se retiran código experimental, pruebas asociadas, JSON y CSV; los comandos antiguos dejan de estar disponibles. Este es un archivo documental, no un paquete reproducible. Los hashes del inventario identifican el material retirado, pero no permiten recuperarlo. No se han eliminado archivos previamente versionados ni pruebas de reglas operativas.

[Plantilla para próximas pruebas](PLANTILLA.md) · [Inventario retirado](INVENTARIO.md)

## Nuevos bancos de prueba

- [Bowl lab V1: millones de sorteos y cobertura de 10 dentro de 20](super-kino/bowl-lab-v1/README.md). Implementado el 14 noviembre 2026; dos millones de sorteos sintéticos y retrospectiva de 30 fechas reales. No se activa ninguna estrategia. Esta línea sí conserva código, pruebas y agregados reproducibles; la retirada documental descrita arriba corresponde al archivo anterior.

- [Nuevas fórmulas para objetivo 1%: momentum y parejas residuales](super-kino/formulas-cola-v1/README.md). Dos millones de sorteos uniformes; 0/30 fechas reales con 10+ en ambas candidatas. Sin evidencia para adopción.

- [Cobertura, costo y riesgo de carteras](super-kino/riesgo-carteras-v1/README.md). Auditoría de cartera guardada frente a uniforme y equilibrada en 100,000 escenarios; sin cambio de estrategia.

- [Reducción de presupuesto 20/50/100/200](super-kino/presupuesto-v1/README.md). Subconjuntos anidados de la cartera guardada: costo frente a cobertura y pérdida absoluta. Sin activación ni ventaja clara de la heurística frente al recorte aleatorio.

- [Estabilidad entre siete carteras y tres semillas](super-kino/estabilidad-presupuesto-v1/README.md). Piloto de420,000 sorteos nuevos. Señal exploratoria pequeña a100 jugadas, pendiente de validación con carteras nuevas;20/50 sin ventaja demostrada.

- [Cartera fija de100 V1](super-kino/fija100-v1/README.md).100 jugadas construidas desde cero y congeladas, exposición11–12; evaluación de un millón de sorteos nuevos. Pequeña mejora de7+ frente a dos referencias, con mayor frecuencia de pérdida y misma esperanza. Sin adopción operativa.

- [Aprendizaje desde cero de selecciones10](super-kino/desde-cero-v1/README.md). Módulo autónomo sin histórico ni algoritmos previos;3.45 millones de sorteos separados por fases. Sin mejora final en uniforme; aprendizaje detectado solo en control con sesgo artificial conocido.

- [Cercanía numérica±1 en carteras guardadas](super-kino/cercania-v1/README.md). Auditoría post hoc del4 al17/11,14 carteras y2800 jugadas, con exactos/vecinos separados y ganadores no reutilizados. Sin inferencia de ventaja predictiva.

- [Control de cercanía y sustituciones±1](super-kino/control-vecinos-v1/README.md). Dos controles de1000 réplicas y280,000 sorteos nuevos para variantes al mismo presupuesto. La cercanía observada no es excepcional; ninguna variante demostró mejora exacta. Cerrado sin adopción.

- [Selección sin patrones V1](super-kino/seleccion-sin-patrones-v1/README.md). 60,000 sorteos sintéticos, tres pares de carteras de 200 jugadas; no alcanza el criterio de mejora frente a V13.3. Cerrado sin adopción; conserva fuentes, carteras y resultados.

- [V14: ranking histórico, rangos y rotación](super-kino/ranking-rangos-v14/PROTOCOLO.md). Regla de reemplazo solicitada por el usuario, 200 combinaciones dinámicas de 10; inicio prospectivo 08/12/2026, sin superioridad predictiva demostrada ni reconstrucción histórica.

- [Cuotas de concentración V14](super-kino/cuotas-v14/README.md). 70 fechas y diez rotaciones. Diversificar cubrió más días con 6+, concentrar acumuló más jugadas de 6+. Piloto sin activación.

- [Rentabilidad híbrida 100/60/40](super-kino/hibrida-100-60-40/README.md). 70 fechas, diez rotaciones. ROI medio −38,57% frente a −35,45% de V14. Sin adopción.

- [Presupuesto V14](super-kino/presupuesto-v14/README.md). Cinco tamaños, 70 sorteos, diez rotaciones. Menor pérdida absoluta y menor cobertura al recortar, sin mejora porcentual demostrada.

- [Calor 84 V1](super-kino/calor-84-v1/README.md). Dos carteras experimentales por rangos. Tres nueves en rotaciones distintas de la equilibrada y ningún diez. Piloto sin superioridad demostrada ni activación.

- [B1–B4](super-kino/b1-b4-v1/README.md). Siete millones de sorteos uniformes y 70 fechas. B2 lideró sorteos 9+, B3 dieces simulados, B1 nueves históricos. Sin superioridad demostrada ni activación.

- [V14 frente a B1 y B2](super-kino/v14-b1-b2/README.md). Misma secuencia de siete millones de sorteos. B2 encabezó la simulación y B1 los nueves históricos. V14 y B1 prácticamente empatan en ROI histórico. Sin cambio operativo.

- [Límites B2](super-kino/b2-limites-v1/README.md). Límites 3–6 sobre siete millones de sorteos y 70 fechas. Margen máximo de mejora de 9+ frente a cuatro inferior a 0,196 por millón en esperanza uniforme. Sin adopción.

- [Uniformidad y dependencia de Kino 80/84](super-kino/azar-80-84-v1/README.md). 434 sorteos y 28 contrastes. Sin anomalías significativas en frecuencias, parejas, tríos ni secuencia. Sin señal para adopción.

- [B2 con rezago de diez sorteos](super-kino/b2-rezago10-v1/README.md). Dos o tres números del décimo anterior por jugada. ROI medio −51,37%, sin nueves ni dieces en diez rotaciones. Cerrado sin adopción.

- [B2 con exposición reforzada](super-kino/b2-exposicion10-v1/README.md). Un diez retrospectivo en la rotación original del 22/12. Nueve rotaciones deficitarias. Sin adopción ni validación independiente.

- [B2 frente a B2+10](super-kino/b2-duelo-v1/README.md). B2 elegida como referencia, seis sorteos adicionales con 9+ por millón en la simulación. Sin ventaja demostrada ni activación.
