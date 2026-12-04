// Texturas procedurales chicas (PS1): todo se dibuja por código, píxel a píxel,
// con PRNG con semilla para que sean deterministas.
import { canvasTexture } from './ps1.js';
import { mulberry32 } from './util.js';

function hash2(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Ruido de valor 1D/2D periódico (mosaico sin costuras). */
function vnoise(x, y, period, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const w = (a) => ((a % period) + period) % period;
  const a = hash2(w(xi), w(yi), seed);
  const b = hash2(w(xi + 1), w(yi), seed);
  const c = hash2(w(xi), w(yi + 1), seed);
  const d = hash2(w(xi + 1), w(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function makeTex(w, h, fn, { repeat = false, seed = 1 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const rnd = mulberry32(seed);
  const data = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = fn(x, y, rnd);
      const i = (y * w + x) * 4;
      data[i] = Math.max(0, Math.min(255, p[0]));
      data[i + 1] = Math.max(0, Math.min(255, p[1]));
      data[i + 2] = Math.max(0, Math.min(255, p[2]));
      data[i + 3] = p.length > 3 ? p[3] : 255;
    }
  }
  g.putImageData(img, 0, 0);
  return canvasTexture(c, { repeat });
}

const CELESTE = [116, 172, 223];
const WHITE = [240, 240, 240];
const GOLD = [216, 172, 60];
const GOLD_DARK = [150, 108, 32];
const GOLD_LIGHT = [248, 216, 110];

function stonePixel(x, y, rnd, base, joint) {
  // sillería: filas de 16 px, bloques de 32 px alternados
  const row = Math.floor(y / 16);
  const xo = (x + (row & 1) * 16) % 32;
  const block = Math.floor((x + (row & 1) * 16) / 32) + row * 7;
  const tone = (hash2(block, row, 11) - 0.5) * 22;
  const n = (vnoise(x / 4, y / 4, 16, 3) - 0.5) * 14 + (rnd() - 0.5) * 8;
  let k = tone + n;
  let col = [base[0] + k, base[1] + k, base[2] + k * 0.9];
  if (y % 16 === 15 || xo === 31) col = [joint[0] + n * 0.5, joint[1] + n * 0.5, joint[2] + n * 0.5];
  else if (y % 16 === 0 || xo === 0) col = [col[0] + 10, col[1] + 10, col[2] + 8];
  if (hash2(x, y, 5) > 0.985) col = [col[0] - 34, col[1] - 34, col[2] - 30];
  return col;
}

export function createTextures() {
  const T = {};

  T.stone = makeTex(64, 64, (x, y, r) => stonePixel(x, y, r, [178, 170, 154], [118, 112, 102]), { repeat: true, seed: 7 });
  T.stoneDark = makeTex(32, 32, (x, y, r) => {
    const n = (vnoise(x / 3, y / 3, 10, 9) - 0.5) * 16 + (r() - 0.5) * 8;
    return [108 + n, 104 + n, 100 + n];
  }, { repeat: true, seed: 9 });
  T.stoneLight = makeTex(64, 64, (x, y, r) => stonePixel(x, y, r, [206, 198, 182], [140, 134, 122]), { repeat: true, seed: 13 });

  // columna estriada: acanaladuras verticales de 8 px
  T.fluted = makeTex(32, 32, (x, y, r) => {
    const f = [1.0, 0.93, 0.8, 0.64, 0.5, 0.64, 0.8, 0.93][x % 8];
    const n = (r() - 0.5) * 8;
    let k = f;
    if (y % 16 === 15) k *= 0.72;
    if (y % 16 === 0) k *= 1.08;
    return [176 * k + n, 168 * k + n, 152 * k + n];
  }, { repeat: true, seed: 17 });

  // escalinata
  T.stairs = makeTex(32, 32, (x, y, r) => {
    const s = y % 4;
    const k = s === 3 ? 0.6 : s === 0 ? 1.1 : 0.92;
    const n = (r() - 0.5) * 8;
    return [170 * k + n, 162 * k + n, 148 * k + n];
  }, { repeat: true, seed: 19 });

  T.gold = makeTex(32, 32, (x, y, r) => {
    const n = (r() - 0.5) * 14;
    let c = [GOLD[0] + n, GOLD[1] + n, GOLD[2] + n * 0.6];
    if (y % 16 === 0 || y % 16 === 15) c = [GOLD_DARK[0] + n, GOLD_DARK[1] + n, GOLD_DARK[2]];
    else if (y % 16 === 1) c = GOLD_LIGHT;
    else if ((x + y) % 8 === 0 && y % 16 > 4 && y % 16 < 12) c = [GOLD_LIGHT[0], GOLD_LIGHT[1], GOLD_LIGHT[2]];
    return c;
  }, { repeat: true, seed: 23 });

  // bandas laterales: celeste / blanco con soles dorados / celeste
  T.flagStripes = makeTex(64, 32, (x, y, r) => {
    const n = (r() - 0.5) * 8;
    let c;
    if (y < 10) c = CELESTE;
    else if (y >= 22) c = CELESTE;
    else c = WHITE;
    if (y === 9 || y === 22) c = GOLD_DARK;
    if (y >= 10 && y < 22) {
      const cx = (x % 16) - 8;
      const cy = y - 15.5;
      const d = Math.hypot(cx, cy);
      if (d < 2.6) c = GOLD;
      else if (d < 4.4 && (Math.abs(cx) < 0.9 || Math.abs(cy) < 0.9 || Math.abs(Math.abs(cx) - Math.abs(cy)) < 0.9)) c = GOLD_DARK;
    }
    return [c[0] + n, c[1] + n, c[2] + n];
  }, { repeat: true, seed: 29 });

  // bandera argentina para los paños que flamean (uv.x = 0 en el mástil)
  T.flag = makeTex(48, 32, (x, y, r) => {
    const n = (r() - 0.5) * 6;
    let c = y < 10 ? CELESTE : y >= 21 ? CELESTE : WHITE;
    const cx = x - 24;
    const cy = y - 15.5;
    const d = Math.hypot(cx, cy);
    if (d < 2.4) c = GOLD;
    else if (d < 4.6 && (Math.abs(cx) < 0.8 || Math.abs(cy) < 0.8 || Math.abs(Math.abs(cx) - Math.abs(cy)) < 0.8)) c = GOLD_DARK;
    return [c[0] + n, c[1] + n, c[2] + n];
  }, { seed: 31 });

  // Sol de Mayo: disco con rostro (los rayos son geometría aparte)
  T.sunFace = makeTex(32, 32, (x, y) => {
    const cx = x - 15.5;
    const cy = y - 15.5;
    const d = Math.hypot(cx, cy);
    if (d > 13.6) return [0, 0, 0, 0];
    let c = GOLD;
    if (d > 12.2) c = GOLD_DARK;
    else if (d > 10.5) c = GOLD_LIGHT;
    // cejas
    if ((y === 10 || y === 11) && x >= 8 && x <= 12) c = GOLD_DARK;
    if ((y === 10 || y === 11) && x >= 19 && x <= 23) c = GOLD_DARK;
    // ojos
    if (x >= 9 && x <= 12 && y >= 12 && y <= 14) c = [96, 62, 14];
    if (x >= 19 && x <= 22 && y >= 12 && y <= 14) c = [96, 62, 14];
    if ((x === 10 || x === 20) && y === 13) c = GOLD_LIGHT;
    // nariz
    if ((x === 15 || x === 16) && y >= 13 && y <= 18) c = GOLD_DARK;
    // boca
    if (y === 21 && x >= 11 && x <= 20) c = [120, 78, 20];
    if (y === 22 && x >= 13 && x <= 18) c = GOLD_DARK;
    // mejillas
    if ((x === 7 || x === 24) && (y === 16 || y === 17)) c = [236, 150, 70];
    return [c[0], c[1], c[2], 255];
  }, { seed: 37 });

  // relieve del escudo: laurel dorado sobre piedra
  T.relief = makeTex(64, 64, (x, y, r) => {
    const n = (vnoise(x / 4, y / 4, 16, 41) - 0.5) * 16 + (r() - 0.5) * 8;
    let c = [168 + n, 160 + n, 146 + n];
    const cx = x - 31.5;
    const cy = y - 30;
    const d = Math.hypot(cx, cy);
    // corona de laurel: dos arcos de hojas
    if (d > 19 && d < 27 && cy > -6) {
      const a = Math.atan2(cy, cx);
      const leaf = Math.abs(Math.sin(a * 14)) * 3.2;
      if (Math.abs(d - 23) < leaf) c = (Math.floor(a * 14) & 1) ? GOLD : GOLD_LIGHT;
      else if (Math.abs(d - 23) < leaf + 1) c = GOLD_DARK;
    }
    // figura central abstracta
    const fx = x - 31.5;
    const fy = y - 30;
    if (Math.hypot(fx, fy + 11) < 3.4) c = GOLD_LIGHT;
    if (Math.abs(fx) < 3.2 + (fy + 8) * 0.12 && fy > -8 && fy < 12) c = GOLD;
    if (Math.abs(fx) < 1 && fy >= -18 && fy < -12) c = GOLD_LIGHT;
    if (fy >= 12 && fy < 14 && Math.abs(fx) < 9) c = GOLD_DARK;
    return c;
  }, { seed: 41 });

  T.grille = makeTex(16, 16, (x, y) => {
    const bar = x % 4 < 2;
    return bar ? [58, 56, 60] : [22, 22, 28];
  }, { repeat: true, seed: 43 });

  T.visor = makeTex(32, 16, (x, y, r) => {
    const n = (r() - 0.5) * 6;
    const k = y % 4 === 3 ? 0.6 : 1;
    return [30 * k + n, 32 * k + n, 48 * k + n];
  }, { repeat: true, seed: 47 });

  // agua del Paraná (mosaico)
  T.water = makeTex(64, 64, (x, y, r) => {
    const a = vnoise(x / 8, y / 3, 8, 53);
    const b = vnoise(x / 16 + 5, y / 6, 4, 59);
    const v = a * 0.6 + b * 0.4 + (r() - 0.5) * 0.06;
    let c;
    if (v > 0.68) c = [150, 196, 204];
    else if (v > 0.56) c = [84, 138, 152];
    else if (v > 0.42) c = [52, 100, 120];
    else c = [34, 72, 96];
    return c;
  }, { repeat: true, seed: 53 });

  // piso de la terraza
  T.terrace = makeTex(64, 64, (x, y, r) => {
    const tx = x % 16;
    const ty = y % 16;
    const chk = ((x >> 4) + (y >> 4)) & 1;
    const n = (r() - 0.5) * 10 + (vnoise(x / 4, y / 4, 16, 61) - 0.5) * 12;
    let c = chk ? [156 + n, 148 + n, 136 + n] : [132 + n, 126 + n, 118 + n];
    if (tx === 15 || ty === 15) c = [84 + n, 80 + n, 76 + n];
    return c;
  }, { repeat: true, seed: 61 });

  T.grass = makeTex(32, 32, (x, y, r) => {
    const n = (vnoise(x / 3, y / 3, 10, 67) - 0.5) * 30 + (r() - 0.5) * 16;
    return [58 + n * 0.5, 104 + n, 52 + n * 0.5];
  }, { repeat: true, seed: 67 });

  // cielo: degradado vertical con nubes bajas
  T.sky = makeTex(64, 128, (x, y) => {
    const t = y / 127;
    let c;
    if (t < 0.55) {
      const k = t / 0.55;
      c = [30 + 50 * k, 44 + 62 * k, 96 + 70 * k];
    } else {
      const k = (t - 0.55) / 0.45;
      c = [80 + 150 * k, 106 + 70 * k, 166 - 40 * k];
    }
    if (t > 0.5) {
      const cl = vnoise(x / 8, y / 2.2, 8, 71) * vnoise(x / 16 + 3, y / 5, 4, 73);
      if (cl > 0.36) {
        const k = Math.min(1, (cl - 0.36) * 4);
        c = [c[0] + 60 * k, c[1] + 50 * k, c[2] + 40 * k];
      }
    }
    return c;
  }, { repeat: true, seed: 71 });

  T.stars = makeTex(64, 64, (x, y) => {
    const h = hash2(x, y, 79);
    if (h > 0.9935) return [255, 255, 255, 255];
    if (h > 0.988) return [150, 160, 200, 255];
    return [0, 0, 0, 0];
  }, { repeat: true, seed: 79 });

  // horizonte lejano: torres con ventanas encendidas y antenas
  T.skyline = makeTex(128, 32, (x, y) => {
    const h = Math.floor(hash2(Math.floor(x / 8), 0, 83) * 16) + 6;
    const top = 32 - h;
    if (y < top) {
      if (y === top - 1 && x % 8 === 4 && hash2(Math.floor(x / 8), 1, 83) > 0.6) return [70, 74, 92, 255];
      return [0, 0, 0, 0];
    }
    const edge = x % 8 === 0 || x % 8 === 7;
    let c = edge ? [44, 50, 74] : [58, 66, 96];
    if (!edge && (x % 8 === 2 || x % 8 === 5) && y % 3 === 1 && hash2(x, y, 89) > 0.45) c = [236, 206, 120];
    return [c[0], c[1], c[2], 255];
  }, { repeat: true, seed: 83 });

  // haz de luz (aditivo)
  T.beam = makeTex(16, 64, (x, y, r) => {
    const u = Math.abs(x - 7.5) / 7.5;
    const streak = 0.75 + 0.25 * vnoise(x / 1.5, y / 12, 8, 97);
    const core = Math.max(0, 1 - u * 1.25);
    const k = Math.pow(core, 1.4) * streak;
    return [255 * k, 244 * k, 206 * k, 255];
  }, { repeat: true, seed: 97 });

  // aurora: cintas verticales verde -> cian -> violeta
  T.aurora = makeTex(32, 64, (x, y) => {
    const t = y / 63; // 0 arriba
    const streak = 0.45 + 0.55 * vnoise(x / 2.2, 0, 16, 101);
    const fadeBottom = Math.min(1, (1 - t) * 2.2);
    const fadeTop = Math.min(1, t * 5);
    let c;
    if (t < 0.35) c = [150, 96, 255];
    else if (t < 0.65) c = [70, 200, 255];
    else c = [90, 255, 150];
    const k = streak * fadeBottom * fadeTop;
    return [c[0] * k, c[1] * k, c[2] * k, 255];
  }, { repeat: true, seed: 101 });

  // resplandor radial tramado
  T.glow = makeTex(32, 32, (x, y) => {
    const d = Math.hypot(x - 15.5, y - 15.5) / 15.5;
    if (d >= 1) return [0, 0, 0, 0];
    const k = Math.pow(1 - d, 1.6);
    const q = Math.round(k * 6) / 6;
    return [255 * q, 226 * q, 150 * q, 255];
  }, { seed: 103 });

  // círculo de invocación sobre el agua
  T.glyph = makeTex(64, 64, (x, y) => {
    const cx = x - 31.5;
    const cy = y - 31.5;
    const d = Math.hypot(cx, cy);
    const a = Math.atan2(cy, cx);
    let k = 0;
    if (Math.abs(d - 29) < 1.1) k = 1;
    else if (Math.abs(d - 22) < 0.8) k = 0.8;
    else if (Math.abs(d - 9) < 0.8) k = 0.9;
    else if (d > 9 && d < 29 && Math.abs(Math.sin(a * 8)) < 0.09) k = 0.7;
    else if (d < 5) k = 1;
    else if (d > 23 && d < 28 && Math.abs(Math.sin(a * 16)) < 0.25 && Math.abs(Math.cos(a * 16)) > 0.6) k = 0.5;
    return [255 * k, 208 * k, 110 * k, 255];
  }, { seed: 107 });

  return T;
}
