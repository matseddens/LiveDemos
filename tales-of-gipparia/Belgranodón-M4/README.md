# EVT — Belgranodon: Aurora Celestial (M4)

Secuencia interactiva de invocación de una Guardian Force ficticia, inspirada en
Final Fantasy VIII de PlayStation 1. Corre en tiempo real en el navegador con
Three.js: no hay video prerenderizado ni imágenes generadas por IA. Todo lo que
se ve (geometría, texturas, animación, HUD) y todo lo que suena se genera por
código.

- **Entrada:** `index.html`
- **Duración:** 40 s de secuencia + una fase de combate posterior
- **Dependencias:** Three.js 0.160.0 vendorizado. Sin build, sin backend, sin API keys.

## Cómo abrirlo

Los módulos ES no se cargan desde `file://`: hace falta un servidor estático.

```bash
# desde esta carpeta
python -m http.server 8000        # o bien: npx serve .
# abrir http://localhost:8000/
```

## Controles

| Acción | Teclado | Táctil / mouse | Botón |
|---|---|---|---|
| Iniciar o repetir | Enter | tocar el escenario en el título | Iniciar / Repetir |
| Boost (durante la invocación) | Espacio, Z o X | tocar el escenario | — |
| Golpe físico (fase posterior) | A | — | — |
| Aurora menor (fase posterior) | S | — | — |
| Silenciar | M | — | Silenciar |
| Pantalla completa | F | — | Pantalla completa |

Parámetros de URL: `?auto=1` arranca sola · `?auto=1&t=12` arranca y salta a un
instante · `?boost=180` fija el Boost inicial · `?mute=1` ·
`?autoboost=12&safe=0` pulsa solo · `?auto=1&paused=1` arranca en pausa.

## La secuencia

| Tramo | Tiempo | Qué pasa |
|---|---|---|
| 1 | 0–4 s | Terraza del Monumento a la Bandera, de día. Se presenta The Iron Lady (15.000 HP). |
| 2 | 4–7 s | Se activa la invocación: glifo en el piso, cae la noche, aparece la placa de la Guardian Force. |
| 3 | 7–14 s | El Paraná se agita; Belgranodon emerge del agua con espuma y da cuatro pasos. |
| 4 | 14–20 s | Travelling alrededor del guardián; se despliegan las cuatro banderas. |
| 5 | 20–26 s | El Sol de Mayo acumula energía, en primer plano. |
| 6 | 26–30 s | Aurora Celestial: cortinas de aurora en el cielo y un haz de luz hacia la boss. |
| 7 | 30–34 s | Impacto, partículas, retroceso y número de daño. |
| 8 | 34–40 s | Se aplican los cuatro debuffs, vuelve el día y el guardián se hunde. |

La cámara nunca queda quieta: seis planos con trayectorias Catmull-Rom, y la
prueba comprueba que en ningún intervalo de 0,5 s el movimiento sea menor a 0,05
unidades (el mínimo medido fue 0,259).

## Mecánicas

### Boost

- Empieza en 100 %. Cada pulsación suma 1 %. Tope: 250 %.
- Solo se puede pulsar entre los 7 y los 26 s.
- Cuatro ventanas de "X roja" (10,4–11,0 · 14,8–15,4 · 18,6–19,2 · 22,4–23,0):
  pulsar ahí hace caer el Boost a 75 % y lo bloquea 1,2 s.
- Sin pulsar, queda en 100 %.

### Daño

- Invocación: `min(9999, 4000 × boost/100 × 200/(100 + spr))`
- Golpe físico: `900 × 200/(100 + def)`, enfriamiento 1,0 s
- Aurora menor: `600 × 200/(100 + spr)`, enfriamiento 2,0 s

### Debuffs

Se aplican a los 34,6 / 35,4 / 36,2 / 37,0 s y cambian variables reales del
combate:

| Estado | Efecto | Medido en la prueba |
|---|---|---|
| Slow | velocidad 1 → 0,5: la boss tarda 8 s por acción en vez de 4 | actuó a t = 42,7 s |
| DEF Down | defensa 100 → 60: el golpe pasa de 900 a 1125 | 1125 |
| Spirit Down | resistencia 100 → 60: Aurora menor pasa de 600 a 750 | 750 |
| Inflación | el coste de su habilidad sube 12 → 15 → 18 | 15 y 18 |

### Fase posterior

Terminada la secuencia, el combate sigue: el jugador puede golpear (A) y lanzar
Aurora menor (S), y la boss actúa con su barra de ATB usando CARTERAZO (350 de
daño, coste `round(12 × (1 + inflación))`, 60 de MP). Queda aturdida desde el
impacto hasta el primer debuff. Hay victoria si el HP de la boss llega a 0 y
derrota si el del jugador (9999) llega a 0.

## Dirección artística

Las limitaciones de PS1 están implementadas, no simuladas con filtros:

- 320 × 240 internos, escalado nearest-neighbor.
- Dithering ordenado 4×4 y cuantización a 15 bits.
- Vertex jitter (los vértices se ajustan a la grilla de píxeles).
- Mapeo de textura afín, sin corrección de perspectiva.
- Iluminación por vértice (Gouraud): una luz direccional y ambiente.
- Niebla lineal. Color en espacio gamma, sin gestión de color.
- Partículas aditivas con generador pseudoaleatorio con semilla.
- HUD de JRPG de fines de los noventa, con fuente bitmap propia de 5×7.
- Texturas chicas generadas por código.

El guardián tiene 1184 triángulos en 44 mallas (52,8 × 63,0 × 42,6 unidades).
La boss es un sprite de 96 × 128 dibujado por código, con cuatro estados:
espera, guardia, impacto y recuperación.

## Sonido

Todo se sintetiza con Web Audio API; no hay grabaciones ni composiciones de
Final Fantasy.

- **6 capas continuas:** oleaje, rumor de piedra, viento, carga, aurora y coro.
- **14 efectos puntuales:** inicio de interfaz, campana de invocación, piedra,
  pisada, bandera, inicio de carga, aurora, impacto, pulso de Boost, penalización,
  estado alterado, daño, golpe y acción de la boss.
- **4 secciones de música original:** batalla (140 bpm), invocación (72),
  clímax (152) y victoria (108).

## Estructura

```
Belgranodón-M4/
├── index.html              punto de entrada (import map → vendor)
├── package.json            scripts y dependencia vendorizada con su SHA-256
├── README.md
├── src/
│   ├── main.js             bucle, controles y API de pruebas
│   ├── cinematic.js        director: 8 tramos, planos de cámara y eventos
│   ├── combat.js           lógica pura: Boost, daño, debuffs y ATB
│   ├── belgranodon.js      modelo del guardián
│   ├── world.js            terraza, Paraná, cielo y columnas
│   ├── fx.js               partículas, aurora, haz, anillos y glifo
│   ├── boss.js             The Iron Lady
│   ├── hud.js              HUD y fuente bitmap
│   ├── audio.js            síntesis de sonido
│   ├── ps1.js              pipeline de render PS1
│   ├── textures.js         texturas procedurales
│   ├── geo.js              utilidades de geometría
│   └── util.js             utilidades
├── vendor/
│   ├── three.module.min.js Three.js 0.160.0
│   └── THREE-LICENSE.txt
└── tests/
    ├── combat.test.mjs     22 pruebas de lógica (Node, sin navegador)
    ├── verify.mjs          verificación completa en navegador real
    ├── guardian-sheet.mjs  hoja de contactos del guardián
    ├── boss-sheet.mjs      hoja de contactos de la boss
    ├── hud-sheet.mjs       hoja de contactos del HUD
    ├── audio-check.mjs     render offline y determinismo del audio
    ├── ps1-smoke.mjs       prueba de humo del pipeline
    ├── pages-check.mjs     comprobación de la URL publicada (navegador real)
    ├── peek.mjs            herramienta de revisión: capturas puntuales
    ├── lib/harness.mjs     servidor efímero + Chrome headless
    └── evidence/           resultados y capturas
```

## Dependencias

| Dependencia | Versión | Cómo se fija |
|---|---|---|
| three | 0.160.0 | vendorizada en `vendor/three.module.min.js`, SHA-256 `3E690AC7D180B0AADF0891BEA39EEC643E29E2D3E75C99B18689518665F69BA6` declarado en `package.json` |
| playwright | 1.62.1 | solo para pruebas; es la `devDependency` del repositorio raíz |

No hay paso de build: el navegador carga los módulos tal cual están.

## Pruebas

```bash
npm test              # 22 pruebas de combate (Node, sin navegador)
npm run test:browser  # hojas, audio y verificación completa (navegador real)
node tests/pages-check.mjs <url>  # la copia publicada en GitHub Pages
```

Las pruebas de navegador usan el Chrome o Edge del sistema (o el que indique
`BROWSER_PATH`) y renderizan por software con SwiftShader.

| Prueba | Resultado |
|---|---|
| `combat.test.mjs` | 22 de 22 |
| `verify.mjs` | 57 de 57 (dos corridas completas: 56/56 y 57/57; la segunda agrega la medición del destello) |
| `guardian-sheet.mjs` | pasa: 1184 triángulos, 44 mallas, 12 vistas, sin errores |
| `audio-check.mjs` | pasa: sin NaN, niveles dentro de límites, determinismo ≤ 0,001 |
| `ps1-smoke.mjs`, `boss-sheet.mjs`, `hud-sheet.mjs` | pasan |
| `pages-check.mjs` | 9 de 9 en la URL publicada: 200, sin errores, clic real en «Iniciar», +3,00 s de secuencia en 3,02 s de reloj (39,7 fps), Boost 100 → 105 con cinco pulsaciones reales, salida de audio con RMS 0,2989, tramo 3 con el guardián visible en t = 9,0 s |

Lo que cubre `verify.mjs` (57 comprobaciones): título, los 8 tramos, cámara
siempre en movimiento, Boost (tope, penalización y sin pulsar), daño con y sin
tope, los cuatro debuffs y su efecto medido, fase posterior hasta la victoria,
reinicio con el mismo cuadro (PNG idéntico), teclado, botones, pantalla completa
(entrar y salir con clic real), señal de audio en la salida y en los 8 tramos,
la secuencia completa en tiempo real con pulsaciones reales, rendimiento y
táctil en pantalla de teléfono.

### Resultados medidos

- **Secuencia en tiempo real:** 40,0 y 40,1 s de reloj para 40,00 y 40,05 s de
  secuencia, en las dos corridas.
- **Rendimiento (SwiftShader, por software):** 26,0 y 26,1 ms promedio por cuadro
  (38,3 y 38,5 fps); p50 33,3 ms; p95 33,4 ms; p99 50,0 ms; peor cuadro 67 ms;
  ningún cuadro por encima de 100 ms.
- **Audio:** RMS de salida 0,25 con el contexto `running`; silenciar lo lleva a
  0,000000 y quitar el silencio lo devuelve a 0,33. Hay señal en los 8 tramos
  (picos de 0,24 a 0,43).
- **Destello del impacto:** 12 cuadros blancos (luminancia media > 200 de 255)
  entre 30,00 y 30,37 s, es decir 0,40 s.
- **Táctil:** en 390 × 844 el escenario queda de 390 × 292,5 (4:3) y cuatro
  toques suman 4 % de Boost.

### Regresión de Tales of Gipparia

El `npm test` del repositorio raíz **no llega a correr en Windows**: el paso
`test:013` usa `node --test tests/*013.test.cjs`, y ni `cmd.exe` ni PowerShell
expanden comodines para comandos nativos, así que Node 20 recibe el patrón
literal y responde `Could not find '…\tests\*013.test.cjs'`. El script del
repositorio no se modificó. Los mismos pasos, con los seis archivos pasados de
forma explícita, pasan:

| Paso | Resultado |
|---|---|
| `node tests/preservation-013.test.cjs` (inicial) | PASS: 148 archivos históricos sin cambios |
| `node tests/run-baseline-013.cjs` (010 y 011-012 en copia aislada) | PASS en todas sus suites |
| `node --test` sobre los 6 archivos `*013.test.cjs` | 30 de 30 |
| `node tests/browser-013.cjs` | PASS: 13 comprobaciones, sin errores de consola |
| `node tests/journey-013.cjs` | PASS: 4 etapas, 236 actualizaciones |
| `node tests/preservation-013.test.cjs` (final) | PASS: 148 archivos históricos sin cambios |

El log del `npm test` está en `tests/evidence/regression/npm-test-windows.log`.
Las corridas de prueba regeneran capturas en `tests/visual/013/`; se
restauraron para que el repositorio quedara sin cambios fuera de esta carpeta.

## Referencias consultadas

Solo se lista lo que se consultó de verdad, y cómo.

| Referencia | Cómo se consultó | Qué aportó |
|---|---|---|
| [Summoning all Guardian Force — Final Fantasy VIII Remastered](https://www.youtube.com/watch?v=cS51SuiYsy8) (Paperboy360) | metadatos por oEmbed y miniatura | título y autor verificados; la miniatura sirvió de referencia de encuadre. **El video no se reprodujo.** |
| [Final Fantasy VIII — Guardian Force Summons](https://www.youtube.com/watch?v=JOA_IqBA8Ls) (Bizkit047) | metadatos por oEmbed y miniatura | ídem |
| [Leviathan](https://finalfantasy.fandom.com/wiki/Leviathan_(Final_Fantasy_VIII)) | página leída | estudiar la estructura de la invocación y el montaje; no se copió ningún plano ni recurso |
| [Bahamut](https://finalfantasy.fandom.com/wiki/Bahamut_(Final_Fantasy_VIII)) | página leída | ídem |
| [Diablos](https://finalfantasy.fandom.com/wiki/Diablos_(Final_Fantasy_VIII)) | página leída | ídem |
| [Eden](https://finalfantasy.fandom.com/wiki/Eden_(Final_Fantasy_VIII)) | solo extracto del resultado de búsqueda | la página no se abrió |
| [Alexander](https://finalfantasy.fandom.com/wiki/Alexander_(Final_Fantasy_VIII)) | solo título y resumen | la descarga devolvió HTML truncado |
| [Boost (Final Fantasy VIII)](https://finalfantasy.fandom.com/wiki/Boost_(Final_Fantasy_VIII)) | extracto del resultado de búsqueda | la regla usada: el daño va de 75 % a 250 %, sube 1 % por pulsación, cae a 75 % si se pulsa cuando aparece la cruz roja, y sin pulsar queda el valor por defecto |
| [PlayStation technical specifications](https://en.wikipedia.org/wiki/PlayStation_technical_specifications) | página leída | contrastar las cifras de hardware que sostiene la dirección artística |

No se reutilizó ningún modelo, textura, música ni recurso del juego. Toda la
geometría, las texturas, la animación y el sonido son originales y se generan
por código.

## Diferencias con el encargo

1. **Nombre de la carpeta:** `Belgranodón-M4/` en lugar de `belgranodon/`, por
   indicación del usuario, para diferenciarla de otra versión en curso.
2. **Fase de combate posterior:** el encargo aplica los debuffs en los últimos
   6 s y termina ahí. Se agregó un combate posterior (golpe, Aurora menor, ATB de
   la boss, victoria y derrota) porque sin él los debuffs no tienen efecto
   observable.
3. **"Penalización al 75 %":** se interpretó como caída al 75 % absoluto, no al
   75 % del valor actual, según el extracto de la página de Boost.
4. **Bloqueo de 1,2 s tras la penalización:** decisión propia, para que una
   ráfaga de pulsaciones en la X roja no lo baje varias veces seguidas.
5. **Aturdimiento de la boss** desde el impacto hasta el primer debuff: decisión
   propia, para que no actúe antes de que se apliquen los debuffs.

## Registro de verificación

Defectos que encontraron las pruebas y cómo se corrigieron. Se conservan los
resultados negativos.

1. **Hojas de contacto con cuadros repetidos.** La primera versión de
   `verify.mjs` capturaba solo los tiempos que caían en la grilla de 0,5 s, pero
   las hojas pedían 21 tiempos fuera de esa grilla: el resultado eran 9 cuadros
   distintos en total y ninguna imagen de la aurora ni del impacto. Se corrigió
   capturando cada tiempo exacto y se agregaron dos comprobaciones: que las hojas
   muestren los 30 cuadros pedidos y que los 30 sean distintos.
2. **El instrumento de rendimiento mezclaba fases.** El promedio salía de los
   últimos 120 cuadros y el máximo nunca se reiniciaba, así que un "máx 3833 ms"
   se reportaba como si fuera de la secuencia. Con el contador reiniciado por
   pasada, el peor cuadro de la secuencia es 67 ms. El máximo grande pertenece a
   la propia prueba: un `seek(42.7)` que simula 42,7 s de una vez en una sola
   tarea de JavaScript (3950 ms), y el arranque de la página en el título
   (507 ms).
3. **Pantalla completa dejaba muertos los botones.** El elemento que entraba en
   pantalla completa era el escenario, y un elemento en pantalla completa se
   dibuja por encima de todo lo demás: el clic de salida no llegaba al botón
   porque lo interceptaba el lienzo. Ahora entra la aplicación entera, y la
   prueba hace el clic de salida de verdad.
4. **La boss actuaba antes de los debuffs** (primera verificación): se resolvió
   con el aturdimiento del punto 5 de las diferencias.
5. **"LA DAMA DE HIERRO NO SE RENDE":** se sospechó un typo al leer la hoja de
   contactos agrandada. Se recortó la zona del cuadro original y de la hoja: el
   texto dice "RINDE" en los dos. Fue un artefacto del reescalado no entero de
   la hoja, no un defecto de la demo.
6. **La comprobación de la URL publicada no se había ejecutado nunca.** El
   script existía y pasaba `node --check`, pero nunca corrió contra Pages. Tal
   como estaba escrito, además, abría `index.html` en lugar de la URL que se
   entrega y solo hacía un `seek` a t = 9 s: probaba que los módulos cargan, no
   que se pueda jugar. Ahora abre la URL exacta, hace clic real en «Iniciar»,
   mide el avance en tiempo real, pulsa Espacio cinco veces y mide la señal de
   audio. Resultado: 9 de 9, sin errores.
7. **La paridad de bytes entre la fuente y la copia publicada parecía fallar.**
   La comparación de SHA-256 sobre el árbol de trabajo marcaba los 18 archivos
   como distintos. Era el fin de línea: la fuente usa LF (`.gitattributes` con
   `eol=lf`) y el árbol de trabajo de LiveDemos usa CRLF (`core.autocrlf=true`,
   sin `.gitattributes`). Contra el blob del commit, que es lo que Pages sirve,
   los 18 archivos son idénticos byte a byte.

## Limitaciones detectadas

- **Solo se probó en Chrome headless sobre Windows, con render por software
  (SwiftShader).** No se midió en una GPU real ni se probó Firefox, Safari ni
  iOS. Los fps de la tabla son de software.
- **`npm test` del repositorio raíz no corre en Windows** (comodín sin expandir
  en el paso `test:013`). Se corrieron los pasos equivalentes y pasan; el
  detalle está en "Regresión de Tales of Gipparia".
- **El audio no se escuchó.** Se verificó por el nivel real de la salida
  (AnalyserNode) en el navegador y por un render offline determinista, pero
  nadie lo oyó por parlantes: la calidad musical no está evaluada.
- **Los dos videos de referencia no se reprodujeron**; solo se verificaron
  título y autor, y se miró la miniatura.
- **Eden y Alexander no se leyeron completos** (solo un extracto de búsqueda y
  el resumen, respectivamente).
- **El destello del impacto es blanco a pantalla completa durante 0,40 s.** Es
  un solo destello, pero puede incomodar a personas fotosensibles. Se ajusta en
  `postFlashAt` (`src/cinematic.js`).
- **En pantallas verticales el escenario queda en 4:3 con bandas** (390 × 292,5
  en un teléfono de 390 × 844).
- **La fuente del HUD no tiene minúsculas ni tildes**: todo el texto va en
  mayúsculas.
- **`tests/evidence/peek/`** es salida temporal de la herramienta de revisión y
  está ignorada por Git. Quedó en el disco local porque el borrado recuperable
  del entorno rechazó la ruta.
- **La API de pruebas `window.__BELG__` queda expuesta en la copia publicada:**
  desde la consola se puede pausar, saltar a cualquier instante o fijar el
  Boost. No afecta el juego y es la misma que usan las pruebas, pero no es un
  build de producción.

## Publicación

- **URL jugable:** [matseddens.github.io/LiveDemos/tales-of-gipparia/Belgranodón-M4](https://matseddens.github.io/LiveDemos/tales-of-gipparia/Belgranod%C3%B3n-M4/)
- **Fuente:** este repositorio, carpeta `Belgranodón-M4/`.
- **Copia publicada:** repositorio `LiveDemos`, carpeta
  `tales-of-gipparia/Belgranodón-M4/`, con `index.html`, `README.md`,
  `package.json`, `src/` y `vendor/`. Las pruebas y la evidencia no se publican.
- **Verificación de la URL publicada:** `node tests/pages-check.mjs <url>` abre
  la URL entregada en el navegador real y recorre el camino del jugador.
  Resultado medido: 9 de 9 comprobaciones, sin errores de página ni respuestas
  4xx/5xx, 15 recursos servidos desde la carpeta, +3,00 s de secuencia en 3,02 s
  de reloj (39,7 fps por software), Boost 100 → 105 con cinco pulsaciones reales
  de Espacio, salida de audio con RMS 0,2989 y contexto `running`, y el guardián
  visible en t = 9,0 s. La evidencia queda en `tests/evidence/pages/` de la
  fuente.

La carpeta lleva tilde, así que en la URL aparece codificada como
`Belgranod%C3%B3n-M4`.
