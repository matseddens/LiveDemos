// Arranque: arma la escena, el bucle, los controles (teclado, táctil y botones)
// y la API de pruebas `window.__BELG__`.
import * as THREE from 'three';
import { createPipeline, globalUniforms } from './ps1.js';
import { createTextures } from './textures.js';
import { createWorld } from './world.js';
import { createBelgranodon } from './belgranodon.js';
import { createBoss } from './boss.js';
import { createFx } from './fx.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { createCombat, BOOST_MIN, BOOST_MAX } from './combat.js';
import { createDirector, DURATION, SECTIONS, T, shotNameAt, sectionAt } from './cinematic.js';

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const stage = $('stage');
const app = $('app');
const errorBox = $('error');
const btnStart = $('btn-start');
const btnRepeat = $('btn-repeat');
const btnMute = $('btn-mute');
const btnFull = $('btn-full');

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.style.display = 'flex';
}

let pipe;
try {
  pipe = createPipeline($('gl'));
} catch (e) {
  showError('No se pudo iniciar WebGL en este navegador: ' + (e && e.message ? e.message : e));
  throw e;
}

const camera = new THREE.PerspectiveCamera(48, 320 / 240, 0.5, 1400);
const scene = new THREE.Scene();
const textures = createTextures();
const world = createWorld({ textures });
const guardian = createBelgranodon({ textures });
const boss = createBoss({ width: 3, height: 4 });
const fx = createFx({ textures });
scene.add(world.group, guardian.root, boss.mesh, fx.group);
const hud = createHud($('hud'));
const audio = createAudio();
const combat = createCombat();
const director = createDirector({ world, guardian, boss, fx, combat, audio, camera, pipe });

// --- estado del bucle -------------------------------------------------------
let mode = 'title';           // 'title' | 'run'
let paused = false;
let frames = 0;
let idleTime = 0;
let autoBoostRate = 0;
let autoBoostSafe = true;
let autoBoostAcc = 0;
// Medición de cuadros: se reinicia con resetPerf() para medir una pasada sola.
// (Antes el promedio salía de un anillo de 120 cuadros y el máximo nunca se
// reiniciaba: los dos números eran de otra fase de la prueba.)
const perf = { last: 0, max: 0, sum: 0, count: 0, over100: 0, all: [], worst: [] };
const WORST_KEEP = 5;
const PERF_ALL_MAX = 20000;

function resetPerf() {
  perf.last = 0;
  perf.max = 0;
  perf.sum = 0;
  perf.count = 0;
  perf.over100 = 0;
  perf.all.length = 0;
  perf.worst.length = 0;
}

function perfReport() {
  const sorted = perf.all.slice().sort((a, b) => a - b);
  const q = (p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : 0);
  return {
    count: perf.count,
    avg: perf.count ? perf.sum / perf.count : 0,
    max: perf.max,
    over100: perf.over100,
    p50: q(0.5),
    p95: q(0.95),
    p99: q(0.99),
    worst: perf.worst.map((x) => ({ ...x })),
  };
}

if (params.get('mute') === '1') audio.setMuted(true);

function autoBoost(dt) {
  if (autoBoostRate <= 0 || combat.phase !== 'summon') return;
  autoBoostAcc += dt * autoBoostRate;
  let n = Math.floor(autoBoostAcc);
  autoBoostAcc -= n;
  while (n-- > 0) {
    if (autoBoostSafe && combat.isBlocked()) continue;
    combat.press();
  }
}

function step(dt) {
  if (mode === 'run') {
    autoBoost(dt);
    director.update(dt);
    // el tiempo de los shaders es el reloj de la secuencia: reiniciar da el mismo cuadro
    globalUniforms.uTime.value = director.state.t;
  } else {
    idleTime += dt;
    globalUniforms.uTime.value = idleTime;
    director.titleCamera(idleTime);
    director.idle(idleTime, dt);
  }
}

function render() {
  pipe.renderer.setClearColor(world.clearColor, 1);
  pipe.render(scene, camera);
  hud.draw(mode === 'run'
    ? director.hudState()
    : { t: globalUniforms.uTime.value, mode: 'title', fade: 0, flash: 0 });
}

let last = performance.now();
function frame(now) {
  const raw = now - last;
  last = now;
  if (frames > 0) {
    perf.last = raw;
    perf.sum += raw;
    perf.count++;
    if (raw > perf.max) perf.max = raw;
    if (raw > 100) perf.over100++; // por encima del tope de dt: el reloj de la secuencia pierde tiempo
    if (perf.all.length < PERF_ALL_MAX) perf.all.push(raw);
    const w = perf.worst;
    if (w.length < WORST_KEEP || raw > w[w.length - 1].ms) {
      const t = mode === 'run' ? director.state.t : -1;
      w.push({ ms: raw, t, mode, section: mode === 'run' ? sectionAt(t) : 0 });
      w.sort((a, b) => b.ms - a.ms);
      if (w.length > WORST_KEEP) w.length = WORST_KEEP;
    }
  }
  const dt = Math.min(0.1, Math.max(0, raw / 1000));
  if (!paused) step(dt);
  render();
  frames++;
  requestAnimationFrame(frame);
}

// --- acciones ---------------------------------------------------------------
async function start() {
  if (!audio.started) {
    try {
      await audio.start();
    } catch (e) {
      // sin gesto del usuario el navegador puede bloquear el audio: la secuencia sigue muda
      console.warn('audio no disponible:', e && e.message ? e.message : e);
    }
  }
  mode = 'run';
  director.start();
  const b = Number(params.get('boost'));
  if (Number.isFinite(b) && b >= BOOST_MIN && b <= BOOST_MAX) combat.boost.value = Math.round(b);
  director.syncAudio();
  stage.focus();
  return true;
}

function repeat() {
  return start();
}

function toggleMute() {
  audio.setMuted(!audio.muted);
  btnMute.setAttribute('aria-pressed', audio.muted ? 'true' : 'false');
  btnMute.textContent = audio.muted ? 'Sonido' : 'Silenciar';
}

function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else if (app.requestFullscreen) {
    app.requestFullscreen().catch(() => {});
  }
}

document.addEventListener('fullscreenchange', () => {
  btnFull.textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
});

function press() {
  if (mode !== 'run') return null;
  return combat.press();
}

function attack(kind) {
  if (mode !== 'run') return null;
  return combat.playerAttack(kind);
}

function afterButton(e) {
  e.currentTarget.blur();
  stage.focus();
}

btnStart.addEventListener('click', (e) => { afterButton(e); start(); });
btnRepeat.addEventListener('click', (e) => { afterButton(e); repeat(); });
btnMute.addEventListener('click', (e) => { afterButton(e); toggleMute(); });
btnFull.addEventListener('click', (e) => { afterButton(e); toggleFullscreen(); });

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const onButton = e.target && e.target.tagName === 'BUTTON';
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'z' || k === 'x') {
    if (onButton) return; // que el botón enfocado conserve su comportamiento
    e.preventDefault();
    if (mode === 'title') start();
    else press();
  } else if (k === 'a') {
    attack('physical');
  } else if (k === 's') {
    attack('magic');
  } else if (k === 'enter') {
    if (onButton) return;
    e.preventDefault();
    if (mode === 'title') start();
    else if (director.finished() || combat.over) repeat();
  } else if (k === 'm') {
    toggleMute();
  } else if (k === 'f') {
    toggleFullscreen();
  }
});

stage.addEventListener('pointerdown', (e) => {
  if (e.button !== undefined && e.button !== 0) return;
  e.preventDefault();
  stage.focus();
  if (mode === 'title') start();
  else press();
});
stage.addEventListener('contextmenu', (e) => e.preventDefault());

// --- API de pruebas ---------------------------------------------------------
function snapshot() {
  const s = director.state;
  const b = combat.boss;
  const avg = perf.count ? perf.sum / perf.count : 0;
  return {
    t: s.t,
    mode,
    paused,
    phase: combat.phase,
    over: combat.over,
    section: sectionAt(s.t),
    shot: shotNameAt(s.t),
    boost: { ...combat.boost, blocked: combat.isBlocked(), cursor: (combat.boost.value - BOOST_MIN) / (BOOST_MAX - BOOST_MIN) },
    boss: {
      hp: b.hp, maxHp: b.maxHp, atb: b.atb, speed: b.speed, def: b.def, spr: b.spr, infl: b.infl, mp: b.mp,
      skillCost: b.skillCost(), statuses: b.statuses.map((x) => ({ id: x.id, t0: x.t0 })),
      state: boss.state,
    },
    player: { ...combat.player },
    stats: combat.stats(),
    guardian: {
      visible: guardian.root.visible,
      y: guardian.root.position.y,
      tower: guardian.state.tower,
      charge: guardian.state.charge,
      flags: guardian.flags.map((f) => (f.visible ? 1 : 0)),
    },
    camera: { pos: camera.position.toArray(), fov: camera.fov },
    hud: mode === 'run' ? director.hudState() : { t: idleTime, mode: 'title', fade: 0, flash: 0 },
    audio: { started: audio.started, muted: audio.muted },
    particles: fx.stats(),
    fired: s.firedLog.slice(),
    frames,
    perf: { last: perf.last, avg, max: perf.max, count: perf.count, over100: perf.over100 },
    world: { ...world.stats(), night: world.state.night, aurora: world.state.aurora },
  };
}

/** Reinicia y simula hasta t con pasos fijos de 1/60 (determinista). */
function seek(t) {
  mode = 'run';
  director.start();
  const dt = 1 / 60;
  const n = Math.max(0, Math.round(t / dt));
  for (let i = 0; i < n; i++) {
    autoBoost(dt);
    director.update(dt);
  }
  globalUniforms.uTime.value = director.state.t;
  render();
  return snapshot();
}

window.__BELG__ = {
  ready: true,
  start,
  repeat,
  pause() { paused = true; },
  play() { paused = false; },
  seek,
  state: snapshot,
  press,
  attack: () => attack('physical'),
  magic: () => attack('magic'),
  setAutoBoost(rate, safe = true) { autoBoostRate = Number(rate) || 0; autoBoostSafe = !!safe; autoBoostAcc = 0; },
  setBoost(v) { combat.boost.value = Math.round(Number(v) || 100); },
  sections: SECTIONS,
  times: T,
  duration: DURATION,
  renderNow: render,
  resetPerf,
  perfReport,
  audio,
};

if (params.get('autoboost')) {
  autoBoostRate = Number(params.get('autoboost')) || 0;
  autoBoostSafe = params.get('safe') !== '0';
}
if (params.get('auto') === '1') {
  start().then(() => {
    const t = Number(params.get('t'));
    if (Number.isFinite(t) && t > 0) seek(t);
    if (params.get('paused') === '1') paused = true;
  });
}

requestAnimationFrame(frame);
