// Utilidades compartidas: matemática, curvas de animación y PRNG con semilla.

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const sat = (x) => clamp(x, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;

/** smoothstep entre a y b. */
export const smooth = (a, b, x) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const easeOut = (t) => 1 - Math.pow(1 - sat(t), 3);
export const easeIn = (t) => Math.pow(sat(t), 3);
export const easeInOut = (t) => {
  t = sat(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

/** Progreso lineal 0..1 de x dentro de [a, b]. */
export const prog = (a, b, x) => sat((x - a) / (b - a));

/** Pulso: sube en [t0, t0+rise], se mantiene y baja en [t1-fall, t1]. */
export const pulse = (t, t0, rise, t1, fall) => {
  if (t <= t0 || t >= t1) return 0;
  return Math.min(smooth(t0, t0 + rise, t), 1 - smooth(t1 - fall, t1, t));
};

/** PRNG determinista (mulberry32). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ruido suave determinista en 1D (para temblores de cámara). */
export function noise1(x, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n) => {
    const s = Math.sin((n + seed * 57.13) * 127.1) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}

export const hexToRgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
export const rgbCss = (r, g, b, a = 1) =>
  a >= 1 ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`;
export const mixHex = (h0, h1, t) => {
  const a = hexToRgb(h0);
  const b = hexToRgb(h1);
  return rgbCss(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
};
