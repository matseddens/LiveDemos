// Efectos: partículas retro (quads aditivos orientados a cámara), cortinas de
// aurora, haces de luz, glifo de invocación, ondas de choque y resplandores.
// Todo es determinista: el azar sale de un PRNG con semilla.
import * as THREE from 'three';
import { makeMaterial, canvasTexture } from './ps1.js';
import { mulberry32, sat } from './util.js';

const MAX_PARTICLES = 360;
const MAX_RINGS = 4;

/** Atlas de 2 celdas: 0 = punto suave tramado, 1 = trozo cuadrado. */
function makeAtlas() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 32;
  const g = c.getContext('2d');
  const img = g.createImageData(64, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 64; x++) {
      let v = 0;
      if (x < 32) {
        const d = Math.hypot(x - 15.5, y - 15.5) / 15.5;
        if (d < 1) v = Math.ceil(Math.pow(1 - d, 1.3) * 5) / 5;
      } else {
        const u = x - 32;
        if (u >= 6 && u < 26 && y >= 6 && y < 26) {
          const edge = u === 6 || u === 25 || y === 6 || y === 25;
          v = edge ? 0.6 : 1;
        }
      }
      const i = (y * 32 + x) * 4;
      img.data[i] = 255 * v;
      img.data[i + 1] = 255 * v;
      img.data[i + 2] = 255 * v;
      img.data[i + 3] = v > 0 ? 255 : 0;
    }
  }
  g.putImageData(img, 0, 0);
  return canvasTexture(c);
}

function scaleUv(geo, su, sv) {
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return geo;
}

export function createFx({ textures: T, seed = 2026 }) {
  const group = new THREE.Group();
  group.name = 'fx';
  let rnd = mulberry32(seed);

  // --- partículas -----------------------------------------------------------
  const positions = new Float32Array(MAX_PARTICLES * 12);
  const uvs = new Float32Array(MAX_PARTICLES * 8);
  const colors = new Float32Array(MAX_PARTICLES * 12);
  const index = new Uint16Array(MAX_PARTICLES * 6);
  for (let i = 0; i < MAX_PARTICLES; i++) {
    index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setIndex(new THREE.BufferAttribute(index, 1));
  const pMat = makeMaterial({ map: makeAtlas(), vertexColors: true, additive: true, unlit: true, fog: false, side: THREE.DoubleSide });
  const pMesh = new THREE.Mesh(pGeo, pMat);
  pMesh.frustumCulled = false;
  group.add(pMesh);

  const P = [];
  for (let i = 0; i < MAX_PARTICLES; i++) {
    P.push({
      alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      life: 0, max: 1, s0: 1, s1: 1, r: 1, g: 1, b: 1, grav: 0, drag: 0,
      seek: null, seekSpeed: 0, cell: 0,
    });
  }
  let cursor = 0;
  let aliveCount = 0;

  function spawn() {
    for (let n = 0; n < MAX_PARTICLES; n++) {
      const i = (cursor + n) % MAX_PARTICLES;
      if (!P[i].alive) {
        cursor = (i + 1) % MAX_PARTICLES;
        return i;
      }
    }
    // pool lleno: se recicla el más viejo del cursor
    const i = cursor;
    cursor = (cursor + 1) % MAX_PARTICLES;
    return i;
  }

  const v3 = (v) => (v && v.isVector3 ? v : new THREE.Vector3(v[0], v[1], v[2]));

  /**
   * Emite un grupo de partículas.
   * opts: pos, count, speed:[min,max], dir (Vector3), spread 0..1, life:[min,max],
   *       size:[s0,s1], color:[r,g,b], gravity, drag, cell 0|1, jitter, shell,
   *       seek, seekSpeed
   */
  function burst(opts) {
    const pos = v3(opts.pos);
    const count = opts.count || 1;
    const sp = opts.speed || [1, 1];
    const lf = opts.life || [1, 1];
    const sz = opts.size || [1, 1];
    const col = opts.color || [1, 1, 1];
    const dir = opts.dir ? v3(opts.dir).clone().normalize() : null;
    const spread = opts.spread === undefined ? 1 : opts.spread;
    const jitter = opts.jitter || 0;
    const d = new THREE.Vector3();
    for (let n = 0; n < count; n++) {
      const pi = spawn();
      const p = P[pi];
      // dirección aleatoria uniforme en la esfera
      const u = rnd() * 2 - 1;
      const a = rnd() * Math.PI * 2;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      d.set(s * Math.cos(a), u, s * Math.sin(a));
      if (dir) d.multiplyScalar(spread).add(dir).normalize();
      const speed = sp[0] + (sp[1] - sp[0]) * rnd();
      const sh = opts.shell ? opts.shell * (0.75 + 0.25 * rnd()) : 0;
      p.alive = true;
      p.x = pos.x + d.x * sh + (rnd() - 0.5) * 2 * jitter;
      p.y = pos.y + d.y * sh + (rnd() - 0.5) * 2 * jitter;
      p.z = pos.z + d.z * sh + (rnd() - 0.5) * 2 * jitter;
      p.vx = d.x * speed;
      p.vy = d.y * speed;
      p.vz = d.z * speed;
      p.max = lf[0] + (lf[1] - lf[0]) * rnd();
      p.life = p.max;
      p.s0 = sz[0];
      p.s1 = sz[1];
      const tint = 0.8 + 0.2 * rnd();
      p.r = col[0] * tint;
      p.g = col[1] * tint;
      p.b = col[2] * tint;
      p.grav = opts.gravity || 0;
      p.drag = opts.drag || 0;
      p.cell = opts.cell || 0;
      p.seek = opts.seek ? opts.seek.clone() : null;
      p.seekSpeed = opts.seekSpeed || 0;
      const o = pi * 8;
      const u0 = p.cell === 0 ? 0 : 0.5;
      uvs[o] = u0; uvs[o + 1] = 0;
      uvs[o + 2] = u0 + 0.5; uvs[o + 3] = 0;
      uvs[o + 4] = u0 + 0.5; uvs[o + 5] = 1;
      uvs[o + 6] = u0; uvs[o + 7] = 1;
    }
    pGeo.attributes.uv.needsUpdate = true;
  }

  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const dirTmp = new THREE.Vector3();

  function updateParticles(dt, camera) {
    const e = camera.matrixWorld.elements;
    right.set(e[0], e[1], e[2]);
    up.set(e[4], e[5], e[6]);
    let alive = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = P[i];
      const o = i * 12;
      if (!p.alive) {
        if (p._written) {
          for (let k = 0; k < 12; k++) positions[o + k] = 0;
          p._written = false;
        }
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        for (let k = 0; k < 12; k++) positions[o + k] = 0;
        p._written = false;
        continue;
      }
      alive++;
      if (p.seek) {
        dirTmp.set(p.seek.x - p.x, p.seek.y - p.y, p.seek.z - p.z);
        const dist = dirTmp.length();
        if (dist < 1.5) {
          p.life = 0;
          p.alive = false;
          for (let k = 0; k < 12; k++) positions[o + k] = 0;
          p._written = false;
          continue;
        }
        p.seekSpeed *= 1 + 2.2 * dt;
        dirTmp.multiplyScalar(p.seekSpeed / dist);
        p.vx = dirTmp.x;
        p.vy = dirTmp.y;
        p.vz = dirTmp.z;
      } else {
        p.vy -= p.grav * dt;
        if (p.drag) {
          const k = Math.max(0, 1 - p.drag * dt);
          p.vx *= k;
          p.vy *= k;
          p.vz *= k;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const f = p.life / p.max;
      const size = p.s1 + (p.s0 - p.s1) * f;
      const fade = Math.min(1, f * 2.5);
      const rx = right.x * size, ry = right.y * size, rz = right.z * size;
      const ux = up.x * size, uy = up.y * size, uz = up.z * size;
      positions[o] = p.x - rx - ux; positions[o + 1] = p.y - ry - uy; positions[o + 2] = p.z - rz - uz;
      positions[o + 3] = p.x + rx - ux; positions[o + 4] = p.y + ry - uy; positions[o + 5] = p.z + rz - uz;
      positions[o + 6] = p.x + rx + ux; positions[o + 7] = p.y + ry + uy; positions[o + 8] = p.z + rz + uz;
      positions[o + 9] = p.x - rx + ux; positions[o + 10] = p.y - ry + uy; positions[o + 11] = p.z - rz + uz;
      const r = p.r * fade, g = p.g * fade, b = p.b * fade;
      for (let k = 0; k < 12; k += 3) {
        colors[o + k] = r;
        colors[o + k + 1] = g;
        colors[o + k + 2] = b;
      }
      p._written = true;
    }
    aliveCount = alive;
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.color.needsUpdate = true;
  }

  // --- aurora ---------------------------------------------------------------
  const AURORA = [
    { r: 150, h: 170, y: 30, th: 0.0, len: 1.1, speed: 0.05 },
    { r: 215, h: 200, y: 40, th: -0.7, len: 0.9, speed: -0.035 },
    { r: 215, h: 190, y: 45, th: 0.75, len: 0.9, speed: 0.04 },
    { r: 120, h: 140, y: 55, th: -0.35, len: 0.7, speed: -0.06 },
    { r: 270, h: 220, y: 50, th: 0.3, len: 1.3, speed: 0.03 },
  ];
  const auroraGroup = new THREE.Group();
  const auroraMats = [];
  AURORA.forEach((a) => {
    const mat = makeMaterial({
      map: T.aurora, additive: true, unlit: true, fog: false, side: THREE.DoubleSide,
      uvScroll: new THREE.Vector2(0, 0), opacity: 0,
    });
    const geo = scaleUv(
      new THREE.CylinderGeometry(a.r, a.r, a.h, 14, 1, true, Math.PI + a.th - a.len / 2, a.len),
      3, 1
    );
    const m = new THREE.Mesh(geo, mat);
    m.position.y = a.y + a.h / 2;
    m.frustumCulled = false;
    auroraGroup.add(m);
    auroraMats.push({ mat, speed: a.speed, mesh: m });
  });
  auroraGroup.visible = false;
  group.add(auroraGroup);
  let auroraK = 0;

  function setAurora(k) {
    auroraK = sat(k);
    auroraGroup.visible = auroraK > 0.005;
  }

  // --- haces ----------------------------------------------------------------
  const beamGeoA = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2);
  const beamGeoB = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
  function makeBeam() {
    const mat = makeMaterial({ map: T.beam, additive: true, unlit: true, fog: false, side: THREE.DoubleSide, opacity: 0 });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(beamGeoA, mat));
    g.add(new THREE.Mesh(beamGeoB, mat));
    g.visible = false;
    g.frustumCulled = false;
    g.userData.mat = mat;
    group.add(g);
    return g;
  }
  const beam = makeBeam();
  const pillar = makeBeam();
  const beamFrom = new THREE.Vector3();
  const beamTo = new THREE.Vector3();

  /** Haz entre dos puntos. width <= 0 lo apaga. */
  function setBeam(from, to, width, opacity) {
    if (width <= 0 || opacity <= 0) {
      beam.visible = false;
      return;
    }
    beamFrom.copy(from);
    beamTo.copy(to);
    const len = beamFrom.distanceTo(beamTo);
    beam.position.copy(beamFrom).add(beamTo).multiplyScalar(0.5);
    beam.lookAt(beamTo);
    beam.scale.set(width, width, len);
    beam.visible = true;
    beam.userData.mat.uniforms.uOpacity.value = opacity;
  }

  /** Columna vertical desde un punto hacia el cielo. */
  function setPillar(from, height, width, opacity) {
    if (width <= 0 || opacity <= 0) {
      pillar.visible = false;
      return;
    }
    beamTo.set(from.x, from.y + height, from.z);
    pillar.position.copy(from).add(beamTo).multiplyScalar(0.5);
    pillar.lookAt(beamTo);
    pillar.scale.set(width, width, height);
    pillar.visible = true;
    pillar.userData.mat.uniforms.uOpacity.value = opacity;
  }

  // --- resplandor de impacto ------------------------------------------------
  const glowMat = makeMaterial({ map: T.glow, additive: true, unlit: true, fog: false, opacity: 0, side: THREE.DoubleSide });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat);
  glow.visible = false;
  glow.frustumCulled = false;
  group.add(glow);

  function setGlow(pos, size, opacity) {
    if (size <= 0 || opacity <= 0) {
      glow.visible = false;
      return;
    }
    glow.position.copy(pos);
    glow.scale.set(size, size, 1);
    glow.visible = true;
    glowMat.uniforms.uOpacity.value = opacity;
  }

  // --- ondas de choque ------------------------------------------------------
  const ringGeo = new THREE.RingGeometry(0.8, 1, 28).rotateX(-Math.PI / 2);
  const rings = [];
  for (let i = 0; i < MAX_RINGS; i++) {
    const mat = makeMaterial({ tint: 0xffd27a, additive: true, unlit: true, fog: false, opacity: 0, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    rings.push({ mesh, mat, t: 0, life: 0, maxR: 1 });
  }

  function ring(pos, maxR, life, color) {
    let r = rings.find((x) => !x.mesh.visible);
    if (!r) r = rings[0];
    r.mesh.position.copy(pos);
    r.t = 0;
    r.life = life;
    r.maxR = maxR;
    r.mat.uniforms.uTint.value.setRGB(color[0], color[1], color[2]);
    r.mesh.visible = true;
  }

  // --- glifo de invocación sobre el agua -----------------------------------
  const glyphMat = makeMaterial({ map: T.glyph, additive: true, unlit: true, fog: false, wave: true, opacity: 0, side: THREE.DoubleSide });
  const glyph = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 12, 12).rotateX(-Math.PI / 2), glyphMat);
  glyph.visible = false;
  glyph.frustumCulled = false;
  group.add(glyph);

  function setGlyph(pos, radius, opacity, rot) {
    if (radius <= 0 || opacity <= 0) {
      glyph.visible = false;
      return;
    }
    glyph.position.set(pos.x, pos.y + 0.35, pos.z);
    glyph.scale.set(radius * 2, 1, radius * 2);
    glyph.rotation.y = rot;
    glyph.visible = true;
    glyphMat.uniforms.uOpacity.value = opacity;
  }

  // --- ciclo ----------------------------------------------------------------
  function update(t, dt, camera) {
    updateParticles(dt, camera);
    if (auroraGroup.visible) {
      for (let i = 0; i < auroraMats.length; i++) {
        const a = auroraMats[i];
        a.mat.uniforms.uUvScroll.value.x += a.speed * dt;
        const flick = 0.72 + 0.28 * Math.sin(t * 1.3 + i * 1.7);
        a.mat.uniforms.uOpacity.value = auroraK * flick;
        a.mesh.rotation.y = Math.sin(t * 0.21 + i) * 0.07;
      }
    }
    for (const r of rings) {
      if (!r.mesh.visible) continue;
      r.t += dt;
      const k = r.t / r.life;
      if (k >= 1) {
        r.mesh.visible = false;
        continue;
      }
      const s = 0.5 + (r.maxR - 0.5) * (1 - Math.pow(1 - k, 2));
      r.mesh.scale.set(s, 1, s);
      r.mat.uniforms.uOpacity.value = 1 - k;
    }
    if (glow.visible) glow.quaternion.copy(camera.quaternion);
  }

  function reset() {
    rnd = mulberry32(seed);
    for (const p of P) {
      p.alive = false;
      p._written = false;
    }
    for (let k = 0; k < positions.length; k++) positions[k] = 0;
    cursor = 0;
    aliveCount = 0;
    for (const r of rings) r.mesh.visible = false;
    beam.visible = false;
    pillar.visible = false;
    glow.visible = false;
    glyph.visible = false;
    auroraGroup.visible = false;
    auroraK = 0;
    pGeo.attributes.position.needsUpdate = true;
  }

  function stats() {
    return { particles: aliveCount, max: MAX_PARTICLES };
  }

  return {
    group,
    burst,
    update,
    reset,
    stats,
    setAurora,
    setBeam,
    setPillar,
    setGlow,
    ring,
    setGlyph,
  };
}
