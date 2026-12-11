# Dirección artística

La escena combina madera, cobre, luces ámbar y una ventana azul nocturna. Gippy sigue las dos referencias de Matías, una a escala de juego y otra de cuerpo entero. Tiene pelo oscuro ondulado con reflejos azules, campera corta con rombo en la manga, top claro, pantalón cargo con franja lateral y botines acordonados. Lleva un dije y un reloj. La portada de Aqua repite la luna y el agua de la ventana.

El taller y la tapa se dibujan con el script determinista [art.py](../scripts/art.py). El personaje visible desde v0.1.2 es un sprite generado a partir de las referencias de Matías, recortado y escalado para el taller. Las referencias originales se mantienen fuera de los recursos distribuidos. Tipografías de sistema. El lienzo visual de Aqua se alimenta del analizador maestro.

## Auditoría del personaje

La versión vigente mantiene una sola pose base de tres cuartos, con inclinación y respiración leves según el estado. Se revisaron la cara, la silueta, las manos, el contorno y la altura dentro del taller a tamaño real. La transformación se ancla entre los pies y aplica la misma escala a todos los rasgos en cada fotograma. Las doce celdas previas quedan como antecedente del proyecto.

La evaluación de Three.js favoreció Canvas 2D y PNG para esta escena de cámara fija. El sprite escala por vecino próximo.
