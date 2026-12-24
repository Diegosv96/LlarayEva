import { Cat } from './cats';
import { buildGrid, ROWS, type LevelDef } from './levels';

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
export const POWER_TIME = 9; // seconds
const COYOTE_TIME = 0.14; // can still jump just after leaving an edge
const JUMP_BUFFER = 0.18; // a jump pressed just before landing still counts
const SAFE_TIME = 2.5; // seconds without damage after being hit
export const HURT_TIME = 1; // length of the animation when a heart is lost
const APPEAR_TIME = 0.8; // enemies are harmless while they pop up
const LAG_TIME = 0.8;

export type GirlId = 'dark' | 'blonde';
/** Both make her safe, and baddies pop when she touches them. */
export type Power = 'rainbow' | 'giant';
export type Surprise = Power | 'starRain';
const SURPRISES: Surprise[] = ['rainbow', 'giant', 'starRain'];
export type EnemyKind = 'slime' | 'frog' | 'bee';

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
  /** Gives all the hearts back when it pops. */
  refill: boolean;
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
  power: Power | null;
  powerTime: number;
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
  /** Still coming down in a star rain. */
  falling?: boolean;
}

export interface Mushroom {
  x: number;
  y: number;
  /** Seconds left of its squash. */
  squash: number;
}

export type EventKind =
  | 'jump' | 'star' | 'heart' | 'stomp' | 'hurt'
  | 'bump' | 'splash' | 'bubble' | 'pop' | 'appear' | 'win' | 'boing' | 'gift';

export interface GameEvent {
  kind: EventKind;
  x: number;
  y: number;
}

const SOLID = new Set(['#', 'B', '?', 'H', 'G', 'U']);
const ENEMIES: Record<string, EnemyKind> = { s: 'slime', f: 'frog', b: 'bee' };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export class World {
  readonly grid: string[][];
  readonly cols: number;
  readonly width: number;
  readonly theme: LevelDef['theme'];
  readonly players: Player[];
  /** One per player, in the same order. They only keep the girls company. */
  readonly cats: Cat[];
  readonly enemies: Enemy[] = [];
  readonly pickups: Pickup[] = [];
  readonly mushrooms: Mushroom[] = [];
  /** Seconds left of each block's bump animation, keyed by "col,row". */
  readonly bumps = new Map<string, number>();
  goalX = 0;
  stars = 0;
  time = 0;
  won = false;
  cameraX = 0;
  events: GameEvent[] = [];

  private readonly gravity: number;
  private readonly jumpScale: number;
  private lastSurprise: Surprise | null = null;

  constructor(level: LevelDef, girls: GirlId[], private readonly random: () => number = Math.random) {
    const pull = level.gravity ?? 1;
    this.gravity = GRAVITY * pull;
    this.jumpScale = pull < 1 ? 0.8 : 1;
    this.grid = buildGrid(level);
    this.cols = this.grid[0].length;
    this.width = this.cols * TILE;
    this.theme = level.theme;
    this.readObjects();
    this.players = girls.map((id, i) => this.makePlayer(id, 150 + i * 110));
    this.cats = this.players.map((p) => new Cat(p.id, p));
  }

  /** Lets a second girl drop in next to the first in the middle of a game. */
  join(id: GirlId): void {
    const friend = this.players[0];
    const p = this.makePlayer(id, friend.safeX);
    p.y = p.safeY = friend.safeY;
    p.safeTime = SAFE_TIME;
    this.players.push(p);
    this.cats.push(new Cat(id, p));
    this.emit('pop', p.x, p.y - p.h / 2);
  }

  private makePlayer(id: GirlId, x: number): Player {
    const y = (ROWS - 2) * TILE;
    return {
      id, x, y, vx: 0, vy: 0, w: 30, h: GIRL_HEIGHT[id], grounded: true,
      facing: 1, hearts: MAX_HEARTS, safeTime: 0, hurtTime: 0, coyote: 0, buffer: 0,
      jumpHeld: false, runDistance: 0, lag: 0, safeX: x, safeY: y, bubble: null,
      power: null, powerTime: 0,
    };
  }

  /** Turns the letters for enemies, stars and the goal into objects. */
  private readObjects(): void {
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < this.cols; col++) {
        const cell = this.grid[row][col];
        const x = (col + 0.5) * TILE;
        const feet = (row + 1) * TILE;
        if (cell === '*' || cell === 'h') {
          this.pickups.push({
            kind: cell === '*' ? 'star' : 'heart', x, y: feet - TILE / 2, taken: false,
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
    this.dropStars(dt);
    this.players.forEach((p, i) => {
      p.powerTime = Math.max(0, p.powerTime - dt);
      if (p.powerTime === 0) p.power = null;
      p.hurtTime = Math.max(0, p.hurtTime - dt);
      if (p.bubble) this.updateBubble(p, p.bubble, dt);
      else this.updatePlayer(p, controls[i], dt);
    });
    this.players.forEach((p, i) => this.cats[i].update(p, dt));
    for (const e of this.enemies) this.updateEnemy(e, dt);
    this.moveCamera(viewW, dt);
    if (!this.won) this.checkGoal();
  }

  // ---------------------------------------------------------------- players

  private updatePlayer(p: Player, input: Controls, dt: number): void {
    const move = this.won ? 0 : Number(input.right) - Number(input.left);
    const target = move * RUN_SPEED;
    p.vx += clamp(target - p.vx, -RUN_ACCEL * dt, RUN_ACCEL * dt);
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
    }

    this.moveBody(p, dt, (col, row) => this.hitBlock(col, row));
    if (p.grounded) p.runDistance += Math.abs(p.vx) * dt;
    p.safeTime = Math.max(0, p.safeTime - dt);

    this.bounce(p);
    this.rememberSafeSpot(p);
    this.collect(p);
    this.touchEnemies(p);

    if (p.y > WORLD_H + 20) {
      this.emit('splash', p.x, WORLD_H - 40);
      this.rescue(p, 1.3); // falling in the water costs nothing
    }
  }

  /** Mushrooms work by landing on them or just by walking into them. */
  private bounce(p: Player): void {
    if (this.won || p.vy < 0) return;
    const m = this.mushrooms.find((q) => Math.abs(q.x - p.x) < 28 && p.y > q.y - 30 && p.y <= q.y + 1);
    if (!m) return;
    m.squash = 0.35;
    p.vy = -BOUNCE_SPEED * this.jumpScale;
    p.grounded = false;
    p.coyote = 0;
    this.emit('boing', m.x, m.y - 30);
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
    }
  }

  /** Carries a girl in a bubble to firm ground: hers, or her friend's if hers is off screen. */
  private rescue(p: Player, duration: number, toFriend = false): void {
    const friend = this.players.find((q) => q !== p);
    const spot = friend && (toFriend || p.safeX < this.cameraX + TILE) ? friend : p;
    p.bubble = {
      t: 0, duration, fromX: p.x, fromY: Math.min(p.y, WORLD_H),
      toX: spot.safeX, toY: spot.safeY, refill: p.hearts === 0,
    };
    p.vx = p.vy = p.lag = 0;
    p.grounded = false;
    this.emit('bubble', p.x, p.y);
  }

  private updateBubble(p: Player, b: Bubble, dt: number): void {
    b.t += dt;
    const k = clamp(b.t / b.duration, 0, 1);
    const ease = k * k * (3 - 2 * k);
    p.x = b.fromX + (b.toX - b.fromX) * ease;
    p.y = b.fromY + (b.toY - b.fromY) * ease - Math.sin(Math.PI * k) * 110;
    if (k < 1) return;
    p.bubble = null;
    if (b.refill) p.hearts = MAX_HEARTS;
    p.safeX = b.toX;
    p.safeY = b.toY;
    p.safeTime = SAFE_TIME;
    this.emit('pop', p.x, p.y - p.h / 2);
  }

  private collect(p: Player): void {
    for (const item of this.pickups) {
      if (item.taken) continue;
      if (Math.abs(item.x - p.x) > 38 || item.y < p.y - p.h - 22 || item.y > p.y + 14) continue;
      item.taken = true;
      this.gain(item.kind, p, item.x, item.y);
    }
  }

  private gain(kind: Pickup['kind'], p: Player, x: number, y: number): void {
    if (kind === 'star') this.stars++;
    else p.hearts = Math.min(MAX_HEARTS, p.hearts + 1);
    this.emit(kind, x, y);
  }

  private hitBlock(col: number, row: number): void {
    const cell = this.cell(col, row);
    if (cell === '#') return;
    const x = (col + 0.5) * TILE;
    const y = row * TILE;
    this.bumps.set(`${col},${row}`, 0.2);
    if (cell === '?') {
      this.grid[row][col] = 'U';
      this.stars++;
      this.emit('star', x, y - 20);
    } else if (cell === 'H') {
      this.grid[row][col] = 'U';
      for (const p of this.players) p.hearts = Math.min(MAX_HEARTS, p.hearts + 1);
      this.emit('heart', x, y - 20);
    } else if (cell === 'G') {
      this.grid[row][col] = 'U';
      this.surprise(x, y);
    } else {
      this.emit('bump', x, y + TILE);
    }
  }

  /** Opens a present. Both girls get the surprise, so there is nothing to fight over. */
  private surprise(x: number, y: number): void {
    const choices = SURPRISES.filter((s) => s !== this.lastSurprise);
    const surprise = choices[Math.floor(this.random() * choices.length)];
    this.lastSurprise = surprise;
    this.emit('gift', x, y - 20);
    if (surprise !== 'starRain') {
      for (const p of this.players) Object.assign(p, { power: surprise, powerTime: POWER_TIME });
      return;
    }
    for (let i = 0; i < 14; i++) {
      this.pickups.push({
        kind: 'star', taken: false, falling: true,
        x: clamp(x - 230 + i * 36, 20, this.width - 20), y: -30 - ((i * 7) % 5) * 60,
      });
    }
  }

  private dropStars(dt: number): void {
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
      if (p.power) {
        e.state = 'squashed';
        e.t = 0;
        this.emit('stomp', e.x, e.y - e.h / 2);
        continue;
      }
      // Generous: any touch while falling from above the enemy's feet counts as a stomp.
      if (p.vy > 40 && p.y < e.y - 4) {
        e.state = 'squashed';
        e.t = 0;
        p.vy = -520;
        p.grounded = false;
        this.emit('stomp', e.x, e.y - e.h / 2);
      } else if (p.safeTime === 0) {
        p.hearts--;
        p.safeTime = SAFE_TIME;
        p.hurtTime = HURT_TIME;
        e.dir = e.x > p.x ? 1 : -1;
        this.emit('hurt', p.x, p.y - p.h / 2);
        if (p.hearts === 0) {
          this.rescue(p, 3);
          return;
        }
      }
    }
  }

  // ---------------------------------------------------------------- enemies

  private updateEnemy(e: Enemy, dt: number): void {
    e.t += dt;
    if (e.state === 'hidden') {
      if (this.players.some((p) => !p.bubble && Math.abs(e.x - p.x) < 430)) {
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

    if (e.kind === 'bee') {
      if (Math.abs(e.x - e.homeX) > 100) e.dir = e.x > e.homeX ? -1 : 1;
      e.x += e.dir * 50 * dt;
      e.y = e.homeY + Math.sin(e.t * 2) * 30;
      return;
    }
    if (e.kind === 'slime') {
      if (!this.floorAhead(e, 26)) e.dir = e.dir === 1 ? -1 : 1;
      e.vx = e.dir * 42;
    } else if (e.grounded) {
      e.vx = 0;
      if (e.t > 1.6) {
        if (!this.floorAhead(e, 80)) e.dir = e.dir === 1 ? -1 : 1;
        e.t = 0;
        e.vx = e.dir * 90;
        e.vy = -560;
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
    const focus = this.players.map((p) => (p.bubble ? p.bubble.toX : p.x));
    const lead = Math.max(...focus);
    const middle = (lead + Math.min(...focus)) / 2;
    // Show both girls, but never let the one behind hold back the one in front.
    const wanted = Math.max(middle - viewW * 0.45, lead - viewW * 0.68);
    const target = clamp(wanted, 0, Math.max(0, this.width - viewW));
    this.cameraX += (target - this.cameraX) * Math.min(1, dt * 6);

    for (const p of this.players) {
      const behind = !p.bubble && p.x < this.cameraX - 10;
      p.lag = behind ? p.lag + dt : 0;
      if (p.lag > LAG_TIME) this.rescue(p, 1.3, true);
    }
  }

  private checkGoal(): void {
    const winner = this.players.find((p) => !p.bubble && p.grounded && p.x >= this.goalX - 20);
    if (!winner) return;
    this.won = true;
    winner.safeX = winner.x;
    winner.safeY = winner.y;
    for (const p of this.players) {
      if (p !== winner && !p.bubble && Math.abs(p.x - winner.x) > 200) this.rescue(p, 1.3, true);
      else if (p.bubble) Object.assign(p.bubble, { toX: winner.x - 60, toY: winner.y });
    }
    this.emit('win', this.goalX, winner.y - 100);
  }
}
