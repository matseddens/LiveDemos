# Belgranodon — Aurora Celestial

Una invocación interactiva ambientada en las ruinas de Rosario. Abrí
[la demo pública](https://matseddens.github.io/LiveDemos/belgranodon/) en un navegador
con WebGL 2. Para jugar desde una copia local, serví la carpeta que contiene
`belgranodon/` por HTTP, por ejemplo con `python -m http.server 8000`, y abrí
`http://localhost:8000/belgranodon/`.

## Controles

- **Invocar** inicia la secuencia de 40 segundos y habilita el sonido.
- **Espacio** o **Boost** suma seis puntos entre los segundos 14 y 26 salvo cuando el indicador muestra ×. Una pulsación en ese momento devuelve el medidor a 75%. El intervalo de Boost es de 75% a 250%.
- **1 / Golpe** y **2 / Hechizo** permiten terminar el combate tras la invocación.
- **R / Repetir**, **M / Silenciar** y **F / Pantalla completa**. Todos tienen controles en pantalla.

## Combate

The Iron Lady empieza con 15.000 PV. Aurora Celestial aplica 5.200 × Boost / 100,
con un máximo de 9.999 PV. Al regresar al puerto, Slow multiplica por 0,55
la velocidad de su reloj de acciones, DEF Down reduce su defensa física,
Spirit Down reduce su resistencia mágica e Inflación suma 12 al coste de
Decreto con cada intento. Si ya no tiene recursos, el intento falla.

Durante la invocación, los golpes de PV se dirigen al guardián; Expuesto pasa al
invocador y afecta sus acciones y el daño que recibe. El estado de Boost al recibir
el segundo golpe determina si el guardián resiste el contraataque. Una invocación
cancelada devuelve el control al jugador antes de aplicar Aurora Celestial.

## Implementación

`main.js` controla los planos, el montaje y la interfaz. `stage.js` implementa
el entorno, los shaders y las partículas. `models.js` construye el monumento,
el emblema, las banderas y la caricatura a partir de geometría y Canvas.
`combat.js` mantiene el estado de combate. `audio.js` sintetiza la música y los
efectos con Web Audio. El primer gesto habilita el sonido. El tema original de combate corre a 141 BPM con bajo, batería, cuerdas, metales y coro sintetizados, y sigue en el duelo posterior. Las ráfagas de Aurora Celestial son trayectorias de partículas calculadas en tiempo real.

Cuando la descarga alcanza a la jefa, el cambio de plano, el retroceso y el daño
comparten el mismo instante. El Paraná refleja la escena a 213 × 120.

El búfer WebGL principal es de 426 × 240, con escalado nearest-neighbor, dithering, niebla
y cuantización de vértices del guardián. Three.js se sirve desde el mismo sitio,
fijado a [r160](https://github.com/mrdoob/three.js/tree/r160), con su licencia MIT
en `vendor/`. La demo funciona desde un servidor estático y no hace solicitudes a
servicios externos durante la partida.

## Referencias

- [Hilo de diseño y fotograma de ataque](https://chatgpt.com/share/6b12b3aa-6660-83e9-8ad4-262049dcc333) y dos imágenes aportadas para el prototipo. De ellas se tomaron la piedra facetada, los obeliscos laterales, las banderas argentinas, el Sol de Mayo y la relación de escala con la jefa.
- [Capturas de invocaciones en PS1 junto a otras ediciones](https://www.youtube.com/watch?v=j5UcUaUqooA) y [compilación de invocaciones con capítulos](https://www.youtube.com/watch?v=s0AkYlieonI). Referencias de montaje y composición. Alexander inspira la escala, Leviathan la aparición ligada al agua, Bahamut la pausa de carga, Diablos la silueta contra el cielo y Eden los motivos concéntricos.

La coreografía, los planos, el HUD, la geometría, la caricatura y la música
se implementaron para esta demo. El puerto, el ataque y el combate posterior
pertenecen a una sola escena de demostración.



