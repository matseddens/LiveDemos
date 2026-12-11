# Arquitectura de audio

## Fuente

`matseddens/evt_vault`, `05.Proyectos/Gippy Composer/Piezas/Aqua_Stellata_Cinematic_Tracker.html`, blob `28aa5684d097aa8ce2960776a53e5090bd74f6b6`. El HTML distribuido coincide byte por byte con esa fuente.

| Canal | Notas | Canal MIDI (base 1) |
| --- | ---: | ---: |
| Luna | 667 | 1 |
| Undae | 991 | 2 |
| Aqua | 391 | 3 |
| Stella | 488 | 4 |
| Astrum | 239 | 5 |
| Profundum | 666 | 6 |
| Nebula | 194 | 7 |
| Chorus | 235 | 8 |
| Caelum | 423 | 9 |
| Aurora | 175 | 11 |
| Tides | 1450 | 10 |
| Gippy | 11 | 12 |

86 BPM, 5.930 notas. La última nota termina a 280,8225 s. El tracker fija el transporte en 281 s. Contiene envolventes, panoramización, compresor y percusión sintetizada.

El adaptador extrae de forma literal las funciones de voz e inicialización. Web Audio se instancia tras una interacción. Un reloj de AudioContext gobierna posición y programación anticipada. Pausar y desplazar cortan las voces activas. Al continuar en mitad de una nota, se programa su duración restante con las envolventes de la voz.

## MIDI

SMF 1, una pista de tempo y doce musicales, 9.600 pulsos por negra, tempo de 697.674 µs por negra. Los programas GM son una elección de exportación. El timbre del original se conserva en la web y en el HTML. Las 98 superposiciones de igual pitch dentro de un canal se representan con todos sus eventos originales. El resultado acústico de esos cruces depende de cómo el lector MIDI maneje el solapamiento. La cuantización del último evento quedó en 280,822506 s.
