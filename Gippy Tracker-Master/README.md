# Gippy Tracker-Master

Biblioteca musical estática de Gippy para LiveDemos. La primera versión incluye Aqua Stellata, reproducción Web Audio, sala visual, ficha con descargas, favoritos y banco de mezcla por canal.

[Igual que en el taller, abrir la biblioteca](https://matseddens.github.io/LiveDemos/Gippy%20Tracker-Master/).

## Desarrollo

Desde esta carpeta, ejecutar `python -m http.server 8000` y abrir http://localhost:8000/. La carga del catálogo y los módulos requiere HTTP.

- `python scripts/extract.py` regenera el score, el adaptador de síntesis y el MIDI a partir del HTML original.
- `python scripts/verify.py` valida el blob, el catálogo y todos los eventos de nota del MIDI.
- `python scripts/art.py` regenera PNG con Pillow. Los PNG ya están incluidos.

[Blueprint](docs/BLUEPRINT.md) · [Especificaciones](docs/SPECS.md) · [Backlog](docs/BACKLOG.md) · [QA](docs/QA_REPORT.md) · [Relevo](docs/HANDOFF.md)
