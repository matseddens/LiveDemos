// Mundo: un solo escenario continuo. La terraza del monumento (y = 3) da al
// río Paraná (nivel y = 0), con la orilla lejana, el horizonte de torres y el
// cielo. Todo se construye con geometría low poly y texturas procedurales.
import * as THREE from 'three';
import { GeoBuilder, mergeGeos } from './geo.js';
import { makeMaterial, globalUniforms } from './ps1.js';
import { sat } from './util.js';

export const TERRACE_Y = 3;
export const BOSS_POS = new THREE.Vector3(4.5, TERRACE_Y, 1.5);
export const GUARDIAN_POS = new THREE.Vector3(0, 0, -75);
export const WATER_Y = 0;

const DAY = {
  ambient: 0x5a6078, light: 0xd8cfc0, fog: 0x8ea6c4, near: 150, far: 760,
  sky: [1, 1, 1], water: [1, 1, 1], skyline: [1, 1, 1], stars: 0,
};
const NIGHT = {
  ambient: 0x4a5680, light: 0x8898c8, fog: 0x0a0f1e, near: 90, far: 540,
  sky: [0.1, 0.12, 0.24], water: [0.32, 0.42, 0.68], skyline: [0.45, 0.5, 0.72], stars: 1,
};
const AURORA_LIGHT = [0.05, 0.15, 0.13];

/** Caja alineada a los ejes entre dos esquinas. */
function box(gb, x0, x1, y0, y1, z0, z1, opts) {
  gb.hexa(
    [x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0],
    [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0],
    opts
  );
}

function scaleUv(geo, su, sv) {
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return geo;
}

/** Eje con paso denso en [a, b] y paso ralo fuera. */
function axis(a, b, dense, lo, hi, sparse) {
  const out = [];
  let v = lo;
  while (v < a - 1e-6) { out.push(v); v = Math.min(a, v + sparse); }
  v = a;
  while (v < b - 1e-6) { out.push(v); v = Math.min(b, v + dense); }
  v = b;
  while (v < hi + 1e-6) { out.push(v); v += sparse; }
  return out;
}

/** Malla de agua: rejilla no uniforme, densa donde ocurre la acción. */
function waterGeometry() {
  const xs = axis(-70, 70, 7, -320, 320, 40);
  const zs = axis(-140, -20, 7, -420, 20, 40);
  const nx = xs.length;
  const nz = zs.length;
  const pos = new Float32Array(nx * nz * 3);
  const nor = new Float32Array(nx * nz * 3);
  const uv = new Float32Array(nx * nz * 2);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      pos[k * 3] = xs[i];
      pos[k * 3 + 1] = 0;
      pos[k * 3 + 2] = zs[j];
      nor[k * 3 + 1] = 1;
      uv[k * 2] = xs[i] / 24;
      uv[k * 2 + 1] = zs[j] / 24;
    }
  }
  const idx = [];
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      const b = a + 1;
      const c = a + nx + 1;
      const d = a + nx;
      idx.push(a, d, c, a, c, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

export function createWorld({ textures: T }) {
  const group = new THREE.Group();
  group.name = 'world';

  const M = {
    water: makeMaterial({ map: T.water, wave: true }),
    sky: makeMaterial({ map: T.sky, unlit: true, fog: false, side: THREE.BackSide }),
    stars: makeMaterial({ map: T.stars, unlit: true, fog: false, side: THREE.BackSide, additive: true, opacity: 0 }),
    skyline: makeMaterial({ map: T.skyline, unlit: true, fog: false, side: THREE.BackSide, alphaTest: 0.5 }),
    terrace: makeMaterial({ map: T.terrace }),
    stone: makeMaterial({ map: T.stone }),
    stoneLight: makeMaterial({ map: T.stoneLight }),
    fluted: makeMaterial({ map: T.fluted }),
    stairs: makeMaterial({ map: T.stairs }),
    gold: makeMaterial({ map: T.gold, emissive: 0x1c1200 }),
    grass: makeMaterial({ map: T.grass }),
  };

  // --- cielo, estrellas y horizonte -----------------------------------------
  const sky = new THREE.Mesh(scaleUv(new THREE.CylinderGeometry(460, 460, 340, 20, 1, true), 6, 1), M.sky);
  sky.position.y = 110;
  group.add(sky);
  const stars = new THREE.Mesh(scaleUv(new THREE.CylinderGeometry(450, 450, 340, 20, 1, true), 10, 6), M.stars);
  stars.position.y = 110;
  stars.visible = false;
  group.add(stars);
  const skyline = new THREE.Mesh(scaleUv(new THREE.CylinderGeometry(385, 385, 52, 24, 1, true), 10, 1), M.skyline);
  skyline.position.y = 26;
  group.add(skyline);

  // --- agua -----------------------------------------------------------------
  const water = new THREE.Mesh(waterGeometry(), M.water);
  water.position.y = WATER_Y;
  group.add(water);

  // --- terraza --------------------------------------------------------------
  const top = new GeoBuilder().setUvScale(0.25);
  box(top, -26, 26, TERRACE_Y - 0.5, TERRACE_Y, -6, 46);
  group.add(new THREE.Mesh(top.build(), M.terrace));

  const base = new GeoBuilder().setUvScale(0.25);
  box(base, -26.4, 26.4, -1, TERRACE_Y - 0.5, -6.4, 46.4);
  // orilla lejana y costados
  box(base, -420, 420, -1, 2.2, -440, -400);
  group.add(new THREE.Mesh(base.build(), M.stone));

  const grass = new GeoBuilder().setUvScale(0.25);
  box(grass, -150, -26.4, -1, 2.3, -6, 70);
  box(grass, 26.4, 150, -1, 2.3, -6, 70);
  box(grass, -420, -150, -1, 2.3, -6, 70);
  box(grass, 150, 420, -1, 2.3, -6, 70);
  box(grass, -420, 420, -1, 2.0, -440, -400);
  group.add(new THREE.Mesh(grass.build(), M.grass));

  // escalinata hacia el río
  const stairs = new GeoBuilder().setUvScale(0.25);
  const STEPS = 8;
  for (let i = 0; i < STEPS; i++) {
    const z1 = -6 - i * 1.8;
    const z0 = z1 - 1.8;
    const y = TERRACE_Y - (i + 1) * 0.36;
    box(stairs, -9, 9, -1.5, y, z0, z1);
  }
  // muros laterales de la escalinata
  box(stairs, -10.2, -9, -1.5, TERRACE_Y + 0.4, -6 - STEPS * 1.8, -6);
  box(stairs, 9, 10.2, -1.5, TERRACE_Y + 0.4, -6 - STEPS * 1.8, -6);
  group.add(new THREE.Mesh(stairs.build(), M.stairs));

  // balaustrada sobre el borde del río (con hueco central para la escalinata)
  const rail = new GeoBuilder().setUvScale(0.25);
  for (const s of [-1, 1]) {
    const xa = s < 0 ? -26 : 10.2;
    const xb = s < 0 ? -10.2 : 26;
    box(rail, xa, xb, TERRACE_Y + 1.0, TERRACE_Y + 1.45, -6, -5.4);
    for (let x = xa; x <= xb + 1e-6; x += 3.95) {
      box(rail, x - 0.35, x + 0.35, TERRACE_Y, TERRACE_Y + 1.0, -6, -5.4);
    }
    // pilares de esquina
    box(rail, xa - 0.6, xa + 0.6, TERRACE_Y, TERRACE_Y + 2.2, -6.2, -5.2);
    box(rail, xb - 0.6, xb + 0.6, TERRACE_Y, TERRACE_Y + 2.2, -6.2, -5.2);
  }
  group.add(new THREE.Mesh(rail.build(), M.stoneLight));

  // columnas: dos pares grandes junto al río y columnatas laterales
  const shafts = new GeoBuilder().setUvScale(0.25);
  const caps = new GeoBuilder().setUvScale(0.25);
  const golds = new GeoBuilder().setUvScale(0.25);
  const column = (x, z, h, r) => {
    box(shafts, x - r, x + r, TERRACE_Y + 0.7, TERRACE_Y + h, z - r, z + r);
    box(caps, x - r * 1.45, x + r * 1.45, TERRACE_Y, TERRACE_Y + 0.7, z - r * 1.45, z + r * 1.45);
    box(caps, x - r * 1.45, x + r * 1.45, TERRACE_Y + h, TERRACE_Y + h + 0.8, z - r * 1.45, z + r * 1.45);
    box(golds, x - r * 1.2, x + r * 1.2, TERRACE_Y + h - 0.5, TERRACE_Y + h, z - r * 1.2, z + r * 1.2);
    box(golds, x - r * 1.1, x + r * 1.1, TERRACE_Y + 0.7, TERRACE_Y + 1.1, z - r * 1.1, z + r * 1.1);
  };
  for (const s of [-1, 1]) {
    column(12.5 * s, -3.6, 13, 1.05);
    column(22.5 * s, -3.6, 13, 1.05);
    for (let z = 6; z <= 42; z += 9) column(24 * s, z, 9, 0.8);
    box(caps, 23 * s - 0.9, 23 * s + 0.9, TERRACE_Y + 9.8, TERRACE_Y + 10.8, 4.5, 43.5);
  }
  group.add(new THREE.Mesh(shafts.build(), M.fluted));
  group.add(new THREE.Mesh(caps.build(), M.stoneLight));
  group.add(new THREE.Mesh(golds.build(), M.gold));

  // --- estado de luz --------------------------------------------------------
  const cDay = { ambient: new THREE.Color(DAY.ambient), light: new THREE.Color(DAY.light), fog: new THREE.Color(DAY.fog) };
  const cNight = { ambient: new THREE.Color(NIGHT.ambient), light: new THREE.Color(NIGHT.light), fog: new THREE.Color(NIGHT.fog) };
  const tmp = new THREE.Color();
  const state = { night: 0, aurora: 0 };

  function mix3(a, b, k) {
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }

  function apply() {
    const k = state.night;
    const a = state.aurora;
    globalUniforms.uAmbient.value.copy(cDay.ambient).lerp(cNight.ambient, k);
    globalUniforms.uAmbient.value.r += AURORA_LIGHT[0] * a;
    globalUniforms.uAmbient.value.g += AURORA_LIGHT[1] * a;
    globalUniforms.uAmbient.value.b += AURORA_LIGHT[2] * a;
    globalUniforms.uLightColor.value.copy(cDay.light).lerp(cNight.light, k);
    globalUniforms.uFogColor.value.copy(cDay.fog).lerp(cNight.fog, k);
    globalUniforms.uFogNear.value = DAY.near + (NIGHT.near - DAY.near) * k;
    globalUniforms.uFogFar.value = DAY.far + (NIGHT.far - DAY.far) * k;
    const sky = mix3(DAY.sky, NIGHT.sky, k);
    M.sky.uniforms.uTint.value.setRGB(sky[0], sky[1], sky[2]);
    const w = mix3(DAY.water, NIGHT.water, k);
    M.water.uniforms.uTint.value.setRGB(w[0], w[1], w[2]);
    const sl = mix3(DAY.skyline, NIGHT.skyline, k);
    M.skyline.uniforms.uTint.value.setRGB(sl[0], sl[1], sl[2]);
    M.stars.uniforms.uOpacity.value = DAY.stars + (NIGHT.stars - DAY.stars) * k;
    stars.visible = k > 0.02;
    tmp.copy(cDay.fog).lerp(cNight.fog, k);
  }

  function setNight(k) {
    state.night = sat(k);
    apply();
  }

  function setAurora(k) {
    state.aurora = sat(k);
    apply();
  }

  function setWave(amp) {
    globalUniforms.uWaveAmp.value = amp;
  }

  function setWind(w) {
    globalUniforms.uWind.value = w;
  }

  function stats() {
    let tris = 0;
    group.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry;
      const idx = g.getIndex();
      tris += (idx ? idx.count : g.getAttribute('position').count) / 3;
    });
    return { tris: Math.round(tris) };
  }

  apply();

  return {
    group,
    materials: M,
    water,
    state,
    clearColor: tmp,
    setNight,
    setAurora,
    setWave,
    setWind,
    stats,
  };
}
