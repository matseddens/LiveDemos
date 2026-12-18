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

El esquema es v1. El modo clásico valida sobre dimensiones, patrones de bloque/celda y un banco compatible antes de usarse como actividad. El PDF `both` genera dos páginas en orden: actividad sin respuestas y solución con respuestas. El PNG incluye `pHYs` con la resolución solicitada; 300 DPI fue comprobado con canvas mock (11811 × 11811 píxeles por metro, unidad 1).

Los estilos usan colores, tamaños y fuentes instaladas en el sistema; no se descargan fuentes. El PDF usa Helvetica como fuente incorporada básica.

Hay etiquetas en español e inglés para los controles disponibles, pero la cobertura bilingüe completa de todos los elementos aún no está garantizada.

No se ha verificado visualmente el navegador en este entorno; las comprobaciones realizadas son funcionales mediante Node y mocks.
