import type { Boss } from './boss';

/** The grandmother: she comes to help with the uncle if the girls have every star in the game. */

const WALK_IN = 1.2;
const FIRST_THROW = 3; // seconds after greeting them
const REST = 8;
const WIND_UP = 0.55;
const FLIGHT = 1;
const FALL = 900;

export interface Slipper {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
}

export class Granny {
  x = -50;
  /** Seconds since she came in. */
  t = 0;
  /** Seconds left before she lifts a slipper. */
  private rest = FIRST_THROW;
  /** Seconds that she has been aiming, or null. */
  aim: number | null = null;
  readonly slippers: Slipper[] = [];

  constructor(
    readonly ground: number,
    /** Seconds of her greeting. The uncle waits for her to finish. */
    readonly greeting: number,
    private readonly thrown: (x: number, y: number) => void,
  ) {}

  get walking(): boolean {
    return this.t < WALK_IN;
  }

  get talking(): boolean {
    return !this.walking && this.t < this.greeting;
  }

  get ready(): boolean {
    return this.t >= this.greeting;
  }

  /** Calls `hit` when a slipper reaches the uncle. */
  update(dt: number, boss: Boss, hit: () => void): void {
    this.t += dt;
    this.x = -50 + 110 * Math.min(1, this.t / WALK_IN);
    this.moveSlippers(dt, boss, hit);
    if (!this.ready) return;
    if (this.aim !== null) {
      this.aim += dt;
      if (this.aim > WIND_UP) this.throwSlipper(boss);
      return;
    }
    this.rest -= dt;
    // She waits for a moment when it can hit him.
    if (this.rest <= 0 && boss.active) this.aim = 0;
  }

  private throwSlipper(boss: Boss): void {
    this.aim = null;
    this.rest = REST;
    const x = this.x + 20;
    const y = this.ground - 105;
    const target = boss.x + (boss.moving ? boss.dir * 40 : 0);
    this.slippers.push({
      x, y, vx: (target - x) / FLIGHT, vy: (this.ground - 70 - y) / FLIGHT - (FALL * FLIGHT) / 2, spin: 0,
    });
    this.thrown(x, y);
  }

  private moveSlippers(dt: number, boss: Boss, hit: () => void): void {
    for (const s of this.slippers) {
      s.vy += FALL * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.spin += dt * 10;
      if (boss.active && boss.touches(s.x, s.y)) {
        s.y = Infinity;
        hit();
      }
    }
    for (let i = this.slippers.length - 1; i >= 0; i--) {
      if (this.slippers[i].y > this.ground - 6) this.slippers.splice(i, 1);
    }
  }
}
