export const statuses = [
  { name: 'Slow', color: '#9bd8ff' },
  { name: 'DEF Down', color: '#ff9c9a' },
  { name: 'Spirit Down', color: '#c7a7ff' },
  { name: 'Inflación', color: '#f7d88d' }
];

export class Combat {
  constructor() {
    this.hp = 15000;
    this.player = 3600;
    this.guardian = 2100;
    this.boost = 100;
    this.damage = 0;
    this.active = 0;
    this.inflation = 0;
    this.enemyClock = 0;
    this.actionClock = 0;
    this.resolve = 110;
    this.exposed = false;
    this.cancelled = false;
  }

  isBoosting(t) { return !this.cancelled && t >= 14 && t < 26; }
  isBlocked(t) { return (t >= 16.8 && t < 17.75) || (t >= 21.1 && t < 22.2) || (t >= 24.25 && t < 25); }

  tap(t) {
    if (!this.isBoosting(t)) return null;
    const blocked = this.isBlocked(t);
    this.boost = blocked ? 75 : Math.min(250, this.boost + 6);
    return blocked ? 'penalty' : 'boost';
  }

  counter() {
    const damage = this.exposed ? (this.boost === 75 ? 1260 : 1120) : 920;
    this.guardian = Math.max(0, this.guardian - damage);
    this.exposed = true;
    this.cancelled = this.guardian === 0;
  }

  impact() {
    this.damage = Math.min(this.hp, 9999, Math.round(5200 * this.boost / 100));
    this.hp -= this.damage;
  }

  action(kind) {
    if (this.actionClock > 0 || this.hp <= 0 || this.player <= 0) return 0;
    const guard = (kind === 'magic' ? (this.active >= 3 ? 200 : 630) : (this.active >= 2 ? 240 : 760));
    const power = kind === 'magic' ? 1650 : 1430;
    const damage = Math.min(this.hp, power - guard);
    this.hp -= damage;
    this.actionClock = this.exposed ? 1.15 : 0.75;
    return damage;
  }

  tick(dt) {
    if (this.hp <= 0 || this.player <= 0) return null;
    this.actionClock = Math.max(0, this.actionClock - dt);
    this.enemyClock += dt * (this.active >= 1 ? 0.55 : 1);
    if (this.enemyClock < 2.65) return null;
    this.enemyClock -= 2.65;
    this.resolve = Math.min(110, this.resolve + 12);
    const cost = 22 + this.inflation * 12;
    if (this.active >= 4) this.inflation += 1;
    if (this.resolve < cost) return { cost, damage: 0 };
    this.resolve -= cost;
    const damage = this.exposed ? 520 : 390;
    this.player = Math.max(0, this.player - damage);
    return { cost, damage };
  }
}

