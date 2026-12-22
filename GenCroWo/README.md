# Crossword Studio

## Banco V0.2

Pegá una entrada por línea, con punto y coma: `ÁRBOL;Planta con tronco` y `NIÑO;Persona joven`. La importación conserva tildes y ñ; el CSV usa punto y coma. Revisá las filas y editá o eliminá antes de generar. JSON conserva el proyecto completo.

Aplicación offline: abre `index.html` directamente en el navegador, sin servidor ni conexión.

## Uso breve

1. Define las dimensiones y abre celdas haciendo clic en los bloques.
2. Carga un banco desde el cuadro de texto o desde un archivo.
3. **Generar** usa la semilla indicada; **Validar** revisa grilla, pistas y duplicados.
4. Guarda el proyecto como JSON o exporta SVG, PNG y PDF.

El banco admite TXT con `RESPUESTA<TAB>PISTA` o una respuesta sola, y CSV separado por coma, punto y coma o tabulador. Los encabezados son opcionales; los campos CSV pueden usar comillas, incluidas pistas con comas o saltos de línea.

Las respuestas se normalizan a NFC, mayúsculas y espacios normalizados; se conservan tildes, diéresis y Ñ. Los guiones se tratan como separadores de espacio. Ejemplos actuales: `examples/classic-3x3.json` y `examples/spanish-accented-bank.csv`.

## Proyectos y exportación

El esquema es v1. El modo clásico valida sobre dimensiones, patrones de bloque/celda y un banco compatible antes de usarse como actividad. El PDF combinado exporta primero la actividad sin respuestas y después la solución con respuestas; las pistas extensas pueden ocupar páginas adicionales. El PNG incluye `pHYs` con la resolución solicitada; 300 DPI fue comprobado con canvas mock (11811 × 11811 píxeles por metro, unidad 1).

En **Estilo** se puede elegir el color de fondo de las celdas, el color y grosor del borde (0–20 px; 0 lo oculta), el tamaño de las letras y la tipografía: Arial, Times New Roman o Courier New. La grilla refleja los cambios y el JSON guarda los ajustes. SVG, PNG y PDF respetan estos ajustes. El fondo fuera de las celdas queda transparente en SVG y PNG. Los PDF usan las fuentes estándar equivalentes Helvetica, Times-Roman y Courier, respectivamente, sin descargar fuentes. Las pistas se exportan agrupadas por Horizontales y Verticales (Across y Down en inglés); las pistas largas se dividen en líneas.

Hay etiquetas en español e inglés para los controles disponibles, pero la cobertura bilingüe completa de todos los elementos aún no está garantizada.

Pruebas de regresión: `node tests/index-dom.cjs`, `node tests/smoke.cjs` y `node tests/export-style.cjs` desde GenCroWo.

