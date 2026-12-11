# Comportamiento de Gippy

| Estado | Señal | Pose |
| --- | --- | --- |
| IDLE | Inicio sin actividad o parada | Respiración y parpadeo |
| WELCOME | Primera carga | Saludo |
| BROWSING | Buscar, filtrar o abrir ficha | Lee una partitura |
| PLAYING | Reproducción iniciada | Pulso visual según posición y BPM |
| PAUSED | Pausa | Sostiene la partitura |
| COMPOSING | Silencio o restauración de un canal | Consola de tracker |
| FINISHED | Final del transporte | Gesto de cierre |
| FAVORITED | Guardar favorito | Levanta los brazos |
| DOWNLOAD | Accionar descarga | Prepara el papel |
| SLEEPING | 45 s sin actividad con transporte detenido o pausado | Cierra los ojos |

El transporte fija el estado base. Las reacciones de interfaz duran 1,8 s y vuelve la pose base. Bienvenida dura 2,4 s y cierre dura 2,8 s. Una interacción física de teclado o puntero reinicia el reloj de inactividad. Movimiento reducido muestra una sola pose por estado. El diálogo visible cambia con el mismo estado.
