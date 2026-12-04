/**
 * HUD 2D de "EVT — Belgranodón: Aurora Celestial".
 *
 * Interfaz JRPG de fin de los noventa dibujada íntegramente por código sobre
 * un canvas 2D de 320x240 px (resolución interna de PS1).
 *
 * Reglas de implementación:
 *  - Nada de imágenes ni de fuentes del sistema: la tipografía es una fuente
 *    bitmap 5x7 propia, definida en código.
 *  - Nada de antialiasing: todo se dibuja con rectángulos de coordenadas
 *    enteras. El sesgo itálico de los paneles y del texto se aplica "a mano"
 *    (desplazando fila por fila) en lugar de con ctx.transform, porque una
 *    transformación geométrica suavizaría los bordes y rompería la paleta
 *    cerrada (y el look PS1).
 *  - Degradados con dithering manual: cada panel se rellena con un patrón
 *    ordenado 4x4 (Bayer) de dos tonos, sin tones intermedios.
 *  - Sin canal alfa: la opacidad se resuelve con dithering, no con alpha, para
 *    no generar colores mezclados.
 */

export const INTERNAL_W = 320;
export const INTERNAL_H = 240;

// ---------------------------------------------------------------------------
// Paleta acotada. Cada color es un valor exacto: no hay mezcla alfa en todo
// el HUD, así que la cantidad de colores únicos por cuadro se mantiene baja.
// ---------------------------------------------------------------------------
export const PALETTE = {
  void: '#000000',       // negro puro (fade)
  white: '#ffffff',      // borde de panel / flash
  panelHi: '#24407e',    // tono claro del degradado tramado
  panelLo: '#101c46',    // tono oscuro del degradado tramado
  edge: '#ffffff',       // borde blanco de 1 px
  inner: '#05091e',      // línea interior oscura
  text: '#e8eeff',       // texto principal
  textDim: '#a9b7e6',    // texto secundario
  shadow: '#070b1c',     // sombra de 1 px del texto
  gold: '#ffc93c',       // Sol de Mayo
  goldLo: '#7d5109',
  red: '#ff4536',        // DEF DOWN / bloqueo
  redLo: '#6b120d',
  green: '#55e07c',      // boost / vida alta
  greenLo: '#124a2a',
  blue: '#5ab6ff',       // barra de acción
  blueLo: '#10355c',
  purple: '#c47bff',     // SPIRIT DOWN
  purpleLo: '#3f1a68',
  cyan: '#8ce8f0',       // SLOW
  cyanLo: '#114e59',
  orange: '#ff9a3c',     // INFLACIÓN
  orangeLo: '#66300a',
  hp: '#ff5f7a',         // barra de vida
  hpLo: '#52101f',
  damage: '#ffe45c',     // número de daño
  damageLo: '#3f2a00',
};

// ---------------------------------------------------------------------------
// Fuente bitmap propia de 5x7 (1 px de espaciado => avance de 6 px).
// ---------------------------------------------------------------------------
const FONT_W = 5;
const FONT_H = 7;
const FONT_ADV = 6;

const GLYPH_ROWS = {
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'I': ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  'J': ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  'M': ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  'N': ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  'Q': ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  'U': ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  'Z': ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '%': ['##...', '##..#', '...#.', '..#..', '.#..#', '...##', '.....'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  "'": ['..#..', '..#..', '.....', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '«': ['.....', '..#..', '.#.#.', '#.#..', '.#.#.', '..#..', '.....'],
  '»': ['.....', '..#..', '.#.#.', '..#.#', '.#.#.', '..#..', '.....'],
  '¡': ['..#..', '.....', '..#..', '..#..', '..#..', '..#..', '..#..'],
  '¿': ['..#..', '.....', '..#..', '.#...', '#...#', '#...#', '.###.'],
  'Á': ['...#.', '.###.', '#...#', '#####', '#...#', '#...#', '#...#'],
  'É': ['...#.', '#####', '#....', '####.', '#....', '#....', '#####'],
  'Í': ['..#..', '.###.', '..#..', '..#..', '..#..', '..#..', '.###.'],
  'Ó': ['...#.', '.###.', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'Ú': ['...#.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'Ñ': ['.#.#.', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
};

/** Conjunto de caracteres con glifo (incluye el espacio). */
export const FONT_CHARSET = Object.freeze(Object.keys(GLYPH_ROWS).sort());

/** ¿Existe glifo para este carácter? (true para mayúsculas con acento). */
export function hasGlyph(ch) {
  if (ch === undefined || ch === null) return false;
  return Object.prototype.hasOwnProperty.call(GLYPH_ROWS, String(ch).toUpperCase());
}

// Runs horizontales por fila de cada glifo: [fila, columna, largo].
const GLYPH_RUNS = (() => {
  const table = {};
  for (const ch of Object.keys(GLYPH_ROWS)) {
    const rows = GLYPH_ROWS[ch];
    const runs = [];
    for (let r = 0; r < FONT_H; r++) {
      const line = rows[r];
      let c = 0;
      while (c < FONT_W) {
        if (line[c] === '#') {
          let n = 0;
          while (c + n < FONT_W && line[c + n] === '#') n++;
          runs.push([r, c, n]);
          c += n;
        } else {
          c++;
        }
      }
    }
    table[ch] = runs;
  }
  return table;
})();

/** Inclinación total (px) del texto itálico para una escala dada. */
export function slantOf(scale) {
  return Math.max(1, Math.round(1.5 * scale));
}

/**
 * Ancho en píxeles del texto ya en mayúsculas, incluyendo el voladizo del
 * sesgo itálico (que es lo que realmente ocupa tinta).
 */
export function measureText(text, scale = 1) {
  const s = String(text === undefined || text === null ? '' : text).toUpperCase();
  if (!s.length) return 0;
  const s2 = scale > 0 ? scale : 1;
  return (s.length * FONT_ADV - 1) * s2 + slantOf(s2);
}

// ---------------------------------------------------------------------------
// Dithering ordenado 4x4 (Bayer) y patrones cacheados.
// ---------------------------------------------------------------------------
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/** Umbral 0..15 del patrón Bayer para el píxel (x, y). */
export function bayer4(x, y) {
  return BAYER4[((y % 4) + 4) % 4][((x % 4) + 4) % 4];
}

function makePatternCache(ctx) {
  const tiles = new Map();
  const patterns = new Map();

  function tile(key, build) {
    let t = tiles.get(key);
    if (!t) {
      t = document.createElement('canvas');
      t.width = 4;
      t.height = 4;
      const g = t.getContext('2d');
      build(g);
      tiles.set(key, t);
    }
    let p = patterns.get(key);
    if (!p) {
      p = ctx.createPattern(t, 'repeat');
      patterns.set(key, p);
    }
    return p;
  }

  return {
    /** Degradado tramado de dos tonos. level 0..16 (16 = todo tono claro). */
    gradient(colorA, colorB, level) {
      const lv = Math.max(0, Math.min(16, Math.round(level)));
      const key = `g|${colorA}|${colorB}|${lv}`;
      return tile(key, (g) => {
        for (let y = 0; y < 4; y++) {
          for (let x = 0; x < 4; x++) {
            g.fillStyle = bayer4(x, y) < lv / 16 ? colorA : colorB;
            g.fillRect(x, y, 1, 1);
          }
        }
      });
    },
    /** Máscara tramada (opaca parcial) de un solo color. */
    mask(color, level) {
      const lv = Math.max(0, Math.min(16, Math.round(level)));
      const key = `m|${color}|${lv}`;
      return tile(key, (g) => {
        g.clearRect(0, 0, 4, 4);
        for (let y = 0; y < 4; y++) {
          for (let x = 0; x < 4; x++) {
            if (bayer4(x, y) < lv / 16) {
              g.fillStyle = color;
              g.fillRect(x, y, 1, 1);
            }
          }
        }
      });
    },
  };
}

// ---------------------------------------------------------------------------
// Distribución (píxeles del canvas de 320x240).
// ---------------------------------------------------------------------------
export const LAYOUT = {
  gf: {
    plate: { x: 6, y: 6, w: 164, h: 36, slant: 7 },
    icon: { size: 13, v: 8 },
    title: { v: 4, scale: 1 },
    name: { v: 13, scale: 2 },
  },
  boost: {
    plate: { x: 183, y: 6, w: 124, h: 34, slant: 7 },
    label: { v: 9, scale: 1 },
    value: { v: 3, scale: 2 },
    bar: { v: 21, w: 108, h: 9, lx: 11 },
    cursorY: 18,
  },
  status: { x: 210, y: 48, w: 104, h: 16, gap: 2, iconSize: 12, slide: 22 },
  boss: {
    plate: { x: 6, y: 6, w: 170, h: 30, slant: 6 },
    name: { v: 3, scale: 1 },
    hp: { v: 3, scale: 1 },
    hpBar: { v: 12, h: 8, w: 156, lx: 4 },
    atbBar: { v: 22, h: 4, w: 156, lx: 4 },
  },
  stats: { x: 6, y: 174, w: 150, h: 60, titleV: 4, rowV: 14, rowStep: 9, pad: 4 },
  message: { x: 40, w: 240, h: 24, hHint: 32, bottom: 234, line1: 3, line2: 12, hintV: 22, maxChars: 38, pad: 4 },
  hint: { y: 201, scale: 1, right: 314 },
  damage: { scale: 3, scalePop: 4, pop: 0.25, life: 2.5, fadeStart: 2.0 },
  title: {
    card: { x: 24, y: 72, w: 272, h: 114 },
    sun: { cx: 160, cy: 80, r: 22 },
    evt: { y: 112, scale: 1 },
    name: { y: 124, scale: 3 },
    sub: { y: 152, scale: 1 },
    press: { y: 168, scale: 1 },
    blink: 0.55,
  },
};

const STAT_ROWS = [
  ['vel', 'VEL'],
  ['def', 'DEF'],
  ['spr', 'SPR'],
  ['infl', 'INFL'],
  ['coste', 'COSTE'],
];

const STATUS_ICON = {
  slow: { color: PALETTE.cyan, dim: PALETTE.cyanLo },
  def: { color: PALETTE.red, dim: PALETTE.redLo },
  spr: { color: PALETTE.purple, dim: PALETTE.purpleLo },
  inf: { color: PALETTE.orange, dim: PALETTE.orangeLo },
};

// ---------------------------------------------------------------------------
// Utilidades de dibujo.
// ---------------------------------------------------------------------------

/** Relleno tramado de un rectángulo (opacidad sin canal alfa). */
function fillDithered(ctx, x, y, w, h, color, density) {
  if (density <= 0 || w <= 0 || h <= 0) return;
  ctx.fillStyle = color;
  if (density >= 1) {
    ctx.fillRect(x, y, w, h);
    return;
  }
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (bayer4(x + i, y + j) < density * 16) ctx.fillRect(x + i, y + j, 1, 1);
    }
  }
}

/** Desplazamiento horizontal de la fila v de un panel inclinado. */
function offAt(slant, v, h) {
  if (!slant) return 0;
  return Math.max(0, slant - Math.round((slant * v) / h));
}

/** Rectángulo sin escorzar. */
function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Panel JRPG: degradado tramado, borde blanco de 1 px y línea interior oscura. */
function drawPanel(ctx, pat, plate, opacity) {
  const op = opacity === undefined ? 1 : Math.max(0, Math.min(1, opacity));
  if (op <= 0) return;
  const { x, y, w, h, slant } = plate;
  const solid = op >= 0.999;
  for (let v = 0; v < h; v++) {
    const off = offAt(slant, v, h);
    const lx = x + off;
    const rx = x + w + off;
    const grad = h > 1 ? 1 - v / (h - 1) : 1;
    ctx.fillStyle = pat.gradient(PALETTE.panelHi, PALETTE.panelLo, grad * 16 * op);
    ctx.fillRect(lx, y + v, rx - lx, 1);

    // borde blanco: columnas inclinadas + filas superior e inferior
    if (solid) {
      ctx.fillStyle = PALETTE.edge;
      ctx.fillRect(lx, y + v, 1, 1);
      ctx.fillRect(rx - 1, y + v, 1, 1);
      if (v === 0 || v === h - 1) ctx.fillRect(lx, y + v, rx - lx, 1);
    } else {
      fillDithered(ctx, lx, y + v, 1, 1, PALETTE.edge, op);
      fillDithered(ctx, rx - 1, y + v, 1, 1, PALETTE.edge, op);
      if (v === 0 || v === h - 1) fillDithered(ctx, lx, y + v, rx - lx, 1, PALETTE.edge, op);
    }

    // línea interior oscura
    if (solid) {
      ctx.fillStyle = PALETTE.inner;
      ctx.fillRect(lx + 1, y + v, 1, 1);
      ctx.fillRect(rx - 2, y + v, 1, 1);
      if (v === 1 || v === h - 2) ctx.fillRect(lx + 1, y + v, rx - lx - 2, 1);
    } else {
      fillDithered(ctx, lx + 1, y + v, 1, 1, PALETTE.inner, op);
      fillDithered(ctx, rx - 2, y + v, 1, 1, PALETTE.inner, op);
      if (v === 1 || v === h - 2) fillDithered(ctx, lx + 1, y + v, rx - lx - 2, 1, PALETTE.inner, op);
    }
  }
}

/** Escribe una línea de texto (mayúsculas) con sesgo itálico. */
function drawTextRuns(ctx, text, x, y, scale, slant, color, density) {
  const s = String(text === undefined || text === null ? '' : text).toUpperCase();
  let pen = x;
  for (let i = 0; i < s.length; i++) {
    const runs = GLYPH_RUNS[s[i]];
    if (runs) {
      for (let k = 0; k < runs.length; k++) {
        const r = runs[k][0];
        const c = runs[k][1];
        const n = runs[k][2];
        const off = slant - Math.round((slant * r) / (FONT_H - 1));
        fillDithered(ctx, pen + c * scale + off, y + r * scale, n * scale, scale, color, density);
      }
    }
    pen += FONT_ADV * scale;
  }
}

/** Texto con sombra de 1 px (el volumen clásico del HUD). */
function drawText(ctx, text, x, y, scale, opts) {
  const o = opts || {};
  const color = o.color || PALETTE.text;
  const shadow = o.shadow === undefined ? PALETTE.shadow : o.shadow;
  const density = o.density === undefined ? 1 : o.density;
  const slant = o.slant === undefined ? slantOf(scale) : o.slant;
  if (shadow) drawTextRuns(ctx, text, x + 1, y + 1, scale, slant, shadow, density);
  drawTextRuns(ctx, text, x, y, scale, slant, color, density);
}

/** Texto grande con contorno oscuro de 1 px. */
function drawTextOutlined(ctx, text, x, y, scale, opts) {
  const o = opts || {};
  const fill = o.color || PALETTE.damage;
  const outline = o.outline || PALETTE.damageLo;
  const density = o.density === undefined ? 1 : o.density;
  const slant = o.slant === undefined ? slantOf(scale) : o.slant;
  const d = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
    [-1, -1], [1, -1], [-1, 1], [1, 1],
  ];
  for (let i = 0; i < d.length; i++) {
    drawTextRuns(ctx, text, x + d[i][0], y + d[i][1], scale, slant, outline, density);
  }
  drawTextRuns(ctx, text, x, y, scale, slant, fill, density);
}

// ---------------------------------------------------------------------------
// Íconos dibujados por código.
// ---------------------------------------------------------------------------

/** Sol de Mayo: disco con rayos (opcionalmente con cara). */
function drawSun(ctx, cx, cy, r, opts) {
  const o = opts || {};
  const rayColor = o.color || PALETTE.gold;
  const rimColor = o.rim || PALETTE.goldLo;
  const rays = o.rays === undefined ? 12 : o.rays;
  const raySize = Math.max(1, Math.round(r / 8));
  const rayR = r + 2 + raySize;

  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 - Math.PI / 2;
    const rx = Math.round(cx + Math.cos(a) * rayR);
    const ry = Math.round(cy + Math.sin(a) * rayR);
    rect(ctx, rx - (raySize >> 1), ry - (raySize >> 1), raySize, raySize, rayColor);
  }

  // disco: filled por filas (sin antialiasing)
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
    if (half <= 0) continue;
    rect(ctx, cx - half, cy + dy, half * 2 + 1, 1, rayColor);
  }
  // borde oscuro del disco
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
    if (half <= 0) continue;
    rect(ctx, cx - half, cy + dy, 1, 1, rimColor);
    rect(ctx, cx + half, cy + dy, 1, 1, rimColor);
    if (dy === -r || dy === r) rect(ctx, cx - half, cy + dy, half * 2 + 1, 1, rimColor);
  }

  if (o.face) {
    const ink = rimColor;
    rect(ctx, cx - 5, cy - 4, 2, 2, ink);
    rect(ctx, cx + 3, cy - 4, 2, 2, ink);
    rect(ctx, cx - 6, cy + 3, 1, 1, ink);
    rect(ctx, cx + 6, cy + 3, 1, 1, ink);
    rect(ctx, cx - 5, cy + 4, 1, 1, ink);
    rect(ctx, cx + 5, cy + 4, 1, 1, ink);
    rect(ctx, cx - 4, cy + 5, 1, 1, ink);
    rect(ctx, cx + 4, cy + 5, 1, 1, ink);
    rect(ctx, cx - 3, cy + 5, 2, 1, ink);
    rect(ctx, cx + 2, cy + 5, 2, 1, ink);
    rect(ctx, cx - 2, cy + 6, 5, 1, ink);
  }
}

/** Reloj de arena: vaso vacío arriba, arena abajo, marco oscuro. */
const HOURGLASS_ICON = [
  '############',
  '#..........#',
  '#.########.#',
  '#..######..#',
  '#...####...#',
  '#....##....#',
  '#....##....#',
  '#...####...#',
  '#..######..#',
  '#.########.#',
  '#..........#',
  '############',
];

function drawHourglass(ctx, x, y, color, dim) {
  blitIcon(ctx, HOURGLASS_ICON, x, y, color, dim, (row, line) => {
    // mitad superior (vidrio) en tono apagado, mitad inferior (arena) en vivo
    const top = row <= 5;
    return top ? dim : color;
  });
}

/** Flecha roja hacia abajo. */
const ARROW_ICON = [
  '....####....',
  '....####....',
  '....####....',
  '....####....',
  '....####....',
  '.##########.',
  '..########..',
  '...######...',
  '....####....',
  '.....##.....',
  '............',
  '............',
];

function drawDownArrow(ctx, x, y, color, dim) {
  blitIcon(ctx, ARROW_ICON, x, y, color, dim, (row, line) => {
    // el borde izquierdo del vástago va en tono apagado
    return row < 5 && line[4] === '#' ? dim : color;
  });
}

/** Espiral (SPIRIT DOWN): bitmap 12x11 dibujado a mano. */
const SPIRAL_ICON = [
  '.##########.',
  '.#........#.',
  '.#.#########.',
  '.#.#......#..',
  '.#.#.####.#..',
  '.#.#.#..#.#..',
  '.#.#.##.#.#..',
  '.#.#....#.#..',
  '.#.######.#..',
  '.#........#.',
  '.##########.',
];

function drawSpiral(ctx, x, y, color) {
  blitIcon(ctx, SPIRAL_ICON, x, y, color, null, null);
}

/** Signo de porcentaje (INFLACIÓN): bitmap 12x12 dibujado a mano. */
const PERCENT_ICON = [
  '###.........',
  '###.........',
  '###.........',
  '........#...',
  '.......#....',
  '......#.....',
  '.....#......',
  '....#.......',
  '...#........',
  '.........###',
  '.........###',
  '.........###',
];

function drawPercentIcon(ctx, x, y, color) {
  blitIcon(ctx, PERCENT_ICON, x, y, color, null, null);
}

/**
 * Pega un bitmap de icono. `pick(row, line)` decide el color de cada píxel;
 * si se omite, se usa el color principal.
 */
function blitIcon(ctx, bitmap, x, y, color, dim, pick) {
  for (let r = 0; r < bitmap.length; r++) {
    const line = bitmap[r];
    for (let c = 0; c < line.length; c++) {
      if (line[c] !== '#') continue;
      const col = pick ? pick(r, line) : color;
      ctx.fillStyle = col;
      ctx.fillRect(x + c, y + r, 1, 1);
    }
  }
}

/** Icono de un estado alterado (caja de 12x12 dentro de la placa). */
function drawStatusIcon(ctx, id, x, y, color, dim) {
  if (id === 'slow') drawHourglass(ctx, x, y, color, dim);
  else if (id === 'def') drawDownArrow(ctx, x, y, color, dim);
  else if (id === 'spr') drawSpiral(ctx, x, y, color);
  else drawPercentIcon(ctx, x, y, color);
}

// ---------------------------------------------------------------------------
// Recolección de textos (para la verificación de anchos de la prueba).
// ---------------------------------------------------------------------------
let collecting = false;
let usageBuf = [];

function recordUsage(where, text, scale, box) {
  if (!collecting) return;
  usageBuf.push({ where, text: String(text).toUpperCase(), scale, box });
}

// ---------------------------------------------------------------------------
// Elementos del HUD.
// ---------------------------------------------------------------------------

function drawGuardianForce(ctx, pat, gf) {
  const L = LAYOUT.gf;
  const plate = L.plate;
  const op = gf.visible > 0 ? Math.min(1, gf.visible) : 0;
  drawPanel(ctx, pat, plate, op);
  if (op <= 0) return;

  const iconSize = L.icon.size;
  const iconX = plate.x + offAt(plate.slant, L.icon.v, plate.h) + 4;
  const iconY = plate.y + L.icon.v;
  // el radio incluye los rayos: el sol completo ocupa 13x13
  drawSun(ctx, iconX + (iconSize >> 1), iconY + (iconSize >> 1), 3, {
    color: PALETTE.gold,
    rim: PALETTE.goldLo,
    rays: 8,
  });

  // title (escala 1) junto al ícono
  const title = gf.title || '';
  const tScale = L.title.scale;
  const tRows = FONT_H * tScale;
  const tV = L.title.v;
  const tX = iconX + iconSize + 2;
  const tRight = plate.x + plate.w + offAt(plate.slant, tV, plate.h) - 4;
  drawText(ctx, title, tX, plate.y + tV, tScale, { color: PALETTE.textDim, shadow: PALETTE.shadow });
  recordUsage('gf.title', title, tScale, {
    x: tX, y: plate.y + tV, w: Math.max(0, tRight - tX), h: tRows,
  });

  // name (escala 2)
  const name = gf.name || '';
  const nScale = L.name.scale;
  const nV = L.name.v;
  const nX = iconX + iconSize + 2;
  const nRight = plate.x + plate.w + offAt(plate.slant, nV, plate.h) - 4;
  drawText(ctx, name, nX, plate.y + nV, nScale, { color: PALETTE.text, shadow: PALETTE.shadow });
  recordUsage('gf.name', name, nScale, {
    x: nX, y: plate.y + nV, w: Math.max(0, nRight - nX), h: FONT_H * nScale,
  });
}

function drawBossPlate(ctx, pat, boss) {
  const L = LAYOUT.boss;
  const plate = L.plate;
  const op = boss.visible > 0 ? Math.min(1, boss.visible) : 0;
  drawPanel(ctx, pat, plate, op);
  if (op <= 0) return;

  const name = boss.name || '';
  const hpText = `${Math.max(0, Math.round(boss.hp || 0))}/${Math.max(1, Math.round(boss.maxHp || 1))}`;

  // HP a la derecha (alineado por el borde superior, que es el más desplazado)
  const hpScale = L.hp.scale;
  const hpV = L.hp.v;
  const hpRight = plate.x + plate.w + offAt(plate.slant, hpV, plate.h) - 4;
  const hpX = hpRight - (hpText.length * FONT_ADV - 1) * hpScale - slantOf(hpScale);
  drawText(ctx, hpText, hpX, plate.y + hpV, hpScale, { color: PALETTE.hp, shadow: PALETTE.shadow });
  recordUsage('boss.hp', hpText, hpScale, {
    x: hpX, y: plate.y + hpV, w: hpRight - hpX, h: FONT_H * hpScale,
  });

  // nombre a la izquierda
  const nameScale = L.name.scale;
  const nameV = L.name.v;
  const nameX = plate.x + offAt(plate.slant, nameV + FONT_H * nameScale - 1, plate.h) + 4;
  drawText(ctx, name, nameX, plate.y + nameV, nameScale, { color: PALETTE.text, shadow: PALETTE.shadow });
  recordUsage('boss.name', name, nameScale, {
    x: nameX, y: plate.y + nameV, w: Math.max(0, hpX - nameX - 4), h: FONT_H * nameScale,
  });

  // barra de vida
  const hb = L.hpBar;
  const hpRatio = Math.max(0, Math.min(1, (boss.hp || 0) / Math.max(1, boss.maxHp || 1)));
  const fillColor = hpRatio > 0.5 ? PALETTE.green : hpRatio > 0.25 ? PALETTE.orange : PALETTE.hp;
  drawBar(ctx, plate, hb.v, hb.w, hb.h, {
    lx: hb.lx,
    fill: hpRatio,
    fillColor,
    backColor: PALETTE.hpLo,
    edgeColor: PALETTE.edge,
  });

  // barra de acción (ATB)
  const ab = L.atbBar;
  const atbRatio = Math.max(0, Math.min(1, boss.atb || 0));
  drawBar(ctx, plate, ab.v, ab.w, ab.h, {
    lx: ab.lx,
    fill: atbRatio,
    fillColor: PALETTE.blue,
    backColor: PALETTE.blueLo,
    edgeColor: PALETTE.edge,
  });
}

/** Barra inclinada dentro de un panel. */
function drawBar(ctx, plate, v, w, h, opts) {
  const o = opts || {};
  for (let j = 0; j < h; j++) {
    const row = v + j;
    const off = offAt(plate.slant, row, plate.h);
    const lx = plate.x + o.lx + off;
    const width = w;
    // fondo
    rect(ctx, lx, plate.y + row, width, 1, o.backColor);
    // relleno
    const fw = Math.round(width * (o.fill || 0));
    if (fw > 0) rect(ctx, lx, plate.y + row, Math.min(fw, width), 1, o.fillColor);
    // marco
    if (j === 0 || j === h - 1) rect(ctx, lx, plate.y + row, width, 1, o.edgeColor);
    rect(ctx, lx, plate.y + row, 1, 1, o.edgeColor);
    rect(ctx, lx + width - 1, plate.y + row, 1, 1, o.edgeColor);
  }
}

function drawBoost(ctx, pat, boost, t) {
  const L = LAYOUT.boost;
  const plate = L.plate;
  drawPanel(ctx, pat, plate, 1);

  const locked = !!boost.locked;
  const blocked = !!boost.blocked;

  // "BOOST" (escala 1), a la izquierda
  const label = 'BOOST';
  const lScale = L.label.scale;
  const lV = L.label.v;
  const lX = plate.x + offAt(plate.slant, lV + FONT_H * lScale - 1, plate.h) + 4;
  drawText(ctx, label, lX, plate.y + lV, lScale, {
    color: locked ? PALETTE.textDim : PALETTE.text,
    shadow: PALETTE.shadow,
  });
  recordUsage('boost.label', label, lScale, {
    x: lX, y: plate.y + lV, w: 60, h: FONT_H * lScale,
  });

  // porcentaje (escala 2), a la derecha
  const valueText = `${Math.round(boost.value === undefined ? 0 : boost.value)}%`;
  const vScale = L.value.scale;
  const vV = L.value.v;
  const vRight = plate.x + plate.w + offAt(plate.slant, vV, plate.h) - 5;
  const vX = vRight - (valueText.length * FONT_ADV - 1) * vScale - slantOf(vScale);
  drawText(ctx, valueText, vX, plate.y + vV, vScale, {
    color: locked ? PALETTE.textDim : PALETTE.text,
    shadow: PALETTE.shadow,
  });
  recordUsage('boost.value', valueText, vScale, {
    x: vX, y: plate.y + vV, w: vRight - vX, h: FONT_H * vScale,
  });

  // barra de boost: 75% .. 250%
  const bar = L.bar;
  const barX = plate.x + 11;
  const inner = bar.w - 2;
  const cursor = Math.max(0, Math.min(1, boost.cursor === undefined ? 0 : boost.cursor));
  const fillW = Math.round(inner * cursor);
  const edgeColor = blocked && Math.floor(t * 8) % 2 === 0 ? PALETTE.red : PALETTE.edge;
  const fillColor = locked ? PALETTE.greenLo : PALETTE.green;

  for (let j = 0; j < bar.h; j++) {
    const row = bar.v + j;
    const off = offAt(plate.slant, row, plate.h);
    const lx = barX + off;
    const y = plate.y + row;
    rect(ctx, lx, y, bar.w, 1, locked ? PALETTE.inner : PALETTE.greenLo);
    if (fillW > 0) rect(ctx, lx + 1, y, Math.min(fillW, bar.w - 2), 1, fillColor);
    if (j === 0 || j === bar.h - 1) rect(ctx, lx, y, bar.w, 1, edgeColor);
    rect(ctx, lx, y, 1, 1, edgeColor);
    rect(ctx, lx + bar.w - 1, y, 1, 1, edgeColor);
  }

  // marcas: 100% (destacada) y pasos de 25%
  const mark = (pct, tall, color) => {
    const rel = (pct - 75) / 175;
    if (rel < 0 || rel > 1) return;
    const mx = barX + 1 + Math.round(rel * (bar.w - 2));
    for (let j = tall ? 0 : 2; j < bar.h - (tall ? 0 : 1); j++) {
      const row = bar.v + j;
      const off = offAt(plate.slant, row, plate.h);
      rect(ctx, mx + off, plate.y + row, 1, 1, color);
    }
  };
  mark(100, true, PALETTE.white);
  for (let pct = 125; pct <= 250; pct += 25) mark(pct, false, PALETTE.textDim);

  // cursor triangular: sigue el extremo del relleno, con la inclinación de la barra
  for (let i = 0; i < 4; i++) {
    const half = 2 - i;
    const row = L.cursorY + i;
    const off = offAt(plate.slant, row, plate.h);
    const cx = barX + off + 1 + fillW;
    rect(ctx, cx - half, plate.y + row, half * 2 + 1, 1, locked ? PALETTE.textDim : PALETTE.white);
  }

  // bloqueo: X roja sobre el cursor (dentro de la barra)
  if (blocked) {
    const mid = bar.v + Math.floor(bar.h / 2);
    for (let i = 0; i < 7; i++) {
      const row = mid - 3 + i;
      const off = offAt(plate.slant, row, plate.h);
      const cx = barX + off + 1 + fillW;
      rect(ctx, cx - 3 + i, plate.y + row, 1, 1, PALETTE.red);
      rect(ctx, cx + 3 - i, plate.y + row, 1, 1, PALETTE.red);
    }
  }
}

function drawStatuses(ctx, pat, statuses, t) {
  const L = LAYOUT.status;
  if (!statuses || !statuses.length) return;
  for (let i = 0; i < statuses.length; i++) {
    const st = statuses[i];
    const age = t - (st.t0 === undefined ? t : st.t0);
    if (age < 0) continue;
    const slide = age < 0.3 ? Math.round((1 - age / 0.3) * L.slide) : 0;
    const plate = {
      x: L.x + slide, y: L.y + i * (L.h + L.gap), w: L.w, h: L.h, slant: 0,
    };
    drawPanel(ctx, pat, plate, 1);

    const icon = STATUS_ICON[st.id] || { color: PALETTE.text, dim: PALETTE.textDim };
    const iconX = plate.x + 4;
    const iconY = plate.y + 2;
    drawStatusIcon(ctx, st.id, iconX, iconY, icon.color, icon.dim);

    const label = st.label || '';
    const scale = 1;
    const labelX = iconX + L.iconSize + 2;
    const labelY = plate.y + Math.floor((L.h - FONT_H * scale) / 2);
    drawText(ctx, label, labelX, labelY, scale, { color: PALETTE.text, shadow: PALETTE.shadow });
    recordUsage(`status.${st.id}`, label, scale, {
      x: labelX, y: labelY, w: plate.x + plate.w - 4 - labelX, h: FONT_H * scale,
    });
  }
}

function drawStatsPanel(ctx, pat, stats) {
  const L = LAYOUT.stats;
  const plate = { x: L.x, y: L.y, w: L.w, h: L.h, slant: 0 };
  drawPanel(ctx, pat, plate, 1);

  drawText(ctx, 'STATS', plate.x + L.pad, plate.y + L.titleV, 1, {
    color: PALETTE.gold,
    shadow: PALETTE.shadow,
  });
  recordUsage('stats.title', 'STATS', 1, {
    x: plate.x + L.pad, y: plate.y + L.titleV, w: L.w - L.pad * 2, h: FONT_H,
  });
  rect(ctx, plate.x + L.pad, plate.y + L.titleV + 8, L.w - L.pad * 2, 1, PALETTE.inner);

  for (let i = 0; i < STAT_ROWS.length; i++) {
    const key = STAT_ROWS[i][0];
    const label = STAT_ROWS[i][1];
    const raw = Number(stats[key]);
    const value = Number.isFinite(raw) ? raw : 0;
    let valueText;
    if (key === 'vel') valueText = `${Math.round(value)}%`;
    else if (key === 'infl') valueText = `${value >= 0 ? '+' : ''}${Math.round(value)}%`;
    else valueText = `${Math.round(value)}`;

    const rowY = plate.y + L.rowV + i * L.rowStep;
    drawText(ctx, label, plate.x + L.pad, rowY, 1, { color: PALETTE.textDim, shadow: PALETTE.shadow });
    recordUsage(`stats.${key}.label`, label, 1, {
      x: plate.x + L.pad, y: rowY, w: L.w - L.pad * 2, h: FONT_H,
    });

    const vRight = plate.x + L.w - L.pad;
    const vX = vRight - (valueText.length * FONT_ADV - 1) - slantOf(1);
    drawText(ctx, valueText, vX, rowY, 1, { color: PALETTE.text, shadow: PALETTE.shadow });
    recordUsage(`stats.${key}.value`, valueText, 1, {
      x: vX, y: rowY, w: vRight - vX, h: FONT_H,
    });
  }
}

function drawDamage(ctx, dmg, t) {
  const L = LAYOUT.damage;
  const age = t - (dmg.t0 === undefined ? t : dmg.t0);
  if (age < 0 || age > L.life) return;
  const pop = age < L.pop ? Math.sin((age / L.pop) * Math.PI) : 0;
  const scale = L.scale + (pop > 0.5 ? L.scalePop - L.scale : 0);
  let density = 1;
  if (age > L.fadeStart) density = Math.max(0, 1 - (age - L.fadeStart) / (L.life - L.fadeStart));

  const text = `${Math.round(dmg.value === undefined ? 0 : dmg.value)}`;
  const advance = (text.length * FONT_ADV - 1) * scale;
  const x = Math.round((dmg.x || 0) - (advance + slantOf(scale)) / 2);
  const y = Math.round((dmg.y || 0) - (FONT_H * scale) / 2);
  drawTextOutlined(ctx, text, x, y, scale, { color: PALETTE.damage, outline: PALETTE.damageLo, density });
  recordUsage('damage.value', text, scale, {
    x, y, w: advance + slantOf(scale), h: FONT_H * scale,
  });
}

/** Parte un texto en líneas de hasta maxChars caracteres. */
export function wrapText(text, maxChars) {
  const words = String(text || '').toUpperCase().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!line.length) {
      line = w.length > maxChars ? w.slice(0, maxChars) : w;
      if (w.length > maxChars) {
        lines.push(line);
        line = w.slice(maxChars);
      }
      continue;
    }
    if (line.length + 1 + w.length <= maxChars) {
      line += ' ' + w;
    } else {
      lines.push(line);
      line = w.length > maxChars ? w.slice(0, maxChars) : w;
      if (w.length > maxChars) {
        lines.push(line);
        line = w.slice(maxChars);
      }
    }
  }
  if (line.length) lines.push(line);
  return lines.slice(0, 2);
}

/** Geometría de la caja de mensaje (se corre si está el panel de estadísticas). */
function messageBoxRect(hasHint, statsVisible) {
  const M = LAYOUT.message;
  const h = hasHint ? M.hHint : M.h;
  const bottom = statsVisible ? LAYOUT.stats.y - 4 : M.bottom;
  return { x: M.x, y: bottom - h, w: M.w, h, slant: 0 };
}

function drawMessage(ctx, pat, message, t, statsVisible, hasHint) {
  const L = LAYOUT.message;
  const age = t - (message.t0 === undefined ? t : message.t0);
  if (age < 0) return;
  if (message.duration !== undefined && age > message.duration) return;

  const lines = wrapText(message.text || '', L.maxChars);
  const plate = messageBoxRect(hasHint, statsVisible);

  // deslizamiento de entrada
  const slide = age < 0.2 ? Math.round((1 - age / 0.2) * 6) : 0;
  plate.y += slide;

  drawPanel(ctx, pat, plate, 1);
  for (let i = 0; i < lines.length; i++) {
    const ly = plate.y + (i === 0 ? L.line1 : L.line2);
    drawText(ctx, lines[i], plate.x + L.pad, ly, 1, { color: PALETTE.text, shadow: PALETTE.shadow });
    recordUsage(`message.line${i}`, lines[i], 1, {
      x: plate.x + L.pad, y: ly, w: L.w - L.pad * 2, h: FONT_H,
    });
  }
}

function drawHint(ctx, hint, messageVisible, statsVisible, hasHint) {
  const L = LAYOUT.hint;
  const M = LAYOUT.message;
  const text = String(hint || '');
  if (!text.length) return;
  const scale = L.scale;
  const right = L.right;
  const x = right - (text.length * FONT_ADV - 1) * scale - slantOf(scale);
  // dentro de la caja de mensaje si está visible; si no, justo encima de ella
  // (o del panel de estadísticas, si está presente).
  const y = messageVisible
    ? messageBoxRect(hasHint, statsVisible).y + M.hintV
    : (statsVisible ? LAYOUT.stats.y - 9 : L.y);
  drawText(ctx, text, x, y, scale, { color: PALETTE.textDim, shadow: PALETTE.shadow });
  recordUsage('hint', text, scale, { x, y, w: right - x, h: FONT_H * scale });
}

function drawTitleCard(ctx, pat, t) {
  const L = LAYOUT.title;
  const plate = { x: L.card.x, y: L.card.y, w: L.card.w, h: L.card.h, slant: 0 };
  drawPanel(ctx, pat, plate, 1);

  drawSun(ctx, L.sun.cx, L.sun.cy, L.sun.r, {
    color: PALETTE.gold,
    rim: PALETTE.goldLo,
    rays: 12,
    face: true,
  });

  const center = (text, y, scale, where, color) => {
    const w = (String(text).length * FONT_ADV - 1) * scale;
    const x = Math.round(160 - (w + slantOf(scale)) / 2);
    drawText(ctx, text, x, y, scale, { color, shadow: PALETTE.shadow });
    recordUsage(where, text, scale, {
      x, y, w: L.card.w - 8, h: FONT_H * scale,
    });
    return x;
  };

  center('EVT', L.evt.y, L.evt.scale, 'title.evt', PALETTE.text);
  center('BELGRANODON', L.name.y, L.name.scale, 'title.name', PALETTE.gold);
  center('AURORA CELESTIAL', L.sub.y, L.sub.scale, 'title.sub', PALETTE.text);

  if (Math.floor(t / L.blink) % 2 === 0) {
    center('PRESIONÁ INICIAR', L.press.y, L.press.scale, 'title.press', PALETTE.white);
  }
}

// ---------------------------------------------------------------------------
// Render general.
// ---------------------------------------------------------------------------
function render(ctx, pat, state, collect) {
  ctx.clearRect(0, 0, INTERNAL_W, INTERNAL_H);
  collecting = !!collect;
  if (collect) usageBuf = [];

  const s = state || {};
  const t = typeof s.t === 'number' ? s.t : 0;
  const mode = s.mode || 'battle';

  if (mode === 'title') {
    drawTitleCard(ctx, pat, t);
  } else {
    const statsVisible = mode === 'post' && !!(s.boss && s.boss.stats);
    const hasHint = !!s.hint;
    if (s.gf && s.gf.visible) drawGuardianForce(ctx, pat, s.gf);
    if (s.boss && s.boss.visible && (mode === 'battle' || mode === 'post')) {
      drawBossPlate(ctx, pat, s.boss);
    }
    if (s.boost && s.boost.visible) drawBoost(ctx, pat, s.boost, t);
    if (s.boss && s.boss.statuses) drawStatuses(ctx, pat, s.boss.statuses, t);
    if (statsVisible) drawStatsPanel(ctx, pat, s.boss.stats);
    if (s.damage) drawDamage(ctx, s.damage, t);

    const msgAge = s.message ? t - (s.message.t0 === undefined ? t : s.message.t0) : -1;
    const messageVisible = !!s.message && msgAge >= 0
      && (s.message.duration === undefined || msgAge <= s.message.duration);
    if (s.message) drawMessage(ctx, pat, s.message, t, statsVisible, hasHint);
    if (s.hint) drawHint(ctx, s.hint, messageVisible, statsVisible, hasHint);
  }

  // overlays de pantalla: flash blanco y fade negro, ambos tramados
  const flash = Math.max(0, Math.min(1, s.flash || 0));
  if (flash > 0) {
    ctx.fillStyle = pat.mask(PALETTE.white, flash * 16);
    ctx.fillRect(0, 0, INTERNAL_W, INTERNAL_H);
  }
  const fade = Math.max(0, Math.min(1, s.fade || 0));
  if (fade > 0) {
    ctx.fillStyle = pat.mask(PALETTE.void, fade * 16);
    ctx.fillRect(0, 0, INTERNAL_W, INTERNAL_H);
  }

  const result = collecting ? usageBuf.slice() : null;
  collecting = false;
  return result;
}

// ---------------------------------------------------------------------------
// API pública.
// ---------------------------------------------------------------------------

/**
 * Crea el HUD sobre un canvas 2D de 320x240.
 * @param {HTMLCanvasElement} canvas
 * @returns {{draw: (state: object) => void, textWidth: (text: string, scale?: number) => number}}
 */
export function createHud(canvas) {
  if (!canvas) throw new Error('createHud necesita un canvas 2D');
  canvas.width = INTERNAL_W;
  canvas.height = INTERNAL_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no se pudo obtener el contexto 2D del canvas');
  const pat = makePatternCache(ctx);

  return {
    /** Limpia el canvas y dibuja el estado completo. */
    draw(state) {
      render(ctx, pat, state, false);
    },
    /** Ancho en píxeles del texto (mayúsculas, con el voladizo del sesgo). */
    textWidth(text, scale) {
      return measureText(text, scale === undefined ? 1 : scale);
    },
  };
}

let offCtx = null;
let offPat = null;

/**
 * Lista de textos usados por un estado, con su contenedor, para verificar que
 * cada texto entra en su caja. Usa un canvas fuera de pantalla.
 */
export function textUsages(state) {
  if (!offCtx) {
    const c = document.createElement('canvas');
    c.width = INTERNAL_W;
    c.height = INTERNAL_H;
    offCtx = c.getContext('2d');
    offPat = makePatternCache(offCtx);
  }
  return render(offCtx, offPat, state, true) || [];
}
