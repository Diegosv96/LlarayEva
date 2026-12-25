/**
 * The uncle. He paces around the room and throws flip-flops. The girls have to reach him and jump on
 * his head. When he gets up again, he sends them flying to the end of the room that is furthest away.
 */

export const BOSS_HEALTH = 6;
export const BOSS_W = 70;
export const BOSS_H = 118;
const DIZZY_TIME = 1.7; // with stars around his head
const RISE_TIME = 0.45; // the shout comes at the end of it
const FLUNG_TIME = 0.8;
const DAZED_TIME = 1.6; // on the floor after a slipper: a good moment to jump on him
const RAGE_TIME = 1.5;
const AIM_TIME = 0.5;
const FALL = 1500;
const WALK = [50, 65, 90];
/**
 * Where he walks to, one after another, as parts of the room's width.
 * Never under a shelf, where nobody could land on him.
 */
const SPOTS = [0.5, 0.76, 0.36, 0.7, 0.3, 0.6];
const PERSONAL_SPACE = 150; // he stops walking when a girl is this close in front
/** Seconds between throws in each phase. The last one is when he is angry. */
const REST = [2, 1.6, 0.6];
/** Low ones slide along the floor and must be jumped. High ones come down on a girl. */
const THROWS: ('low' | 'high')[] = ['low', 'high', 'low', 'low', 'high'];

export type BossState = 'arriving' | 'waiting' | 'aiming' | 'hit' | 'rising' | 'raging' | 'flung' | 'dazed' | 'beaten';

export interface Shoe {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  low: boolean;
}

export interface Target {
  x: number;
  y: number;
}

export type BossEvent = 'thud' | 'throw' | 'bossHit' | 'shout' | 'rage' | 'beaten';

export class Boss {
  x: number;
  y = -60;
  vy = 0;
  dir: 1 | -1 = -1;
  walked = 0;
  /** Walking right now. */
  moving = false;
  state: BossState = 'arriving';
  /** Seconds in the current state. */
  t = 0;
  health = BOSS_HEALTH;
  readonly shoes: Shoe[] = [];
  private raged = false;
  private flight = { from: 0, to: 0 };
  private thrown = 0;
  private spot = 0;

  constructor(
    /** The ground under him. */
    readonly ground: number,
    private readonly width: number,
    private readonly emit: (kind: BossEvent, x: number, y: number) => void,
  ) {
    this.x = width * 0.74;
  }

  /** 1 to 3. In the last one he is angry. */
  get phase(): number {
    return this.health > 4 ? 1 : this.health > 2 ? 2 : 3;
  }

  get angry(): boolean {
    return this.phase === 3 && ['waiting', 'aiming', 'raging'].includes(this.state);
  }

  /** Can he be hit? */
  get active(): boolean {
    return this.dangerous || this.state === 'dazed';
  }

  /** Does touching him hurt? */
  get dangerous(): boolean {
    return this.state === 'waiting' || this.state === 'aiming' || this.state === 'raging';
  }

  touches(x: number, y: number): boolean {
    return Math.abs(x - this.x) < BOSS_W / 2 + 10 && y > this.y - BOSS_H && y < this.y;
  }

  private become(state: BossState): void {
    this.state = state;
    this.t = 0;
  }

  update(dt: number, targets: Target[]): void {
    this.t += dt;
    this.moveShoes(dt);
    this.moving = false;

    switch (this.state) {
      case 'arriving':
        if (this.t < 0.6) return;
        this.vy += FALL * dt;
        this.y = Math.min(this.ground, this.y + this.vy * dt);
        if (this.y < this.ground) return;
        this.emit('thud', this.x, this.ground);
        this.become('waiting');
        break;
      case 'waiting':
        this.walk(dt, targets);
        if (this.t > REST[this.phase - 1]) this.become('aiming');
        break;
      case 'aiming':
        this.dir = (this.nextTarget(targets)?.x ?? 0) > this.x ? 1 : -1;
        if (this.t < (this.phase === 3 ? AIM_TIME * 0.7 : AIM_TIME)) return;
        this.throwShoe(targets);
        this.become('waiting');
        break;
      case 'hit':
        if (this.t > DIZZY_TIME) this.become('rising');
        break;
      case 'rising':
        if (this.t < RISE_TIME) return;
        this.emit('shout', this.x, this.y - BOSS_H / 2);
        this.recover();
        break;
      case 'flung': {
        const k = Math.min(1, this.t / FLUNG_TIME);
        this.x = this.flight.from + (this.flight.to - this.flight.from) * k;
        this.y = this.ground - Math.sin(k * Math.PI) * 150;
        if (k < 1) return;
        this.y = this.ground;
        this.emit('thud', this.x, this.ground);
        this.become('dazed');
        break;
      }
      case 'dazed':
        if (this.t > DAZED_TIME) this.recover();
        break;
      case 'raging':
        if (this.t > RAGE_TIME) this.become('aiming');
        break;
    }
  }

  private walk(dt: number, targets: Target[]): void {
    const goal = SPOTS[this.spot % SPOTS.length] * this.width;
    this.dir = goal > this.x ? 1 : -1;
    const blocked = targets.some((q) => {
      const ahead = (q.x - this.x) * this.dir;
      return ahead > 0 && ahead < PERSONAL_SPACE;
    });
    if (blocked) return;
    const step = Math.min(WALK[this.phase - 1] * dt, Math.abs(goal - this.x));
    this.x += this.dir * step;
    this.walked += step;
    this.moving = true;
    if (Math.abs(goal - this.x) < 1) this.spot++;
  }

  private recover(): void {
    if (this.health > 2 || this.raged) {
      this.become('waiting');
      return;
    }
    this.raged = true;
    this.become('raging');
    this.emit('rage', this.x, this.y - BOSS_H);
  }

  /** A slipper sends him flying. It never takes his last bit of health: that is for the girls. */
  knockBack(from: number): void {
    if (!this.active) return;
    const away = from < this.x ? 1 : -1;
    const [lo, hi] = [Math.min(...SPOTS) * this.width, Math.max(...SPOTS) * this.width];
    const land = (x: number) => Math.max(lo, Math.min(hi, x));
    const back = land(this.x + away * 300);
    // With no room behind him, he bounces the other way.
    this.flight = { from: this.x, to: Math.abs(back - this.x) > 110 ? back : land(this.x - away * 300) };
    this.health = Math.max(1, this.health - 1);
    this.shoes.length = 0;
    this.emit('bossHit', this.x, this.y - BOSS_H);
    this.become('flung');
  }

  /** Returns true if it counted. */
  hit(): boolean {
    if (!this.active) return false;
    this.health--;
    this.shoes.length = 0;
    this.emit('bossHit', this.x, this.y - BOSS_H);
    if (this.health > 0) this.become('hit');
    else {
      this.become('beaten');
      this.emit('beaten', this.x, this.y - BOSS_H / 2);
    }
    return true;
  }

  private nextTarget(targets: Target[]): Target | undefined {
    return targets[this.thrown % Math.max(1, targets.length)];
  }

  private throwShoe(targets: Target[]): void {
    const x = this.x + this.dir * 34;
    const y = this.y - 100;
    const target = this.nextTarget(targets);
    const kind = THROWS[this.thrown++ % THROWS.length];
    if (kind === 'low' || !target) {
      this.shoes.push({ x, y, vx: this.dir * [270, 310, 350][this.phase - 1], vy: 60, spin: 0, low: true });
    } else {
      const time = this.phase === 3 ? 1 : 1.2;
      this.shoes.push({
        x, y, vx: (target.x - x) / time, vy: (this.ground - 24 - y) / time - (800 * time) / 2,
        spin: 0, low: false,
      });
    }
    this.emit('throw', x, y);
  }

  private moveShoes(dt: number): void {
    for (const s of this.shoes) {
      s.vy += 800 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.spin += Math.sign(s.vx) * dt * 11;
      if (s.low && s.y > this.ground - 17) {
        s.y = this.ground - 17;
        s.vy = 0;
      }
    }
    for (let i = this.shoes.length - 1; i >= 0; i--) {
      if (this.shoes[i].y > this.ground - 8 || this.shoes[i].x < -30 || this.shoes[i].x > this.width + 30) this.shoes.splice(i, 1);
    }
  }
}
