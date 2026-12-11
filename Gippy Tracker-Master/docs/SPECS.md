# Especificaciones

## Catálogo v1

La raíz tiene `version` (entero), `genres` (lista de géneros únicos) y `tracks` (lista de piezas). Cada ficha usa:

| Campo | Tipo y uso |
| --- | --- |
| id | Cadena única y estable para favoritos |
| title, subtitle, composer, description | Texto visible |
| genres, tags | Listas de cadenas. Los géneros pertenecen a la taxonomía |
| bpm, duration, channels, notes | Números derivados del score. Duración en segundos |
| cover, html, midi, score | Rutas relativas a la carpeta del sitio |
| synth | Identificador del motor registrado en audio.js |
| sourceBlob | SHA del HTML original |

El score contiene `bpm`, `duration`, `noteEnd`, `channels`, `counts` y `notes`. Cada nota es [inicio en segundos, duración en segundos, pitch MIDI, velocidad MIDI, índice de canal]. Los eventos se ordenan por inicio.

La búsqueda ignora acentos y mayúsculas. El filtro de género y el de favoritos se aplican juntos. Cerrar la sala visual conserva la reproducción. Los favoritos y el volumen se guardan por navegador. El arte y las animaciones respetan la preferencia de movimiento reducido.

## Aceptación

Comprobar HTTP 200 del sitio y sus recursos, integridad del HTML, paridad de eventos MIDI, audio silencioso hasta interacción, transporte compartido, descargas, filtros, favoritos tras recarga y funcionamiento a 390 y 1440 píxeles CSS. Inspeccionar el diff para confirmar que los cambios se limitan a la carpeta del proyecto.
