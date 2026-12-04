// Motor de sonido procedural de "EVT — Belgranodon: Aurora Celestial".
//
// Todo lo que suena se sintetiza con nodos de Web Audio API: no hay samples,
// archivos, CDN ni dependencias. El ruido y la respuesta al impulso de la
// reverb se generan por código con un PRNG de semilla fija (mulberry32),
// así cada render es reproducible muestra a muestra.
//
// Cadena maestra:
//   suma -> limitador (compresor) -> softclip -> ganancia de mute -> destino
// El softclip garantiza que el pico de salida nunca pase de 1.0.

const BASE_SEED = 0x9e3779b9;

// Tope de fuentes vivas: evita que una ráfaga de cues desborde el grafo.
const MAX_SOURCES = 96;
// Tope de cues simultáneos (voces de efecto).
const MAX_CUE_VOICES = 10;

const LAYER_FADE = 0.3;   // suavizado de setLayer (s)
const MUSIC_FADE = 0.5;   // fundido cruzado entre secciones (s)
const MUTE_FADE = 0.03;   // fundido de silencio (s)
const STOP_FADE = 0.015;  // corte de stop() (s)

/** Duración nominal de cada one-shot (s). El render de prueba suma 1 s de cola. */
export const CUE_DURATIONS = {
  uiStart: 0.18,
  summonStart: 3.0,
  stone: 1.2,
  footstep: 1.0,
  flag: 0.6,
  chargeStart: 1.0,
  aurora: 4.0,
  impact: 4.0,
  boostTick: 0.12,
  boostPenalty: 0.35,
  status: 0.5,
  damage: 0.4,
  attack: 0.4,
  bossAct: 0.6,
};

export const CUE_NAMES = Object.keys(CUE_DURATIONS);
export const LAYER_NAMES = ['waves', 'rumble', 'wind', 'charge', 'aurora', 'choir'];
export const MUSIC_SECTION_NAMES = ['none', 'battle', 'summon', 'climax', 'victory'];

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------------------------------------------------------------- PRNG / ruido

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** PRNG derivado de una etiqueta: la misma etiqueta da siempre el mismo ruido. */
function rngFor(label) {
  return mulberry32((BASE_SEED ^ hashStr(label)) >>> 0);
}

function makeNoiseBuffer(ctx, seconds, label, pink = false) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  const rnd = rngFor(label);
  if (pink) {
    // Filtro de Paul Kellet para ruido rosado (determinista).
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = rnd() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      const v = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
      data[i] = v;
    }
  } else {
    for (let i = 0; i < len; i++) data[i] = rnd() * 2 - 1;
  }
  return buf;
}

/** Respuesta al impulso generada por código: sala de piedra con eco temprano. */
function makeImpulse(ctx, seconds, label) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  const rnd = rngFor(label);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      d[i] = (rnd() * 2 - 1) * Math.pow(1 - t, 2.6) * 0.55;
    }
    const taps = [0.011, 0.019, 0.031, 0.047, 0.063, 0.089];
    for (let k = 0; k < taps.length; k++) {
      const idx = Math.floor(taps[k] * ctx.sampleRate) + (ch ? 41 : 0);
      if (idx < len) d[idx] += (k % 2 ? -1 : 1) * 0.42 * Math.pow(0.74, k);
    }
  }
  return buf;
}

/** Curva de recorte suave: identidad hasta 0.7 y compresión hasta 1.0 exacto. */
function softClipCurve(n = 2049) {
  const curve = new Float32Array(n);
  const k = Math.tanh(1.25);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    let y;
    if (a <= 0.7) y = a;
    else y = 0.7 + (0.3 * Math.tanh(((a - 0.7) / 0.3) * 1.25)) / k;
    curve[i] = x < 0 ? -y : y;
  }
  return curve;
}

// -------------------------------------------------------------- scaffolding

/**
 * Crea el motor de audio.
 *
 * opts.context  BaseAudioContext ya existente (ideal para OfflineAudioContext).
 * opts.lookahead Ventana de agendado en segundos (por defecto 0.25).
 *
 * La API es segura antes de start(): todos los métodos hacen no-op y no
 * lanzan excepciones. start() debe llamarse antes de music()/cue()/setLayer().
 */
export function createAudio(opts = {}) {
  let ctx = opts.context || null;
  const lookahead = Number.isFinite(opts.lookahead) ? Math.max(0.05, opts.lookahead) : 0.25;

  let started = false;
  let muted = false;
  let boost = 100;

  // Grafo maestro.
  let bus = null;
  let comp = null;
  let shaper = null;
  let muteGain = null;
  let revSend = null;
  let convolver = null;
  let revReturn = null;
  let musicBus = null;
  let chanA = null;
  let chanB = null;

  let layers = {};
  let chargeOscs = [];

  let timer = null;
  let activeSources = new Set();
  let cueVoices = 0;

  // Estado de la música.
  let section = null;      // id de la sección en curso
  let sectionStart = 0;    // tiempo de contexto donde arrancó
  let musicCursor = 0;     // hasta dónde se agendó
  let activeChan = null;

  const isOffline = () => !!ctx && typeof ctx.startRendering === 'function';
  const now = () => (ctx ? ctx.currentTime : 0);
  const horizon = () => {
    if (!ctx || typeof ctx.length !== 'number') return 0;
    return ctx.length / ctx.sampleRate;
  };

  // ------------------------------------------------------------ grafo maestro

  function buildGraph() {
    bus = ctx.createGain();
    bus.gain.value = 0.8;

    comp = ctx.createDynamicsCompressor();
    // Limitador: rodilla dura y umbral alto, así no aplasta la dinámica de
    // las señales que ya están dentro de rango.
    comp.threshold.value = -3;
    comp.knee.value = 0;
    comp.ratio.value = 12;
    comp.attack.value = 0.003;
    comp.release.value = 0.15;

    shaper = ctx.createWaveShaper();
    shaper.curve = softClipCurve();
    // Sin oversampling: el recorte queda acotado exactamente en 1.0.
    shaper.oversample = 'none';

    muteGain = ctx.createGain();
    muteGain.gain.value = muted ? 0 : 1;

    bus.connect(comp);
    comp.connect(shaper);
    shaper.connect(muteGain);
    muteGain.connect(ctx.destination);

    // Reverb por convolución con IR generada por código.
    revSend = ctx.createGain();
    revSend.gain.value = 1;
    convolver = ctx.createConvolver();
    convolver.buffer = makeImpulse(ctx, 2.4, 'reverb:stone-hall');
    revReturn = ctx.createGain();
    revReturn.gain.value = 0.5;
    revSend.connect(convolver);
    convolver.connect(revReturn);
    revReturn.connect(bus);

    // Bus musical con dos canales para el fundido cruzado.
    musicBus = ctx.createGain();
    musicBus.gain.value = 1;
    musicBus.connect(bus);
    chanA = ctx.createGain();
    chanB = ctx.createGain();
    chanA.gain.value = 0;
    chanB.gain.value = 0;
    chanA.connect(musicBus);
    chanB.connect(musicBus);
  }

  function disposeGraph() {
    const nodes = [bus, comp, shaper, muteGain, revSend, convolver, revReturn, musicBus, chanA, chanB];
    for (const layer of Object.values(layers)) {
      if (layer.dispose) layer.dispose();
    }
    layers = {};
    chargeOscs = [];
    for (const n of nodes) {
      if (!n) continue;
      try { n.disconnect(); } catch (e) { /* ya desconectado */ }
    }
    bus = comp = shaper = muteGain = revSend = convolver = revReturn = musicBus = chanA = chanB = null;
  }

  // ----------------------------------------------------------------- helpers

  function envelope(t0, dur, peak, attack, release) {
    const g = ctx.createGain();
    const a = Math.min(Math.max(attack, 0.001), dur * 0.45);
    const r = Math.min(Math.max(release, 0.005), dur * 0.6);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.setValueAtTime(peak, t0 + Math.max(a, dur - r));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    return g;
  }

  function registerSource(src, chain, t0, dur, voice) {
    activeSources.add(src);
    if (voice) voice.pending++;
    let ended = false;
    src.onended = () => {
      if (ended) return;
      ended = true;
      activeSources.delete(src);
      for (const n of chain) {
        try { n.disconnect(); } catch (e) { /* ya desconectado */ }
      }
      try { src.disconnect(); } catch (e) { /* ya desconectado */ }
      if (voice) {
        voice.pending--;
        if (voice.registered && voice.pending <= 0) {
          voice.registered = false;
          cueVoices = Math.max(0, cueVoices - 1);
        }
      }
    };
    try {
      src.start(t0);
    } catch (e) {
      // Si la fuente no arrancó, no habrá onended: se libera ahora.
      activeSources.delete(src);
      for (const n of chain) {
        try { n.disconnect(); } catch (e2) { /* ya desconectado */ }
      }
      if (voice) {
        voice.pending--;
        if (voice.registered && voice.pending <= 0) {
          voice.registered = false;
          cueVoices = Math.max(0, cueVoices - 1);
        }
      }
      return;
    }
    try {
      const end = Math.max(t0 + dur, now() + 0.001);
      src.stop(end);
    } catch (e) { /* ya detenido */ }
  }

  /** Voz de un oscilador con filtro opcional y paneo. */
  function oscVoice(dest, o) {
    const t0 = o.t0;
    const dur = o.dur;
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(10, o.freq), t0);
    if (o.freqTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(10, o.freqTo), t0 + (o.sweep || dur));
    }
    if (o.detune) osc.detune.setValueAtTime(o.detune, t0);
    const chain = [osc];
    let node = osc;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filter.type || 'lowpass';
      f.Q.value = o.filter.q === undefined ? 1 : o.filter.q;
      f.frequency.setValueAtTime(Math.max(20, o.filter.freq), t0);
      if (o.filter.freqTo) {
        f.frequency.exponentialRampToValueAtTime(
          Math.max(20, o.filter.freqTo),
          t0 + (o.filter.sweep || dur),
        );
      }
      node.connect(f);
      chain.push(f);
      node = f;
    }
    const g = envelope(t0, dur, o.gain, o.attack === undefined ? 0.006 : o.attack,
      o.release === undefined ? 0.08 : o.release);
    node.connect(g);
    chain.push(g);
    let out = g;
    if (o.pan) {
      const p = ctx.createStereoPanner();
      p.pan.setValueAtTime(Math.max(-1, Math.min(1, o.pan)), t0);
      if (o.panTo) p.pan.linearRampToValueAtTime(Math.max(-1, Math.min(1, o.panTo)), t0 + dur);
      g.connect(p);
      chain.push(p);
      out = p;
    }
    out.connect(dest);
    if (o.send) {
      const s = ctx.createGain();
      s.gain.value = o.send;
      g.connect(s);
      s.connect(revSend);
      chain.push(s);
    }
    registerSource(osc, chain, t0, dur, o.voice);
    return chain;
  }

  /** Voz de ruido filtrado (timbales, viento, piedra, Water). */
  function noiseVoice(dest, o) {
    const t0 = o.t0;
    const dur = o.dur;
    const src = ctx.createBufferSource();
    src.buffer = o.buffer;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.Q.value = o.q === undefined ? 1 : o.q;
    f.frequency.setValueAtTime(Math.max(20, o.freq), t0);
    if (o.freqTo) {
      f.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqTo), t0 + (o.sweep || dur));
    }
    const g = envelope(t0, dur, o.gain, o.attack === undefined ? 0.003 : o.attack,
      o.release === undefined ? 0.1 : o.release);
    src.connect(f);
    f.connect(g);
    const chain = [src, f, g];
    let out = g;
    if (o.pan) {
      const p = ctx.createStereoPanner();
      p.pan.setValueAtTime(Math.max(-1, Math.min(1, o.pan)), t0);
      g.connect(p);
      chain.push(p);
      out = p;
    }
    out.connect(dest);
    if (o.send) {
      const s = ctx.createGain();
      s.gain.value = o.send;
      g.connect(s);
      s.connect(revSend);
      chain.push(s);
    }
    registerSource(src, chain, t0, dur, o.voice);
    return chain;
  }

  /** Campana FM (portadora + modulador inarmónico). */
  function fmBell(dest, o) {
    const t0 = o.t0;
    const dur = o.dur;
    const car = ctx.createOscillator();
    car.type = 'sine';
    car.frequency.setValueAtTime(o.freq, t0);
    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(o.freq * (o.ratio || 2.76), t0);
    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(o.freq * (o.index || 3.0), t0);
    modGain.gain.exponentialRampToValueAtTime(Math.max(1, o.freq * 0.04), t0 + Math.min(dur * 0.6, 1.4));
    mod.connect(modGain);
    modGain.connect(car.frequency);
    const g = envelope(t0, dur, o.gain, o.attack === undefined ? 0.004 : o.attack,
      o.release === undefined ? dur * 0.6 : o.release);
    car.connect(g);
    const chain = [car, mod, modGain, g];
    let out = g;
    if (o.pan) {
      const p = ctx.createStereoPanner();
      p.pan.setValueAtTime(o.pan, t0);
      g.connect(p);
      chain.push(p);
      out = p;
    }
    out.connect(dest);
    if (o.send) {
      const s = ctx.createGain();
      s.gain.value = o.send;
      g.connect(s);
      s.connect(revSend);
      chain.push(s);
    }
    registerSource(car, chain, t0, dur, o.voice);
    registerSource(mod, chain, t0, dur, o.voice);
    return chain;
  }

  /** Coro sintético: sierras con formantes en paralelo. */
  function formantVoice(dest, o) {
    const t0 = o.t0;
    const dur = o.dur;
    // Fuente: tres sierras levemente desafinadas.
    const src = ctx.createGain();
    src.gain.value = 1;
    const chain = [src];
    // Los formantes van en paralelo y cada uno toma la señal completa.
    const sum = ctx.createGain();
    sum.gain.value = 1;
    chain.push(sum);
    const formants = [[700, 7, 1.0], [1220, 9, 0.7], [2600, 11, 0.35]];
    for (const [fq, q, amp] of formants) {
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(fq, t0);
      f.Q.value = q;
      const fg = ctx.createGain();
      fg.gain.value = amp;
      src.connect(f);
      f.connect(fg);
      fg.connect(sum);
      chain.push(f, fg);
    }
    // El paneo va DESPUÉS de la envolvente: si se toma de la mezcla previa,
    // la voz se salta la envolvente de ganancia.
    const g = envelope(t0, dur, o.gain, o.attack === undefined ? 0.35 : o.attack,
      o.release === undefined ? dur * 0.5 : o.release);
    sum.connect(g);
    chain.push(g);
    let out = g;
    if (o.pan) {
      const p = ctx.createStereoPanner();
      p.pan.setValueAtTime(o.pan, t0);
      g.connect(p);
      chain.push(p);
      out = p;
    }
    out.connect(dest);
    if (o.send) {
      const s = ctx.createGain();
      s.gain.value = o.send;
      g.connect(s);
      s.connect(revSend);
      chain.push(s);
    }
    for (const det of [-8, 0, 9]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(o.freq, t0);
      osc.detune.setValueAtTime(det, t0);
      osc.connect(src);
      chain.push(osc);
      registerSource(osc, chain, t0, dur, o.voice);
    }
    return chain;
  }

  // ------------------------------------------------------------------ capas

  function createLayer(name) {
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(bus);
    const sources = [];
    const chain = [out];

    const addLfo = (freq, depth, param) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = depth;
      o.connect(g);
      g.connect(param);
      sources.push(o);
      chain.push(o, g);
      return o;
    };
    const addNoise = (label, seconds, pink) => {
      const s = ctx.createBufferSource();
      s.buffer = makeNoiseBuffer(ctx, seconds, label, pink);
      s.loop = true;
      sources.push(s);
      chain.push(s);
      return s;
    };
    const addOsc = (type, freq, detune) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      if (detune) o.detune.value = detune;
      sources.push(o);
      chain.push(o);
      return o;
    };
    const addFilter = (type, freq, q) => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      chain.push(f);
      return f;
    };
    const addGain = (v) => {
      const g = ctx.createGain();
      g.gain.value = v;
      chain.push(g);
      return g;
    };

    const t0 = now();

    if (name === 'waves') {
      // Oleaje del Paraná: ruido rosado filtrado con LFO lento + espuma.
      const n = addNoise('layer:waves:body', 4, true);
      const lp = addFilter('lowpass', 620, 0.8);
      const g = addGain(0.5);
      n.connect(lp); lp.connect(g); g.connect(out);
      addLfo(0.075, 380, lp.frequency);
      addLfo(0.13, 0.22, g.gain);
      const n2 = addNoise('layer:waves:foam', 3, false);
      const bp = addFilter('bandpass', 2600, 1.1);
      const g2 = addGain(0.1);
      n2.connect(bp); bp.connect(g2); g2.connect(out);
      addLfo(0.05, 900, bp.frequency);
    } else if (name === 'rumble') {
      // Movimiento de piedra: ruido muy grave + sub.
      const n = addNoise('layer:rumble:body', 4, false);
      const lp = addFilter('lowpass', 120, 4);
      const g = addGain(0.6);
      n.connect(lp); lp.connect(g); g.connect(out);
      addLfo(0.09, 45, lp.frequency);
      const sub = addOsc('sine', 38);
      const sg = addGain(0.38);
      sub.connect(sg); sg.connect(out);
      addLfo(0.07, 0.22, sg.gain);
      const n2 = addNoise('layer:rumble:sub', 3, false);
      const lp2 = addFilter('lowpass', 48, 2);
      const g2 = addGain(0.5);
      n2.connect(lp2); lp2.connect(g2); g2.connect(out);
    } else if (name === 'wind') {
      // Viento y flameo de banderas.
      const n = addNoise('layer:wind:body', 4, true);
      const bp = addFilter('bandpass', 520, 1.5);
      const g = addGain(0.62);
      n.connect(bp); bp.connect(g); g.connect(out);
      addLfo(0.043, 300, bp.frequency);
      addLfo(0.061, 0.28, g.gain);
      const n2 = addNoise('layer:wind:whistle', 3, false);
      const bp2 = addFilter('bandpass', 2100, 7);
      const g2 = addGain(0.09);
      n2.connect(bp2); bp2.connect(g2); g2.connect(out);
      addLfo(0.031, 700, bp2.frequency);
    } else if (name === 'charge') {
      // Acumulación de energía: pila de sierras que suben con el nivel + trémolo.
      const lp = addFilter('lowpass', 1400, 6);
      const g = addGain(0.28);
      lp.connect(g); g.connect(out);
      chargeOscs = [];
      for (const det of [-7, 0, 7]) {
        const o = addOsc('sawtooth', 110, det);
        const og = addGain(0.33);
        o.connect(og); og.connect(lp);
        chargeOscs.push(o);
      }
      const trem = addOsc('sine', 6.5);
      const tg = addGain(0.18);
      trem.connect(tg); tg.connect(g.gain);
    } else if (name === 'aurora') {
      // Resplandor agudo: aire brillante + campanas cristalinas.
      const n = addNoise('layer:aurora:air', 4, false);
      const hp = addFilter('highpass', 3800, 0.7);
      const pk = addFilter('peaking', 6200, 3);
      pk.gain.value = 8;
      const g = addGain(0.22);
      n.connect(hp); hp.connect(pk); pk.connect(g); g.connect(out);
      addLfo(0.037, 900, hp.frequency);
      for (const m of [84, 88, 91]) {
        const o = addOsc('sine', mtof(m));
        const og = addGain(0.035);
        o.connect(og); og.connect(out);
        addLfo(0.05 + m * 0.0011, 4, o.detune);
      }
    } else if (name === 'choir') {
      // Coro sintetizado: sierras desafinadas por formantes tipo "aah".
      // Las sierras alimentan los tres formantes en paralelo.
      const src = addGain(1);
      const sum = addGain(1);
      const outG = addGain(0.22);
      src.connect(sum);
      sum.connect(outG);
      outG.connect(out);
      const formants = [[700, 7, 1.0], [1220, 9, 0.7], [2600, 11, 0.35]];
      for (const [fq, q, amp] of formants) {
        const f = addFilter('bandpass', fq, q);
        const fg = addGain(amp);
        src.connect(f);
        f.connect(fg);
        fg.connect(sum);
      }
      for (const det of [-8, 0, 9]) {
        const o = addOsc('sawtooth', 220, det);
        o.connect(src);
        addLfo(4.6, 7, o.detune);
      }
    }

    for (const s of sources) {
      try { s.start(t0); } catch (e) { /* ya arrancado */ }
    }

    return {
      gain: out,
      sources,
      dispose() {
        for (const s of sources) {
          try { s.stop(0); } catch (e) { /* ya detenido */ }
          try { s.disconnect(); } catch (e) { /* ya desconectado */ }
        }
        for (const n of chain) {
          try { n.disconnect(); } catch (e) { /* ya desconectado */ }
        }
      },
    };
  }

  function buildLayers() {
    layers = {};
    for (const name of LAYER_NAMES) layers[name] = createLayer(name);
  }

  // ------------------------------------------------------------------ cues

  const CUES = {
    uiStart(t0, p, voice) {
      // Blip de confirmación al tocar "Iniciar".
      oscVoice(bus, {
        t0, dur: 0.17, type: 'triangle', freq: 660, freqTo: 1320, sweep: 0.07,
        gain: 0.32, attack: 0.004, release: 0.09, voice,
      });
      noiseVoice(bus, {
        t0, dur: 0.03, buffer: makeNoiseBuffer(ctx, 0.25, 'cue:uiStart', false),
        type: 'highpass', freq: 2600, gain: 0.1, attack: 0.001, release: 0.02, voice,
      });
    },

    summonStart(t0, p, voice) {
      // Campana grave + entrada de coro (~3 s).
      // El índice de FM domina la amplitud de la campana: se mantiene bajo
      // para que el limitador trabaje en su rodilla y no en el tope duro.
      fmBell(bus, { t0, dur: 3.0, freq: mtof(45), ratio: 2.76, index: 2.4, gain: 0.22, send: 0.55, voice });
      fmBell(bus, { t0: t0 + 0.04, dur: 2.6, freq: mtof(45) * 1.5, ratio: 1.41, index: 1.6, gain: 0.08, send: 0.5, voice });
      formantVoice(bus, { t0: t0 + 0.18, dur: 2.8, freq: mtof(57), gain: 0.1, attack: 0.9, send: 0.6, voice });
      formantVoice(bus, { t0: t0 + 0.30, dur: 2.6, freq: mtof(52), gain: 0.065, attack: 1.1, pan: 0.5, voice });
      oscVoice(bus, {
        t0, dur: 3.0, type: 'sine', freq: mtof(33), freqTo: mtof(31), sweep: 2.4,
        gain: 0.18, attack: 0.4, release: 1.2, voice,
      });
    },

    stone(t0, p, voice) {
      // Piedra maciza que se mueve y raspa (~1.2 s).
      const nb = makeNoiseBuffer(ctx, 1.4, 'cue:stone', false);
      noiseVoice(bus, {
        t0, dur: 1.15, buffer: nb, type: 'lowpass', freq: 1700, freqTo: 240, sweep: 0.85, q: 2,
        gain: 0.34, attack: 0.01, release: 0.5, send: 0.25, voice,
      });
      // Raspado: ruido con modulación de amplitud lenta.
      noiseVoice(bus, {
        t0: t0 + 0.12, dur: 0.95, buffer: nb, type: 'bandpass', freq: 820, freqTo: 1350, sweep: 0.9, q: 3.5,
        gain: 0.14, attack: 0.12, release: 0.35, pan: -0.35, voice,
      });
      oscVoice(bus, {
        t0, dur: 0.75, type: 'sine', freq: 82, freqTo: 42, sweep: 0.6,
        gain: 0.34, attack: 0.006, release: 0.4, voice,
      });
      oscVoice(bus, {
        t0: t0 + 0.02, dur: 0.4, type: 'triangle', freq: 150, freqTo: 90, sweep: 0.35,
        gain: 0.12, attack: 0.004, release: 0.25, voice,
      });
    },

    footstep(t0, p, voice) {
      // Pisada colosal: golpe grave + chapoteo (~1 s).
      oscVoice(bus, {
        t0, dur: 0.85, type: 'sine', freq: 62, freqTo: 31, sweep: 0.45,
        gain: 0.52, attack: 0.003, release: 0.45, voice,
      });
      const nb = makeNoiseBuffer(ctx, 1.1, 'cue:footstep', false);
      noiseVoice(bus, {
        t0, dur: 0.42, buffer: nb, type: 'lowpass', freq: 900, freqTo: 220, sweep: 0.4, q: 1.2,
        gain: 0.30, attack: 0.004, release: 0.25, voice,
      });
      noiseVoice(bus, {
        t0: t0 + 0.05, dur: 0.55, buffer: nb, type: 'bandpass', freq: 1400, freqTo: 3200, sweep: 0.5, q: 1.1,
        gain: 0.16, attack: 0.02, release: 0.3, pan: 0.3, send: 0.2, voice,
      });
    },

    flag(t0, p, voice) {
      // Latigazo de bandera al desplegarse (~0.6 s).
      const nb = makeNoiseBuffer(ctx, 0.8, 'cue:flag', false);
      noiseVoice(bus, {
        t0, dur: 0.58, buffer: nb, type: 'bandpass', freq: 380, freqTo: 2900, sweep: 0.32, q: 1.3,
        gain: 0.30, attack: 0.05, release: 0.22, pan: 0.35, send: 0.2, voice,
      });
      noiseVoice(bus, {
        t0: t0 + 0.34, dur: 0.22, buffer: nb, type: 'bandpass', freq: 2400, freqTo: 1200, sweep: 0.2, q: 2.2,
        gain: 0.18, attack: 0.01, release: 0.12, voice,
      });
      oscVoice(bus, {
        t0: t0 + 0.36, dur: 0.2, type: 'sine', freq: 210, freqTo: 120, sweep: 0.18,
        gain: 0.10, attack: 0.004, release: 0.12, voice,
      });
    },

    chargeStart(t0, p, voice) {
      // Ignición de la carga energética: barrido ascendente corto (~1 s).
      const nb = makeNoiseBuffer(ctx, 1.1, 'cue:chargeStart', false);
      oscVoice(bus, {
        t0, dur: 0.98, type: 'sawtooth', freq: 88, freqTo: 760, sweep: 0.85,
        gain: 0.22, attack: 0.05, release: 0.2,
        filter: { type: 'lowpass', freq: 320, freqTo: 3400, sweep: 0.85, q: 7 },
        send: 0.3, voice,
      });
      noiseVoice(bus, {
        t0, dur: 0.95, buffer: nb, type: 'bandpass', freq: 600, freqTo: 5200, sweep: 0.85, q: 2.4,
        gain: 0.14, attack: 0.06, release: 0.25, voice,
      });
      oscVoice(bus, {
        t0, dur: 0.12, type: 'square', freq: 1400, gain: 0.10, attack: 0.002, release: 0.08, voice,
      });
    },

    aurora(t0, p, voice) {
      // La descarga sagrada: barrido brillante que sube y se abre en un haz (~4 s).
      const nb = makeNoiseBuffer(ctx, 4.2, 'cue:aurora', false);
      // Fase 1: barrido ascendente.
      for (const det of [-9, 0, 8]) {
        oscVoice(bus, {
          t0, dur: 1.5, type: 'sawtooth', freq: 150, freqTo: 1150, sweep: 1.4, detune: det,
          gain: 0.09, attack: 0.08, release: 0.5,
          filter: { type: 'lowpass', freq: 900, freqTo: 6000, sweep: 1.4, q: 5 },
          send: 0.45, voice,
        });
      }
      noiseVoice(bus, {
        t0, dur: 1.6, buffer: nb, type: 'bandpass', freq: 1200, freqTo: 7000, sweep: 1.5, q: 1.6,
        gain: 0.12, attack: 0.1, release: 0.4, send: 0.4, voice,
      });
      // Fase 2: haz resplandeciente que se abre.
      const chord = [74, 78, 81, 86];  // Re mayor abierto + novena
      chord.forEach((m, i) => {
        oscVoice(bus, {
          t0: t0 + 1.35, dur: 2.6, type: 'sawtooth', freq: mtof(m), detune: i % 2 ? 6 : -6,
          gain: 0.075, attack: 0.5, release: 1.1,
          filter: { type: 'lowpass', freq: 2600, freqTo: 9000, sweep: 2.2, q: 2 },
          pan: (i - 1.5) * 0.35, send: 0.7, voice,
        });
        oscVoice(bus, {
          t0: t0 + 1.35, dur: 2.6, type: 'sine', freq: mtof(m) * 2, detune: i % 2 ? -8 : 8,
          gain: 0.035, attack: 0.6, release: 1.0, pan: (1.5 - i) * 0.35, send: 0.6, voice,
        });
      });
      noiseVoice(bus, {
        t0: t0 + 1.3, dur: 2.7, buffer: nb, type: 'highpass', freq: 4200, freqTo: 8200, sweep: 2.4, q: 0.8,
        gain: 0.1, attack: 0.6, release: 1.0, send: 0.6, voice,
      });
      fmBell(bus, {
        t0: t0 + 1.45, dur: 2.5, freq: mtof(86), ratio: 2.01, index: 2.0, gain: 0.10, send: 0.75, voice,
      });
      oscVoice(bus, {
        t0: t0 + 1.2, dur: 2.7, type: 'sine', freq: mtof(38), freqTo: mtof(36), sweep: 2.4,
        gain: 0.2, attack: 0.5, release: 1.0, voice,
      });
    },

    impact(t0, p, voice) {
      // Explosión + caída de subgrave + cola de vibración larga (~4 s).
      const nb = makeNoiseBuffer(ctx, 4.2, 'cue:impact', false);
      noiseVoice(bus, {
        t0, dur: 1.1, buffer: nb, type: 'lowpass', freq: 3400, freqTo: 180, sweep: 0.9, q: 1.1,
        gain: 0.36, attack: 0.002, release: 0.6, send: 0.4, voice,
      });
      noiseVoice(bus, {
        t0, dur: 0.35, buffer: nb, type: 'highpass', freq: 2600, gain: 0.2, attack: 0.001, release: 0.25, voice,
      });
      oscVoice(bus, {
        t0, dur: 1.3, type: 'sine', freq: 135, freqTo: 27, sweep: 0.85,
        gain: 0.48, attack: 0.003, release: 0.8, voice,
      });
      // Cola de vibración: dos senos casi iguales que baten, con trémolo.
      oscVoice(bus, {
        t0: t0 + 0.06, dur: 3.8, type: 'sine', freq: 55, gain: 0.16, attack: 0.05, release: 2.4,
        filter: { type: 'lowpass', freq: 220, q: 1 }, voice,
      });
      oscVoice(bus, {
        t0: t0 + 0.06, dur: 3.8, type: 'sine', freq: 55.7, gain: 0.13, attack: 0.06, release: 2.4, voice,
      });
      oscVoice(bus, {
        t0: t0 + 0.1, dur: 2.6, type: 'triangle', freq: 110, freqTo: 104, sweep: 2.4,
        gain: 0.06, attack: 0.1, release: 1.8, voice,
      });
      // Escombros.
      for (let i = 0; i < 5; i++) {
        const bt = t0 + 0.25 + i * 0.17;
        noiseVoice(bus, {
          t0: bt, dur: 0.1, buffer: nb, type: 'bandpass', freq: 900 + i * 420, q: 4,
          gain: 0.07 - i * 0.008, attack: 0.001, release: 0.06, pan: (i % 2 ? 0.5 : -0.5), voice,
        });
      }
    },

    boostTick(t0, p, voice) {
      // Blip corto; la altura sube con el boost (75..250).
      const pct = clampBoost(p.boost);
      const f = 1000 * (pct / 100);
      oscVoice(bus, {
        t0, dur: 0.11, type: 'square', freq: f, freqTo: f * 1.25, sweep: 0.07,
        gain: 0.19, attack: 0.002, release: 0.06, voice,
      });
      oscVoice(bus, {
        t0, dur: 0.1, type: 'sine', freq: f * 2, gain: 0.085, attack: 0.002, release: 0.05, voice,
      });
    },

    boostPenalty(t0, p, voice) {
      // Zumbido grave de "error" (~0.35 s).
      oscVoice(bus, {
        t0, dur: 0.33, type: 'sawtooth', freq: 96, freqTo: 74, sweep: 0.3,
        gain: 0.22, attack: 0.006, release: 0.16,
        filter: { type: 'lowpass', freq: 620, q: 3 }, voice,
      });
      oscVoice(bus, {
        t0, dur: 0.33, type: 'sawtooth', freq: 93.4, freqTo: 72, sweep: 0.3,
        gain: 0.16, attack: 0.006, release: 0.16,
        filter: { type: 'lowpass', freq: 520, q: 3 }, voice,
      });
    },

    status(t0, p, voice) {
      // Estado aplicado: dos tonos descendentes; params.index elige la altura.
      const idx = clampIndex(p.index);
      const f = 880 * (1 - idx * 0.13);
      oscVoice(bus, {
        t0, dur: 0.24, type: 'triangle', freq: f, gain: 0.22, attack: 0.004, release: 0.14, voice,
      });
      oscVoice(bus, {
        t0: t0 + 0.22, dur: 0.28, type: 'triangle', freq: f * 0.75, gain: 0.2, attack: 0.004, release: 0.16, voice,
      });
      oscVoice(bus, {
        t0, dur: 0.24, type: 'square', freq: f * 2, gain: 0.05, attack: 0.004, release: 0.12, voice,
      });
    },

    damage(t0, p, voice) {
      // Número de daño: ping brillante (~0.4 s).
      oscVoice(bus, {
        t0, dur: 0.36, type: 'sine', freq: 1760, gain: 0.24, attack: 0.002, release: 0.28, send: 0.3, voice,
      });
      oscVoice(bus, {
        t0, dur: 0.26, type: 'sine', freq: 2640, gain: 0.1, attack: 0.002, release: 0.2, voice,
      });
      noiseVoice(bus, {
        t0, dur: 0.05, buffer: makeNoiseBuffer(ctx, 0.2, 'cue:damage', false),
        type: 'highpass', freq: 4200, gain: 0.09, attack: 0.001, release: 0.03, voice,
      });
    },

    attack(t0, p, voice) {
      // Golpe de un ataque físico (~0.4 s).
      const nb = makeNoiseBuffer(ctx, 0.5, 'cue:attack', false);
      noiseVoice(bus, {
        t0, dur: 0.16, buffer: nb, type: 'bandpass', freq: 1400, freqTo: 700, sweep: 0.14, q: 1.5,
        gain: 0.28, attack: 0.002, release: 0.1, voice,
      });
      oscVoice(bus, {
        t0, dur: 0.3, type: 'sine', freq: 210, freqTo: 58, sweep: 0.22,
        gain: 0.36, attack: 0.003, release: 0.2, voice,
      });
      noiseVoice(bus, {
        t0, dur: 0.07, buffer: nb, type: 'highpass', freq: 3200, gain: 0.14, attack: 0.001, release: 0.05, voice,
      });
    },

    bossAct(t0, p, voice) {
      // La boss ejecuta una acción (~0.6 s).
      const nb = makeNoiseBuffer(ctx, 0.7, 'cue:bossAct', false);
      oscVoice(bus, {
        t0, dur: 0.55, type: 'sawtooth', freq: 196, freqTo: 147, sweep: 0.5,
        gain: 0.2, attack: 0.02, release: 0.3,
        filter: { type: 'lowpass', freq: 700, freqTo: 2400, sweep: 0.25, q: 4 }, send: 0.25, voice,
      });
      noiseVoice(bus, {
        t0, dur: 0.22, buffer: nb, type: 'bandpass', freq: 3000, freqTo: 1800, sweep: 0.2, q: 2.5,
        gain: 0.16, attack: 0.002, release: 0.14, voice,
      });
      oscVoice(bus, {
        t0, dur: 0.5, type: 'sine', freq: 58, freqTo: 46, sweep: 0.45,
        gain: 0.3, attack: 0.006, release: 0.3, voice,
      });
    },
  };

  function clampBoost(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 100;
    return Math.max(75, Math.min(250, n));
  }

  function clampIndex(v) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(3, n));
  }

  // ----------------------------------------------------------------- música

  const MUSIC = {
    battle: { bpm: 140, loopBeats: 8, build: buildBattle },
    summon: { bpm: 72, loopBeats: 8, build: buildSummon },
    climax: { bpm: 152, loopBeats: 8, build: buildClimax },
    victory: { bpm: 108, loopBeats: 8, build: buildVictory },
  };

  // Progresiones originales (modo menor en battle/climax, mayor en summon/victory).
  function buildBattle(loopIdx, t0, beat) {
    const chords = [
      { root: 45, notes: [57, 60, 64] },  // Am
      { root: 41, notes: [53, 57, 60] },  // F
      { root: 43, notes: [55, 59, 62] },  // G
      { root: 40, notes: [52, 56, 59] },  // E
    ];
    const evs = [];
    for (let c = 0; c < 4; c++) {
      const ch = chords[c];
      const cb = t0 + c * 2 * beat;
      for (let i = 0; i < 4; i++) {
        const bt = cb + i * beat * 0.5;
        const m = (i === 0 || i === 2) ? ch.root : ch.root + 7;
        evs.push({ kind: 'bass', t: bt, dur: beat * 0.44, midi: m, gain: 0.30 });
      }
      for (let i = 0; i < 4; i++) {
        const bt = cb + i * beat + beat * 0.5;
        evs.push({ kind: 'stab', t: bt, dur: beat * 0.3, notes: ch.notes, gain: 0.11, pan: i % 2 ? 0.45 : -0.45 });
      }
      evs.push({ kind: 'perc', t: cb, dur: 0.3, midi: 38, gain: 0.5, tone: 'tom' });
      evs.push({ kind: 'perc', t: cb + beat * 1.5, dur: 0.18, midi: 45, gain: 0.24, tone: 'tom' });
      evs.push({ kind: 'perc', t: cb + beat * 3.5, dur: 0.1, midi: 52, gain: 0.12, tone: 'rim' });
    }
    const arp = [57, 60, 64, 69, 64, 60, 57, 60, 62, 65, 69, 72, 69, 64, 60, 57];
    for (let i = 0; i < 16; i++) {
      evs.push({
        kind: 'lead', t: t0 + 4 * beat + i * beat * 0.25, dur: beat * 0.2, midi: arp[i], gain: 0.06,
      });
    }
    return evs;
  }

  function buildSummon(loopIdx, t0, beat) {
    const chords = [
      { root: 38, notes: [50, 62, 66, 69] },  // D
      { root: 35, notes: [47, 59, 62, 66] },  // Bm
      { root: 31, notes: [43, 55, 59, 62] },  // G
      { root: 33, notes: [45, 57, 61, 64] },  // A
    ];
    const grow = Math.min(1, 0.5 + 0.5 * (loopIdx / 3));
    const evs = [];
    for (let c = 0; c < 4; c++) {
      const ch = chords[c];
      const cb = t0 + c * 2 * beat;
      evs.push({ kind: 'pad', t: cb, dur: beat * 2.2, notes: ch.notes, gain: 0.085 * grow });
      evs.push({ kind: 'pedal', t: cb, dur: beat * 2.2, midi: ch.root, gain: 0.22 * grow });
    }
    evs.push({ kind: 'bell', t: t0, dur: 2.8, midi: 86, gain: 0.10 * grow });
    evs.push({ kind: 'bell', t: t0 + 4 * beat, dur: 2.8, midi: 81, gain: 0.09 * grow });
    evs.push({ kind: 'bell', t: t0 + 6 * beat, dur: 2.4, midi: 83, gain: 0.07 * grow });
    return evs;
  }

  function buildClimax(loopIdx, t0, beat) {
    const chords = [
      { root: 45, notes: [57, 60, 64] },  // Am
      { root: 48, notes: [60, 64, 67] },  // C
      { root: 50, notes: [57, 62, 65] },  // Dm
      { root: 52, notes: [56, 59, 64] },  // E
    ];
    const evs = [];
    for (let c = 0; c < 4; c++) {
      const ch = chords[c];
      const cb = t0 + c * 2 * beat;
      evs.push({ kind: 'brass', t: cb, dur: beat * 1.7, notes: ch.notes, gain: 0.1 });
      evs.push({ kind: 'bass', t: cb, dur: beat * 0.9, midi: ch.root, gain: 0.30 });
      evs.push({ kind: 'bass', t: cb + beat, dur: beat * 0.5, midi: ch.root, gain: 0.22 });
      for (let i = 0; i < 2; i++) {
        evs.push({ kind: 'perc', t: cb + i * beat, dur: 0.24, midi: 38, gain: 0.4, tone: 'tom' });
      }
    }
    const rollStart = t0 + 7 * beat;
    for (let i = 0; i < 8; i++) {
      evs.push({
        kind: 'perc', t: rollStart + i * beat * 0.125, dur: 0.08, midi: 45,
        gain: 0.08 + i * 0.03, tone: 'rim',
      });
    }
    const rise = [69, 71, 72, 74, 76, 77, 79, 81];
    for (let i = 0; i < 8; i++) {
      evs.push({
        kind: 'lead', t: t0 + 6 * beat + i * beat * 0.25, dur: beat * 0.22, midi: rise[i], gain: 0.07,
      });
    }
    evs.push({ kind: 'crash', t: t0 + 8 * beat, dur: 1.6, gain: 0.32 });
    return evs;
  }

  function buildVictory(loopIdx, t0, beat) {
    const evs = [];
    const off = loopIdx === 0 ? 2 * beat : 0;
    if (loopIdx === 0) {
      // Fanfarria breve resuelta.
      const fan = [62, 66, 69, 74];
      for (let i = 0; i < 4; i++) {
        evs.push({
          kind: 'brass', t: t0 + i * beat * 0.5, dur: beat * 0.55,
          notes: [fan[i], fan[i] - 12], gain: 0.13,
        });
      }
      evs.push({ kind: 'crash', t: t0 + 2 * beat, dur: 1.4, gain: 0.32 });
      evs.push({ kind: 'bell', t: t0 + 2 * beat, dur: 3.0, midi: 86, gain: 0.12 });
      evs.push({ kind: 'bass', t: t0, dur: beat * 2, midi: 38, gain: 0.26 });
    }
    // Loop tranquilo posterior.
    const chords = [
      { root: 38, notes: [62, 66, 69] },
      { root: 33, notes: [57, 61, 64] },
      { root: 43, notes: [55, 59, 62] },
      { root: 35, notes: [59, 62, 66] },
    ];
    for (let c = 0; c < 4; c++) {
      const ch = chords[c];
      const cb = t0 + off + c * 2 * beat;
      evs.push({ kind: 'pad', t: cb, dur: beat * 2.1, notes: ch.notes, gain: 0.07 });
      evs.push({ kind: 'bass', t: cb, dur: beat * 1.9, midi: ch.root, gain: 0.18 });
      if (c % 2 === 0) evs.push({ kind: 'bell', t: cb, dur: 2.2, midi: 74 + c, gain: 0.07 });
    }
    return evs;
  }

  const musicNoise = () => makeNoiseBuffer(ctx, 1.2, 'music:perc', false);

  function playMusicEvent(ev) {
    const dest = activeChan;
    if (!dest) return;
    const t0 = ev.t;
    switch (ev.kind) {
      case 'bass':
        oscVoice(dest, {
          t0, dur: ev.dur, type: 'triangle', freq: mtof(ev.midi), gain: ev.gain,
          attack: 0.006, release: 0.07,
          filter: { type: 'lowpass', freq: 900, q: 1 },
        });
        break;
      case 'stab':
        ev.notes.forEach((m, i) => {
          oscVoice(dest, {
            t0, dur: ev.dur, type: 'sawtooth', freq: mtof(m), gain: ev.gain,
            attack: 0.004, release: ev.dur * 0.7, pan: ev.pan + (i - 1) * 0.12,
            filter: { type: 'lowpass', freq: 2600, freqTo: 900, sweep: ev.dur, q: 2 },
          });
        });
        break;
      case 'pad':
        ev.notes.forEach((m, i) => {
          oscVoice(dest, {
            t0, dur: ev.dur, type: 'sawtooth', freq: mtof(m), gain: ev.gain, detune: i % 2 ? 5 : -5,
            attack: ev.dur * 0.35, release: ev.dur * 0.5,
            filter: { type: 'lowpass', freq: 1500, freqTo: 2400, sweep: ev.dur * 0.5, q: 1 },
            send: 0.35,
          });
        });
        break;
      case 'pedal':
        oscVoice(dest, {
          t0, dur: ev.dur, type: 'sine', freq: mtof(ev.midi), gain: ev.gain,
          attack: ev.dur * 0.25, release: ev.dur * 0.6,
        });
        oscVoice(dest, {
          t0, dur: ev.dur, type: 'sine', freq: mtof(ev.midi + 7), gain: ev.gain * 0.3,
          attack: ev.dur * 0.3, release: ev.dur * 0.6,
        });
        break;
      case 'bell':
        fmBell(dest, { t0, dur: ev.dur, freq: mtof(ev.midi), ratio: 2.76, index: 2.4, gain: ev.gain, send: 0.5 });
        break;
      case 'brass':
        ev.notes.forEach((m, i) => {
          oscVoice(dest, {
            t0, dur: ev.dur, type: 'sawtooth', freq: mtof(m), gain: ev.gain, detune: i % 2 ? 6 : -6,
            attack: 0.02, release: ev.dur * 0.45,
            filter: { type: 'lowpass', freq: 600, freqTo: 3200, sweep: ev.dur * 0.4, q: 4 },
            send: 0.25,
          });
        });
        break;
      case 'lead':
        oscVoice(dest, {
          t0, dur: ev.dur, type: 'square', freq: mtof(ev.midi), gain: ev.gain,
          attack: 0.004, release: ev.dur * 0.8,
          filter: { type: 'lowpass', freq: 3200, q: 1 },
        });
        break;
      case 'perc': {
        if (ev.tone === 'rim') {
          noiseVoice(dest, {
            t0, dur: ev.dur, buffer: musicNoise(), type: 'bandpass', freq: 2600, q: 4,
            gain: ev.gain, attack: 0.001, release: ev.dur * 0.8,
          });
        } else {
          oscVoice(dest, {
            t0, dur: ev.dur, type: 'sine', freq: mtof(ev.midi), freqTo: mtof(ev.midi) * 0.62,
            sweep: ev.dur * 0.8, gain: ev.gain, attack: 0.002, release: ev.dur * 0.7,
          });
          noiseVoice(dest, {
            t0, dur: ev.dur * 0.4, buffer: musicNoise(), type: 'lowpass', freq: 1600,
            gain: ev.gain * 0.35, attack: 0.001, release: ev.dur * 0.3,
          });
        }
        break;
      }
      case 'crash':
        noiseVoice(dest, {
          t0, dur: ev.dur, buffer: musicNoise(), type: 'highpass', freq: 2200, freqTo: 5200,
          sweep: ev.dur * 0.6, q: 0.7, gain: ev.gain, attack: 0.003, release: ev.dur * 0.8, send: 0.5,
        });
        oscVoice(dest, {
          t0, dur: ev.dur * 0.8, type: 'sine', freq: 90, freqTo: 38, sweep: ev.dur * 0.5,
          gain: ev.gain * 0.7, attack: 0.003, release: ev.dur * 0.6,
        });
        break;
      default:
        break;
    }
  }

  function scheduleMusic(from, to) {
    if (!section) return;
    const def = MUSIC[section];
    if (!def) return;
    const beat = 60 / def.bpm;
    const loopDur = beat * def.loopBeats;
    const start = sectionStart;
    let idx = Math.floor((from - start) / loopDur);
    if (idx < 0) idx = 0;
    let t = start + idx * loopDur;
    let guard = 0;
    while (t < to && guard++ < 512) {
      const evs = def.build(idx, t, beat);
      for (const ev of evs) {
        if (ev.t >= from - 1e-9 && ev.t < to) playMusicEvent(ev);
      }
      idx++;
      t = start + idx * loopDur;
    }
  }

  function pumpMusic() {
    if (!section) return;
    const until = isOffline() ? horizon() : Math.max(musicCursor, now() + lookahead);
    if (until <= musicCursor) return;
    scheduleMusic(musicCursor, until);
    musicCursor = until;
  }

  function fadeChannel(chan, target, t) {
    if (!chan) return;
    const g = chan.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(target, t + MUSIC_FADE);
  }

  // ------------------------------------------------------------- API pública

  async function start() {
    if (started) {
      if (!isOffline() && ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        try { await ctx.resume(); } catch (e) { /* el navegador lo bloquea */ }
      }
      return;
    }
    if (!ctx) {
      const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
      if (!AC) return;
      ctx = new AC();
    }
    buildGraph();
    buildLayers();
    started = true;
    if (!isOffline() && typeof ctx.resume === 'function') {
      try { await ctx.resume(); } catch (e) { /* el navegador lo bloquea */ }
    }
    if (!isOffline()) {
      stopTimer();
      timer = setInterval(pumpMusic, 100);
      if (timer && typeof timer.unref === 'function') timer.unref();
    }
  }

  function stopTimer() {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }

  function stop() {
    stopTimer();
    if (!started) return;
    started = false;
    const t = now();
    if (muteGain) {
      try {
        muteGain.gain.cancelScheduledValues(t);
        muteGain.gain.setValueAtTime(0, t);
      } catch (e) { /* sin grafo */ }
    }
    for (const s of Array.from(activeSources)) {
      try { s.stop(0); } catch (e) { /* ya detenido */ }
    }
    activeSources.clear();
    for (const layer of Object.values(layers)) {
      if (!layer.gain) continue;
      try {
        layer.gain.gain.cancelScheduledValues(t);
        layer.gain.gain.setValueAtTime(0, t);
      } catch (e) { /* sin grafo */ }
    }
    section = null;
    activeChan = null;
    musicCursor = 0;
    cueVoices = 0;
    disposeGraph();
  }

  function setMuted(flag) {
    muted = !!flag;
    if (!started || !muteGain) return;
    const t = now();
    const g = muteGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(muted ? 0 : 1, t + MUTE_FADE);
  }

  function setBoost(pct) {
    const v = clampBoost(pct);
    boost = v;
    if (!started) return;
    const k = v / 100;
    for (const o of chargeOscs) {
      try { o.frequency.setValueAtTime(110 * k, now()); } catch (e) { /* sin grafo */ }
    }
  }

  function cue(name, params) {
    if (!started || !bus) return;
    const fn = CUES[name];
    if (!fn) return;
    if (cueVoices >= MAX_CUE_VOICES) return;
    if (activeSources.size >= MAX_SOURCES) return;
    const voice = { pending: 0, registered: false };
    cueVoices++;
    try {
      fn(now(), params || {}, voice);
    } catch (e) {
      cueVoices = Math.max(0, cueVoices - 1);
      return;
    }
    voice.registered = true;
  }

  function setLayer(name, lvl) {
    if (!started || !layers[name]) return;
    const v = Math.max(0, Math.min(1, Number(lvl) || 0));
    const t = now();
    const g = layers[name].gain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(v, t + LAYER_FADE);
  }

  function music(next) {
    if (!started || !musicBus) return;
    const t = now();
    if (!next || next === 'none' || !MUSIC[next]) {
      if (activeChan) fadeChannel(activeChan, 0, t);
      activeChan = null;
      section = null;
      return;
    }
    const target = (activeChan === chanA) ? chanB : chanA;
    if (activeChan) fadeChannel(activeChan, 0, t);
    fadeChannel(target, 1, t);
    activeChan = target;
    section = next;
    sectionStart = t;
    musicCursor = t;
    pumpMusic();
  }

  return {
    get started() { return started; },
    get muted() { return muted; },
    get boost() { return boost; },
    get context() { return ctx; },
    start,
    stop,
    setMuted,
    setBoost,
    cue,
    setLayer,
    music,
  };
}
