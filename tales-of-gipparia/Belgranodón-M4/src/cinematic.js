// Dirección cinematográfica: línea de tiempo de 40 s en los 8 tramos del spec.
// El director es dueño del reloj de la secuencia, aplica el estado de cada
// subsistema en función de t y dispara los eventos puntuales (sonidos, partículas,
// llamadas al combate) cuando el reloj los cruza.
import * as THREE from 'three';
import { smooth, prog, pulse, lerp, easeOut, easeIn, easeInOut, sat, noise1 } from './util.js';
import { BOSS_POS, GUARDIAN_POS } from './world.js';
import { boostCursor, BOOST_WINDOW } from './combat.js';

export const DURATION = 40;

export const SECTIONS = [
  { id: 1, t0: 0, t1: 4, name: 'Escenario de combate y presentación de la boss' },
  { id: 2, t0: 4, t1: 7, name: 'Activación de la invocación. Oscurecimiento del entorno' },
  { id: 3, t0: 7, t1: 14, name: 'El Paraná comienza a agitarse. Belgranodon emerge del agua' },
  { id: 4, t0: 14, t1: 20, name: 'Travelling alrededor del guardián. Despliegue de banderas' },
  { id: 5, t0: 20, t1: 26, name: 'Acumulación de energía en el Sol de Mayo' },
  { id: 6, t0: 26, t1: 30, name: 'Aurora Celestial: descarga de energía sagrada' },
  { id: 7, t0: 30, t1: 34, name: 'Impacto, partículas, retroceso y daño' },
  { id: 8, t0: 34, t1: 40, name: 'Aplicación de debuffs y regreso al escenario de combate' },
];

/** Tiempos clave (segundos). */
export const T = {
  summonStart: 4.0,
  bossGuard: 4.6,
  glyphOn: 4.8,
  emergeStart: 7.5,
  steps: [8.7, 10.0, 11.3, 12.6],
  emergeEnd: 13.3,
  towerStart: 14.5,
  towerEnd: 17.6,
  flags: [15.6, 16.3, 17.0, 17.7],
  flagDur: 0.9,
  chargeStart: 20.0,
  chargeEnd: 25.8,
  discharge: 26.0,
  beamStart: 27.4,
  impact: 30.0,
  damageNumber: 30.3,
  beamEnd: 31.8,
  bossRecover: 32.6,
  hudPost: 32.3,            // vuelve la placa de la boss (con el HP ya descontado)
  returnStart: 33.4,
  debuffs: [34.6, 35.4, 36.2, 37.0],
  statsOn: 37.6,
  hintOn: 38.2,
  sinkStart: 35.6,
  sinkEnd: 39.6,
};

const HIDDEN_Y = -62;   // raíz del guardián totalmente bajo el agua
const STAND_Y = 3;      // de pie en el río: las plantas quedan 5 unidades sumergidas
const STEP_LEGS = [0, 3, 1, 2];
const DEBUFF_ORDER = ['slow', 'def', 'spr', 'inf'];
const DEBUFF_COLORS = {
  slow: [0.5, 0.8, 1.0],
  def: [1.0, 0.4, 0.35],
  spr: [0.7, 0.5, 1.0],
  inf: [1.0, 0.75, 0.3],
};
const HINT = 'A GOLPE / S AURORA / ENTER REPETIR';

// --- cámara -----------------------------------------------------------------
const CENTER = { x: GUARDIAN_POS.x, y: 26, z: GUARDIAN_POS.z };

function orbit(thetaDeg, r, h) {
  const a = (thetaDeg * Math.PI) / 180;
  return [CENTER.x + Math.sin(a) * r, h, CENTER.z + Math.cos(a) * r];
}

/**
 * Planos. Cada plano es un corte; dentro del plano la cámara se mueve siempre.
 * keys: [t, px, py, pz, lx, ly, lz, fov]  (interpolación Catmull-Rom)
 * orbit: [t, thetaGrados, radio, altura, miraY, fov] alrededor del guardián
 */
const SHOTS = [
  {
    name: 'batalla', t0: 0, t1: 7,
    keys: [
      [0, -3.2, 5.0, 15.5, 3.6, 5.0, 1.5, 48],
      [4, 0.6, 5.6, 11.2, 4.2, 4.8, 1.5, 48],
      [7, -7, 9.5, 21, 0, 9, -40, 56],
    ],
  },
  {
    name: 'emergencia', t0: 7, t1: 14,
    keys: [
      [7, -30, 3.8, -14, 0, 4, -75, 60],
      [10, -34, 4.6, -22, 0, 14, -75, 60],
      [14, -46, 9, -22, 0, 29, -75, 60],
    ],
  },
  {
    name: 'travelling', t0: 14, t1: 20,
    orbit: [
      [14, -35, 78, 12, 4, 55],
      [17, -110, 92, 30, 4, 55],
      [20, -200, 96, 44, 4, 55],
    ],
  },
  {
    name: 'carga', t0: 20, t1: 26,
    keys: [
      [20, 10, 33, -30, 0, 31, -71, 50],
      [23, 5, 32, -48, 0, 30.5, -71, 42],
      [26, 2.5, 31, -58, 0, 30.2, -71, 34],
    ],
  },
  {
    name: 'descarga', t0: 26, t1: 30,
    keys: [
      [26, 8.5, 7.4, 11.5, 0, 24, -75, 50],
      [28, 8.0, 6.9, 10.2, 1, 22, -62, 52],
      [30, 7.4, 6.4, 9.0, 3, 16, -40, 55],
    ],
  },
  {
    name: 'impacto', t0: 30, t1: 40,
    keys: [
      [30, 0.5, 4.9, 7.2, 4.5, 5.0, 1.0, 56],
      [32, -3.5, 6.0, 10.5, 4.2, 4.7, 0.2, 50],
      [34, -5, 7, 14.5, 4.0, 4.8, 1.0, 48],
      [40, 0, 6.5, 16, 4.3, 4.9, 1.5, 46],
    ],
  },
];

function catmull(p0, p1, p2, p3, u) {
  const u2 = u * u;
  const u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}

/** Evalúa la cámara de un plano en el tiempo t. */
export function cameraAt(t, out = { pos: [0, 0, 0], look: [0, 0, 0], fov: 50 }) {
  let shot = SHOTS[SHOTS.length - 1];
  for (const s of SHOTS) {
    if (t >= s.t0 && t < s.t1) {
      shot = s;
      break;
    }
  }
  const K = shot.keys || shot.orbit;
  let i = 0;
  while (i < K.length - 2 && t >= K[i + 1][0]) i++;
  const k1 = K[i];
  const k2 = K[i + 1];
  const k0 = K[Math.max(0, i - 1)];
  const k3 = K[Math.min(K.length - 1, i + 2)];
  const u = sat((t - k1[0]) / (k2[0] - k1[0]));
  if (shot.orbit) {
    const th = catmull(k0[1], k1[1], k2[1], k3[1], u);
    const r = catmull(k0[2], k1[2], k2[2], k3[2], u);
    const h = catmull(k0[3], k1[3], k2[3], k3[3], u);
    out.pos = orbit(th, r, h);
    out.look = [CENTER.x, CENTER.y + catmull(k0[4], k1[4], k2[4], k3[4], u), CENTER.z];
    out.fov = catmull(k0[5], k1[5], k2[5], k3[5], u);
  } else {
    for (let c = 0; c < 3; c++) {
      out.pos[c] = catmull(k0[1 + c], k1[1 + c], k2[1 + c], k3[1 + c], u);
      out.look[c] = catmull(k0[4 + c], k1[4 + c], k2[4 + c], k3[4 + c], u);
    }
    out.fov = catmull(k0[7], k1[7], k2[7], k3[7], u);
  }
  return out;
}

export function shotNameAt(t) {
  for (const s of SHOTS) if (t >= s.t0 && t < s.t1) return s.name;
  return SHOTS[SHOTS.length - 1].name;
}

export function sectionAt(t) {
  for (const s of SECTIONS) if (t >= s.t0 && t < s.t1) return s.id;
  return SECTIONS[SECTIONS.length - 1].id;
}

// --- estado del guardián ----------------------------------------------------
function guardianY(t) {
  if (t < T.emergeStart) return HIDDEN_Y;
  if (t < T.emergeEnd) return lerp(HIDDEN_Y, STAND_Y, easeOut(prog(T.emergeStart, T.emergeEnd, t)));
  if (t < T.sinkStart) return STAND_Y + Math.sin((t - T.emergeEnd) * 1.1) * 0.35 * (1 - smooth(T.chargeStart, T.chargeStart + 1, t));
  if (t < T.sinkEnd) return lerp(STAND_Y, HIDDEN_Y, easeIn(prog(T.sinkStart, T.sinkEnd, t)));
  return HIDDEN_Y;
}

function guardianLift(t, i) {
  for (let s = 0; s < T.steps.length; s++) {
    if (STEP_LEGS[s] !== i) continue;
    const ts = T.steps[s];
    if (t > ts - 0.6 && t < ts + 0.5) return Math.sin(prog(ts - 0.6, ts + 0.5, t) * Math.PI);
  }
  return 0;
}

function guardianTower(t) {
  const up = lerp(0.35, 1, easeInOut(prog(T.towerStart, T.towerEnd, t)));
  return lerp(up, 0.35, easeInOut(prog(T.sinkStart + 1.0, T.sinkStart + 2.4, t)));
}

function guardianFlag(t, i) {
  return prog(T.flags[i], T.flags[i] + T.flagDur, t) * (1 - prog(T.sinkStart + 0.2, T.sinkStart + 1.2, t));
}

function guardianCharge(t) {
  if (t < T.discharge) return easeIn(prog(T.chargeStart, T.chargeEnd, t));
  if (t < T.beamEnd) return 1;
  return 1 - prog(T.beamEnd, T.returnStart, t);
}

function guardianDip(t) {
  return 2.5 * pulse(t, 19.3, 0.5, 20.6, 0.5)
    + 3.0 * pulse(t, 25.2, 0.6, 26.8, 0.3)
    + 2.0 * pulse(t, 29.6, 0.3, 31.2, 0.6);
}

function guardianSunFlash(t) {
  return Math.max(pulse(t, T.discharge, 0.12, T.discharge + 1.0, 0.6), pulse(t, T.impact - 0.05, 0.08, T.impact + 0.8, 0.6));
}

// --- mundo y post -----------------------------------------------------------
function nightAt(t) {
  return smooth(T.summonStart, 6.8, t) * (1 - smooth(T.returnStart, 39.4, t));
}

function auroraAt(t) {
  return smooth(T.chargeEnd, 27.6, t) * (1 - smooth(T.beamEnd, 36.0, t));
}

function waveAt(t) {
  const stir = smooth(7.0, 9.6, t);
  return 0.2 + 1.5 * stir * (1 - 0.75 * smooth(26.5, 34.0, t)) * (1 - 0.6 * smooth(35, 40, t));
}

function windAt(t) {
  return 1 + 0.8 * smooth(13, 16, t) * (1 - smooth(33, 38, t));
}

function shakeAt(t) {
  return 0.05
    + 0.28 * smooth(7.2, 9.5, t) * (1 - smooth(13, 14.5, t))
    + 0.14 * pulse(t, T.towerStart, 0.3, T.towerEnd, 0.5)
    + 0.08 * smooth(T.chargeStart, T.chargeEnd, t) * (1 - smooth(26, 27, t))
    + 0.9 * pulse(t, T.impact - 0.1, 0.1, 32.6, 1.6);
}

function bossKnock(t) {
  return pulse(t, T.impact, 0.25, 33.6, 1.4);
}

function postFlashAt(t) {
  return 0.85 * pulse(t, T.discharge, 0.12, T.discharge + 0.9, 0.6)
    + 1.0 * pulse(t, T.impact - 0.05, 0.08, T.impact + 0.6, 0.5);
}

// --- eventos puntuales ------------------------------------------------------
function buildEvents() {
  const ev = [
    { t: 0.0, id: 'start' },
    { t: 0.4, id: 'message', text: 'LA DAMA DE HIERRO NO SE RINDE.', duration: 3.2 },
    { t: T.summonStart, id: 'summon' },
    { t: T.bossGuard, id: 'bossGuard' },
    { t: 7.0, id: 'boostOpen' },
    { t: 7.2, id: 'stone' },
    { t: T.towerStart, id: 'tower' },
    { t: T.chargeStart, id: 'chargeStart' },
    { t: T.discharge, id: 'discharge' },
    { t: T.impact, id: 'impact' },
    { t: T.impact + 0.25, id: 'ring2' },
    { t: T.damageNumber, id: 'damageNumber' },
    { t: T.bossRecover, id: 'bossRecover' },
    { t: T.returnStart, id: 'return' },
    { t: T.statsOn, id: 'stats' },
  ];
  T.steps.forEach((t, i) => ev.push({ t, id: 'step', leg: STEP_LEGS[i] }));
  T.flags.forEach((t, i) => ev.push({ t, id: 'flag', i }));
  T.debuffs.forEach((t, i) => ev.push({ t, id: 'debuff', debuff: DEBUFF_ORDER[i] }));
  ev.sort((a, b) => a.t - b.t);
  return ev;
}

export function createDirector({ world, guardian, boss, fx, combat, audio, camera, pipe }) {
  const EVENTS = buildEvents();
  const S = {
    t: 0,
    running: false,
    next: 0,
    message: null,
    damage: null,
    bossHitUntil: -1,
    bossActUntil: -1,
    extraFlash: 0,
    extraShake: 0,
    music: 'none',
    layers: { waves: 0, rumble: 0, wind: 0, charge: 0, aurora: 0, choir: 0 },
    applied: { waves: -1, rumble: -1, wind: -1, charge: -1, aurora: -1, choir: -1 },
    emit: { charge: 0, spray: 0, sparks: 0 },
    lastY: HIDDEN_Y,
    firedLog: [],
  };

  const cam = { pos: [0, 0, 0], look: [0, 0, 0], fov: 50 };
  const sun = new THREE.Vector3();
  const bossChest = new THREE.Vector3();
  const bossFeet = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const beamEnd = new THREE.Vector3();

  function say(text, duration) {
    S.message = { text, t0: S.t, duration };
  }

  function setMusic(section) {
    S.music = section;
    audio.music(section);
  }

  function reset() {
    combat.reset();
    fx.reset();
    S.t = 0;
    S.running = false;
    S.next = 0;
    S.message = null;
    S.damage = null;
    S.bossHitUntil = -1;
    S.bossActUntil = -1;
    S.extraFlash = 0;
    S.extraShake = 0;
    S.music = 'none';
    S.emit.charge = 0;
    S.emit.spray = 0;
    S.emit.sparks = 0;
    S.lastY = HIDDEN_Y;
    S.firedLog = [];
    for (const k of Object.keys(S.applied)) S.applied[k] = -1;
    guardian.root.visible = false;
    guardian.state.spin = 0;
    guardian.setTower(0.35);
    guardian.setCharge(0);
    guardian.setBodyDip(0);
    guardian.setSunFlash(0);
    for (let i = 0; i < 4; i++) {
      guardian.setFlagUnfurl(i, 0);
      guardian.setLegPose(i, 0);
    }
    guardian.root.position.set(GUARDIAN_POS.x, HIDDEN_Y, GUARDIAN_POS.z);
    boss.setState('idle');
    boss.setFlash(0);
    boss.setOpacity(1);
    boss.mesh.position.copy(BOSS_POS);
    boss.mesh.scale.set(1, 1, 1);
    world.setNight(0);
    world.setAurora(0);
    world.setWave(0.2);
    world.setWind(1);
    pipe.post.uFade.value = 0;
    pipe.post.uFlash.value = 0;
  }

  function start() {
    reset();
    S.running = true;
    update(0);
  }

  function fire(e) {
    S.firedLog.push(e.id + (e.leg !== undefined ? ':' + e.leg : e.i !== undefined ? ':' + e.i : e.debuff ? ':' + e.debuff : ''));
    switch (e.id) {
      case 'start':
        audio.cue('uiStart');
        setMusic('battle');
        break;
      case 'message':
        say(e.text, e.duration);
        break;
      case 'summon':
        combat.beginSummon();
        say('¡EL ACERO NO SE NEGA! BELGRANODON, PREPARA SU INVOCACIÓN.', 3.0);
        audio.cue('summonStart');
        setMusic('summon');
        break;
      case 'bossGuard':
        boss.setState('guard');
        break;
      case 'boostOpen':
        break;
      case 'stone':
        audio.cue('stone');
        break;
      case 'step': {
        audio.cue('footstep');
        guardian.footWorldPosition(e.leg, tmp);
        tmp.y = 0.6;
        fx.burst({
          pos: tmp, count: 46, dir: [0, 1, 0], spread: 0.55, speed: [8, 22], life: [0.6, 1.3],
          size: [1.7, 0.4], color: [0.6, 0.76, 0.92], gravity: 22, cell: 0, jitter: 2.5,
        });
        fx.ring(tmp, 17, 1.3, [0.45, 0.6, 0.78]);
        S.extraShake = Math.max(S.extraShake, 0.5);
        break;
      }
      case 'tower':
        audio.cue('stone');
        break;
      case 'flag':
        audio.cue('flag');
        break;
      case 'chargeStart':
        audio.cue('chargeStart');
        break;
      case 'discharge':
        audio.cue('aurora');
        setMusic('climax');
        guardian.sunWorldPosition(sun);
        fx.burst({
          pos: sun, count: 70, speed: [10, 34], life: [0.6, 1.5], size: [1.3, 0.2],
          color: [1, 0.86, 0.45], drag: 1.2, cell: 0,
        });
        fx.ring(sun, 30, 1.2, [1, 0.85, 0.5]);
        break;
      case 'impact': {
        combat.applySummon();
        // el golpe la deja aturdida hasta que empiezan los debuffs
        combat.stun(T.debuffs[0] - T.impact);
        audio.cue('impact');
        bossChest.copy(BOSS_POS).add(tmp.set(0, 2.2, 0));
        bossFeet.copy(BOSS_POS).add(tmp.set(0, 0.15, 0));
        fx.burst({
          pos: bossChest, count: 130, speed: [6, 32], life: [0.5, 1.4], size: [1.2, 0.2],
          color: [1, 0.86, 0.46], gravity: 12, cell: 0,
        });
        fx.burst({
          pos: bossFeet, count: 34, dir: [0, 1, 0], spread: 0.8, speed: [5, 18], life: [0.8, 1.6],
          size: [0.75, 0.5], color: [0.5, 0.48, 0.45], gravity: 20, cell: 1, jitter: 1.2,
        });
        fx.ring(bossFeet, 15, 0.9, [1, 0.85, 0.5]);
        break;
      }
      case 'ring2':
        bossFeet.copy(BOSS_POS).add(tmp.set(0, 0.15, 0));
        fx.ring(bossFeet, 24, 1.3, [0.7, 0.9, 1]);
        break;
      case 'damageNumber':
        audio.cue('damage');
        break;
      case 'bossRecover':
        boss.setState('recover');
        break;
      case 'return':
        setMusic('victory');
        break;
      case 'debuff':
        combat.applyDebuff(e.debuff);
        bossChest.copy(BOSS_POS).add(tmp.set(0, 2.2, 0));
        fx.burst({
          pos: bossChest, count: 26, speed: [2, 7], life: [0.4, 0.9], size: [0.8, 0.2],
          color: DEBUFF_COLORS[e.debuff], cell: 0, jitter: 1.4,
        });
        break;
      case 'stats':
        break;
      default:
        break;
    }
  }

  /** Traduce los eventos del combate a sonido, mensajes y efectos. */
  function handleCombatEvents() {
    for (const e of combat.drain()) {
      if (e.type === 'boost') {
        audio.cue('boostTick', { boost: e.value });
        audio.setBoost(e.value);
      } else if (e.type === 'penalty') {
        audio.cue('boostPenalty');
        audio.setBoost(e.value);
      } else if (e.type === 'status') {
        audio.cue('status', { index: e.index });
      } else if (e.type === 'damage') {
        if (e.kind === 'summon') {
          S.damage = { value: e.value, t0: T.damageNumber, x: 160, y: 96 };
        } else {
          S.damage = { value: e.value, t0: S.t, x: 178, y: 86 };
          audio.cue('attack');
          audio.cue('damage');
          S.bossHitUntil = S.t + 0.9;
          S.extraShake = Math.max(S.extraShake, 0.25);
        }
      } else if (e.type === 'bossAct') {
        audio.cue('bossAct');
        S.bossActUntil = S.t + 1.3;
        if (e.skill) {
          say('CARTERAZO: 350 DE DAÑO', 1.8);
          S.extraFlash = 0.3;
          S.extraShake = Math.max(S.extraShake, 0.4);
        } else {
          say('NO LE ALCANZA EL MP', 1.8);
        }
      } else if (e.type === 'over') {
        if (e.result === 'victory') {
          say('THE IRON LADY CAYO', 1e9);
          setMusic('victory');
        } else {
          say('DERROTA', 1e9);
          setMusic('none');
        }
      }
    }
  }

  function applyCamera(t) {
    cameraAt(t, cam);
    const sh = shakeAt(t) + S.extraShake;
    const p = cam.pos;
    const l = cam.look;
    camera.position.set(
      p[0] + noise1(t * 9.0, 1) * sh,
      p[1] + noise1(t * 11.0, 2) * sh,
      p[2] + noise1(t * 8.0, 3) * sh * 0.5
    );
    camera.lookAt(
      l[0] + noise1(t * 7.0, 4) * sh * 0.6,
      l[1] + noise1(t * 6.0, 5) * sh * 0.6,
      l[2]
    );
    camera.fov = cam.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }

  function applyGuardian(t, dt) {
    const y = guardianY(t);
    guardian.root.visible = t >= T.emergeStart - 0.2 && t < T.sinkEnd;
    guardian.root.position.set(GUARDIAN_POS.x, y, GUARDIAN_POS.z);
    guardian.setTower(guardianTower(t));
    guardian.setCharge(guardianCharge(t));
    guardian.setBodyDip(guardianDip(t));
    guardian.setSunFlash(guardianSunFlash(t));
    for (let i = 0; i < 4; i++) {
      guardian.setFlagUnfurl(i, guardianFlag(t, i));
      guardian.setLegPose(i, guardianLift(t, i));
    }
    guardian.update(t, dt);
    S.lastY = y;
  }

  function applyBoss(t, dt) {
    let st;
    if (t < T.bossGuard) st = 'idle';
    else if (t < T.impact) st = 'guard';
    else if (t < T.bossRecover) st = 'hit';
    else if (t < T.bossRecover + 1.8) st = 'recover';
    else st = 'idle';
    if (t >= T.returnStart) {
      if (combat.over === 'victory') st = 'recover';
      else if (combat.over === 'defeat') st = 'idle';
      else if (t < S.bossHitUntil) st = 'hit';
      else if (t < S.bossActUntil) st = 'guard';
      else st = 'idle';
    }
    if (st !== boss.state) boss.setState(st);
    const knock = bossKnock(t);
    boss.mesh.position.set(BOSS_POS.x, BOSS_POS.y, BOSS_POS.z - 2.4 * knock);
    const squash = 1 - 0.12 * pulse(t, T.impact, 0.15, T.impact + 1.0, 0.5);
    boss.mesh.scale.set(1, squash, 1);
    boss.setFlash(Math.max(pulse(t, T.impact - 0.05, 0.05, T.impact + 0.7, 0.6), t < S.bossHitUntil ? 0.5 : 0));
    boss.update(dt, t);
    boss.billboard(camera);
  }

  function applyWorld(t) {
    world.setNight(nightAt(t));
    world.setAurora(auroraAt(t));
    world.setWave(waveAt(t));
    world.setWind(windAt(t));
  }

  function applyFx(t, dt) {
    fx.setAurora(auroraAt(t));
    fx.setGlyph(GUARDIAN_POS, 34, smooth(T.glyphOn, 6.4, t) * (1 - smooth(14.0, 16.0, t)), t * 0.6);
    guardian.sunWorldPosition(sun);
    const pw = pulse(t, T.discharge, 0.5, 28.4, 0.8);
    fx.setPillar(sun, 240, 10 * pw, 0.9 * pw);
    // el haz sigue a la boss mientras la empuja hacia atrás
    bossChest.copy(BOSS_POS).add(tmp.set(0, 2.2, -2.4 * bossKnock(t)));
    const bp = easeInOut(prog(T.beamStart, T.impact, t));
    const bw = (2.0 + 4.0 * bp + 2.5 * smooth(29.4, 30.2, t)) * (1 - smooth(T.beamEnd - 0.4, T.beamEnd + 0.1, t));
    beamEnd.copy(sun).lerp(bossChest, bp);
    const flick = 0.85 + 0.15 * Math.sin(t * 40);
    fx.setBeam(sun, beamEnd, t >= T.beamStart && t < T.beamEnd + 0.1 ? bw : 0, flick);
    const g = pulse(t, T.impact - 0.1, 0.25, T.beamEnd + 0.2, 1.2);
    // resplandor detrás de la boss: la silueta queda a contraluz
    fx.setGlow(tmp.set(BOSS_POS.x, BOSS_POS.y + 2.4, BOSS_POS.z - 3.6), 8 * g, 0.7 * g);

    // emisores continuos
    if (t >= T.chargeStart && t < T.discharge + 0.4) {
      S.emit.charge += dt * (18 + 40 * guardianCharge(t));
      const n = Math.floor(S.emit.charge);
      if (n > 0) {
        S.emit.charge -= n;
        fx.burst({
          pos: sun, count: n, shell: 15, speed: [0, 0], seek: sun, seekSpeed: 12, life: [0.9, 1.5],
          size: [0.9, 0.25], color: [1, 0.82, 0.36], cell: 0,
        });
      }
    }
    if (t >= T.emergeStart && t < T.emergeEnd + 0.5) {
      const vy = Math.abs(guardianY(t + 0.05) - guardianY(t - 0.05)) / 0.1;
      S.emit.spray += dt * Math.min(90, 12 + vy * 6);
      const n = Math.floor(S.emit.spray);
      if (n > 0) {
        S.emit.spray -= n;
        tmp.set(GUARDIAN_POS.x, 0.6, GUARDIAN_POS.z);
        fx.burst({
          pos: tmp, count: n, dir: [0, 1, 0], spread: 0.6, speed: [5, 16], life: [0.7, 1.4],
          size: [1.4, 0.4], color: [0.55, 0.7, 0.86], gravity: 18, cell: 0, jitter: 11,
        });
      }
    }
    if (t >= T.impact && t < T.beamEnd) {
      S.emit.sparks += dt * 70;
      const n = Math.floor(S.emit.sparks);
      if (n > 0) {
        S.emit.sparks -= n;
        fx.burst({
          pos: bossChest, count: n, speed: [4, 22], life: [0.3, 0.9], size: [1.0, 0.2],
          color: [1, 0.88, 0.5], gravity: 9, cell: 0, jitter: 1.2,
        });
      }
    }
    fx.update(t, dt, camera);
  }

  function applyPost(t, dt) {
    const flash = Math.min(1, postFlashAt(t) + S.extraFlash);
    pipe.post.uFlash.value = flash;
    pipe.post.uFade.value = 1 - smooth(0, 0.8, t);
    S.extraFlash = Math.max(0, S.extraFlash - dt * 1.4);
    S.extraShake = Math.max(0, S.extraShake - dt * 1.6);
  }

  function applyAudio(t) {
    const L = S.layers;
    L.waves = 0.25 + 0.75 * smooth(7.0, 9.5, t) * (1 - 0.6 * smooth(33, 39, t));
    L.rumble = 0.9 * pulse(t, 7.0, 1.0, 14.5, 2.0)
      + 0.5 * pulse(t, T.towerStart, 0.3, T.towerEnd, 0.8)
      + 0.8 * pulse(t, T.impact - 0.2, 0.1, 32.5, 1.5);
    L.wind = 0.2 + 0.6 * smooth(13, 16, t) * (1 - smooth(33, 38, t));
    L.charge = smooth(T.chargeStart, T.chargeEnd, t) * (1 - smooth(26.0, 26.6, t));
    L.aurora = auroraAt(t);
    L.choir = smooth(19, 23, t) * (1 - smooth(32, 35, t));
    for (const k of Object.keys(L)) {
      if (Math.abs(L[k] - S.applied[k]) > 0.02) {
        S.applied[k] = L[k];
        audio.setLayer(k, L[k]);
      }
    }
  }

  /** Avanza la secuencia dt segundos y aplica todo el estado. */
  function update(dt) {
    if (!S.running) return;
    S.t += dt;
    combat.step(dt);
    while (S.next < EVENTS.length && EVENTS[S.next].t <= S.t) fire(EVENTS[S.next++]);
    handleCombatEvents();
    const t = S.t;
    applyCamera(t);
    applyWorld(t);
    applyGuardian(t, dt);
    applyBoss(t, dt);
    applyFx(t, dt);
    applyPost(t, dt);
    applyAudio(t);
  }

  /** Estado del HUD para el tiempo actual. */
  function hudState() {
    const t = S.t;
    const mode = t < T.summonStart ? 'battle' : t < T.hudPost ? 'summon' : 'post';
    const b = combat.boss;
    return {
      t,
      mode,
      fade: 0,
      flash: 0,
      boss: {
        visible: 1,
        name: b.name,
        hp: b.hp,
        maxHp: b.maxHp,
        atb: b.atb,
        statuses: b.statuses.map((s) => ({ id: s.id, label: s.label, t0: s.t0 })),
        stats: mode === 'post' && t >= T.statsOn ? combat.stats() : null,
      },
      gf: {
        visible: smooth(T.summonStart + 0.6, T.summonStart + 1.2, t) * (1 - smooth(T.beamEnd - 0.2, T.beamEnd + 0.4, t)),
        title: 'GUARDIAN FORCE',
        name: 'BELGRANODON',
      },
      boost: {
        visible: t >= BOOST_WINDOW[0] && t < T.beamEnd,
        value: combat.boost.value,
        blocked: combat.isBlocked(t),
        cursor: boostCursor(combat.boost.value),
        locked: t < combat.boost.lockedUntil,
      },
      damage: S.damage,
      message: S.message,
      hint: mode === 'post' && t >= T.hintOn && !combat.over ? HINT : null,
    };
  }

  /** Cámara del título: deriva lenta sobre el escenario de combate. */
  function titleCamera(t) {
    camera.position.set(-2.2 + Math.sin(t * 0.23) * 1.6, 5.5 + Math.sin(t * 0.31) * 0.25, 15.2);
    camera.lookAt(4.2, 4.9, 1.5);
    camera.fov = 48;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }

  /** Estado de reposo (título): mundo diurno, boss en espera. */
  function idle(t, dt) {
    applyWorld(0);
    applyGuardian(0, dt);
    applyBoss(0, dt);
    fx.update(t, dt, camera);
    pipe.post.uFlash.value = 0;
    pipe.post.uFade.value = 0.35;
  }

  /** Reaplica música y capas (tras iniciar el audio). */
  function syncAudio() {
    if (S.music !== 'none') audio.music(S.music);
    for (const k of Object.keys(S.layers)) {
      S.applied[k] = S.layers[k];
      audio.setLayer(k, S.layers[k]);
    }
  }

  return {
    state: S,
    reset,
    start,
    update,
    hudState,
    titleCamera,
    idle,
    syncAudio,
    sunPosition: sun,
    shotName: () => shotNameAt(S.t),
    section: () => sectionAt(S.t),
    finished: () => S.t >= DURATION,
  };
}
