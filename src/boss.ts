/** The uncle: walks after the girls, throws flip-flops, jumps, and gives up after enough bumps on the head. */

export const BOSS_HEALTH = 8;
export const BOSS_W = 70;
export const BOSS_H = 118;
const DIZZY_AFTER_HIT = 1.5;
const LANDING_REST = 1.7; // the best moment to jump on him
const FALL = 1500;

export type BossState = 'arriving' | 'walking' | 'aiming' | 'crouching' | 'jumping' | 'dizzy' | 'hit' | 'beaten';

export interface Shoe {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
}

/** A bump in the ground that runs away from where he landed. */
export interface Wave {
  x: number;
  dir: 1 | -1;
  life: number;
}

export interface Target {
  x: number;
  y: number;
}

export type BossEvent = 'thud' | 'throw' | 'bossHit' | 'beaten';

export class Boss {
  x: number;
  y = -60;
  vx = 0;
  vy = 0;
  dir: 1 | -1 = -1;
  state: BossState = 'arriving';
  /** Seconds in the current state. */
  t = 0;
  health = BOSS_HEALTH;
  walked = 0;
  readonly shoes: Shoe[] = [];
  readonly waves: Wave[] = [];
  private nextJump = false;

  constructor(
    private readonly floor: number,
    private readonly width: number,
    private readonly emit: (kind: BossEvent, x: number, y: number) => void,
  ) {
    this.x = width * 0.68;
  }

  /** The ground under him, for his shadow and the waves. */
  get ground(): number {
    return this.floor;
  }

  /** 1 to 3. He gets quicker, and learns to jump in the second. */
  get phase(): number {
    return this.health > 5 ? 1 : this.health > 2 ? 2 : 3;
  }

  /** Can he be hit, and can he hurt? */
  get active(): boolean {
    return !['arriving', 'hit', 'beaten'].includes(this.state);
  }

  private become(state: BossState): void {
    this.state = state;
    this.t = 0;
  }

  update(dt: number, targets: Target[]): void {
    this.t += dt;
    this.moveShoes(dt);
    this.moveWaves(dt);

    const target = targets.reduce<Target | null>(
      (best, q) => (!best || Math.abs(q.x - this.x) < Math.abs(best.x - this.x) ? q : best), null,
    );
    const facing = target && target.x > this.x ? 1 : -1;

    switch (this.state) {
      case 'arriving':
        if (this.t < 1.2) return;
        this.fall(dt);
        if (this.y >= this.floor) this.land('walking');
        break;
      case 'walking': {
        if (target && Math.abs(target.x - this.x) > 20) this.dir = facing;
        const step = this.dir * [50, 68, 88][this.phase - 1] * dt;
        this.x = this.inside(this.x + step);
        this.walked += Math.abs(step);
        if (this.t > [2.3, 1.9, 1.5][this.phase - 1]) {
          this.become(this.phase > 1 && this.nextJump ? 'crouching' : 'aiming');
          this.nextJump = !this.nextJump;
        }
        break;
      }
      case 'aiming':
        this.dir = facing;
        if (this.t > 0.6) {
          this.throwShoes(target);
          this.become('walking');
        }
        break;
      case 'crouching':
        this.dir = facing;
        if (this.t > 0.6) {
          this.vy = -720;
          this.vx = Math.max(-280, Math.min(280, ((target?.x ?? this.x) - this.x) / 0.96));
          this.become('jumping');
        }
        break;
      case 'jumping':
        this.x = this.inside(this.x + this.vx * dt);
        this.fall(dt);
        if (this.y >= this.floor) {
          for (const dir of [-1, 1] as const) this.waves.push({ x: this.x + dir * 40, dir, life: 1.1 });
          this.land('dizzy');
        }
        break;
      case 'dizzy':
        if (this.t > LANDING_REST) this.become('walking');
        break;
      case 'hit':
        this.fall(dt);
        if (this.t > DIZZY_AFTER_HIT) this.become('walking');
        break;
      case 'beaten':
        this.fall(dt);
        break;
    }
  }

  /** Returns true if it counted. */
  hit(): boolean {
    if (!this.active) return false;
    this.health--;
    this.emit('bossHit', this.x, this.y - BOSS_H);
    if (this.health > 0) this.become('hit');
    else {
      this.become('beaten');
      this.shoes.length = 0;
      this.waves.length = 0;
      this.emit('beaten', this.x, this.y - BOSS_H / 2);
    }
    return true;
  }

  private inside(x: number): number {
    return Math.max(60, Math.min(this.width - 60, x));
  }

  private fall(dt: number): void {
    this.vy += FALL * dt;
    this.y = Math.min(this.floor, this.y + this.vy * dt);
    if (this.y === this.floor && this.state !== 'arriving' && this.state !== 'jumping') this.vy = 0;
  }

  private land(next: BossState): void {
    this.vx = this.vy = 0;
    this.emit('thud', this.x, this.floor);
    this.become(next);
  }

  private throwShoes(target: Target | null): void {
    const x = this.x + this.dir * 30;
    const y = this.y - 90;
    const distance = Math.max(-520, Math.min(520, (target?.x ?? this.x + this.dir * 200) - x));
    const times = this.phase === 3 ? [1.15, 0.85] : [1.15];
    for (const time of times) {
      this.shoes.push({
        x, y, vx: distance / time, vy: (this.floor - 24 - y) / time - (800 * time) / 2, spin: 0,
      });
    }
    this.emit('throw', x, y);
  }

  private moveShoes(dt: number): void {
    for (const s of this.shoes) {
      s.vy += 800 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.spin += dt * 11;
    }
    for (let i = this.shoes.length - 1; i >= 0; i--) {
      if (this.shoes[i].y > this.floor - 8) this.shoes.splice(i, 1);
    }
  }

  private moveWaves(dt: number): void {
    for (const w of this.waves) {
      w.x += w.dir * 250 * dt;
      w.life -= dt;
    }
    for (let i = this.waves.length - 1; i >= 0; i--) if (this.waves[i].life <= 0) this.waves.splice(i, 1);
  }
}
