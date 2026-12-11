# Comportamiento de Gippy

| Estado | Señal | Pose |
| --- | --- | --- |
| IDLE | Inicio sin actividad o parada | Respiración leve |
| WELCOME | Primera carga | Inclinación de saludo |
| BROWSING | Buscar, filtrar o abrir ficha | Se inclina hacia delante |
| PLAYING | Reproducción iniciada | Pulso visual según posición y BPM |
| PAUSED | Pausa | Pose quieta |
| COMPOSING | Silencio o restauración de un canal | Inclinación más marcada |
| FINISHED | Final del transporte | Inclinación hacia atrás |
| FAVORITED | Guardar favorito | Elevación y balanceo |
| DOWNLOAD | Accionar descarga | Inclinación corta |
| SLEEPING | 45 s sin actividad con transporte detenido o pausado | Inclinación atrás y respiración lenta |

El transporte fija el estado base. Las reacciones de interfaz duran 1,8 s y vuelve la pose base. Bienvenida dura 2,4 s y cierre dura 2,8 s. Una interacción física de teclado o puntero reinicia el reloj de inactividad. Movimiento reducido mantiene quieto el personaje. El diálogo visible cambia con el mismo estado.
