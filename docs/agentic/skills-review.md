# Revisión de las ocho skills

Se leyeron los ocho SKILL.md existentes el 6 de diciembre de 2026, antes de proponer nuevas capacidades. No se creó una skill adicional ni se modificaron sus archivos en Fase 4. En Fase 5 se ampliaron software, datos, QA y UX con recetas compartidas de verificación; los otros cuatro perfiles se conservaron. El perfil principal responde por el resultado; leer otros perfiles cuando el alcance lo requiera no inicia subagentes.

| Perfil existente | Responsabilidad propia | Decisión y ampliación propuesta |
| --- | --- | --- |
| [ingeniero-software](../../.agents/skills/ingeniero-software/SKILL.md) | Implementación, APIs, arquitectura y persistencia | Conservar; el acceso al mapa se incorpora en AGENTS.md para todos. En Fase 5 vincular las recetas de verificación sin duplicar QA |
| [ingeniero-datos](../../.agents/skills/ingeniero-datos/SKILL.md) | Parsers, procedencia, esquemas y calidad temporal del historial | Conservar; ampliar en Fase 5 con la receta offline de check:data y fixtures, manteniendo separada la interpretación de métricas |
| [ingeniero-qa](../../.agents/skills/ingeniero-qa/SKILL.md) | Evidencia, regresiones, cierres y verificación de invariantes | Ampliar como perfil principal de Verification Skills en Fase 5; reutilizar capacidades y añadir recursos de comprobación, no crear un segundo perfil QA |
| [disenador-ux-ui](../../.agents/skills/disenador-ux-ui/SKILL.md) | Interacción, accesibilidad, móvil y revisión visual | Conservar; ampliar con recorridos y evidencia de navegador en Fase 5, coordinando los resultados con QA |
| [analista-datos](../../.agents/skills/analista-datos/SKILL.md) | Interpretación de frecuencias, exposición y rendimiento registrado | Conservar; no debe diseñar algoritmos como efecto de explicar una métrica |
| [cientifico-datos](../../.agents/skills/cientifico-datos/SKILL.md) | Hipótesis, particiones temporales, simulaciones e inferencia | Conservar; no convertir una evaluación en activación operativa |
| [matematico-aplicado](../../.agents/skills/matematico-aplicado/SKILL.md) | Demostraciones, cotas, combinatoria y objetivos justificados | Conservar; las pruebas empíricas siguen en ciencia de datos, evitando confundir cota con logro observado |
| [gestion-experimentos](../../.agents/skills/gestion-experimentos/SKILL.md) | Registro, procedencia, cierre y reutilización de evidencia | Conservar; no duplicar inferencia ni demostraciones. Vincular protocolos existentes |

No se recomienda consolidar perfiles: sus responsabilidades y criterios de entrega son distintos. Las reglas compartidas y el índice de navegación se mantienen en AGENTS.md y esta guía, en lugar de copiar instrucciones a ocho lugares. Las ampliaciones descritas para Fase 5 se concretaron en [las recetas de QA](../../.agents/skills/ingeniero-qa/references/verification.md) y [el entorno de navegador](browser-verification.md). La tabla conserva el criterio de revisión; no se ejecutan todos los perfiles para cada tarea.

## Límites entre perfiles

Software implementa; QA verifica contra el requisito y exige evidencia. Datos valida identidad, procedencia y calidad; análisis interpreta resultados. Ciencia de datos diseña evaluaciones; matemáticas fundamenta límites; gestión conserva trazabilidad. UX verifica interacción y visuales, sin modificar pagos o generadores. Ninguna skill autoriza publicaciones, cambios históricos o subagentes por sí sola. La verificación independiente coordinada y los evals corresponden a Fase 9, todavía pendiente.
