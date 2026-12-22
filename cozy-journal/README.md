# Cozy Journal — demo v0.5

[Abrir la demo](https://matseddens.github.io/LiveDemos/cozy-journal/?v=0.5). HTML autónomo 2D; no cuentas ni servidor de diarios.

## Flujo
- Biblioteca ilustrada: crear estantes temáticos y cuadernos, elegir color de tapa, buscar y navegar filas de seis libros sin cap artificial.
- Abrir cuaderno: texto inline, páginas adicionales, papel, capas movibles, escala, rotación, orden, undo, importar o pegar PNG y exportar página sin ambiente.
- Regresar a biblioteca: guardado automático local en IndexedDB por origen, confirmación al completar transacción. Copia JSON descargable; no hay restauración automatizada aún. Los datos no se suben a GitHub. No usar incógnito y no borrar datos del sitio si se desea conservar la biblioteca; conservar copia propia.
- Dos fondos ilustrados que son recursos de interfaz, no el documento.

## Editar y decorar (v0.5)
Clic sobre una capa de la página para seleccionarla; doble clic en texto para editar. La lista muestra el comienzo de lo escrito. Hojas, Stickers y Emojis abren bandejas con 22 adornos editables. Chrome comprobó selección, etiqueta en vivo, guardado y reapertura; exportó PNG 420 × 560. No requiere instalar fuentes ni conectar un servidor, aunque la apariencia de los emojis depende del sistema.

## Organizar estantes (v0.4)
En cada estante, **Organizar** permite cambiar el nombre y moverlo arriba o abajo. Quitá el filtro de búsqueda para reordenar. El borrado pide confirmación y, si hay cuadernos, exige elegir otro estante para trasladarlos intactos. El último estante vacío se puede borrar y crear de nuevo. Se conserva la biblioteca existente sin migración.

## QA
v0.4: pruebas Node de nombre, orden, límites, borrado y traslado, además de la regresión del editor. 

v0.3 (base):
Node: pruebas del modelo, biblioteca (13 cuadernos y filas 6/6/1), DOM/Canvas simulado y regresión texto/páginas: PASS. 
Chrome escritorio real: crear estante y cuaderno terracota, añadir página 3 con texto y PNG alpha sobre cuadrícula, volver a biblioteca, recargar y reabrir, buscar; comprobar copia JSON. Resultado: 4 estantes, 7 cuadernos, página 3, texto y papel recuperados, PNG RGBA igual por píxel a fixture, jardín no alterado. 
Versión de código: 7e343dc7fda1aadfb7374fe5ccf7b485421f57ed. Pages deployment exitoso.

Pendiente: restauración, renombrar/mover/editar tapas existentes, herramientas de corte y reglas, test móvil, pruebas de cuota y concurrencia, optimización de recursos, sincronización, cuentas y publicación. **Prototipo usable, no producto final**.
