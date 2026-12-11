# Dirección artística

La escena combina madera, cobre, luces ámbar y una ventana azul nocturna. Gippy sigue las dos referencias de Matías, una a escala de juego y otra de cuerpo entero. Tiene pelo oscuro ondulado con reflejos azules, campera corta con rombo en la manga, top claro, pantalón cargo con franja lateral y botines acordonados. Lleva un dije y un reloj. La portada de Aqua repite la luna y el agua de la ventana.

El taller, la tapa y el spritesheet se dibujan con el script determinista [art.py](../scripts/art.py). El sprite adapta las referencias, que se mantienen fuera de los recursos distribuidos. Tipografías de sistema. El lienzo visual de Aqua se alimenta del analizador maestro.

## Auditoría del spritesheet

Se inspeccionaron las 12 celdas redibujadas a escala ampliada. Cada celda mide 112 × 144 px y mantiene la línea de apoyo de los pies. Los hombros tienen anclas fijas. Los ojos de varios píxeles, cejas y boca mantienen su relación al mover la cabeza un píxel. Los cambios de pose se concentran en antebrazos, manos y objetos. Al saludar se eleva un brazo, al celebrar se elevan dos. Las partituras se mantienen centradas entre las manos. La animación usa poses discretas de torso fijo.

La evaluación de Three.js favoreció Canvas 2D y PNG para esta escena de cámara fija. El sprite escala por vecino próximo.
