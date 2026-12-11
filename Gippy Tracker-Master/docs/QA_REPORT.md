# Control de calidad

## Verificación local

| Control | Resultado |
| --- | --- |
| HTML | Hash Git coincide con el blob de referencia |
| MIDI | 13 pistas SMF 1, 12 canales, 5.930 note-on y 5.930 note-off cotejados con el código, 86 BPM |
| Carga | HTTP 200 bajo /LiveDemos/Gippy%20Tracker-Master/ |
| Audio | 0 contextos antes de interactuar, 1 tras reproducir y señal no nula en el analizador maestro |
| Transporte | Pausa sin nuevas voces, salto a 2:08, parada en 0:00 y reacción al final a 4:41 |
| Interfaz | Género, búsqueda con tilde, favoritos y volumen tras recarga |
| Descargas | Edge descargó los dos archivos y ambos coinciden byte por byte con el proyecto |
| Gippy | Reproducción, pausa, banco y favoritos comprobados durante el recorrido |
| Sala y banco | Canvas visible y conmutación de canal |
| Responsive | Edge Chromium 1440 × 1040 y 390 × 844 emulado, sin desborde horizontal en móvil |
| Consola | Cero errores durante el recorrido |
| Arte | Revisión ampliada de los 12 fotogramas y de las capturas de ambas vistas |

La prueba móvil es emulada. Quedan pendientes Safari y dispositivos físicos. El audio se detectó en el analizador del navegador, sin evaluación auditiva humana.

## Publicación

El commit [4377f2b](https://github.com/matseddens/LiveDemos/commit/4377f2b68bbc0daf5ce14a2228047a1c62fcd4c3) incorporó 27 archivos, todos dentro de `Gippy Tracker-Master`. La [URL pública](https://matseddens.github.io/LiveDemos/Gippy%20Tracker-Master/) abrió en Chrome, cargó la partitura y habilitó los controles. Tras pulsar Reproducir, el contador avanzó a 0:04 y Gippy mostró su reacción. Después se detuvo el transporte y se comprobó que la ficha mostraba los enlaces HTML y MIDI bajo la ruta de Pages. El cotejo byte por byte de ambas descargas se realizó con la compilación local.
