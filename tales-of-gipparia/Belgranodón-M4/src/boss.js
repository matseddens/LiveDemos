// ============================================================
// EVT — Belgranodon: Aurora Celestial
// Sprite pixel art de la boss "The Iron Lady": Margaret Thatcher
// caricaturizada como antagonista de JRPG de fines de los 90.
//
// Todo el arte se dibuja por código: un rasterizador propio que
// escribe píxel a píxel con coordenadas enteras. No hay arcos,
// ni curvas, ni antialiasing, ni degradados, ni imágenes externas.
// Cada píxel pertenece a la paleta cerrada de 21 colores.
// ============================================================
import * as THREE from 'three';
import { makeMaterial, canvasTexture } from './ps1.js';

export const BOSS_STATES = ['idle', 'guard', 'hit', 'recover'];
export const BOSS_SPRITE_W = 96;
export const BOSS_SPRITE_H = 128;

// Paleta cerrada. Índice 0 = transparente; 1..21 = colores visibles.
export const BOSS_PALETTE = [
  '#000000', //  0 transparente
  '#18213c', //  1 contorno azul marino (nunca negro puro)
  '#efd0b6', //  2 piel
  '#d3a888', //  3 piel sombra
  '#fbe6d4', //  4 piel luz
  '#a9a3b6', //  5 pelo (gris azulado abullonado)
  '#cdc6d6', //  6 pelo luz
  '#7b7690', //  7 pelo sombra
  '#2f4f8f', //  8 traje azul
  '#4a6cae', //  9 traje luz
  '#1d3459', // 10 traje sombra
  '#f1f3f7', // 11 blusa
  '#c4cbdb', // 12 blusa sombra
  '#f8f3e3', // 13 perla
  '#c9bfa6', // 14 perla sombra
  '#222a3c', // 15 cartera
  '#3b4459', // 16 cartera luz
  '#c8d4e6', // 17 plata (prendedor)
  '#8f4a4f', // 18 boca
  '#c06d6a', // 19 lengua
  '#d9b24b', // 20 oro (hebilla)
  '#566079', // 21 gris (párpado / sombra)
];

const P = {
  T: 0,
  OUT: 1,
  SKIN: 2, SKIN_SH: 3, SKIN_LT: 4,
  HAIR: 5, HAIR_LT: 6, HAIR_DK: 7,
  SUIT: 8, SUIT_LT: 9, SUIT_DK: 10,
  BLUSE: 11, BLUSE_SH: 12,
  PEARL: 13, PEARL_SH: 14,
  BAG: 15, BAG_LT: 16,
  SILVER: 17, MOUTH: 18, TONGUE: 19, GOLD: 20, GREY: 21,
};

// ---------------------------------------------------------------
// Rasterizador: buffers de índices de paleta (0 = transparente).
// ---------------------------------------------------------------
class Buf {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.d = new Uint8Array(w * h);
  }
  set(x, y, i, only) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const k = y * this.w + x;
    if (only && this.d[k] === 0) return;
    this.d[k] = i;
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.d[y * this.w + x];
  }
  rect(x, y, w, h, i, only) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) this.set(xx, yy, i, only);
    }
  }
  // Elipse rasterizada a mano: medio ancho por fila, sin curvas reales.
  ellipse(cx, cy, rx, ry, i, only) {
    if (rx <= 0 || ry <= 0) return;
    const y0 = Math.ceil(cy - ry), y1 = Math.floor(cy + ry);
    for (let y = y0; y <= y1; y++) {
      const t = (y - cy) / ry;
      const s = 1 - t * t;
      if (s < 0) continue;
      const hw = rx * Math.sqrt(s);
      const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
      for (let x = x0; x <= x1; x++) this.set(x, y, i, only);
    }
  }
  disc(cx, cy, r, i, only) { this.ellipse(cx, cy, r, r, i, only); }
  // Polígono por barrido de líneas (regla par-impar).
  poly(pts, i, only) {
    let minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
      const xs = [];
      for (let k = 0; k < pts.length; k++) {
        const a = pts[k], b = pts[(k + 1) % pts.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
          xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) this.set(x, y, i, only);
      }
    }
  }
  line(x0, y0, x1, y1, i, only) {
    x0 = Math.round(x0); y0 = Math.round(y0);
    x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, i, only);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
}

// Copia los píxeles no transparentes de src sobre dst (reemplazo).
function composite(dst, src) {
  for (let k = 0; k < src.d.length; k++) {
    if (src.d[k] !== 0) dst.d[k] = src.d[k];
  }
}

// Contorno de 1 px alrededor de la silueta (nunca sobre píxeles ya pintados).
function outline(buf) {
  const { w, h, d } = buf;
  const add = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[y * w + x] !== 0) continue;
      const near =
        (x > 0 && d[y * w + x - 1] !== 0) ||
        (x < w - 1 && d[y * w + x + 1] !== 0) ||
        (y > 0 && d[(y - 1) * w + x] !== 0) ||
        (y < h - 1 && d[(y + 1) * w + x] !== 0);
      if (near) add.push(y * w + x);
    }
  }
  for (const k of add) d[k] = P.OUT;
}

// Miembro: cápsula de píxeles entre dos puntos.
function limb(buf, x0, y0, x1, y1, r, i, only) {
  const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) + 1;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    buf.disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, i, only);
  }
}

// Perla con contorno oscuro: se lee sobre la blusa y sobre el traje.
function pearl(buf, x, y) {
  buf.disc(x, y, 2.0, P.OUT);
  buf.disc(x, y, 1.5, P.PEARL);
  buf.set(x + 1, y + 1, P.PEARL_SH);
}

// ---------------------------------------------------------------
// Geometría base de la caricatura (pose neutra).
// Cabeza grande (y 4..47 ≈ un tercio de la altura), cuerpo robusto,
// piernas cortas con pollera y zapatos bajos.
// ---------------------------------------------------------------
const FACE_POLY = [
  [35, 25], [37, 20], [43, 16], [51, 15], [58, 18], [62, 24], [63, 32],
  [60, 40], [55, 45], [49, 47], [42, 44], [38, 40], [35, 34], [34, 28],
];
const TORSO = [
  [27, 58], [30, 55], [36, 52], [42, 51], [48, 51], [54, 51], [60, 52],
  [66, 55], [69, 58], [66, 66], [64, 76], [32, 76], [30, 66],
];
const BLUSE_V = [[43, 52], [53, 52], [50, 58], [48, 62], [46, 58]];
const LAPEL_L = [[31, 56], [41, 51], [47, 64], [39, 68], [33, 63]];
const LAPEL_R = [[65, 56], [55, 51], [49, 64], [57, 68], [63, 63]];
const SKIRT = [[32, 70], [64, 70], [68, 92], [28, 92]];
// Silueta del casco abullonado: un arco continuo que enmarca la cara.
// Se recorre en sentido horario: exterior, bajada de la cortina derecha,
// interior derecho, línea del pelo (de derecha a izquierda) y cortina izquierda.
const HAIR_SIL = [
  [24, 28], [23, 19], [26, 11], [33, 5], [42, 1], [54, 1], [63, 4], [70, 10],
  [73, 19], [73, 29], [71, 39], [68, 46], [63, 48], [60, 43], [62, 24],
  [58, 18], [51, 15], [43, 16], [37, 20], [35, 25],
  [33, 40], [31, 46], [26, 48], [23, 43], [22, 35],
];
const NECKLACE = [
  [36, 54], [40, 56], [44, 57], [48, 58], [52, 57], [56, 56], [60, 54],
];

const BASE_POSE = {
  bodyDX: 0, bodyDY: 0,
  headDX: 0, headDY: 0,
  legDX: 0, legTopDY: 0, legBotDY: 0, legSpread: 0,
  hairFlatten: 0, hairSpread: 0,
  eye: 'open', mouth: 'thin',
  armL: [29, 56, 26, 78],
  armR: [67, 56, 69, 78],
  bagMode: 'hand', bagDX: 0, bagDY: 0,
};

// ---------------------------------------------------------------
// Poses por estado.
// ---------------------------------------------------------------
const POSES = {
  // Espera: respiración (torso 1 px), parpadeo, balanceo de la cartera.
  idle: [
    { eye: 'open', mouth: 'thin', bodyDY: 0, headDY: 0, bagDX: 0, bagDY: 0 },
    { eye: 'open', mouth: 'thin', bodyDY: -1, headDY: -1, bagDX: 1, bagDY: 0 },
    { eye: 'closed', mouth: 'thin', bodyDY: 0, headDY: 0, bagDX: 1, bagDY: 1 },
    { eye: 'half', mouth: 'thin', bodyDY: -1, headDY: -1, bagDX: 0, bagDY: 1 },
  ],
  // Preparación defensiva: se afirma, rodillas flexionadas, cartera
  // delante del pecho con las dos manos, pelo aplastado, temblor.
  guard: [
    {
      bodyDX: 0, bodyDY: 2, headDX: 0, headDY: 2,
      legTopDY: 2, legSpread: 2, hairFlatten: 0.8,
      eye: 'open', mouth: 'thin',
      armL: [31, 56, 40, 66], armR: [65, 56, 58, 66],
      bagMode: 'held', bagDY: 0,
    },
    {
      bodyDX: 1, bodyDY: 2, headDX: 1, headDY: 2,
      legTopDY: 2, legSpread: 2, hairFlatten: 0.9,
      eye: 'open', mouth: 'thin',
      armL: [31, 56, 40, 65], armR: [65, 56, 58, 65],
      bagMode: 'held', bagDY: -1,
    },
    {
      bodyDX: -1, bodyDY: 2, headDX: -1, headDY: 2,
      legTopDY: 2, legSpread: 2, hairFlatten: 0.8,
      eye: 'half', mouth: 'thin',
      armL: [31, 56, 40, 66], armR: [65, 56, 58, 66],
      bagMode: 'held', bagDY: 0,
    },
  ],
  // Recepción del impacto: despedida, torso inclinado, brazos abiertos,
  // pelo revuelto, boca abierta, ojos cerrados, cartera por el aire.
  hit: [
    {
      bodyDX: 3, bodyDY: -1, headDX: 4, headDY: -2,
      legDX: 2, legTopDY: -1, legSpread: 1, hairSpread: 2,
      eye: 'closed', mouth: 'open',
      armL: [29, 56, 14, 42], armR: [67, 56, 82, 40],
      bagMode: 'flying', bagDX: 16, bagDY: -12,
    },
    {
      bodyDX: 5, bodyDY: -7, headDX: 7, headDY: -9,
      legDX: 3, legTopDY: -9, legBotDY: -7, legSpread: 4, hairSpread: 3,
      eye: 'closed', mouth: 'open',
      armL: [29, 56, 10, 34], armR: [67, 56, 86, 32],
      bagMode: 'flying', bagDX: 16, bagDY: -18,
    },
    {
      bodyDX: 7, bodyDY: -1, headDX: 9, headDY: -2,
      legDX: 5, legTopDY: -3, legBotDY: -1, legSpread: 6, hairSpread: 2,
      eye: 'closed', mouth: 'open',
      armL: [29, 56, 14, 44], armR: [67, 56, 84, 42],
      bagMode: 'flying', bagDX: 20, bagDY: -10,
    },
    {
      bodyDX: 5, bodyDY: -4, headDX: 7, headDY: -5,
      legDX: 4, legTopDY: -6, legBotDY: -4, legSpread: 4, hairSpread: 3,
      eye: 'closed', mouth: 'open',
      armL: [29, 56, 18, 48], armR: [67, 56, 80, 46],
      bagMode: 'flying', bagDX: 18, bagDY: -6,
    },
  ],
  // Recuperación: mareada, se acomoda el pelo, se endereza.
  recover: [
    {
      bodyDX: 2, bodyDY: 1, headDX: 3, headDY: 2,
      legDX: 2, legTopDY: 1, legSpread: 1, hairSpread: 2,
      eye: 'dizzy', mouth: 'wavy',
      armL: [29, 56, 26, 78], armR: [67, 56, 70, 36],
      bagMode: 'ground', bagDX: 2, bagDY: 0,
    },
    {
      bodyDX: 1, bodyDY: 0, headDX: 1, headDY: 1,
      legDX: 1, legSpread: 0, hairSpread: 1,
      eye: 'half', mouth: 'thin',
      armL: [29, 56, 26, 78], armR: [67, 56, 70, 37],
      bagMode: 'ground', bagDX: 1, bagDY: 0,
    },
    {
      bodyDX: 0, bodyDY: 0, headDX: 0, headDY: 0,
      legDX: 0, legTopDY: 0, legBotDY: 0, legSpread: 0,
      eye: 'open', mouth: 'thin',
      armL: [29, 56, 26, 78], armR: [67, 56, 69, 78],
      bagMode: 'hand', bagDX: 0, bagDY: 0,
    },
  ],
};

const STATE_FPS = { idle: 6, guard: 8, hit: 10, recover: 8 };

function poseFor(state, frame) {
  const list = POSES[state] || POSES.idle;
  const f = list[Math.max(0, Math.min(list.length - 1, frame | 0))];
  return Object.assign({}, BASE_POSE, f);
}

// ---------------------------------------------------------------
// Partes del sprite.
// ---------------------------------------------------------------

// Pelo: casco abullonado continuo (cúpula + cortinas laterales),
// alto y voluminoso, peinado hacia atrás.
function drawHair(buf, p) {
  const dx = p.headDX, dy = p.headDY;
  const f = p.hairFlatten;      // 0 normal .. 1 aplastado (guardia)
  const s = p.hairSpread;       // volumen extra (pelo revuelto)
  // la guardia aplasta la cúpula; el impacto la ensancha y la desordena
  const sil = HAIR_SIL.map(([x, y]) => [
    x + dx + (x < 48 ? -f * 0.6 : f * 0.6) + (x < 48 ? -s * 0.3 : s * 0.3),
    y + dy + (y < 30 ? f * 3 : 0),
  ]);
  buf.poly(sil, P.HAIR_DK);
  // tono medio: cúpula y cortinas
  buf.ellipse(48 + dx, 16 + dy + f * 2, 23, 13, P.HAIR, true);
  buf.ellipse(27 + dx, 31 + dy + f, 5.5, 13, P.HAIR, true);
  buf.ellipse(69 + dx, 31 + dy + f, 5.5, 13, P.HAIR, true);
  // luz cenital
  buf.ellipse(40 + dx, 8 + dy + f * 3, 10, 4, P.HAIR_LT, true);
  buf.ellipse(62 + dx, 8 + dy + f * 3, 5, 3, P.HAIR_LT, true);
  // hebras peinadas hacia atrás
  buf.line(37 + dx, 19 + dy, 48 + dx, 4 + dy, P.HAIR_DK, true);
  buf.line(44 + dx, 16 + dy, 57 + dx, 3 + dy, P.HAIR_DK, true);
  buf.line(51 + dx, 15 + dy, 64 + dx, 5 + dy, P.HAIR_DK, true);
  buf.line(58 + dx, 17 + dy, 70 + dx, 10 + dy, P.HAIR_DK, true);
  // mechones sueltos cuando el pelo está revuelto
  if (s > 0) {
    buf.line(30 + dx, 8 + dy, 25 + dx, 2 + dy, P.HAIR, true);
    buf.line(66 + dx, 8 + dy, 71 + dx, 2 + dy, P.HAIR, true);
    buf.line(44 + dx, 3 + dy, 43 + dx, -2 + dy, P.HAIR, true);
  }
  // aros de perla
  pearl(buf, 32 + dx, 37 + dy);
  pearl(buf, 64 + dx, 37 + dy);
}

// Cara: máscara propia para no invadir el pelo.
function drawFace(buf, p) {
  const dx = p.headDX, dy = p.headDY;
  const poly = FACE_POLY.map(([x, y]) => [x + dx, y + dy]);
  buf.poly(poly, P.SKIN);
  // sombra que proyecta el pelo sobre la frente
  buf.ellipse(48 + dx, 20 + dy, 10, 2.5, P.SKIN_SH, true);
  // sombra: canto derecho de la cara y mentón
  buf.ellipse(60 + dx, 30 + dy, 2.5, 9, P.SKIN_SH, true);
  buf.ellipse(49 + dx, 45 + dy, 5, 2, P.SKIN_SH, true);
  // luz suave en el centro de la frente
  buf.ellipse(44 + dx, 23 + dy, 4, 3, P.SKIN_LT, true);
  // cejas arqueadas y finas
  buf.set(36 + dx, 27 + dy, P.HAIR_DK);
  buf.set(37 + dx, 26 + dy, P.HAIR_DK);
  buf.set(38 + dx, 25 + dy, P.HAIR_DK);
  buf.set(39 + dx, 25 + dy, P.HAIR_DK);
  buf.set(40 + dx, 25 + dy, P.HAIR_DK);
  buf.set(41 + dx, 26 + dy, P.HAIR_DK);
  buf.set(52 + dx, 26 + dy, P.HAIR_DK);
  buf.set(53 + dx, 25 + dy, P.HAIR_DK);
  buf.set(54 + dx, 25 + dy, P.HAIR_DK);
  buf.set(55 + dx, 25 + dy, P.HAIR_DK);
  buf.set(56 + dx, 26 + dy, P.HAIR_DK);
  buf.set(57 + dx, 27 + dy, P.HAIR_DK);
  // ojos (párpados pesados)
  drawEye(buf, 41 + dx, 30 + dy, p.eye);
  drawEye(buf, 54 + dx, 30 + dy, p.eye);
  // nariz aguileña: caballete sombreado y punta que se engancha a la derecha
  for (let y = 29; y <= 36; y++) buf.set(47 + dx, y + dy, P.SKIN_SH, true);
  buf.set(48 + dx, 37 + dy, P.SKIN_SH, true);
  buf.set(49 + dx, 38 + dy, P.SKIN_SH, true);
  buf.set(49 + dx, 39 + dy, P.SKIN_SH, true);
  buf.set(48 + dx, 40 + dy, P.SKIN_SH, true);
  buf.set(46 + dx, 39 + dy, P.SKIN_SH, true);
  // boca fina y dura
  drawMouth(buf, 48 + dx, 42 + dy, p.mouth);
}

function drawEye(buf, cx, cy, mode) {
  if (mode === 'closed') {
    buf.rect(cx - 2, cy, 5, 1, P.OUT);
    buf.set(cx - 3, cy - 1, P.OUT);
    buf.set(cx + 2, cy - 1, P.OUT);
  } else if (mode === 'half') {
    buf.rect(cx - 1, cy, 3, 1, P.BLUSE);
    buf.rect(cx - 2, cy - 1, 5, 1, P.OUT);
    buf.set(cx, cy, P.OUT);
  } else if (mode === 'dizzy') {
    // espiral de mareo
    buf.disc(cx, cy, 2.2, P.OUT);
    buf.disc(cx, cy, 1.4, P.BLUSE);
    buf.set(cx, cy, P.GREY);
    buf.set(cx + 1, cy - 1, P.GREY);
    buf.set(cx + 1, cy, P.GREY);
  } else {
    buf.rect(cx - 2, cy, 4, 2, P.BLUSE);
    buf.rect(cx - 2, cy - 1, 5, 1, P.OUT);
    buf.set(cx - 1, cy, P.OUT);
  }
}

function drawMouth(buf, cx, cy, mode) {
  if (mode === 'open') {
    buf.ellipse(cx, cy, 4, 3, P.MOUTH);
    buf.ellipse(cx, cy + 1, 2, 1, P.TONGUE);
  } else if (mode === 'wavy') {
    for (let i = -3; i <= 3; i++) buf.set(cx + i, cy + (Math.abs(i) % 2), P.MOUTH);
  } else {
    buf.rect(cx - 4, cy, 9, 1, P.MOUTH);
    buf.set(cx - 5, cy + 1, P.MOUTH);
    buf.set(cx + 5, cy + 1, P.MOUTH);
  }
}

// Piernas cortas y zapatos bajos.
function drawLegs(buf, p) {
  const top = 88 + p.legTopDY;
  const bot = 108 + p.legBotDY;
  const lx = 40 + p.legDX, rx = 55 + p.legDX;
  const lfx = 39 + p.legDX - p.legSpread * 0.4;
  const rfx = 56 + p.legDX + p.legSpread * 0.4;
  limb(buf, lx, top, lfx, bot, 2.8, P.SKIN);
  limb(buf, rx, top, rfx, bot, 2.8, P.SKIN);
  limb(buf, lx + 2, top, lfx + 2, bot, 1.3, P.SKIN_SH);
  limb(buf, rx - 2, top, rfx - 2, bot, 1.3, P.SKIN_SH);
  // zapatos bajos
  buf.ellipse(lfx - 3, bot + 3, 5, 2.5, P.BAG);
  buf.rect(lfx - 3, bot, 10, 3, P.BAG);
  buf.rect(lfx - 2, bot, 7, 1, P.BAG_LT);
  buf.ellipse(rfx + 3, bot + 3, 5, 2.5, P.BAG);
  buf.rect(rfx - 6, bot, 10, 3, P.BAG);
  buf.rect(rfx - 5, bot, 7, 1, P.BAG_LT);
}

// Pollera: debajo del saco, con pliegues y dobladillo.
function drawSkirt(buf, p) {
  const dx = p.bodyDX, dy = p.bodyDY;
  const poly = SKIRT.map(([x, y]) => [x + dx, y + dy]);
  buf.poly(poly, P.SUIT_DK);
  buf.poly([[32 + dx, 70 + dy], [64 + dx, 70 + dy], [66 + dx, 80 + dy], [30 + dx, 80 + dy]], P.SUIT, true);
  // pliegues
  for (const x of [34, 41, 48, 55]) {
    buf.line(x + dx, 78 + dy, x + dx + (x < 48 ? -1 : 1), 91 + dy, P.OUT, true);
  }
  // dobladillo
  buf.rect(29 + dx, 90 + dy, 38, 2, P.OUT, true);
}

// Saco, blusa, solapas, prendedor, cuello, mangas y collar de perlas.
function drawBody(buf, p) {
  const dx = p.bodyDX, dy = p.bodyDY;
  // cuello (largo: siempre conecta con el mentón aunque la pose se mueva)
  buf.rect(44 + dx, 36 + dy, 8, 22, P.SKIN_SH);
  // saco
  buf.poly(TORSO.map(([x, y]) => [x + dx, y + dy]), P.SUIT);
  // luz del hombro izquierdo
  buf.poly([[29 + dx, 57 + dy], [32 + dx, 54 + dy], [39 + dx, 52 + dy], [43 + dx, 51 + dy],
    [45 + dx, 59 + dy], [35 + dx, 62 + dy], [30 + dx, 61 + dy]], P.SUIT_LT, true);
  // sombra del costado derecho
  buf.poly([[64 + dx, 54 + dy], [69 + dx, 58 + dy], [66 + dx, 66 + dy], [64 + dx, 76 + dy],
    [56 + dx, 76 + dy], [58 + dx, 64 + dy]], P.SUIT_DK, true);
  // blusa blanca
  buf.poly(BLUSE_V.map(([x, y]) => [x + dx, y + dy]), P.BLUSE);
  buf.poly([[50 + dx, 53 + dy], [53 + dx, 52 + dy], [50 + dx, 58 + dy], [48 + dx, 62 + dy],
    [47 + dx, 58 + dy]], P.BLUSE_SH, true);
  // solapas anchas
  buf.poly(LAPEL_L.map(([x, y]) => [x + dx, y + dy]), P.SUIT_DK);
  buf.poly(LAPEL_R.map(([x, y]) => [x + dx, y + dy]), P.SUIT_DK);
  buf.line(41 + dx, 51 + dy, 47 + dx, 64 + dy, P.SUIT, true);
  buf.line(55 + dx, 51 + dy, 49 + dx, 64 + dy, P.SUIT, true);
  // filo claro de las solapas
  buf.line(31 + dx, 56 + dy, 41 + dx, 51 + dy, P.SUIT_LT, true);
  buf.line(65 + dx, 56 + dy, 55 + dx, 51 + dy, P.SUIT_LT, true);
  // prendedor plateado sobre la solapa derecha
  buf.disc(58 + dx, 61 + dy, 2.4, P.OUT);
  buf.set(58 + dx, 59 + dy, P.SILVER);
  buf.set(57 + dx, 60 + dy, P.SILVER);
  buf.set(58 + dx, 60 + dy, P.SILVER);
  buf.set(59 + dx, 60 + dy, P.SILVER);
  buf.set(57 + dx, 61 + dy, P.SILVER);
  buf.set(58 + dx, 61 + dy, P.SILVER);
  buf.set(59 + dx, 61 + dy, P.SILVER);
  buf.set(58 + dx, 62 + dy, P.SILVER);
  // mangas
  const [lx0, ly0, lx1, ly1] = p.armL;
  const [rx0, ry0, rx1, ry1] = p.armR;
  limb(buf, lx0 + dx, ly0 + dy, lx1 + dx, ly1 + dy, 2.8, P.SUIT_DK);
  limb(buf, rx0 + dx, ry0 + dy, rx1 + dx, ry1 + dy, 2.8, P.SUIT_DK);
  limb(buf, lx0 + dx - 1, ly0 + dy, lx1 + dx - 1, ly1 + dy, 1, P.SUIT, true);
  limb(buf, rx0 + dx - 1, ry0 + dy, rx1 + dx - 1, ry1 + dy, 1, P.SUIT, true);
  // borde del puño
  buf.disc(lx1 + dx, ly1 + dy, 2.9, P.OUT, true);
  buf.disc(lx1 + dx, ly1 + dy, 1.8, P.SUIT_DK, true);
  buf.disc(rx1 + dx, ry1 + dy, 2.9, P.OUT, true);
  buf.disc(rx1 + dx, ry1 + dy, 1.8, P.SUIT_DK, true);
  // collar de perlas
  for (const [px, py] of NECKLACE) pearl(buf, px + dx, py + dy);
}

// Cartera negra estructurada.
function drawBag(buf, p) {
  const dx = p.bagDX, dy = p.bagDY;
  if (p.bagMode === 'flying') {
    buf.poly([[58 + dx, 62 + dy], [74 + dx, 68 + dy], [71 + dx, 82 + dy], [55 + dx, 76 + dy]], P.BAG);
    buf.poly([[60 + dx, 64 + dy], [69 + dx, 68 + dy], [68 + dx, 73 + dy], [59 + dx, 69 + dy]], P.BAG_LT);
    buf.line(58 + dx, 62 + dy, 61 + dx, 55 + dy, P.BAG);
    buf.line(61 + dx, 55 + dy, 68 + dx, 58 + dy, P.BAG);
    buf.line(68 + dx, 58 + dy, 72 + dx, 65 + dy, P.BAG);
  } else if (p.bagMode === 'ground') {
    buf.rect(62 + dx, 104 + dy, 15, 11, P.BAG);
    buf.rect(63 + dx, 105 + dy, 6, 1, P.BAG_LT);
    buf.rect(68 + dx, 104 + dy, 3, 2, P.GOLD);
    buf.line(65 + dx, 104 + dy, 66 + dx, 99 + dy, P.BAG);
    buf.line(66 + dx, 99 + dy, 72 + dx, 99 + dy, P.BAG);
    buf.line(72 + dx, 99 + dy, 73 + dx, 104 + dy, P.BAG);
  } else if (p.bagMode === 'held') {
    buf.rect(39 + dx, 64 + dy, 19, 12, P.BAG);
    buf.rect(40 + dx, 65 + dy, 6, 1, P.BAG_LT);
    buf.rect(46 + dx, 64 + dy, 4, 2, P.GOLD);
    buf.line(42 + dx, 64 + dy, 44 + dx, 59 + dy, P.BAG);
    buf.line(44 + dx, 59 + dy, 52 + dx, 59 + dy, P.BAG);
    buf.line(52 + dx, 59 + dy, 54 + dx, 64 + dy, P.BAG);
  } else {
    buf.rect(64 + dx, 80 + dy, 16, 13, P.BAG);
    buf.rect(65 + dx, 81 + dy, 6, 1, P.BAG_LT);
    buf.rect(70 + dx, 80 + dy, 3, 2, P.GOLD);
    buf.line(67 + dx, 80 + dy, 69 + dx, 75 + dy, P.BAG);
    buf.line(69 + dx, 75 + dy, 75 + dx, 75 + dy, P.BAG);
    buf.line(75 + dx, 75 + dy, 77 + dx, 80 + dy, P.BAG);
  }
}

// Manos (por encima de las mangas y de la cartera).
function drawHands(buf, p) {
  const dx = p.bodyDX, dy = p.bodyDY;
  const lx1 = p.armL[2] + dx, ly1 = p.armL[3] + dy;
  const rx1 = p.armR[2] + dx, ry1 = p.armR[3] + dy;
  buf.disc(lx1, ly1 + 3, 1.6, P.SKIN);
  buf.disc(rx1, ry1 + 3, 1.6, P.SKIN);
  buf.set(lx1 + 1, ly1 + 2, P.SKIN_SH);
  buf.set(rx1 + 1, ry1 + 2, P.SKIN_SH);
}

// ---------------------------------------------------------------
// Render de un cuadro completo.
// ---------------------------------------------------------------
function drawBoss(buf, p) {
  drawHair(buf, p);
  drawLegs(buf, p);
  drawSkirt(buf, p);

  const body = new Buf(BOSS_SPRITE_W, BOSS_SPRITE_H);
  drawBody(body, p);
  composite(buf, body);

  const bag = new Buf(BOSS_SPRITE_W, BOSS_SPRITE_H);
  drawBag(bag, p);
  composite(buf, bag);

  const hands = new Buf(BOSS_SPRITE_W, BOSS_SPRITE_H);
  drawHands(hands, p);
  composite(buf, hands);

  const face = new Buf(BOSS_SPRITE_W, BOSS_SPRITE_H);
  drawFace(face, p);
  composite(buf, face);
}

// ---------------------------------------------------------------
// Caché de cuadros: cada estado/cuadro se rasteriza una sola vez.
// ---------------------------------------------------------------
const frameCache = new Map();

function frameCanvas(state, frame) {
  const key = state + ':' + frame;
  let c = frameCache.get(key);
  if (c) return c;
  const buf = new Buf(BOSS_SPRITE_W, BOSS_SPRITE_H);
  drawBoss(buf, poseFor(state, frame));
  outline(buf);
  c = document.createElement('canvas');
  c.width = BOSS_SPRITE_W;
  c.height = BOSS_SPRITE_H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(BOSS_SPRITE_W, BOSS_SPRITE_H);
  const px = img.data;
  const rgb = BOSS_PALETTE.map((hex) => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]);
  for (let k = 0; k < buf.d.length; k++) {
    const idx = buf.d[k];
    if (idx === 0) continue;
    const c3 = rgb[idx];
    px[k * 4] = c3[0];
    px[k * 4 + 1] = c3[1];
    px[k * 4 + 2] = c3[2];
    px[k * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  frameCache.set(key, c);
  return c;
}

/** Dibuja un cuadro del sprite en un contexto 2D. */
export function drawFrame(ctx, state, frameIndex, dx = 0, dy = 0) {
  const list = POSES[state] ? POSES[state].length : 0;
  const f = list ? Math.max(0, Math.min(list - 1, frameIndex | 0)) : 0;
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(frameCanvas(state, f), dx | 0, dy | 0);
  ctx.imageSmoothingEnabled = prev;
}

/** Cantidad de cuadros de un estado. */
export function bossFrameCount(state) {
  return POSES[state] ? POSES[state].length : 0;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Crea la boss: plano billboard con la textura del sprite.
 * opts.width / opts.height: tamaño en unidades de mundo (3 x 4 por defecto).
 * La base del plano queda en y = 0 (ancla en los pies).
 */
export function createBoss(opts = {}) {
  const width = opts.width !== undefined ? opts.width : 3;
  const height = opts.height !== undefined ? opts.height : 4;

  const canvas = document.createElement('canvas');
  canvas.width = BOSS_SPRITE_W;
  canvas.height = BOSS_SPRITE_H;
  const ctx = canvas.getContext('2d');
  const tex = canvasTexture(canvas);
  const material = makeMaterial({
    map: tex,
    alphaTest: 0.5,
    unlit: true,
    fog: false,
    side: THREE.DoubleSide,
  });
  const geo = new THREE.PlaneGeometry(width, height);
  geo.translate(0, height / 2, 0); // ancla en los pies
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;

  let state = 'idle';
  let frame = 0;
  let acc = 0;
  let dirty = true;

  function redraw() {
    ctx.clearRect(0, 0, BOSS_SPRITE_W, BOSS_SPRITE_H);
    drawFrame(ctx, state, frame, 0, 0);
    tex.needsUpdate = true;
    dirty = false;
  }
  redraw();

  const boss = {
    mesh,
    material,
    get state() { return state; },
    setState(name) {
      if (!POSES[name]) return; // estado desconocido: se ignora
      state = name;
      frame = 0;
      acc = 0;
      dirty = true;
    },
    update(dt, t) {
      const step = 1 / (STATE_FPS[state] || 6);
      acc += Math.max(0, dt || 0);
      let guard = 0;
      while (acc >= step && guard++ < 8) {
        acc -= step;
        frame = (frame + 1) % bossFrameCount(state);
        dirty = true;
      }
      if (dirty) redraw();
    },
    billboard(camera) {
      if (camera) mesh.quaternion.copy(camera.quaternion);
    },
    setFlash(v) {
      material.uniforms.uFlash.value = clamp01(v);
    },
    setTint(hex) {
      material.uniforms.uTint.value.set(hex);
    },
    setOpacity(v) {
      const o = clamp01(v);
      material.uniforms.uOpacity.value = o;
      // el sprite es opaco por defecto (alphaTest); al bajar de 1 hay que
      // habilitar el blending para que la opacidad se vea.
      const needsBlend = o < 1;
      if (material.transparent !== needsBlend) {
        material.transparent = needsBlend;
        material.depthWrite = !needsBlend;
      }
    },
    frameCount(name) {
      return bossFrameCount(name === undefined ? state : name);
    },
    drawFrame(ctx2, name, frameIndex, dx, dy) {
      drawFrame(ctx2, name, frameIndex, dx, dy);
    },
  };
  return boss;
}
