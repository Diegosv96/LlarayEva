import { Boss, BOSS_H, BOSS_W, type BossEvent } from './boss';
import { Cat } from './cats';
import { Granny } from './granny';
import { buildGrid, DEN_COLS, ROWS, type LevelDef } from './levels';

/** Game rules only: no drawing, no sound, no browser. That keeps it testable. */

export const TILE = 48;
export const WORLD_H = ROWS * TILE;
export const MAX_HEARTS = 7;

const GRAVITY = 2000;
const JUMP_SPEED = 815; // about 3.4 tiles high
const RUN_SPEED = 225;
const RUN_ACCEL = 1500;
const MAX_FALL = 850;
const BOUNCE_SPEED = 1150; // off a mushroom, about 7 tiles high
const COYOTE_TIME = 0.14; // can still jump just after leaving an edge
const JUMP_BUFFER = 0.18; // a jump pressed just before landing still counts
const RESCUE_SAFE_TIME = 2.5; // seconds without damage after a bubble
const FLUNG_SAFE_TIME = 1.6;
const KNOCK_BACK = 330; // pixels
const FALLS_FOR_HELP = 3; // in a row into the same water, before a mushroom grows beside it
const REVIVED_HEARTS = 2;
const FIRE_EVERY = 0.45; // seconds
const AMMO_LIFE = 1.6;
export const HURT_TIME = 1; // length of the animation when a heart is lost
const APPEAR_TIME = 0.8; // enemies are harmless while they pop up
const LAG_TIME = 0.8;

export type GirlId = 'dark' | 'blonde';
/**
 * rainbow and giant: baddies pop when touched. fire: throws fireballs by itself.
 * wings: every press of jump flaps higher. shield: takes one hit for her.
 */
export type Power = 'rainbow' | 'giant' | 'fire' | 'wings' | 'shield';
/** Seconds that each one lasts. */
export const POWER_TIME: Record<Power, number> = { rainbow: 9, giant: 9, fire: 12, wings: 12, shield: 30 };
const POWERS = Object.keys(POWER_TIME) as Power[];
export type EnemyKind = 'slime' | 'frog' | 'bee' | 'hedgehog';

/** The dark-haired girl is a bit taller. */
export const GIRL_HEIGHT: Record<GirlId, number> = { dark: 64, blonde: 54 };

export interface Controls {
  left: boolean;
  right: boolean;
  jump: boolean;
}

interface Body {
  x: number; // centre
  y: number; // feet
  vx: number;
  vy: number;
  w: number;
  h: number;
  grounded: boolean;
}

export interface Bubble {
  t: number;
  duration: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** The uncle sent her flying, so there is no bubble around her. */
  flung?: boolean;
  /** A mushroom that grew to help is carrying her over the water. */
  leap?: boolean;
}

export interface Player extends Body {
  id: GirlId;
  facing: 1 | -1;
  hearts: number;
  safeTime: number;
  /** Counts down from HURT_TIME after losing a heart. */
  hurtTime: number;
  coyote: number;
  buffer: number;
  jumpHeld: boolean;
  runDistance: number;
  lag: number;
  safeX: number;
  safeY: number;
  bubble: Bubble | null;
  /** Lost all her hearts. She floats beside her friend until a heart brings her back. */
  out: boolean;
  power: Power | null;
  powerTime: number;
  reload: number;
}

export interface Enemy extends Body {
  kind: EnemyKind;
  state: 'hidden' | 'appearing' | 'alive' | 'squashed';
  t: number;
  dir: 1 | -1;
  homeX: number;
  homeY: number;
}

export interface Pickup {
  kind: 'star' | 'heart';
  x: number;
  y: number;
  taken: boolean;
  /** They got this star another time: only its shadow is left. */
  had?: boolean;
  /** Still coming down. */
  falling?: boolean;
}

export interface Mushroom {
  x: number;
  y: number;
  /** Seconds left of its squash. */
  squash: number;
  /** It grew to help, and takes her right across the water that starts at this column. */
  over?: number;
}

export interface Fireball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export type EventKind =
  | BossEvent
  | 'jump' | 'star' | 'heart' | 'stomp' | 'hurt'
  | 'bump' | 'splash' | 'bubble' | 'pop' | 'appear' | 'win' | 'boing' | 'power' | 'fire' | 'flap' | 'shieldBreak' | 'lose';

export interface GameEvent {
  kind: EventKind;
  x: number;
  y: number;
  power?: Power;
}

export interface WorldOptions {
  random?: () => number;
  /** Hearts each girl brings from the level before. */
  hearts?: Partial<Record<GirlId, number>>;
  /** Puts a power box at the beginning, for a level that they can't get through. */
  powerBox?: boolean;
  /** Water that already has its mushroom, from an earlier try at the level. See `helped`. */
  helped?: readonly number[];
  /** Seconds that the grandmother talks before she helps with the uncle. Without it, she stays at home. */
  granny?: number;
  /** Stars they already have in this level. New ones are added to it. */
  collected?: Set<string>;
}

const SOLID = new Set(['#', 'B', '?', 'H', 'P', 'U']);
const ENEMIES: Record<string, EnemyKind> = { s: 'slime', f: 'frog', b: 'bee', e: 'hedgehog' };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export class World {
  readonly grid: string[][];
  readonly cols: number;
  readonly width: number;
  readonly theme: LevelDef['theme'];
  readonly players: Player[];
  /** One per player, in the same order, or none in the last level. They only keep the girls company. */
  readonly cats: Cat[];
  readonly enemies: Enemy[] = [];
  readonly pickups: Pickup[] = [];
  readonly mushrooms: Mushroom[] = [];
  readonly fireballs: Fireball[] = [];
  readonly boss: Boss | null;
  readonly granny: Granny | null;
  /** Seconds left of each block's bump animation, keyed by "col,row". */
  readonly bumps = new Map<string, number>();
  goalX = 0;
  stars = 0;
  /** Stars in the level, for the counter. */
  starGoal = 0;
  private readonly collected: Set<string>;
  time = 0;
  won = false;
  /** Every girl is out of hearts. */
  lost = false;
  cameraX = 0;
  events: GameEvent[] = [];

  /** Falls in a row of each girl, keyed by girl and by the column where the water starts. */
  private readonly falls = new Map<string, number>();
  private readonly gravity: number;
  private readonly jumpScale: number;
  private readonly random: () => number;
  private shouted = false;
  private lastPower: Power | null = null;

  constructor(readonly level: LevelDef, girls: GirlId[], options: WorldOptions = {}) {
    const pull = level.gravity ?? 1;
    this.gravity = GRAVITY * pull;
    this.jumpScale = pull < 1 ? 0.71 : 1;
    this.random = options.random ?? Math.random;
    this.grid = buildGrid(level);
    this.cols = this.grid[0].length;
    this.width = (level.boss ? DEN_COLS : this.cols) * TILE;
    this.theme = level.theme;
    this.collected = options.collected ?? new Set();
    this.readObjects();
    // In the uncle's room it goes in the corner, out of his way.
    if (options.powerBox) this.grid[ROWS - 5][level.boss ? 1 : 7] = 'P';
    for (const start of options.helped ?? []) this.growMushroom(start);
    this.players = girls.map((id, i) => this.makePlayer(id, 150 + i * 110, options.hearts?.[id]));
    this.boss = level.boss
      ? new Boss((ROWS - 2) * TILE, this.width, (kind, x, y) => {
        this.emit(kind, x, y);
        if (kind === 'shout') this.shouted = true;
      })
      : null;
    this.granny = this.boss && options.granny !== undefined
      ? new Granny((ROWS - 2) * TILE, options.granny, (x, y) => this.emit('throw', x, y))
      : null;
    // The cats stay out of the uncle's room.
    this.cats = level.boss ? [] : this.players.map((p) => new Cat(p.id, p));
  }

  /** Lets a second girl drop in next to the first in the middle of a game. */
  join(id: GirlId): void {
    const friend = this.players[0];
    const p = this.makePlayer(id, friend.safeX);
    p.y = p.safeY = friend.safeY;
    p.safeTime = RESCUE_SAFE_TIME;
    this.players.push(p);
    if (!this.boss) this.cats.push(new Cat(id, p));
    this.emit('pop', p.x, p.y - p.h / 2);
  }

  private makePlayer(id: GirlId, x: number, hearts = MAX_HEARTS): Player {
    const y = (ROWS - 2) * TILE;
    return {
      id, x, y, vx: 0, vy: 0, w: 30, h: GIRL_HEIGHT[id], grounded: true,
      facing: 1, hearts, safeTime: 0, hurtTime: 0, coyote: 0, buffer: 0,
      jumpHeld: false, runDistance: 0, lag: 0, safeX: x, safeY: y, bubble: null,
      out: false, power: null, powerTime: 0, reload: 0,
    };
  }

  /** Turns the letters for enemies, stars and the goal into objects. */
  private readObjects(): void {
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < this.cols; col++) {
        const cell = this.grid[row][col];
        const x = (col + 0.5) * TILE;
        const feet = (row + 1) * TILE;
        if (cell === '*' || cell === '?') {
          this.starGoal++;
          if (this.collected.has(`${col},${row}`)) {
            this.stars++;
            if (cell === '?') this.grid[row][col] = 'U';
          }
        }
        if (cell === '*' || cell === 'h') {
          this.pickups.push({
            kind: cell === '*' ? 'star' : 'heart', x, y: feet - TILE / 2, taken: false,
            had: cell === '*' && this.collected.has(`${col},${row}`),
          });
        } else if (cell === 'T') {
          this.mushrooms.push({ x, y: feet, squash: 0 });
        } else if (cell === 'F') {
          this.goalX = x;
        } else if (ENEMIES[cell]) {
          this.enemies.push({
            kind: ENEMIES[cell], state: 'hidden', t: 0, dir: -1, x, y: feet,
            homeX: x, homeY: feet, vx: 0, vy: 0, w: 36, h: 32, grounded: true,
          });
        } else {
          continue;
        }
        this.grid[row][col] = ' ';
      }
    }
  }

  private cell(col: number, row: number): string {
    return this.grid[row]?.[col] ?? ' ';
  }

  private isSolid(col: number, row: number): boolean {
    return SOLID.has(this.cell(col, row));
  }

  private emit(kind: EventKind, x: number, y: number): void {
    this.events.push({ kind, x, y });
  }

  update(dt: number, controls: Controls[], viewW: number): void {
    this.time += dt;
    for (const [key, t] of this.bumps) {
      if (t <= dt) this.bumps.delete(key);
      else this.bumps.set(key, t - dt);
    }
    for (const m of this.mushrooms) m.squash = Math.max(0, m.squash - dt);
    this.dropPickups(dt);
    this.players.forEach((p, i) => {
      p.powerTime = Math.max(0, p.powerTime - dt);
      if (p.powerTime === 0) p.power = null;
      p.hurtTime = Math.max(0, p.hurtTime - dt);
      if (p.out) this.updateOut(p, dt);
      else if (p.bubble) this.updateBubble(p, p.bubble, dt);
      else this.updatePlayer(p, controls[i], dt);
    });
    if (!this.lost) this.players.forEach((p, i) => this.cats[i]?.update({ ...p, bubble: p.bubble ?? p.out }, dt));
    for (const e of this.enemies) this.updateEnemy(e, dt);
    this.moveFireballs(dt);
    this.updateBoss(dt);
    this.moveCamera(viewW, dt);
    if (!this.won && !this.lost && this.goalX > 0) this.checkGoal();
  }

  // ---------------------------------------------------------------- players

  private updatePlayer(p: Player, input: Controls, dt: number): void {
    const move = this.won ? 0 : Number(input.right) - Number(input.left);
    const target = move * RUN_SPEED;
    // With little gravity there is little grip, so she drifts.
    const grip = RUN_ACCEL * dt * (this.gravity < GRAVITY ? 0.45 : 1);
    p.vx += clamp(target - p.vx, -grip, grip);
    if (move > 0) p.facing = 1;
    if (move < 0) p.facing = -1;

    const pressed = input.jump && !p.jumpHeld;
    p.jumpHeld = input.jump;
    p.buffer = pressed ? JUMP_BUFFER : p.buffer - dt;
    p.coyote = p.grounded ? COYOTE_TIME : p.coyote - dt;
    const party = this.won && p.grounded; // everybody hops at the end
    if (party || (!this.won && p.buffer > 0 && p.coyote > 0)) {
      p.vy = (party ? -480 : -JUMP_SPEED) * this.jumpScale;
      p.buffer = 0;
      p.coyote = 0;
      p.grounded = false;
      if (!party) this.emit('jump', p.x, p.y);
    } else if (pressed && p.power === 'wings' && !this.won) {
      p.vy = -560 * this.jumpScale;
      p.buffer = 0;
      this.emit('flap', p.x, p.y);
    }
    if (p.power === 'wings') p.vy = Math.min(p.vy, 260); // and glides down
    if (p.power === 'fire' && !this.won) this.shoot(p, dt);

    this.moveBody(p, dt, (col, row) => this.hitBlock(col, row));
    if (p.grounded) p.runDistance += Math.abs(p.vx) * dt;
    p.safeTime = Math.max(0, p.safeTime - dt);

    this.bounce(p);
    this.rememberSafeSpot(p);
    this.collect(p);
    this.touchEnemies(p);

    if (p.y > WORLD_H + 20) {
      this.emit('splash', p.x, WORLD_H - 40);
      this.countFall(p);
      this.rescue(p, 1.3); // falling in the water costs nothing
    }
  }

  /** Mushrooms work by landing on them or just by walking into them. */
  private bounce(p: Player): void {
    if (this.won || p.vy < 0) return;
    const m = this.mushrooms.find((q) => Math.abs(q.x - p.x) < 28 && p.y > q.y - 30 && p.y <= q.y + 1);
    if (!m) return;
    m.squash = 0.35;
    if (m.over !== undefined && p.facing === 1) {
      this.leapOver(p, m.over);
      return;
    }
    p.vy = -BOUNCE_SPEED * this.jumpScale;
    p.grounded = false;
    p.coyote = 0;
    this.emit('boing', m.x, m.y - 30);
  }

  // ------------------------------------------------- help with the water

  /** First column of the water at this column, or -1 on firm ground. */
  private waterStart(col: number): number {
    if (this.cell(col, ROWS - 1) === '#') return -1;
    while (col > 0 && this.cell(col - 1, ROWS - 1) !== '#') col--;
    return col;
  }

  private waterEnd(start: number): number {
    let col = start;
    while (col < this.cols && this.cell(col, ROWS - 1) !== '#') col++;
    return col;
  }

  /** Height of the ground in a column. */
  private groundTop(col: number): number {
    let row = ROWS - 1;
    while (this.cell(col, row - 1) === '#') row--;
    return row * TILE;
  }

  /** Water that has a mushroom beside it, to keep them if the level starts again. */
  get helped(): number[] {
    return this.mushrooms.flatMap((m) => m.over ?? []);
  }

  private countFall(p: Player): void {
    const start = this.waterStart(clamp(Math.floor(p.x / TILE), 0, this.cols - 1));
    if (start < 1 || this.helped.includes(start)) return;
    const key = `${p.id} ${start}`;
    const falls = (this.falls.get(key) ?? 0) + 1;
    this.falls.set(key, falls);
    if (falls < FALLS_FOR_HELP) return;
    const m = this.growMushroom(start);
    this.emit('appear', m.x, m.y - 20);
    this.emit('boing', m.x, m.y - 30);
  }

  private growMushroom(start: number): Mushroom {
    const m: Mushroom = { x: (start - 0.5) * TILE, y: this.groundTop(start - 1), squash: 0.35, over: start };
    this.mushrooms.push(m);
    return m;
  }

  private leapOver(p: Player, start: number): void {
    const end = this.waterEnd(start);
    const toX = (end + 0.6) * TILE;
    p.bubble = {
      t: 0, duration: 0.7 + (toX - p.x) / 700, fromX: p.x, fromY: p.y, toX, toY: this.groundTop(end), leap: true,
    };
    p.vx = p.vy = 0;
    p.grounded = false;
    this.emit('boing', p.x, p.y - 30);
  }

  /** Getting across without falling starts the count again. */
  private forgetFalls(p: Player): void {
    for (const key of this.falls.keys()) {
      const [id, start] = key.split(' ');
      if (id === p.id && this.waterEnd(Number(start)) * TILE < p.x) this.falls.delete(key);
    }
  }

  private rememberSafeSpot(p: Player): void {
    if (!p.grounded) return;
    const col = Math.floor(p.x / TILE);
    const row = Math.round(p.y / TILE);
    const firm = [col - 1, col, col + 1].every(
      (c) => this.isSolid(c, row) && !this.isSolid(c, row - 1),
    );
    if (firm) {
      p.safeX = (col + 0.5) * TILE;
      p.safeY = p.y;
      this.forgetFalls(p);
    }
  }

  /** Carries a girl in a bubble to firm ground: hers, or her friend's if hers is off screen. */
  private rescue(p: Player, duration: number, toFriend = false): void {
    const friend = this.friendOf(p);
    const spot = friend && (toFriend || p.safeX < this.cameraX + TILE) ? friend : p;
    p.bubble = {
      t: 0, duration, fromX: p.x, fromY: Math.min(p.y, WORLD_H),
      toX: spot.safeX, toY: spot.safeY,
    };
    p.vx = p.vy = p.lag = 0;
    p.grounded = false;
    this.emit('bubble', p.x, p.y);
  }

  private updateBubble(p: Player, b: Bubble, dt: number): void {
    b.t += dt;
    if (b.leap) this.collectOver(p, b);
    const k = clamp(b.t / b.duration, 0, 1);
    const ease = k * k * (3 - 2 * k);
    p.x = b.fromX + (b.toX - b.fromX) * ease;
    p.y = b.fromY + (b.toY - b.fromY) * ease - Math.sin(Math.PI * k) * (b.flung || b.leap ? 230 * b.duration : 110);
    if (k < 1) return;
    p.bubble = null;
    p.safeX = b.toX;
    p.safeY = b.toY;
    p.safeTime = b.flung ? FLUNG_SAFE_TIME : RESCUE_SAFE_TIME;
    if (b.leap) return;
    this.emit(b.flung ? 'thud' : 'pop', p.x, p.y - (b.flung ? 0 : p.h / 2));
  }

  /** The mushroom that helps also gets her the stars over the water, so that none is lost. */
  private collectOver(p: Player, b: Bubble): void {
    for (const item of this.pickups) {
      if (item.taken || item.had || item.x < b.fromX || item.x > Math.min(p.x + 20, b.toX)) continue;
      item.taken = true;
      this.gain(item.kind, p, item.x, item.y);
    }
  }

  private collect(p: Player): void {
    for (const item of this.pickups) {
      if (item.taken || item.had) continue;
      if (Math.abs(item.x - p.x) > 38 || item.y < p.y - p.h - 22 || item.y > p.y + 14) continue;
      item.taken = true;
      this.gain(item.kind, p, item.x, item.y);
    }
  }

  private gain(kind: Pickup['kind'], p: Player, x: number, y: number): void {
    if (kind === 'star') this.gotStar(Math.floor(x / TILE), Math.floor(y / TILE));
    else {
      p.hearts = Math.min(MAX_HEARTS, p.hearts + 1);
      for (const q of this.players) if (q.out) this.revive(q, p);
    }
    this.emit(kind, x, y);
  }

  private gotStar(col: number, row: number): void {
    this.stars++;
    this.collected.add(`${col},${row}`);
  }

  private hitBlock(col: number, row: number): void {
    const cell = this.cell(col, row);
    if (cell === '#') return;
    const x = (col + 0.5) * TILE;
    const y = row * TILE;
    this.bumps.set(`${col},${row}`, 0.2);
    if (cell === '?') {
      this.grid[row][col] = 'U';
      this.gotStar(col, row);
      this.emit('star', x, y - 20);
    } else if (cell === 'H') {
      this.grid[row][col] = 'U';
      const helper = this.players.find((p) => !p.out);
      for (const p of this.players) {
        if (p.out && helper) this.revive(p, helper);
        else p.hearts = Math.min(MAX_HEARTS, p.hearts + 1);
      }
      this.emit('heart', x, y - 20);
    } else if (cell === 'P') {
      this.grid[row][col] = 'U';
      this.givePower(x, y);
    } else {
      this.emit('bump', x, y + TILE);
    }
  }

  /** Both girls get the power, so there is nothing to fight over. */
  private givePower(x: number, y: number): void {
    const choices = POWERS.filter((p) => p !== this.lastPower);
    const power = choices[Math.floor(this.random() * choices.length)];
    this.lastPower = power;
    this.events.push({ kind: 'power', x, y: y - 20, power });
    for (const p of this.players) if (!p.out) Object.assign(p, { power, powerTime: POWER_TIME[power], reload: 0 });
  }

  private friendOf(p: Player): Player | undefined {
    return this.players.find((q) => q !== p && !q.out);
  }

  /** Takes a heart. Returns true if it was her last one. */
  private loseHeart(p: Player): boolean {
    p.hearts--;
    p.safeTime = this.level.mercy;
    p.hurtTime = HURT_TIME;
    this.emit('hurt', p.x, p.y - p.h / 2);
    if (p.hearts > 0) return false;
    p.out = true;
    p.power = null;
    p.bubble = null;
    p.vx = 0;
    p.vy = -620;
    p.grounded = false;
    if (this.players.every((q) => q.out)) {
      this.lost = true;
      this.emit('lose', p.x, p.y);
    }
    return true;
  }

  /** Any touch that hurts goes through here. */
  private hurt(p: Player): void {
    if (p.safeTime > 0 || this.won) return;
    if (p.power === 'shield') {
      p.power = null;
      p.safeTime = this.level.mercy;
      this.emit('shieldBreak', p.x, p.y - p.h / 2);
    } else this.loseHeart(p);
  }

  private updateOut(p: Player, dt: number): void {
    const friend = this.friendOf(p);
    if (friend) {
      const k = Math.min(1, dt * 4);
      p.x += (friend.x - 60 - p.x) * k;
      p.y += (friend.y - 80 + Math.sin(this.time * 2.5) * 10 - p.y) * k;
      return;
    }
    // Nobody left: she tumbles off the screen.
    p.vy += GRAVITY * 0.6 * dt;
    p.y += p.vy * dt;
  }

  private revive(p: Player, friend: Player): void {
    p.out = false;
    p.hearts = REVIVED_HEARTS;
    p.bubble = { t: 0, duration: 0.9, fromX: p.x, fromY: p.y, toX: friend.safeX, toY: friend.safeY };
    p.vx = p.vy = 0;
  }

  private static invincible(p: Player): boolean {
    return p.power === 'rainbow' || p.power === 'giant';
  }

  // ------------------------------------------------------------- fireballs

  private shoot(p: Player, dt: number): void {
    p.reload -= dt;
    if (p.reload > 0) return;
    p.reload = FIRE_EVERY;
    this.fireballs.push({ x: p.x + p.facing * 20, y: p.y - p.h * 0.5, vx: p.facing * 420, vy: 60, life: AMMO_LIFE });
    this.emit('fire', p.x, p.y);
  }

  private moveFireballs(dt: number): void {
    for (const f of this.fireballs) {
      f.life -= dt;
      f.x += f.vx * dt;
      const col = Math.floor(f.x / TILE);
      if (this.isSolid(col, Math.floor((f.y - 4) / TILE))) f.life = 0;
      f.vy += 1300 * dt;
      f.y += f.vy * dt;
      const row = Math.floor((f.y + 9) / TILE);
      if (f.vy > 0 && (this.isSolid(col, row) || this.cell(col, row) === '=')) {
        f.y = row * TILE - 9;
        f.vy = -330;
      }
      for (const e of this.enemies) {
        if (f.life <= 0 || e.state !== 'alive') continue;
        if (Math.abs(e.x - f.x) > 28 || f.y < e.y - e.h - 12 || f.y > e.y + 6) continue;
        this.squash(e);
        f.life = 0;
      }
      const b = this.boss;
      if (b && f.life > 0 && Math.abs(b.x - f.x) < BOSS_W / 2 + 8 && f.y > b.y - BOSS_H && b.active) {
        f.life = 0;
        this.hitBoss();
      }
    }
    for (let i = this.fireballs.length - 1; i >= 0; i--) if (this.fireballs[i].life <= 0) this.fireballs.splice(i, 1);
  }

  private squash(e: Enemy): void {
    e.state = 'squashed';
    e.t = 0;
    this.emit('stomp', e.x, e.y - e.h / 2);
  }

  // ------------------------------------------------------------- the uncle

  private hitBoss(): void {
    const boss = this.boss;
    if (!boss?.hit()) return;
    if (boss.state === 'beaten') {
      this.won = true;
      const helper = this.players.find((p) => !p.out);
      if (helper) for (const p of this.players) if (p.out) this.revive(p, helper);
      // Off him, so that everybody can see him surrender.
      for (const p of this.players) {
        if (p.bubble || Math.abs(p.x - boss.x) > 110) continue;
        this.fling(p, boss.x + (boss.x > this.width / 2 ? -190 : 190), 0.7);
      }
      return;
    }
    this.dropHeart();
  }

  /** Every bump shakes a heart loose, in the middle of the room. */
  private dropHeart(): void {
    this.pickups.push({ kind: 'heart', x: this.width / 2, y: 60, taken: false, falling: true });
  }

  private slipperHit(boss: Boss): void {
    if (boss.health > 1) this.dropHeart();
    boss.knockBack(this.granny!.x);
  }

  /** His shout sends every girl near him to the end of the room that is furthest from him. */
  private flingAway(boss: Boss): void {
    this.players.forEach((p, i) => {
      if (p.out || p.bubble || Math.abs(p.x - boss.x) > 520) return;
      const inset = 90 + i * 80;
      this.fling(p, boss.x > this.width / 2 ? inset : this.width - inset, 1.2);
    });
  }

  private fling(p: Player, toX: number, duration: number): void {
    p.bubble = { t: 0, duration, fromX: p.x, fromY: p.y, toX, toY: (ROWS - 2) * TILE, flung: true };
    p.vx = p.vy = 0;
    p.grounded = false;
  }

  /** The uncle or a flip-flop hit her: she loses a heart and lands further back, so she has to come again. */
  private knockBack(p: Player, boss: Boss): void {
    if (p.safeTime > 0) return;
    this.hurt(p);
    if (p.out) return;
    const away = p.x < boss.x ? -1 : 1;
    const land = clamp(p.x + away * KNOCK_BACK, 60, this.width - 60);
    // Against the wall there is no room behind her, so she goes over his head.
    this.fling(p, Math.abs(land - p.x) > 110 ? land : boss.x - away * KNOCK_BACK, 0.8);
  }

  private updateBoss(dt: number): void {
    const boss = this.boss;
    if (!boss) return;
    const inPlay = this.players.filter((p) => !p.out && !p.bubble);
    if (!this.lost && !this.won) this.granny?.update(dt, boss, () => this.slipperHit(boss));
    // He is too polite to come in while she is talking.
    if (!this.lost && this.granny?.ready !== false) boss.update(dt, inPlay);
    if (this.shouted) this.flingAway(boss);
    this.shouted = false;
    if (this.won) return;
    for (const p of inPlay) {
      if (p.bubble) continue;
      for (const s of boss.shoes) {
        if (Math.abs(s.x - p.x) > 26 || s.y < p.y - p.h - 8 || s.y > p.y + 4) continue;
        s.y = Infinity;
        if (!World.invincible(p)) this.knockBack(p, boss);
      }
      if (!boss.active || p.out || p.bubble) continue;
      if (Math.abs(boss.x - p.x) > (BOSS_W + p.w) / 2 || p.y < boss.y - BOSS_H || p.y - p.h > boss.y) continue;
      const stomp = p.vy > 40 && p.y < boss.y - BOSS_H * 0.35;
      if (stomp) {
        p.vy = -640;
        p.grounded = false;
      }
      if (stomp || World.invincible(p)) this.hitBoss();
      else if (boss.dangerous && Math.abs(boss.x - p.x) < BOSS_W / 2) this.knockBack(p, boss); // the edges are forgiving
    }
  }

  private dropPickups(dt: number): void {
    for (const s of this.pickups) {
      if (!s.falling) continue;
      s.y += 190 * dt;
      const landed = this.isSolid(Math.floor(s.x / TILE), Math.floor((s.y + TILE / 2) / TILE));
      if (landed || s.y > (ROWS - 2.5) * TILE) s.falling = false;
    }
  }

  private touchEnemies(p: Player): void {
    if (this.won) return;
    for (const e of this.enemies) {
      if (e.state !== 'alive') continue;
      if (Math.abs(e.x - p.x) > (e.w + p.w) / 2 || p.y < e.y - e.h || p.y - p.h > e.y) continue;
      if (World.invincible(p)) {
        this.squash(e);
        continue;
      }
      // Generous: any touch while falling from above the enemy's feet counts as a stomp.
      if (e.kind !== 'hedgehog' && p.vy > 40 && p.y < e.y - 4) {
        this.squash(e);
        p.vy = -520 * this.jumpScale;
        p.grounded = false;
      } else if (p.safeTime === 0) {
        e.dir = e.x > p.x ? 1 : -1;
        this.hurt(p);
        if (p.out) return;
      }
    }
  }

  // ---------------------------------------------------------------- enemies

  private updateEnemy(e: Enemy, dt: number): void {
    e.t += dt;
    if (e.state === 'hidden') {
      if (this.players.some((p) => !p.bubble && !p.out && Math.abs(e.x - p.x) < 430)) {
        e.state = 'appearing';
        e.t = 0;
        this.emit('appear', e.x, e.y);
      }
      return;
    }
    if (e.state === 'appearing' && e.t >= APPEAR_TIME) {
      e.state = 'alive';
      e.t = 0;
    }
    if (e.state !== 'alive') return;

    const speed = this.level.speed;
    if (e.kind === 'bee') {
      if (Math.abs(e.x - e.homeX) > 100) e.dir = e.x > e.homeX ? -1 : 1;
      e.x += e.dir * 50 * speed * dt;
      e.y = e.homeY + Math.sin(e.t * 2) * 30;
      return;
    }
    if (e.kind === 'slime' || e.kind === 'hedgehog') {
      if (!this.floorAhead(e, 26)) e.dir = e.dir === 1 ? -1 : 1;
      e.vx = e.dir * (e.kind === 'slime' ? 42 : 30) * speed;
    } else if (e.grounded) {
      e.vx = 0;
      if (e.t > 1.6 / speed) {
        // With less gravity it stays up longer, so it lands further away.
        const leap = 80 / Math.min(1, this.gravity / GRAVITY / this.jumpScale);
        if (!this.floorAhead(e, leap)) e.dir = e.dir === 1 ? -1 : 1;
        e.t = 0;
        e.vx = e.dir * 90;
        e.vy = -560 * this.jumpScale;
        e.grounded = false;
      }
    }
    const before = e.vx;
    this.moveBody(e, dt);
    if (before !== 0 && e.vx === 0) e.dir = e.dir === 1 ? -1 : 1;
  }

  private floorAhead(e: Enemy, distance: number): boolean {
    const col = Math.floor((e.x + e.dir * distance) / TILE);
    return this.isSolid(col, Math.round(e.y / TILE));
  }

  // ------------------------------------------------------- movement and map

  private moveBody(b: Body, dt: number, onHead?: (col: number, row: number) => void): void {
    const half = b.w / 2;
    const rowTop = Math.floor((b.y - b.h) / TILE);
    const rowFeet = Math.floor((b.y - 1) / TILE);

    b.x += b.vx * dt;
    if (b.vx !== 0) {
      const dir = Math.sign(b.vx);
      const col = Math.floor((b.x + dir * half) / TILE);
      for (let row = rowTop; row <= rowFeet; row++) {
        if (!this.isSolid(col, row)) continue;
        b.x = dir > 0 ? col * TILE - half - 0.01 : (col + 1) * TILE + half + 0.01;
        b.vx = 0;
        break;
      }
    }
    b.x = clamp(b.x, half, this.width - half);

    const oldY = b.y;
    b.vy = Math.min(MAX_FALL, b.vy + this.gravity * dt);
    b.y += b.vy * dt;
    b.grounded = false;
    const colL = Math.floor((b.x - half) / TILE);
    const colR = Math.floor((b.x + half) / TILE);

    if (b.vy >= 0) {
      const row = Math.floor(b.y / TILE);
      const top = row * TILE;
      for (let col = colL; col <= colR; col++) {
        const cloud = this.cell(col, row) === '=' && oldY <= top + 0.01;
        if (!cloud && !this.isSolid(col, row)) continue;
        b.y = top;
        b.vy = 0;
        b.grounded = true;
        break;
      }
      return;
    }

    const row = Math.floor((b.y - b.h) / TILE);
    const hits: number[] = [];
    for (let col = colL; col <= colR; col++) if (this.isSolid(col, row)) hits.push(col);
    if (hits.length === 0) return;
    b.y = (row + 1) * TILE + b.h + 0.01;
    b.vy = 0;
    // Only the block closest to the middle of the head gets bumped.
    const distance = (col: number) => Math.abs((col + 0.5) * TILE - b.x);
    onHead?.(hits.reduce((a, c) => (distance(c) < distance(a) ? c : a)), row);
  }

  // -------------------------------------------------------- camera and goal

  private moveCamera(viewW: number, dt: number): void {
    const inPlay = this.players.filter((p) => !p.out);
    if (inPlay.length === 0) return;
    const focus = inPlay.map((p) => (p.bubble ? p.bubble.toX : p.x));
    const lead = Math.max(...focus);
    const middle = (lead + Math.min(...focus)) / 2;
    // Show both girls, but never let the one behind hold back the one in front.
    const wanted = Math.max(middle - viewW * 0.45, lead - viewW * 0.68);
    let target = wanted;
    if (this.boss) {
      // Lean towards the uncle, so that she can see what is coming, but keep the girls on screen.
      // With the grandmother there, only as far as it takes, because she stays at the left end.
      const lean = this.granny
        ? (this.granny.ready ? this.boss.x + 60 - viewW : 0)
        : (middle + this.boss.x) / 2 - viewW / 2;
      target = Math.max(lead - viewW + 90, Math.min(lean, Math.min(...focus) - 90));
    }
    target = clamp(target, 0, Math.max(0, this.width - viewW));
    this.cameraX += (target - this.cameraX) * Math.min(1, dt * 6);

    for (const p of inPlay) {
      const behind = !p.bubble && p.x < this.cameraX - 10;
      p.lag = behind ? p.lag + dt : 0;
      if (p.lag > LAG_TIME) this.rescue(p, 1.3, true);
    }
  }

  private checkGoal(): void {
    const winner = this.players.find((p) => !p.bubble && !p.out && p.grounded && p.x >= this.goalX - 20);
    if (!winner) return;
    this.won = true;
    winner.safeX = winner.x;
    winner.safeY = winner.y;
    for (const p of this.players) {
      if (p.out) this.revive(p, winner);
      else if (p !== winner && !p.bubble && Math.abs(p.x - winner.x) > 200) this.rescue(p, 1.3, true);
      else if (p.bubble) Object.assign(p.bubble, { toX: winner.x - 60, toY: winner.y });
    }
    this.emit('win', this.goalX, winner.y - 100);
  }
}
