# Asesor Quinielón: historial completo y condiciones V2

## Alcance y datos

Solicitud del usuario: filas compactas, historial completo en lugar de una ventana de 30 sorteos, repetición diaria/semanal/mensual, frío por tanda y reglas de decisión. El módulo [full-history-conditions-v2](../../lib/quinielon-history-advisor.ts) reemplaza la vista activa del asesor; el ranking V1 se conserva para reproducir su definición anterior. No cambia el distribuidor, los importes, los propietarios, carteras, premios ni los algoritmos de Kino.

Se utiliza todo resultado no provisional anterior al objetivo y cuyo horario de sorteo sea anterior al momento de consulta. Las fechas se interpretan en America/Santo_Domingo mediante assignmentDeadline. Los heredados se incluyen y se contabilizan separados de los confirmados; no se certifica retroactivamente su procedencia. Los datos actuales pueden incluir correcciones cuya disponibilidad histórica exacta no está registrada. Es una descripción del archivo, no una validación de decisiones emitidas entonces. Identidades duplicadas o formatos inválidos fallan en vez de duplicar el denominador.

## Conteos y ausencia

Frecuencia = apariciones / sorteos disponibles de la misma tanda, en todo el período. La cantidad de salidas y esa frecuencia son la misma señal escalada, no dos factores independientes. Ausencia se mide con fechas y con sorteos observados desde la última aparición. Un hueco podría ocultar una salida; no se inventa como ausencia ni como fracaso.

La clasificación anterior a cada sorteo usa los límites vigentes: más de tres meses = frío, desde cuatro = hielo, desde seis = congelado. Los meses son calendarios con ajuste de fin de mes, no bloques arbitrarios de 90/120/180 días. Para declarar desconocidos congelados se exige un semestre completo observable. Para comparar mezcla de ganadores fríos, toda fecha necesita un semestre completo previo: así la fase inicial no sesga la referencia contando solo activos conocidos y excluyendo primeras apariciones. Sin ese contexto se registra sin base. El ganador se clasifica antes de añadirlo al historial acumulado; nunca después.

Condición actual por número: ausencia de un día / hasta una semana / hasta un mes / activo hasta tres meses / frío / hielo / congelado / desconocido; además, si coincide con el resultado de la tanda inmediatamente anterior (Día→Noche de la misma fecha, Noche→Día del día siguiente). El mismo cruce se cuenta en todo el historial, siempre usando la tanda precedente. No se usan etiquetas calculadas con datos posteriores.

## Repeticiones

Por cada candidato se entregan eventos/casos, tasa e intervalo Wilson individual de 95%:

- Repetición al día siguiente, misma tanda: cuenta cada transición completa, incluso dentro de una racha.
- Reaparición dentro de siete días y de un mes calendario: episodios anclados en apariciones, sin solapamiento entre ventanas del mismo horizonte y número. Los últimos episodios aún abiertos y los que contienen huecos/provisionales se excluyen; no son pérdidas.
- Día→Noche en la misma fecha y Noche→Día al día siguiente: solo parejas completas. Se incluyen ejemplos recuperables de fechas.

Una tasa de reaparición en un mes no es la probabilidad de acertar el próximo sorteo. Los intervalos son aproximaciones descriptivas bajo supuestos binomiales; no incorporan toda la dependencia entre secuencias ni corrigen la selección entre muchos números/condiciones. [Referencia Wilson de NIST](https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm).

## Orden y reglas

Se ordenan condiciones con muestra suficiente, priorizando su tasa suavizada hacia la frecuencia completa de ese número: `(eventos + 50 × frecuencia global) / (casos + 50)`. Son 50 casos de suavizado fijados, no ajustados a resultados. Se requieren 20 casos para analizar una condición; no es un tamaño que pruebe ventaja. Los puntos son posiciones relativas de ese índice entre 100 números, no un porcentaje futuro calibrado. Empate: tamaño de muestra y número ascendente. Las condiciones con ausencia no comprobable o límite superior histórico por debajo de 1/80 se descartan; las de muestra escasa quedan señaladas como limitadas, incluso si se muestran para inspección.

Las reglas calculadas por tanda son:

1. Si falta el contexto de siete fechas anteriores, esperar y no completar huecos.
2. Si falta la tanda inmediatamente precedente, esperar su resultado.
3. Si las siete fechas recientes están completas y la cota inferior de su proporción de ganadores fríos supera la cota superior histórica, pausar por precaución. Ambas referencias usan semestre completo previo. Es una alerta descriptiva, no una prueba de cambio de régimen ni ventaja de apostar al frío.
4. Si no hay diez condiciones con al menos 20 casos y sin descarte, esperar.
5. En los demás casos, observar. Sin validación prospectiva independiente no se emite autorización de apostar ni se escala para recuperar pérdidas.

Las tasas individuales condicionan variables diferentes y no se suman como una probabilidad conjunta calibrada. Para diez números de igual importe y pago 80, el equilibrio del conjunto sería 10/80 = 12.5%, antes de otros costos; bajo uniforme, cobertura 10%. El [pago oficial](https://laprimera.do/el-quinielon/) y los premios emitidos no se cambian. La app no posee un saldo personal ni prueba de compras/cobros reales. El histórico por sí solo no acredita un margen positivo futuro.

## Vista y carga

Dos filas desplazables horizontalmente de diez números, con una sola ficha de detalle seleccionada. Se muestran todas las fechas utilizadas, heredados/confirmados, huecos, estado de frío, casos y condiciones. Los detalles matemáticos, descartes, ejemplos y auditoría económica se despliegan bajo demanda, sin veinte tarjetas verticales.

GET `/api/quinielon/decision?view=prospects` consulta resultados una vez y cachea ambas tandas durante un minuto; no carga repartos ni escribe datos. La auditoría económica manual ahora lee todas las fechas de resultados desde investorWinnerStartDate, sin limitar a 28 días, seis archivos concurrentes como máximo y caché de cinco minutos. Conserva las exclusiones originales para repartir/evaluar: confirmados, no simulados, importes completos y por versión. Si faltan archivos se informa; no se generan. Esta lectura completa puede requerir más peticiones al backend GitHub: se mantiene cerrada y se ejecuta por acción del usuario. No hay carga automática de todos los repartos al entrar.

## Verificación y recuperación

Pruebas nuevas sintéticas: conteos exactos, rachas consecutivas, ventanas completas/censuradas, huecos/provisionales, meses calendario, calentamiento de seis meses, disponibilidad por horario, repeticiones entre tandas, fríos previos al ganador e intervalos en extremos. Los recorridos E2E verifican las dos filas, selección, tabla, reglas y ausencia de desbordamiento en móvil/escritorio. Se exige integridad de datos y fixtures, build, tipos, lint, arquitectura y mapa.

No se buscaron pesos ni variantes contra históricos operativos. La lectura real del archivo para presentar estas estadísticas es analítica, no una simulación de carteras pasadas ni un ensayo de rentabilidad. Las invariantes de algoritmos protegidos existentes quedan intactas. Revertir esta vista y el servicio a V1 no cambia archivos operativos; el nuevo módulo conserva versión propia y sus pruebas para trazabilidad.

Verificación del 7 de diciembre de 2026: `npm run verify` aprobado (322 pruebas de Node, lint, arquitectura, mapa, auditoría de datos, build y tipos); 28 pruebas E2E aprobadas en Chromium escritorio/móvil, con integridad de los 15 fixtures y credenciales ausentes. Revisión visual de ambas capturas. Comparación SHA-256 de 326 archivos de datos/experimentos sin cambios. Evidencias locales: `/private/tmp/analisisdiario-conditions-20261207-01/evidence/`.
