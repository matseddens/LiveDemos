# Cozy Journal — CJ-UI-02

Primera mesa de edición experimental, 2D, sin dependencias ni servidor. Abrir `index.html` en un navegador de escritorio. En móvil se muestra una sola página por vez.

- Dos páginas independientes, una con ejemplo ficticio y otra vacía.
- Capas editables de texto, ornamentos, papel y fotos. Arrastrar, rotar, escalar, ocultar, reordenar y deshacer.
- Importar PNG/JPEG/WebP o pegar una imagen. El original se conserva, sin recodificar alpha.
- Exporta la página activa a PNG sin mesa, marco ni guías.
- El fondo de mesa es una ilustración generada para el proyecto, optimizada WebP e incluida en el HTML; no contiene páginas ni controles.

**Validación:** pruebas Node del modelo y de DOM/Canvas simulados pasaron; sintaxis JavaScript y archivo autónomo comprobados. Chrome real en [GitHub Pages](https://matseddens.github.io/LiveDemos/cozy-journal/) verificó navegación, cambio de papel, alta de capa, undo, clipboard PNG con alpha 0/128/255 y descarga de PNG 420×560; los píxeles exportados confirman alpha sobre cuadrícula. Pendiente responsive móvil y arrastre/giro real. No declarar listo para producción.

Demo temporal: no persiste al cerrar; sin almacenamiento, cortes avanzados, sincronización, cuentas ni publicación de diarios. Utilizar material de prueba.
