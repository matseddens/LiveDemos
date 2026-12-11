# Blueprint

El taller presenta a Gippy y lleva a la biblioteca. Cada composición tiene una ficha con metadatos y descargas. El transporte fijo sirve a la biblioteca, a la sala visual y al banco experimental.

## Primera entrega

- Catálogo de una pieza confirmado contra el vault.
- Buscador, selección de género y favoritos combinables.
- Un único transporte con reproducción, pausa, parada, posición y volumen.
- Sala visual con osciloscopio. El banco silencia y restaura canales del transporte activo.
- Sprites 2D y estados reactivos. Pages sirve recursos relativos desde la carpeta del proyecto.

## Módulos

| Recurso | Responsabilidad |
| --- | --- |
| catalog.json | Catálogo y taxonomía |
| js/app.js | Interfaces, carga, preferencias y selección |
| js/audio.js | Transporte compartido |
| js/aqua-synth.js | Voces extraídas del tracker de Aqua |
| js/cinema.js | Canvas de sala visual |
| js/gippy.js | Reacciones, tiempos y sprites |
| tracks/ | Score, HTML original y MIDI |
