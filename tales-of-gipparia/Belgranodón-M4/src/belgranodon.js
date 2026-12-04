// Belgranodon: guardián low poly inspirado en el Monumento Nacional a la Bandera
// de Rosario, reinterpretado como una criatura mecánica de cuatro patas.
// Ejes locales: +Y arriba, +Z hacia el frente (la terraza y la boss).
import * as THREE from 'three';
import { GeoBuilder, mergeGeos, flagGeometry } from './geo.js';
import { makeMaterial, globalUniforms } from './ps1.js';

const HIP = [
  [-6.5, 0, 5.5],
  [6.5, 0, 5.5],
  [6.5, 0, -5.5],
  [-6.5, 0, -5.5],
];
const BODY_Y = 15;
const THIGH_LEN = Math.hypot(10, 9);
const THIGH_PHI = Math.atan2(9, 10);
const KNEE = [0, 10, 9];
const ANKLE = [0, -30, 2];
const FLAG_W = 9;
const FLAG_H = 5.4;
const POLE_TOP = [0, 18.6, 0];

function rayGeometry(count, r0, rLong, rShort, halfWidth) {
  const gb = new GeoBuilder();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r1 = i % 2 === 0 ? rLong : rShort;
    const ca = Math.cos(a), sa = Math.sin(a);
    const pa = a + Math.PI / 2;
    const bx = Math.cos(pa) * halfWidth, by = Math.sin(pa) * halfWidth;
    gb.tri(
      [ca * r0 + bx, sa * r0 + by, 0],
      [ca * r1, sa * r1, 0],
      [ca * r0 - bx, sa * r0 - by, 0],
      [0, 0], [0.5, 1], [1, 0]
    );
  }
  return gb.build();
}

export function createBelgranodon({ textures: T }) {
  const root = new THREE.Group();
  root.name = 'belgranodon';

  // --- materiales ---
  const M = {
    stone: makeMaterial({ map: T.stone, vertexColors: true }),
    stoneLight: makeMaterial({ map: T.stoneLight, vertexColors: true }),
    stoneDark: makeMaterial({ map: T.stoneDark, vertexColors: true }),
    fluted: makeMaterial({ map: T.fluted, vertexColors: true }),
    stairs: makeMaterial({ map: T.stairs, vertexColors: true }),
    gold: makeMaterial({ map: T.gold, vertexColors: true, emissive: 0x241800 }),
    stripes: makeMaterial({ map: T.flagStripes, vertexColors: true }),
    relief: makeMaterial({ map: T.relief }),
    grille: makeMaterial({ map: T.grille }),
    visor: makeMaterial({ map: T.visor }),
    eye: makeMaterial({ tint: 0xffd24a, unlit: true, fog: false }),
    sun: makeMaterial({ map: T.sunFace, alphaTest: 0.5, unlit: true, fog: false }),
    rays: makeMaterial({ tint: 0xf2c040, unlit: true, fog: false, side: THREE.DoubleSide }),
    glow: makeMaterial({ map: T.glow, additive: true, unlit: true, fog: false }),
  };

  // --- cuerpo ---
  const body = new THREE.Group();
  body.position.y = BODY_Y;
  root.add(body);

  const hull = new GeoBuilder().setUvScale(0.25);
  hull.taper(20, 16.5, 17, 14, 9, -4.5);
  hull.setColor(0xcfc8c0).taper(13, 11, 18.5, 15.3, 3, -7.5);
  hull.setColor(0xffffff);
  const hullGeo = hull.build();

  const wings = [];
  const wingGold = [];
  for (const s of [-1, 1]) {
    const w = new GeoBuilder().setUvScale(0.25).taper(4.2, 11, 1.6, 7, 11, -3).build();
    const wg = new GeoBuilder().setUvScale(0.25).box(2.2, 0.8, 7.4, 7.8).build();
    for (const g of [w, wg]) {
      g.rotateZ(-0.42 * s);
      g.translate(11.4 * s, 0, 0);
    }
    wings.push(w);
    wingGold.push(wg);
  }

  // caderas: un bloque en cada unión con la pata (se fusionan en una sola malla)
  const hipParts = HIP.map(([hx, , hz]) => {
    const g = new GeoBuilder().setUvScale(0.25).box(6.2, 6.2, 6.2, -3.1).build();
    g.translate(hx, 0, hz);
    return g;
  });
  const hipGeo = mergeGeos(hipParts);

  const gold = new GeoBuilder().setUvScale(0.25);
  gold.box(17.7, 0.7, 14.7, 4.2);
  gold.box(20.6, 0.7, 17.1, -5.2);

  const belt = new GeoBuilder().setUvScale(0.385);
  belt.taper(19.7, 16.3, 19.0, 15.6, 2.6, -1.3, { noTop: true, noBottom: true });

  // proa: cuatro tramos convexos que curvan hacia atrás y arriba
  const prow = new GeoBuilder().setUvScale(0.385);
  const segs = [
    [[0, -3], [4, -4.5], [4, 1.5], [0, 2.5]],
    [[4, -4.5], [9, -1], [8, 3.5], [4, 1.5]],
    [[9, -1], [13, 5], [12, 7.5], [8, 3.5]],
    [[13, 5], [14.5, 9], [12, 7.5]],
  ];
  for (const s of segs) prow.prismXY(s, -1.3, 1.3);
  const prowGeo = prow.build();
  prowGeo.rotateY(Math.PI / 2);
  prowGeo.translate(0, 0, -8.2);

  // escudo frontal con relieve y marco dorado
  const shieldPts = [[-5.2, 4.6], [5.2, 4.6], [5.8, -1.5], [0, -8.6], [-5.8, -1.5]];
  const shield = new GeoBuilder().setUvScale(1 / 13.2).prismXY(shieldPts, 8.6, 9.5, { noBack: true }).build();
  const framePts = shieldPts.map((p) => [p[0] * 1.07, p[1] * 1.06 - 0.2]);
  const frame = new GeoBuilder().setUvScale(0.25).prismXY(framePts, 8.3, 8.9, { noBack: true }).build();

  body.add(new THREE.Mesh(mergeGeos([hullGeo, ...wings]), M.stone));
  body.add(new THREE.Mesh(hipGeo, M.stoneDark));
  body.add(new THREE.Mesh(mergeGeos([gold.build(), ...wingGold, frame]), M.gold));
  body.add(new THREE.Mesh(mergeGeos([belt.build(), prowGeo]), M.stripes));
  body.add(new THREE.Mesh(shield, M.relief));

  // --- torre (se despliega telescópicamente) ---
  const torso = new THREE.Group();
  torso.position.y = 4.5;
  body.add(torso);

  const lower = new GeoBuilder().setUvScale(0.25);
  lower.taper(9, 8, 6.4, 5.8, 17, 0);
  const lowerMesh = new THREE.Mesh(lower.build(), M.stoneLight);
  torso.add(lowerMesh);

  const head = new THREE.Group();
  torso.add(head);

  const hg = new GeoBuilder().setUvScale(0.25);
  hg.box(6.4, 3, 5.8, 17);            // bloque inferior de la cabeza
  hg.box(5.6, 4, 4.8, 20);            // tramo retraído de la visera
  hg.box(7.0, 4, 6.6, 24);            // bloque superior con ceja saliente
  hg.box(7.2, 1.2, 6.6, 28);          // corona
  hg.box(5.4, 1.4, 5.0, 29.2);
  hg.box(3.4, 1.6, 3.2, 30.6);
  const headMesh = new THREE.Mesh(hg.build(), M.stoneLight);
  head.add(headMesh);

  const visor = new GeoBuilder().setUvScale(0.5).box(5.62, 4.02, 4.82, 19.99, { noTop: true, noBottom: true }).build();
  head.add(new THREE.Mesh(visor, M.visor));

  const brow = new GeoBuilder().setUvScale(0.25);
  brow.hexa(
    [-3.5, 23.4, 3.3], [3.5, 23.4, 3.3], [3.5, 23.4, 2.4], [-3.5, 23.4, 2.4],
    [-3.5, 24.4, 4.3], [3.5, 24.4, 4.3], [3.5, 24.4, 2.4], [-3.5, 24.4, 2.4]
  );
  const browMesh = new THREE.Mesh(brow.build(), M.gold);
  head.add(browMesh);

  const grille = new GeoBuilder().setUvScale(0.5).box(2.4, 1.6, 0.3, 17.7).build();
  grille.translate(0, 0, 2.95);
  head.add(new THREE.Mesh(grille, M.grille));

  const hgGold = new GeoBuilder().setUvScale(0.25);
  hgGold.box(6.9, 0.8, 6.3, 16.4);
  hgGold.box(7.4, 0.5, 6.8, 27.7);
  hgGold.taper(1.5, 1.5, 0.3, 0.3, 3.2, 32.2);
  head.add(new THREE.Mesh(hgGold.build(), M.gold));

  // ojos luminosos
  const eyeGeo = new GeoBuilder().box(1.5, 1.25, 0.2, 0).build();
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(eyeGeo, M.eye);
    e.position.set(1.35 * s, 21.3, 2.45);
    head.add(e);
    eyes.push(e);
  }

  // --- Sol de Mayo: núcleo energético ---
  const sunGroup = new THREE.Group();
  torso.add(sunGroup);
  const sunDisc = new THREE.Mesh(new GeoBuilder().disc(2.4, 16, 0, 0.5, { noBack: true }).build(), M.sun);
  sunGroup.add(sunDisc);
  const rays = new THREE.Mesh(rayGeometry(16, 2.55, 4.7, 3.8, 0.62), M.rays);
  rays.position.z = 0.2;
  sunGroup.add(rays);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), M.glow);
  glow.position.z = 0.05;
  glow.visible = false;
  sunGroup.add(glow);

  // --- patas ---
  const legs = [];
  const thighGeo = new GeoBuilder().setUvScale(0.25).taper(6.4, 6.4, 5.2, 5.2, THIGH_LEN, 0).build();
  thighGeo.rotateX(THIGH_PHI);
  const kneeGeo = new GeoBuilder().setUvScale(0.25).box(6.8, 5.4, 6.8, -2.7).build();
  const shinGeo = new GeoBuilder().setUvScale(1 / 6).hexa(
    [-3.5, -30, 5.5], [3.5, -30, 5.5], [3.5, -30, -1.5], [-3.5, -30, -1.5],
    [-2.7, 0, 2.7], [2.7, 0, 2.7], [2.7, 0, -2.7], [-2.7, 0, -2.7]
  ).build();
  const pylonGeo = new GeoBuilder().setUvScale(0.25).taper(5.8, 5.8, 1.6, 1.6, 11, 0).build();
  const pylonGoldGeo = new GeoBuilder().setUvScale(0.25).box(6.5, 0.8, 6.5, -0.4).box(2.1, 0.8, 2.1, 10.4).box(0.36, 7.4, 0.36, 10.8).build();
  const footGeo = new GeoBuilder().setUvScale(0.25).box(11, 2.2, 11, -3).box(9.2, 1.6, 9.2, -1).box(7.6, 1.2, 7.6, 0.6).build();
  const stairsGeo = new GeoBuilder().setUvScale(1 / 4).hexa(
    [-2.1, -3, 3.6], [2.1, -3, 3.6], [2.1, -3, 11.4], [-2.1, -3, 11.4],
    [-2.1, 1.8, 3.6], [2.1, 1.8, 3.6], [2.1, -3, 11.4], [-2.1, -3, 11.4]
  ).build();

  for (let i = 0; i < 4; i++) {
    const [hx, hy, hz] = HIP[i];
    const yaw = Math.atan2(hx * 0.78, hz * 0.62);
    const legYaw = new THREE.Group();
    legYaw.position.set(hx, BODY_Y + hy, hz);
    legYaw.rotation.y = yaw;
    root.add(legYaw);

    const thigh = new THREE.Group();
    legYaw.add(thigh);
    thigh.add(new THREE.Mesh(thighGeo, M.stone));

    const knee = new THREE.Group();
    knee.position.set(KNEE[0], KNEE[1], KNEE[2]);
    thigh.add(knee);
    knee.add(new THREE.Mesh(mergeGeos([kneeGeo, pylonGeo]), M.stoneLight));
    knee.add(new THREE.Mesh(pylonGoldGeo, M.gold));
    knee.add(new THREE.Mesh(shinGeo, M.fluted));

    const ankle = new THREE.Group();
    ankle.position.set(ANKLE[0], ANKLE[1], ANKLE[2]);
    knee.add(ankle);
    ankle.add(new THREE.Mesh(footGeo, M.stone));
    ankle.add(new THREE.Mesh(stairsGeo, M.stairs));

    const poleTop = new THREE.Object3D();
    poleTop.position.set(POLE_TOP[0], POLE_TOP[1], POLE_TOP[2]);
    knee.add(poleTop);

    const footMark = new THREE.Object3D();
    footMark.position.set(0, -3, 0);
    ankle.add(footMark);

    legs.push({ legYaw, thigh, knee, ankle, poleTop, footMark, yaw, phase: i * 1.57 });
  }

  // --- banderas (hijas de la raíz: siempre orientadas por el viento) ---
  const flags = [];
  const flagGeo = flagGeometry(FLAG_W, FLAG_H, 8, 3);
  for (let i = 0; i < 4; i++) {
    const mat = makeMaterial({ map: T.flag, flag: true, side: THREE.DoubleSide, fog: false, unlit: true });
    mat.uniforms.uUnfurl = { value: 0 };
    const f = new THREE.Mesh(flagGeo, mat);
    f.visible = false;
    root.add(f);
    flags.push(f);
  }

  // --- estado y animación ---
  const state = {
    tower: 1,
    charge: 0,
    eyeGlow: 0,
    spin: 0,
    bodyDip: 0,
  };
  const tmp = new THREE.Vector3();

  function setTower(s) {
    state.tower = s;
    lowerMesh.scale.y = s;
    head.position.y = 17 * (s - 1);
    sunGroup.position.set(0, 7.5 * s, 3.95);
  }

  function setLegPose(i, lift, footPitch = 0) {
    const L = legs[i];
    const a1 = lift * 0.42;
    const a2 = -lift * 0.85;
    L.thigh.rotation.x = a1;
    L.knee.rotation.x = a2;
    L.ankle.rotation.x = -(a1 + a2) + footPitch;
  }

  function setFlagUnfurl(i, v) {
    const f = flags[i];
    f.material.uniforms.uUnfurl.value = v;
    f.visible = v > 0.001;
  }

  function setCharge(c) {
    state.charge = c;
    const s = 1 + 0.75 * c;
    rays.scale.set(s, s, 1);
    M.glow.uniforms.uOpacity.value = Math.min(1, c * 1.2);
    glow.visible = c > 0.01;
    M.sun.uniforms.uFlash.value = Math.max(0, c - 0.55) * 1.4;
    M.rays.uniforms.uFlash.value = Math.max(0, c - 0.7) * 2.0;
    const k = Math.min(1, c);
    M.eye.uniforms.uTint.value.setRGB(1 + k, 0.82 + 0.18 * k, 0.29 + 0.71 * k);
  }

  function setSunFlash(v) {
    M.sun.uniforms.uFlash.value = v;
    M.rays.uniforms.uFlash.value = v;
  }

  function setBodyDip(v) {
    state.bodyDip = v;
  }

  function update(t, dt) {
    // balanceo de las patas y del cuerpo
    for (let i = 0; i < 4; i++) {
      const L = legs[i];
      const sway = Math.sin(t * 0.9 + L.phase) * 0.035;
      L.legYaw.rotation.y = L.yaw + sway;
    }
    body.position.y = BODY_Y + Math.sin(t * 0.7) * 0.25 - state.bodyDip;
    // giro del sol: lento en reposo, acelerando con la carga
    state.spin += dt * (0.35 + 3.2 * state.charge * state.charge);
    rays.rotation.z = state.spin;
    // las banderas siguen la punta del mástil de cada rodilla
    root.updateMatrixWorld(true);
    for (let i = 0; i < 4; i++) {
      legs[i].poleTop.getWorldPosition(tmp);
      root.worldToLocal(tmp);
      flags[i].position.copy(tmp);
    }
  }

  function sunWorldPosition(target) {
    return sunGroup.getWorldPosition(target);
  }

  function footWorldPosition(i, target) {
    return legs[i].footMark.getWorldPosition(target);
  }

  function kneeWorldPosition(i, target) {
    return legs[i].knee.getWorldPosition(target);
  }

  setTower(1);
  setCharge(0);

  return {
    root,
    body,
    torso,
    head,
    sunGroup,
    rays,
    glow,
    eyes,
    flags,
    legs,
    materials: M,
    state,
    setTower,
    setLegPose,
    setFlagUnfurl,
    setCharge,
    setSunFlash,
    setBodyDip,
    update,
    sunWorldPosition,
    footWorldPosition,
    kneeWorldPosition,
    globals: globalUniforms,
  };
}
