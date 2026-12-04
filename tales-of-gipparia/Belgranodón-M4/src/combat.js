// Lógica de combate: Boost, daño, debuffs y ATB. Módulo puro (sin DOM ni
// Three.js) para poder probarlo en Node. La capa de presentación (HUD, audio,
// efectos) lee este estado y consume la cola de `events`.
//
// Fórmulas:
//   invocación   = min(9999, 4000 x boost/100 x 200/(100 + spr))
//   golpe físico = 900 x 200/(100 + def)
//   Aurora menor = 600 x 200/(100 + spr)
//   coste de la habilidad de la boss = round(12 x (1 + inflación))

export const BOOST_START = 100;
export const BOOST_MIN = 75;          // caída absoluta al pulsar en la X roja
export const BOOST_MAX = 250;
export const DAMAGE_CAP = 9999;
export const BOOST_WINDOW = [7, 26];  // segundos en los que se puede pulsar
export const BLOCK_WINDOWS = [[10.4, 11.0], [14.8, 15.4], [18.6, 19.2], [22.4, 23.0]];
export const LOCK_TIME = 1.2;         // bloqueo tras la penalización

export const SUMMON_BASE = 4000;
export const PHYSICAL_BASE = 900;
export const MAGIC_BASE = 600;
export const ATB_RATE = 0.25;         // por segundo, a velocidad 1
export const PRE_ATB_START = 0.55;
export const PRE_ATB_RATE = 0.11;     // la boss casi llena la barra antes de la invocación
export const COOLDOWNS = { physical: 1.0, magic: 2.0 };

export const BOSS_BASE = {
  name: 'THE IRON LADY',
  hp: 15000,
  speed: 1,
  def: 100,
  spr: 100,
  infl: 0,
  mp: 60,
  skillBase: 12,
  skillDamage: 350,
};
export const PLAYER_BASE = { hp: 9999 };

export const DEBUFFS = {
  slow: { label: 'SLOW', index: 0, apply: (b) => { b.speed *= 0.5; } },
  def: { label: 'DEF DOWN', index: 1, apply: (b) => { b.def = 60; } },
  spr: { label: 'SPIRIT DOWN', index: 2, apply: (b) => { b.spr = 60; } },
  inf: { label: 'INFLACIÓN', index: 3, apply: (b) => { b.infl = 0.25; } },
};

const round2 = (x) => Math.round(x * 100) / 100;

function skillCost(b) {
  return Math.round(BOSS_BASE.skillBase * (1 + b.infl));
}

function initialState() {
  return {
    phase: 'pre',            // 'pre' | 'summon' | 'post'
    t: 0,
    over: null,              // null | 'victory' | 'defeat'
    boost: { value: BOOST_START, lockedUntil: -1, presses: 0, penalties: 0 },
    boss: {
      name: BOSS_BASE.name,
      hp: BOSS_BASE.hp,
      maxHp: BOSS_BASE.hp,
      atb: PRE_ATB_START,
      speed: BOSS_BASE.speed,
      def: BOSS_BASE.def,
      spr: BOSS_BASE.spr,
      infl: BOSS_BASE.infl,
      mp: BOSS_BASE.mp,
      stunUntil: 0,
      statuses: [],
      skillCost() { return skillCost(this); },
    },
    player: {
      hp: PLAYER_BASE.hp,
      maxHp: PLAYER_BASE.hp,
      cooldown: 0,
    },
    events: [],
  };
}

/** Posición del cursor de Boost en la barra del HUD (0 = 75%, 1 = 250%). */
export function boostCursor(value) {
  return Math.max(0, Math.min(1, (value - BOOST_MIN) / (BOOST_MAX - BOOST_MIN)));
}

export function isBlockedAt(t) {
  for (const [a, b] of BLOCK_WINDOWS) if (t >= a && t < b) return true;
  return false;
}

export function createCombat() {
  const c = initialState();

  function finish(result) {
    c.over = result;
    c.events.push({ type: 'over', result });
  }

  function bossAct() {
    const b = c.boss;
    const cost = skillCost(b);
    const skill = b.mp >= cost;
    if (skill) {
      b.mp -= cost;
      c.player.hp = Math.max(0, c.player.hp - BOSS_BASE.skillDamage);
    }
    b.infl = round2(b.infl + 0.25);
    c.events.push({ type: 'bossAct', skill, cost, mpAfter: b.mp, infl: b.infl, playerHp: c.player.hp });
    if (c.player.hp <= 0) finish('defeat');
  }

  c.reset = function reset() {
    Object.assign(c, initialState());
  };

  c.step = function step(dt) {
    if (!(dt > 0)) return; // 0, negativo o NaN: no cambia nada
    c.t += dt;
    if (c.over) return;
    if (c.phase === 'pre') {
      c.boss.atb = Math.min(0.999, c.boss.atb + PRE_ATB_RATE * dt);
      return;
    }
    if (c.phase !== 'post') return;
    if (c.player.cooldown > 0) c.player.cooldown = Math.max(0, c.player.cooldown - dt);
    // ATB: congelada mientras la boss está aturdida; con un dt grande puede
    // completar varias acciones seguidas.
    const rate = ATB_RATE * c.boss.speed;
    const frozen = Math.max(0, Math.min(dt, c.boss.stunUntil - (c.t - dt)));
    let remaining = dt - frozen;
    let guard = 0;
    while (!c.over && guard++ < 1000) {
      const need = (1 - c.boss.atb) / rate;
      if (need > remaining) {
        c.boss.atb += rate * remaining;
        break;
      }
      remaining -= need;
      c.boss.atb = 0;
      bossAct();
    }
  };

  c.beginSummon = function beginSummon() {
    c.phase = 'summon';
  };

  c.stun = function stun(seconds) {
    if (!(seconds > 0)) return;
    c.boss.stunUntil = Math.max(c.boss.stunUntil, c.t + seconds);
  };

  c.isBlocked = function isBlocked(t) {
    return isBlockedAt(t === undefined ? c.t : t);
  };

  c.press = function press() {
    const b = c.boost;
    if (c.phase !== 'summon' || c.t < BOOST_WINDOW[0] || c.t >= BOOST_WINDOW[1]) {
      return { type: 'ignored', value: b.value };
    }
    if (c.t < b.lockedUntil) return { type: 'locked', value: b.value };
    if (isBlockedAt(c.t)) {
      b.value = BOOST_MIN;
      b.penalties++;
      b.lockedUntil = c.t + LOCK_TIME;
      c.events.push({ type: 'penalty', value: b.value });
      return { type: 'penalty', value: b.value };
    }
    b.presses++;
    if (b.value < BOOST_MAX) b.value += 1;
    c.events.push({ type: 'boost', value: b.value });
    return { type: 'boost', value: b.value };
  };

  c.summonDamage = function summonDamage() {
    const raw = SUMMON_BASE * (c.boost.value / 100) * (200 / (100 + c.boss.spr));
    return Math.min(DAMAGE_CAP, Math.round(raw));
  };

  c.applySummon = function applySummon() {
    const damage = c.summonDamage();
    c.boss.hp = Math.max(0, c.boss.hp - damage);
    c.boss.atb = 0;
    c.phase = 'post';
    c.events.push({ type: 'damage', kind: 'summon', value: damage, hp: c.boss.hp });
    if (c.boss.hp <= 0) finish('victory');
    return { damage, hp: c.boss.hp };
  };

  c.applyDebuff = function applyDebuff(id) {
    const d = DEBUFFS[id];
    if (!d || c.boss.statuses.some((s) => s.id === id)) return false;
    d.apply(c.boss);
    c.boss.statuses.push({ id, label: d.label, index: d.index, t0: c.t });
    c.events.push({ type: 'status', id, index: d.index });
    return true;
  };

  c.playerAttack = function playerAttack(kind) {
    if (c.over) return { type: 'over' };
    if (c.phase !== 'post' || (kind !== 'physical' && kind !== 'magic')) return { type: 'ignored' };
    if (c.player.cooldown > 0) return { type: 'cooldown' };
    const b = c.boss;
    const base = kind === 'physical' ? PHYSICAL_BASE : MAGIC_BASE;
    const stat = kind === 'physical' ? b.def : b.spr;
    const damage = Math.min(DAMAGE_CAP, Math.round(base * (200 / (100 + stat))));
    b.hp = Math.max(0, b.hp - damage);
    c.player.cooldown = COOLDOWNS[kind];
    c.events.push({ type: 'damage', kind, value: damage, hp: b.hp });
    if (b.hp <= 0) finish('victory');
    return { type: kind, damage, hp: b.hp };
  };

  /** Vista plana del estado (para pruebas y para el HUD). */
  c.snapshot = function snapshot() {
    return JSON.parse(JSON.stringify({
      phase: c.phase, t: c.t, over: c.over, boost: c.boost, boss: c.boss, player: c.player, events: c.events,
    }));
  };

  /** Datos del panel de estadísticas del HUD. */
  c.stats = function stats() {
    const b = c.boss;
    return {
      vel: Math.round(b.speed * 100),
      def: b.def,
      spr: b.spr,
      infl: Math.round(b.infl * 100),
      coste: skillCost(b),
    };
  };

  /** Devuelve los eventos pendientes y vacía la cola. */
  c.drain = function drain() {
    const out = c.events.slice();
    c.events.length = 0;
    return out;
  };

  return c;
}
