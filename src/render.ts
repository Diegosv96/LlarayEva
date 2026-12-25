import { BOSS_HEALTH, type Boss } from './boss';
import { drawCat, type Cat } from './cats';
import { drawGirl, LOOKS } from './girls';
import { ROWS, type ThemeName } from './levels';
import type { Granny } from './granny';
import { drawGranny, drawSlipper } from './granny-look';
import { drawFlame, drawPowerIcon, drawWing, POWER_LOOK, RAINBOW } from './powers';
import { box, circle, drawBreakingHeart, drawHeart, drawStar } from './shapes';
import { drawShoe, drawUncle } from './uncle';
import {
  HURT_TIME, MAX_HEARTS, POWER_TIME, TILE, WORLD_H,
  type Enemy, type GameEvent, type Mushroom, type Player, type Power, type World,
} from './world';

type Ctx = CanvasRenderingContext2D;

interface Theme {
  sky: [string, string];
  sun: string;
  far: string;
  near: string;
  grass: string;
  grassShade: string;
  soil: string;
  soilSpot: string;
  water: string;
  cloud: string;
}

const THEMES: Record<ThemeName, Theme> = {
  meadow: {
    sky: ['#6cc9ff', '#dff5ff'], sun: '#ffe066', far: '#a9dfb0', near: '#7cc98a',
    grass: '#5cc04a', grassShade: '#43a035', soil: '#b9804f', soilSpot: '#a56e40',
    water: '#3f9ee8', cloud: '#ffffff',
  },
  beach: {
    sky: ['#ff9e7a', '#ffe9b8'], sun: '#fff1a8', far: '#e8a3a8', near: '#d98a86',
    grass: '#ffe29a', grassShade: '#f0c566', soil: '#e2ab62', soilSpot: '#cf954c',
    water: '#22a7b8', cloud: '#fff4e6',
  },
  snow: {
    sky: ['#27356f', '#8ea6dc'], sun: '#f6f3d4', far: '#6d83bd', near: '#5870ad',
    grass: '#ffffff', grassShade: '#cfe0f7', soil: '#7f8fc0', soilSpot: '#6d7dae',
    water: '#2c4f9e', cloud: '#dfe8fb',
  },
  candy: {
    sky: ['#ffa9d6', '#fff0f8'], sun: '#fff3b8', far: '#e9b8ee', near: '#d795df',
    grass: '#ff86bd', grassShade: '#e95f9f', soil: '#8a5340', soilSpot: '#b97a5f',
    water: '#7a4bd0', cloud: '#ffffff',
  },
  forest: {
    sky: ['#12303f', '#3f7f77'], sun: '#eef6d0', far: '#2b6160', near: '#1f4c4c',
    grass: '#4fa35a', grassShade: '#357c45', soil: '#5b4436', soilSpot: '#4a362a',
    water: '#1d6f8f', cloud: '#9cc7bd',
  },
  moon: {
    sky: ['#0d0b2b', '#3b2a6b'], sun: '#5fb4ff', far: '#4a3f86', near: '#393070',
    grass: '#e4e1ee', grassShade: '#bcb7d3', soil: '#9691b5', soilSpot: '#7f79a3',
    water: '#1a1147', cloud: '#7d6fc0',
  },
  den: {
    sky: ['#f6c98b', '#fbe3bd'], sun: '#fff3c4', far: '#eab676', near: '#d99a5b',
    grass: '#c98a52', grassShade: '#a86d3b', soil: '#7d4e2c', soilSpot: '#6b4124',
    water: '#6b4124', cloud: '#fff4e0',
  },
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  star: boolean;
}

/** Screen size in world units. `floor` is the extra ground shown under the map. */
export interface View {
  w: number;
  h: number;
  floor: number;
}

const FONT = 'ui-rounded, "Baloo 2", "Trebuchet MS", sans-serif';

export class Renderer {
  private particles: Particle[] = [];
  /** The power that a box has just given. */
  private popup: { power: Power; t: number } | null = null;
  private shake = 0;
  /** Seconds left of the uncle's shout. */
  private shout = 0;
  private readonly wasGrounded = new Map<string, boolean>();

  constructor(private readonly ctx: Ctx) {}

  clear(): void {
    this.particles = [];
    this.popup = null;
    this.shake = this.shout = 0;
    this.wasGrounded.clear();
  }

  /** Turns game events into little bursts of colour. */
  react(events: GameEvent[]): void {
    for (const e of events) {
      if (e.kind === 'star') this.burst(e, 8, ['#ffd93b', '#fff3b0'], true);
      if (e.kind === 'heart') this.burst(e, 10, ['#ff5d7d', '#ffc1cd'], false);
      if (e.kind === 'stomp') this.burst(e, 12, ['#ffffff', '#ffd93b', '#c79bff'], true);
      if (e.kind === 'power' && e.power) {
        this.popup = { power: e.power, t: 0 };
        this.burst(e, 22, [POWER_LOOK[e.power].color, '#ffd93b', '#ffffff'], true);
      }
      if (e.kind === 'flap') this.burst(e, 5, ['#ffffff', '#cfe8ff'], false);
      if (e.kind === 'shieldBreak') this.burst(e, 16, ['#bdf6ff', '#12a5b8', '#ffffff'], true);
      if (e.kind === 'thud') {
        this.shake = 0.35;
        this.burst(e, 14, ['#e8cba4', '#ffffff'], false);
      }
      if (e.kind === 'shout') this.shout = 0.8;
      if (e.kind === 'rage') this.burst(e, 24, ['#ff4a2b', '#ffb13b', '#ffffff'], false);
      if (e.kind === 'bossHit') this.burst(e, 16, ['#ffd93b', '#ffffff', '#ff8a4a'], true);
      if (e.kind === 'beaten') this.burst(e, 40, ['#ff4f7b', '#ffd93b', '#20b8c9', '#8f6bff', '#5cc04a'], true);
      if (e.kind === 'boing') this.burst(e, 7, ['#ffffff', '#ffb3c1'], false);
      if (e.kind === 'hurt') this.burst(e, 8, ['#ffffff', '#ff8aa0'], false);
      if (e.kind === 'splash') this.burst(e, 18, ['#bfe6ff', '#6fbff5'], false);
      if (e.kind === 'pop') this.burst(e, 10, ['#e8f8ff', '#a6ddff'], false);
      if (e.kind === 'appear') this.burst(e, 6, ['#ffffff', '#e9e2f5'], false);
    }
  }

  confetti(x: number, y: number, width: number): void {
    const colors = ['#ff4f7b', '#ffd93b', '#20b8c9', '#8f6bff', '#5cc04a'];
    this.particles.push({
      x: x + Math.random() * width, y, vx: (Math.random() - 0.5) * 60, vy: 60, life: 4, max: 4,
      size: 7 + Math.random() * 6, color: colors[Math.floor(Math.random() * 5)], star: Math.random() < 0.5,
    });
  }

  private burst(at: GameEvent, count: number, colors: string[], star: boolean): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const speed = 90 + Math.random() * 130;
      const life = 0.5 + Math.random() * 0.3;
      this.particles.push({
        x: at.x, y: at.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 90, life, max: life,
        size: 5 + Math.random() * 5, color: colors[i % colors.length], star,
      });
    }
  }

  draw(world: World, view: View, dt: number, playing: boolean, greeting: string[] = []): void {
    const { ctx } = this;
    const theme = THEMES[world.theme];
    const cam = world.cameraX;
    const top = view.h - WORLD_H - view.floor;

    this.background(world, theme, view, top);
    ctx.save();
    this.shake = Math.max(0, this.shake - dt);
    this.shout = Math.max(0, this.shout - dt);
    ctx.translate(-cam, top + Math.sin(this.shake * 70) * this.shake * 20);
    this.water(world, theme, cam, view);
    if (world.goalX > 0) this.house(world);
    this.tiles(world, theme, cam, view);
    for (const m of world.mushrooms) if (m.x > cam - 60 && m.x < cam + view.w + 60) this.mushroom(m);
    this.pickups(world, cam, view);
    for (const e of world.enemies) {
      if (e.x > cam - 60 && e.x < cam + view.w + 60) this.enemy(e, world.time);
    }
    if (playing) {
      if (world.granny) this.granny(world.granny, world);
      if (world.boss) this.uncle(world.boss, world.time, cam, view);
      if (!world.lost) for (const cat of world.cats) this.cat(cat, world);
      for (const p of [...world.players].reverse()) this.player(p, world);
    }
    for (const f of world.fireballs) {
      ctx.save();
      ctx.translate(f.x, f.y);
      circle(ctx, 0, 0, 15, '#ffb13b55');
      ctx.rotate(Math.atan2(f.vy, f.vx) - Math.PI / 2);
      drawFlame(ctx, 11);
      ctx.restore();
    }
    this.drawParticles(dt);
    ctx.restore();
    if (!playing) return;
    this.hud(world, view);
    if (world.granny?.talking) {
      ctx.save();
      ctx.translate(0, top);
      this.speech(world.granny, cam, greeting);
      ctx.restore();
    }
    this.drawPopup(view, dt);
  }

  /** Between levels: everything goes dark but a circle around the girls. `open` goes from 0 to 1. */
  iris(world: World, view: View, open: number, middle = false): void {
    const { ctx } = this;
    const p = world.players.find((q) => !q.out) ?? world.players[0];
    const x = middle ? view.w / 2 : p.x - world.cameraX;
    const y = middle ? view.h * 0.6 : view.h - WORLD_H - view.floor + Math.min(p.y, WORLD_H - 2 * TILE) - 35;
    ctx.fillStyle = '#2b1a4a';
    ctx.beginPath();
    ctx.rect(0, 0, view.w, view.h);
    ctx.arc(x, y, Math.max(0, open) ** 2 * Math.hypot(view.w, view.h), 0, Math.PI * 2, true);
    ctx.fill();
  }

  /** The card shown before each level. `t` is the time since it came up. */
  card(world: World, view: View, number: number, total: number, t: number): void {
    const { ctx } = this;
    const pop = (delay: number) => {
      const k = Math.max(0, Math.min(1, (t - delay) / 0.35));
      return k + Math.sin(k * Math.PI) * 0.18;
    };
    ctx.fillStyle = '#2b1a4a';
    ctx.fillRect(0, 0, view.w, view.h);
    for (let i = 0; i < 30; i++) {
      const twinkle = 2 + Math.sin(t * 3 + i) * 1.2;
      drawStar(ctx, (i * 197) % view.w, (i * 131) % view.h, 2 + twinkle, '#ffffff33');
    }
    const cx = view.w / 2;
    const cy = view.h / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = (words: string, y: number, size: number, color: string, delay: number) => {
      ctx.save();
      ctx.translate(cx, y);
      ctx.scale(pop(delay), pop(delay));
      ctx.font = `800 ${size}px ${FONT}`;
      ctx.fillStyle = color;
      ctx.fillText(words, 0, 0, view.w - 30);
      ctx.restore();
    };
    text(`Nivel ${number}`, cy - 175, 76, '#ffd93b', 0);
    text(world.level.name, cy - 108, 40, '#ffffff', 0.12);

    // They walk in from the left. In the last level the uncle is waiting for them.
    const ground = cy + 85;
    const walk = Math.min(1, t / 1.1);
    const arrived = walk === 1;
    const boss = world.level.boss;
    const spot = cx + (boss ? -110 : 0) - (1 - walk) * (cx + 160);
    const astronaut = world.theme === 'moon';
    box(ctx, cx - 230, ground, 460, 12, 6, '#ffffff33');
    world.players.forEach((p, i) => {
      const x = spot + (world.players.length > 1 ? 65 - i * 130 : 20);
      if (!boss) {
        ctx.save();
        ctx.translate(x - 52, ground);
        drawCat(ctx, p.id, { run: t * 220, moving: !arrived, sitting: arrived, time: t, astronaut });
        ctx.restore();
      }
      ctx.save();
      ctx.translate(x, ground);
      ctx.scale(1.3, 1.3);
      drawGirl(ctx, p.id, { run: t * 220, moving: !arrived, happy: arrived, time: t, astronaut });
      ctx.restore();
      for (let h = 0; h < MAX_HEARTS; h++) {
        const y = ground + 44 + i * 34;
        drawHeart(ctx, cx - 69 + h * 26, y, 11, h < p.hearts ? '#ff3f6c' : '#ffffff33');
      }
      circle(ctx, cx - 102, ground + 43 + i * 34, 10, LOOKS[p.id].dress);
    });
    if (boss) {
      circle(ctx, cx + 158, ground - 75, 88, '#ffe6b8');
      box(ctx, cx - 230, ground, 460, 12, 6, '#8a7fa0');
      ctx.save();
      ctx.translate(cx + 160, ground);
      ctx.scale(-1, 1);
      drawUncle(ctx, { state: 'aiming', t, time: t });
      ctx.restore();
    }
    // How far they have come.
    for (let i = 1; i <= total; i++) {
      const x = cx + (i - (total + 1) / 2) * 34;
      const here = i === number;
      const y = view.h / 2 + 210;
      if (i < number) drawStar(ctx, x, y, 11, '#ffd93b');
      else circle(ctx, x, y, here ? 9 + Math.sin(t * 6) * 2 : 6, here ? '#ffffff' : '#ffffff55');
    }
    ctx.textAlign = 'start';
  }

  private drawPopup(view: View, dt: number): void {
    const { popup, ctx } = this;
    if (!popup) return;
    popup.t += dt;
    if (popup.t > 2) {
      this.popup = null;
      return;
    }
    const look = POWER_LOOK[popup.power];
    const grow = Math.min(1, popup.t * 5);
    ctx.save();
    ctx.globalAlpha = Math.min(1, (2 - popup.t) * 3);
    ctx.translate(view.w / 2, view.h * 0.19);
    const size = grow + Math.sin(grow * Math.PI) * 0.3;
    ctx.scale(size, size);
    ctx.font = `800 38px ${FONT}`;
    ctx.textBaseline = 'middle';
    const width = ctx.measureText(look.name).width + 104;
    box(ctx, -width / 2, -36, width, 72, 36, '#fffffff2');
    drawPowerIcon(ctx, popup.power, -width / 2 + 38, 0, 28);
    ctx.fillStyle = look.color;
    ctx.fillText(look.name, -width / 2 + 78, 2);
    ctx.restore();
  }

  private granny(granny: Granny, world: World): void {
    const { ctx } = this;
    const { time } = world;
    const action = world.won ? 'cheer' : granny.walking ? 'walk' : granny.talking ? 'talk'
      : granny.aim !== null ? 'aim' : 'wait';
    const hop = world.won ? Math.abs(Math.sin(time * 6)) * 14 : 0;
    ctx.save();
    ctx.translate(granny.x, granny.ground - hop);
    drawGranny(ctx, { action, time, aim: granny.aim ?? 0 });
    ctx.restore();
    for (const s of granny.slippers) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.spin);
      drawSlipper(ctx);
      ctx.restore();
    }
  }

  /** What she says, over everything else. The last line is the important one. */
  private speech(granny: Granny, cam: number, lines: string[]): void {
    const { ctx } = this;
    const k = Math.min(1, (granny.t - 1.2) * 5);
    ctx.save();
    const x = granny.x - cam;
    const y = granny.ground - 150;
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.font = `700 25px ${FONT}`;
    const width = Math.max(...lines.map((line) => ctx.measureText(line).width)) + 48;
    const height = lines.length * 34 + 28;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.lineTo(44, -26);
    ctx.lineTo(12, -26);
    ctx.fill();
    box(ctx, -x + 16, -height - 20, width, height, 24, '#ffffff');
    ctx.textBaseline = 'middle';
    lines.forEach((line, i) => {
      ctx.fillStyle = i === lines.length - 1 ? '#a83a5c' : '#4a2a4d';
      ctx.fillText(line, -x + 40, -height - 20 + 32 + i * 34);
    });
    ctx.restore();
  }

  private uncle(boss: Boss, time: number, cam: number, view: View): void {
    const { ctx } = this;
    ctx.fillStyle = '#00000022';
    ctx.beginPath();
    ctx.ellipse(boss.x, boss.ground, 38, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.scale(boss.dir, 1);
    drawUncle(ctx, { state: boss.state, t: boss.t, time, angry: boss.angry, step: boss.moving ? Math.sin(boss.walked / 14) : 0 });
    ctx.restore();
    const words = boss.state === 'beaten' && boss.t > 0.8 ? '¡Me rindo!'
      : boss.state === 'raging' ? '¡GRRR!'
        : boss.state === 'waiting' && boss.t < 0.6 && this.shout > 0 ? '¡Fuera!' : '';
    if (words) {
      const cx = Math.max(cam + 90, Math.min(cam + view.w - 90, boss.x));
      box(ctx, cx - 78, boss.y - 205, 156, 46, 23, '#ffffff');
      ctx.fillStyle = boss.angry ? '#d92b2b' : '#4a2a4d';
      ctx.font = `800 25px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(words, cx, boss.y - 181);
      ctx.textAlign = 'start';
    }
    if (this.shout > 0) {
      // Rings of air that push the girls away.
      for (const lag of [0, 0.12, 0.24]) {
        const k = 1 - this.shout / 0.8 - lag;
        if (k <= 0) continue;
        ctx.globalAlpha = Math.max(0, 0.8 - k);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.arc(boss.x, boss.y - 70, 40 + k * 620, Math.PI * 0.75, Math.PI * 1.25);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(boss.x, boss.y - 70, 40 + k * 620, -Math.PI * 0.25, Math.PI * 0.25);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    for (const s of boss.shoes) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.spin);
      drawShoe(ctx);
      ctx.restore();
    }
  }

  /** Wooden floor: staggered planks in a few tones. */
  private parquet(cam: number, view: View): void {
    const { ctx } = this;
    const y0 = WORLD_H - 2 * TILE;
    const bottom = WORLD_H + view.floor;
    const [long, tall] = [132, 24];
    const tones = ['#c98d55', '#bd7f48', '#d29a63', '#b87843', '#c58850'];
    for (let row = 0; y0 + row * tall < bottom; row++) {
      const y = y0 + row * tall;
      const offset = (row * 53) % long;
      for (let i = Math.floor((cam - offset) / long); i * long + offset < cam + view.w; i++) {
        const x = i * long + offset;
        ctx.fillStyle = tones[(((i * 7 + row * 3) % 5) + 5) % 5];
        ctx.fillRect(x, y, long + 1, tall + 1);
        ctx.fillStyle = '#7a481f55';
        ctx.fillRect(x, y, 2, tall);
        // Grain.
        ctx.fillStyle = '#7a481f26';
        ctx.fillRect(x + 16, y + 8, 54, 2);
        ctx.fillRect(x + 48, y + 16, 62, 2);
      }
      ctx.fillStyle = '#7a481f55';
      ctx.fillRect(cam, y, view.w + 1, 2);
    }
    ctx.fillStyle = '#e9bd8a';
    ctx.fillRect(cam, y0, view.w + 1, 5);
  }

  /**
   * The last scene: the girls run to their uncle, and he lifts them up with their cup.
   * In the secret one, their grandmother is there too.
   */
  ending(view: View, t: number, dt: number, praise: string, withGranny: boolean): void {
    const { ctx } = this;
    const top = view.h - WORLD_H - view.floor;
    this.room(0, view, top);
    ctx.save();
    ctx.translate(0, top);
    this.parquet(0, view);
    const cx = view.w / 2;
    const party = ['#ff4f7b', '#ffd93b', '#20b8c9', '#8f6bff', '#5cc04a'];

    // Bunting across the room.
    const flags = Math.ceil(view.w / 46);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const sag = (x: number) => 14 + Math.sin(((x % 340) / 340) * Math.PI) * 34;
    for (let x = 0; x <= view.w; x += 10) ctx.lineTo(x, sag(x) - top * 0.5);
    ctx.stroke();
    for (let i = 0; i < flags; i++) {
      const x = i * 46 + 10;
      const y = sag(x + 12) - top * 0.5;
      ctx.fillStyle = party[i % 5];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 26, y);
      ctx.lineTo(x + 13 + Math.sin(t * 3 + i) * 3, y + 30);
      ctx.fill();
    }
    // Balloons at both sides.
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      const x = cx + side * (Math.min(view.w * 0.44, 420) - (i >> 1) * 48) + Math.sin(t * 1.3 + i) * 8;
      const y = 250 + (i % 3) * 38 + Math.sin(t * 1.7 + i * 2) * 10;
      ctx.strokeStyle = '#ffffffaa';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + 30);
      ctx.quadraticCurveTo(x + 10, y + 90, x - 4, 480);
      ctx.stroke();
      ctx.fillStyle = party[(i * 2) % 5];
      ctx.beginPath();
      ctx.ellipse(x, y, 25, 31, 0, 0, Math.PI * 2);
      ctx.fill();
      circle(ctx, x - 9, y - 11, 5, '#ffffff88');
    }

    const size = Math.min(1.4, view.w / (withGranny ? 370 : 420));
    const ground = WORLD_H - 2 * TILE;
    const lift = Math.max(0, Math.min(1, (t - 2.1) / 0.6));
    const up = lift === 1;
    const bob = up ? Math.abs(Math.sin((t - 2.7) * 4)) * 12 : 0;
    ctx.save();
    ctx.translate(cx, ground);
    ctx.scale(size, size);
    ctx.fillStyle = '#00000022';
    ctx.beginPath();
    ctx.ellipse(0, 1, 46, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(0, -bob);
    drawUncle(ctx, { state: 'cheering', t, time: t });
    ctx.restore();

    const run = Math.min(1, t / 1.3);
    for (const [id, side] of [['dark', -1], ['blonde', 1]] as const) {
      const from = side * (110 + (1 - run) * (view.w / 2 / size));
      const x = from + (side * 50 - from) * lift;
      const hop = run === 1 && lift === 0 ? Math.abs(Math.sin((t - 1.3) * 7)) * 16 : 0;
      const y = -106 * lift - Math.sin(lift * Math.PI) * 60 - hop - bob;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(-side, 1);
      drawGirl(ctx, id, { run: t * 220, moving: run < 1, happy: run === 1, time: t });
      ctx.restore();
    }
    if (withGranny) {
      // She comes in dancing, with a slipper in the air now and then.
      const come = Math.min(1, t / 1.6);
      const x = 138 + (1 - come) * (view.w / 2 / size);
      const hop = come === 1 ? Math.abs(Math.sin((t - 1.6) * 5)) * 15 : 0;
      ctx.save();
      ctx.translate(x, -hop);
      ctx.scale(-1, 1);
      drawGranny(ctx, { action: come < 1 ? 'walk' : 'cheer', time: t });
      ctx.restore();
      const toss = ((t - 2) % 2.4) / 1.2;
      if (t > 2 && toss < 1) {
        ctx.save();
        ctx.translate(x - 32, -100 - Math.sin(toss * Math.PI) * 90);
        ctx.rotate(toss * Math.PI * 4);
        drawSlipper(ctx);
        ctx.restore();
      }
    }
    // The cup, over his head and between the two of them.
    const shine = Math.max(0, Math.min(1, (t - 3) / 0.4));
    if (shine > 0) {
      const pop = shine + Math.sin(shine * Math.PI) * 0.35;
      ctx.translate(0, -182 - bob);
      ctx.scale(pop, pop);
      for (let i = 0; i < 12; i++) {
        const a = t * 0.5 + (i * Math.PI) / 6;
        ctx.fillStyle = '#fff3b066';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 62, Math.sin(a) * 62);
        ctx.lineTo(Math.cos(a + 0.24) * 62, Math.sin(a + 0.24) * 62);
        ctx.fill();
      }
      ctx.strokeStyle = '#f0a400';
      ctx.lineWidth = 5;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * 17, -10, 9, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd93b';
      ctx.beginPath();
      ctx.moveTo(-20, -26);
      ctx.lineTo(20, -26);
      ctx.quadraticCurveTo(19, 8, 4, 11);
      ctx.lineTo(4, 20);
      ctx.lineTo(-4, 20);
      ctx.lineTo(-4, 11);
      ctx.quadraticCurveTo(-19, 8, -20, -26);
      ctx.fill();
      box(ctx, -14, 18, 28, 9, 3, '#f0a400');
      drawStar(ctx, 0, -10, 9, '#ffffff');
    }
    ctx.restore();
    if (Math.random() < (up ? 0.5 : 0.2)) this.confetti(0, -top, view.w);
    this.drawParticles(dt);
    ctx.restore();

    // The words.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const words = (text: string, y: number, big: number, color: string, from: number) => {
      const k = Math.max(0, Math.min(1, (t - from) / 0.4));
      if (k === 0) return;
      ctx.save();
      ctx.translate(cx, y);
      ctx.scale(k + Math.sin(k * Math.PI) * 0.3, k + Math.sin(k * Math.PI) * 0.3);
      ctx.font = `800 ${big}px ${FONT}`;
      ctx.strokeStyle = '#4a2a4d';
      ctx.lineWidth = big * 0.22;
      ctx.strokeText(text, 0, 0, view.w - 40);
      ctx.fillStyle = color;
      ctx.fillText(text, 0, 0, view.w - 40);
      ctx.restore();
    };
    words('¡Victoria!', top + 92, 66, '#ffd93b', 0.5);
    words(praise, top + 147, 28, '#ffffff', 3.2);
    ctx.textAlign = 'start';
  }

  /** The uncle's living room. */
  private room(cam: number, view: View, top: number): void {
    const { ctx } = this;
    const floor = top + WORLD_H - 2 * TILE;
    const shift = -cam * 0.5;
    const theme = THEMES.den;
    const wall = ctx.createLinearGradient(0, 0, 0, floor);
    wall.addColorStop(0, theme.sky[0]);
    wall.addColorStop(1, theme.sky[1]);
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = '#ffffff30';
    for (let x = (shift % 80) - 80; x < view.w; x += 80) ctx.fillRect(x, 0, 40, floor);
    box(ctx, 0, floor - 20, view.w, 20, 0, '#fff4e0');

    // Window.
    const wx = shift + 180;
    box(ctx, wx, top + 110, 190, 170, 12, '#ffffff');
    box(ctx, wx + 10, top + 120, 170, 150, 6, '#8fd6ff');
    circle(ctx, wx + 140, top + 160, 20, theme.sun);
    ctx.fillStyle = '#7cc98a';
    ctx.fillRect(wx + 10, top + 235, 170, 35);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(wx + 90, top + 115, 9, 160);
    // A picture of the two cats.
    const px = shift + 520;
    box(ctx, px, top + 130, 150, 112, 8, '#a86d3b');
    box(ctx, px + 9, top + 139, 132, 94, 4, '#dff0ff');
    for (const [dx, id] of [[45, 'dark'], [102, 'blonde']] as const) {
      ctx.save();
      ctx.translate(px + dx, top + 230);
      drawCat(ctx, id, { sitting: true });
      ctx.restore();
    }
    // Sofa.
    const sx = shift + 400;
    box(ctx, sx, floor - 125, 330, 110, 26, '#b8574f');
    box(ctx, sx - 24, floor - 88, 52, 84, 20, '#cf6a60');
    box(ctx, sx + 302, floor - 88, 52, 84, 20, '#cf6a60');
    box(ctx, sx + 24, floor - 62, 139, 42, 12, '#de7d72');
    box(ctx, sx + 167, floor - 62, 139, 42, 12, '#de7d72');
    // Television on its cabinet, and a plant.
    const tx = shift + 960;
    box(ctx, tx, floor - 62, 210, 54, 8, '#8a5a35');
    box(ctx, tx + 8, floor - 54, 94, 38, 4, '#a4703f');
    box(ctx, tx + 108, floor - 54, 94, 38, 4, '#a4703f');
    box(ctx, tx + 40, floor - 136, 130, 68, 7, '#2b2b33');
    box(ctx, tx + 46, floor - 130, 118, 56, 4, '#6cc9ff');
    ctx.fillStyle = '#5cc04a';
    ctx.fillRect(tx + 46, floor - 90, 118, 16);
    drawStar(ctx, tx + 105, floor - 109, 11, '#ffd93b', '#f0a400');
    box(ctx, tx + 90, floor - 70, 30, 10, 2, '#2b2b33');
    const gx = shift + 1290;
    ctx.fillStyle = '#3f8f57';
    for (const turn of [-0.9, -0.45, 0, 0.45, 0.9]) {
      ctx.save();
      ctx.translate(gx, floor - 58);
      ctx.rotate(turn);
      ctx.beginPath();
      ctx.ellipse(0, -52, 14, 54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    box(ctx, gx - 28, floor - 62, 56, 56, 8, '#e0785a');
    // Lamp.
    const lx = shift + 850;
    box(ctx, lx - 4, floor - 220, 8, 215, 4, '#8a5a35');
    box(ctx, lx - 32, floor - 10, 64, 10, 5, '#8a5a35');
    circle(ctx, lx, floor - 220, 95, '#fff3c433');
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(lx - 28, floor - 265);
    ctx.lineTo(lx + 28, floor - 265);
    ctx.lineTo(lx + 50, floor - 205);
    ctx.lineTo(lx - 50, floor - 205);
    ctx.fill();
  }

  private background(world: World, theme: Theme, view: View, top: number): void {
    const { ctx } = this;
    const cam = world.cameraX;
    const sky = ctx.createLinearGradient(0, 0, 0, view.h - view.floor);
    sky.addColorStop(0, theme.sky[0]);
    sky.addColorStop(1, theme.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, view.w, view.h);

    if (world.theme === 'den') {
      this.room(world.cameraX, view, top);
      return;
    }
    if (['snow', 'forest', 'moon'].includes(world.theme)) {
      for (let i = 0; i < 40; i++) {
        const x = (i * 197) % view.w;
        const y = ((i * 89) % 330) + 8;
        circle(ctx, x, y, 1.2 + (i % 3) * 0.6, '#ffffffbb');
      }
    }
    const sunX = view.w * 0.78;
    circle(ctx, sunX, top + 130, 66, theme.sun + '44');
    circle(ctx, sunX, top + 130, 46, theme.sun);

    if (world.theme === 'moon') {
      // The Earth, seen from the Moon.
      ctx.save();
      ctx.beginPath();
      ctx.arc(sunX, top + 130, 46, 0, Math.PI * 2);
      ctx.clip();
      for (const [x, y, r] of [[-22, -18, 19], [-6, 8, 15], [26, -6, 17], [14, 34, 13]]) {
        circle(ctx, sunX + x, top + 130 + y, r, '#6fcf7a');
      }
      ctx.restore();
    }

    const repeat = (step: number, speed: number, draw: (x: number, i: number) => void) => {
      const first = Math.floor((cam * speed) / step) - 1;
      const last = first + Math.ceil(view.w / step) + 2;
      for (let i = first; i <= last; i++) draw(i * step - cam * speed, i);
    };
    repeat(340, 0.15, (x, i) => {
      const y = top + 90 + (Math.abs(i * 67) % 120);
      ctx.globalAlpha = 0.85;
      circle(ctx, x, y, 24, theme.cloud);
      circle(ctx, x + 30, y - 12, 32, theme.cloud);
      circle(ctx, x + 64, y, 25, theme.cloud);
      box(ctx, x - 10, y, 86, 24, 12, theme.cloud);
      ctx.globalAlpha = 1;
    });
    const hill = (x: number, y: number, rx: number, ry: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, Math.PI, 0);
      ctx.fill();
    };
    const base = top + WORLD_H;
    repeat(300, 0.25, (x, i) => hill(x, base, 230, 230 + (Math.abs(i * 53) % 90), theme.far));
    repeat(240, 0.45, (x, i) => hill(x, base, 180, 150 + (Math.abs(i * 37) % 60), theme.near));

    if (world.theme === 'forest') {
      // Fireflies.
      for (let i = 0; i < 22; i++) {
        const drift = i * 173 + Math.sin(world.time * 0.7 + i) * 40 - cam * 0.7;
        const x = ((drift % view.w) + view.w) % view.w;
        const y = top + 210 + ((i * 97) % 240) + Math.sin(world.time * 1.3 + i * 2) * 18;
        ctx.globalAlpha = 0.35 + 0.65 * Math.max(0, Math.sin(world.time * 2 + i * 1.7));
        circle(ctx, x, y, 9, '#eaff8f44');
        circle(ctx, x, y, 3.5, '#f3ffb0');
      }
      ctx.globalAlpha = 1;
    }
    if (world.theme === 'snow') {
      for (let i = 0; i < 50; i++) {
        const x = (((i * 131 + Math.sin(world.time + i) * 20 - cam * 0.6) % view.w) + view.w) % view.w;
        const y = (i * 71 + world.time * (35 + (i % 4) * 12)) % (view.h - view.floor);
        circle(ctx, x, y, 2 + (i % 3), '#ffffffcc');
      }
    }
  }

  private water(world: World, theme: Theme, cam: number, view: View): void {
    const { ctx } = this;
    const y = WORLD_H - 46;
    ctx.fillStyle = theme.water;
    ctx.beginPath();
    ctx.moveTo(cam, WORLD_H + view.floor);
    for (let x = 0; x <= view.w + 12; x += 12) {
      ctx.lineTo(cam + x, y + Math.sin((cam + x) / 22 + world.time * 3) * 4);
    }
    ctx.lineTo(cam + view.w + 12, WORLD_H + view.floor);
    ctx.fill();
  }

  private tiles(world: World, theme: Theme, cam: number, view: View): void {
    const { ctx } = this;
    const from = Math.max(0, Math.floor(cam / TILE));
    const to = Math.min(world.cols - 1, Math.floor((cam + view.w) / TILE));
    if (world.theme === 'den') this.parquet(cam, view);
    // Layer by layer, so that no thin lines show between neighbouring tiles.
    for (const layer of ['soil', 'shade', 'grass'] as const) {
      for (let col = from; col <= to; col++) {
        for (let row = 0; row < ROWS; row++) {
          if (world.grid[row][col] === '#' && world.theme !== 'den') this.ground(world, theme, col, row, layer);
        }
      }
    }
    for (let col = from; col <= to; col++) {
      const x = col * TILE;
      if (world.grid[ROWS - 1][col] === '#' && world.theme !== 'den') {
        ctx.fillStyle = theme.soil;
        ctx.fillRect(x, WORLD_H - 1, TILE + 1, view.floor + 2);
      }
      for (let row = 0; row < ROWS; row++) {
        const cell = world.grid[row][col];
        const bump = world.bumps.get(`${col},${row}`) ?? 0;
        const y = row * TILE - Math.sin((bump / 0.2) * Math.PI) * 12;
        if (cell === '=' && world.theme === 'den') {
          box(ctx, x, y, TILE + 1, 14, 3, '#8a5a35');
          box(ctx, x, y, TILE + 1, 6, 3, '#b57a49');
        } else if (cell === '=') {
          const rim = world.theme === 'snow' ? '#aebfe6' : '#c9dcef';
          circle(ctx, x + 12, y + 17, 15, rim);
          circle(ctx, x + 36, y + 17, 15, rim);
          circle(ctx, x + 12, y + 13, 14, '#fff');
          circle(ctx, x + 36, y + 13, 14, '#fff');
          box(ctx, x, y, TILE, 18, 6, '#fff');
        } else if (cell === 'B' || cell === 'U') {
          const [edge, face] = cell === 'B' ? ['#b5603c', '#e08a5b'] : ['#a99a8a', '#cdbfae'];
          box(ctx, x + 1, y + 1, TILE - 2, TILE - 2, 9, edge);
          box(ctx, x + 4, y + 4, TILE - 8, TILE - 12, 7, face);
        } else if (cell === 'P') {
          // The power box: changing colours, with a bolt of lightning.
          const hue = (world.time * 60) % 360;
          const glow = 0.5 + Math.sin(world.time * 4) * 0.5;
          box(ctx, x - 3, y - 3, TILE + 6, TILE + 6, 13, `hsl(${hue} 95% 70% / ${0.25 + glow * 0.35})`);
          box(ctx, x + 1, y + 1, TILE - 2, TILE - 2, 9, `hsl(${hue} 60% 38%)`);
          box(ctx, x + 4, y + 4, TILE - 8, TILE - 12, 7, `hsl(${hue} 80% 58%)`);
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          for (const [dx, dy] of [[4, -15], [-10, 3], [-2, 3], [-5, 16], [10, -4], [2, -4]]) {
            ctx.lineTo(x + 24 + dx, y + 22 + dy);
          }
          ctx.fill();
        } else if (cell === '?' || cell === 'H') {
          box(ctx, x + 1, y + 1, TILE - 2, TILE - 2, 9, '#d98a00');
          box(ctx, x + 4, y + 4, TILE - 8, TILE - 12, 7, '#ffc531');
          const beat = 1 + Math.sin(world.time * 5) * 0.08;
          if (cell === '?') drawStar(ctx, x + 24, y + 22, 13 * beat, '#fff');
          else drawHeart(ctx, x + 24, y + 22, 12 * beat, '#ff3f6c');
        }
      }
    }
  }

  private ground(world: World, theme: Theme, col: number, row: number, layer: 'soil' | 'shade' | 'grass'): void {
    const { ctx } = this;
    const x = col * TILE;
    const y = row * TILE;
    if (layer === 'soil') {
      ctx.fillStyle = theme.soil;
      ctx.fillRect(x, y, TILE + 1, TILE + 1);
      const n = (col * 7 + row * 13) % 5;
      circle(ctx, x + 10 + n * 6, y + 28, 4, theme.soilSpot);
      circle(ctx, x + 38 - n * 4, y + 40, 2.5, theme.soilSpot);
      return;
    }
    if (world.grid[row - 1]?.[col] === '#') return;
    const shade = layer === 'shade';
    const color = shade ? theme.grassShade : theme.grass;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, TILE + 1, shade ? 17 : 12);
    for (let i = 0; i < 3; i++) circle(ctx, x + 8 + i * 16, y + (shade ? 15 : 11), shade ? 8 : 7, color);
    if (shade) return;

    // A few flowers, starfish or fir trees along the path.
    if (row !== ROWS - 2 || (col * 31) % 7 !== 3) return;
    const cx = x + 24;
    if (world.theme === 'meadow') {
      ctx.strokeStyle = theme.grassShade;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(cx, y - 14);
      ctx.stroke();
      const petal = ['#ff8fb8', '#ffffff', '#c79bff'][col % 3];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        circle(ctx, cx + Math.cos(a) * 5, y - 17 + Math.sin(a) * 5, 4, petal);
      }
      circle(ctx, cx, y - 17, 3.5, '#ffd93b');
    } else if (world.theme === 'beach') {
      drawStar(ctx, cx, y - 6, 11, '#ff7f6b', '#e5604c');
    } else if (world.theme === 'candy') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(cx, y - 30);
      ctx.stroke();
      circle(ctx, cx, y - 38, 14, ['#20b8c9', '#ff5f7e', '#8f6bff'][col % 3]);
      ctx.strokeStyle = '#ffffffcc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let a = 0; a < 13; a += 0.4) ctx.lineTo(cx + Math.cos(a) * a, y - 38 + Math.sin(a) * a);
      ctx.stroke();
    } else if (world.theme === 'moon') {
      ctx.fillStyle = theme.soil;
      ctx.beginPath();
      ctx.ellipse(cx, y + 6, 20, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = world.theme === 'forest' ? '#2f7d4f' : '#3f8f77';
      for (const [w, h] of [[20, 0], [15, 14], [10, 27]]) {
        ctx.beginPath();
        ctx.moveTo(cx - w, y - h);
        ctx.lineTo(cx, y - h - 24);
        ctx.lineTo(cx + w, y - h);
        ctx.fill();
      }
    }
  }

  private house(world: World): void {
    const { ctx } = this;
    const x = world.goalX + 70;
    const y = WORLD_H - 2 * TILE;
    box(ctx, x - 80, y - 120, 160, 122, 8, '#fff0d8');
    ctx.fillStyle = '#ff5f7e';
    ctx.beginPath();
    ctx.moveTo(x - 104, y - 112);
    ctx.lineTo(x, y - 205);
    ctx.lineTo(x + 104, y - 112);
    ctx.fill();
    box(ctx, x - 24, y - 72, 48, 72, 24, '#8f5fd0');
    circle(ctx, x + 13, y - 34, 4, '#ffd93b');
    for (const wx of [x - 56, x + 56]) {
      circle(ctx, wx, y - 68, 16, '#ffffff');
      circle(ctx, wx, y - 68, 12, '#8bd6ff');
    }
    drawStar(ctx, x, y - 144, 20 + Math.sin(world.time * 4) * 2, '#ffd93b', '#fff');
  }

  private mushroom(m: Mushroom): void {
    const { ctx } = this;
    const k = m.squash / 0.35;
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.scale(1 + Math.sin(k * 9) * k * 0.3, 1 - Math.sin(k * 9) * k * 0.45);
    box(ctx, -11, -22, 22, 23, 7, '#fff1dc');
    ctx.fillStyle = '#ff5a4f';
    ctx.beginPath();
    ctx.moveTo(-28, -16);
    ctx.bezierCurveTo(-28, -46, 28, -46, 28, -16);
    ctx.quadraticCurveTo(0, -9, -28, -16);
    ctx.fill();
    circle(ctx, -13, -25, 5, '#fff');
    circle(ctx, 3, -31, 5.5, '#fff');
    circle(ctx, 16, -21, 4, '#fff');
    circle(ctx, -4, -9, 1.8, '#33222b');
    circle(ctx, 4, -9, 1.8, '#33222b');
    ctx.restore();
    if (m.over === undefined) return;
    // This one grew to help: a sparkle and an arrow show the way.
    const bob = Math.sin(performance.now() / 180) * 4;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ff5a4f';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const [dx, dy] of [[-14, -5], [2, -5], [2, -14], [18, 0], [2, 14], [2, 5], [-14, 5]]) {
      ctx.lineTo(m.x + dx + bob, m.y - 74 + dy);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }

  private pickups(world: World, cam: number, view: View): void {
    for (const item of world.pickups) {
      if (item.taken || item.x < cam - 30 || item.x > cam + view.w + 30) continue;
      const y = item.y + Math.sin(world.time * 3 + item.x / 50) * 4;
      if (item.had) drawStar(this.ctx, item.x, y, 13, '#ffffff55');
      else if (item.kind === 'star') drawStar(this.ctx, item.x, y, 16, '#ffd93b', '#f0a400');
      else {
        drawHeart(this.ctx, item.x, y, 20, '#ffffff');
        drawHeart(this.ctx, item.x, y, 16, '#ff3f6c');
      }
    }
  }

  private enemy(e: Enemy, time: number): void {
    if (e.state === 'hidden' || (e.state === 'squashed' && e.t > 0.45)) return;
    const { ctx } = this;
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.state === 'appearing') {
      const k = Math.min(1, e.t / 0.6);
      const s = k + Math.sin(k * Math.PI) * 0.35;
      ctx.scale(s, s);
    } else if (e.state === 'squashed') {
      ctx.scale(1.35, 0.3);
      ctx.globalAlpha = 1 - e.t / 0.45;
    }
    ctx.scale(e.dir, 1);
    if (e.kind === 'slime') this.slime(time);
    else if (e.kind === 'frog') this.frog(e);
    else if (e.kind === 'hedgehog') this.hedgehog(time);
    else this.bee(time);
    ctx.restore();
  }

  private eyes(x1: number, x2: number, y: number, r: number): void {
    for (const x of [x1, x2]) {
      circle(this.ctx, x, y, r, '#fff');
      circle(this.ctx, x + r * 0.3, y + 1, r * 0.5, '#2b2333');
    }
    // Cross little eyebrows, so that it reads as a baddie without being scary.
    this.ctx.strokeStyle = '#2b2333';
    this.ctx.lineWidth = 3;
    this.ctx.lineCap = 'round';
    this.ctx.beginPath();
    this.ctx.moveTo(x1 - r, y - r - 3);
    this.ctx.lineTo(x1 + r * 0.6, y - r + 1);
    this.ctx.moveTo(x2 + r, y - r - 3);
    this.ctx.lineTo(x2 - r * 0.6, y - r + 1);
    this.ctx.stroke();
  }

  private slime(time: number): void {
    const { ctx } = this;
    const wobble = Math.sin(time * 7) * 2;
    ctx.fillStyle = '#9a63e0';
    ctx.beginPath();
    ctx.moveTo(-24 - wobble, 0);
    ctx.bezierCurveTo(-26, -30 + wobble, -14, -42 + wobble, 0, -42 + wobble);
    ctx.bezierCurveTo(14, -42 + wobble, 26, -30 + wobble, 24 + wobble, 0);
    ctx.quadraticCurveTo(0, 4, -24 - wobble, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff44';
    ctx.beginPath();
    ctx.ellipse(-10, -31, 6, 4, -0.6, 0, Math.PI * 2);
    ctx.fill();
    this.eyes(-3, 12, -22, 6);
    this.frown(5, -8);
  }

  /** Spikes all over its back, so it is clear that jumping on it is a bad idea. */
  private hedgehog(time: number): void {
    const { ctx } = this;
    const step = Math.sin(time * 9) * 3;
    for (const x of [-12, 12]) box(ctx, x - 5 + (x > 0 ? step : -step), -7, 11, 7, 3, '#c98f66');
    ctx.fillStyle = '#5a3d5c';
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI * (0.95 + (i / 14) * 0.88);
      const d = i % 2 ? 40 : 25;
      ctx.lineTo(-3 + Math.cos(a) * d, -12 + Math.sin(a) * d);
    }
    ctx.lineTo(14, -5);
    ctx.lineTo(-26, -5);
    ctx.fill();
    ctx.fillStyle = '#f0c79c';
    ctx.beginPath();
    ctx.ellipse(13, -14, 15, 12, 0.15, 0, Math.PI * 2);
    ctx.fill();
    circle(ctx, 28, -13, 4, '#2b2333');
    this.eyes(9, 19, -18, 4.5);
  }

  private frown(x: number, y: number): void {
    this.ctx.strokeStyle = '#2b2333';
    this.ctx.lineWidth = 2.5;
    this.ctx.beginPath();
    this.ctx.arc(x, y + 3, 5, Math.PI * 1.15, Math.PI * 1.85);
    this.ctx.stroke();
  }

  private frog(e: Enemy): void {
    const { ctx } = this;
    const stretch = e.grounded ? 1 : 1.15;
    ctx.scale(1 / stretch, stretch);
    ctx.fillStyle = '#c9493a';
    for (const x of [-19, 19]) {
      ctx.beginPath();
      ctx.ellipse(x, -5, 10, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ef6a52';
    ctx.beginPath();
    ctx.ellipse(0, -17, 23, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    circle(ctx, -9, -32, 10, '#ef6a52');
    circle(ctx, 11, -32, 10, '#ef6a52');
    ctx.fillStyle = '#ffd9c4';
    ctx.beginPath();
    ctx.ellipse(3, -10, 14, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    this.eyes(-9, 11, -33, 7);
    this.frown(4, -15);
  }

  private bee(time: number): void {
    const { ctx } = this;
    const flap = Math.sin(time * 40) * 0.4;
    ctx.fillStyle = '#ffffffcc';
    for (const [x, turn] of [[-8, -0.5 + flap], [4, 0.3 + flap]]) {
      ctx.beginPath();
      ctx.ellipse(x, -40, 8, 15, turn, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3b2f3d';
    ctx.beginPath();
    ctx.moveTo(-22, -22);
    ctx.lineTo(-33, -17);
    ctx.lineTo(-22, -12);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -18, 24, 17, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffcb2e';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#3b2f3d';
    ctx.fillRect(-16, -40, 7, 44);
    ctx.fillRect(-4, -40, 7, 44);
    ctx.restore();
    this.eyes(9, 20, -21, 5);
    this.frown(15, -11);
  }

  private cat(cat: Cat, world: World): void {
    const { ctx } = this;
    const { time } = world;
    ctx.save();
    ctx.translate(cat.x, cat.y);
    ctx.scale(cat.facing, 1);
    drawCat(ctx, cat.owner, {
      run: cat.runDistance, moving: cat.moving, inAir: !cat.grounded, sitting: cat.rest > 0.4,
      time: time + (cat.owner === 'dark' ? 0 : 1.7), astronaut: world.theme === 'moon',
    });
    ctx.restore();
  }

  private player(p: Player, world: World): void {
    const { ctx } = this;
    const astronaut = world.theme === 'moon';
    if (p.out) {
      // Floating beside her friend, or tumbling down when nobody is left.
      ctx.save();
      ctx.translate(p.x, p.y - p.h / 2);
      if (world.lost) ctx.rotate(world.time * 5);
      else {
        ctx.globalAlpha = 0.75;
        circle(ctx, 0, 0, 44, '#e9d9ff88');
        ctx.scale(0.75, 0.75);
      }
      ctx.translate(0, p.h / 2);
      drawGirl(ctx, p.id, { inAir: true, hurt: true, time: world.time, astronaut });
      ctx.restore();
      return;
    }
    if (astronaut && p.grounded && !this.wasGrounded.get(p.id)) this.dust(p.x, p.y);
    this.wasGrounded.set(p.id, p.grounded);
    const hurt = p.hurtTime > 0 ? 1 - p.hurtTime / HURT_TIME : null;
    if (!p.bubble && p.safeTime > 0 && hurt === null && !world.won && p.power !== 'shield') {
      ctx.globalAlpha = 0.65 + Math.sin(world.time * 22) * 0.3;
    }
    if (p.power === 'rainbow' && Math.random() < 0.4) {
      const hue = (world.time * 300) % 360;
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 26, y: p.y - Math.random() * 18, vx: -p.vx * 0.3, vy: -30,
        life: 0.6, max: 0.6, size: 5 + Math.random() * 5, color: `hsl(${hue} 95% 62%)`, star: true,
      });
    }
    // Blinks when the power is about to end.
    const strong = p.powerTime > 2 || Math.sin(world.time * 20) > 0;
    if (p.power === 'rainbow' && strong) {
      RAINBOW.forEach((color, i) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(p.x, p.y - p.h / 2, 62 - i * 5 + Math.sin(world.time * 8) * 2, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      });
    }
    if (p.power === 'fire' && strong) {
      circle(ctx, p.x, p.y - p.h / 2, 46 + Math.sin(world.time * 12) * 3, '#ff8a2b33');
      if (Math.random() < 0.3) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 34, y: p.y - Math.random() * p.h, vx: 0, vy: -90,
          life: 0.4, max: 0.4, size: 4 + Math.random() * 4, color: Math.random() < 0.5 ? '#ff6a2b' : '#ffd93b', star: false,
        });
      }
    }
    // On the Moon she walks in long, slow hops.
    const hop = astronaut && p.grounded && Math.abs(p.vx) > 25 ? Math.abs(Math.sin(p.runDistance / 42)) * 13 : 0;
    ctx.save();
    ctx.translate(p.x, p.y - hop);
    ctx.scale(p.facing, 1);
    if (astronaut && !p.grounded && !p.bubble) {
      ctx.translate(0, -p.h / 2);
      ctx.rotate(p.vy * 0.00035 + Math.sin(world.time * 2) * 0.08);
      ctx.translate(0, p.h / 2);
    }
    if (p.power === 'wings' && strong) {
      const lift = p.grounded ? -0.3 + Math.sin(world.time * 4) * 0.2 : Math.sin(world.time * 18);
      for (const [x, size] of [[2, 40], [-7, 48]]) {
        ctx.save();
        ctx.translate(x, -p.h * 0.55);
        drawWing(ctx, size, lift);
        ctx.restore();
      }
    }
    if (p.power === 'giant') {
      const grown = Math.min(1, (POWER_TIME.giant - p.powerTime) * 3, p.powerTime * 3);
      const size = 1 + 0.75 * grown + Math.sin(grown * Math.PI) * 0.25;
      ctx.scale(size, size);
    }
    if (p.bubble?.flung) {
      ctx.translate(0, -p.h / 2);
      ctx.rotate((-Math.PI * 4 * p.bubble.t) / p.bubble.duration);
      ctx.translate(0, p.h / 2);
    }
    if (hurt !== null) ctx.rotate(Math.sin(hurt * 28) * 0.22 * (1 - hurt));
    drawGirl(ctx, p.id, {
      run: astronaut ? p.runDistance * 0.55 : p.runDistance, moving: Math.abs(p.vx) > 25, inAir: !p.grounded && !p.bubble,
      happy: world.won || p.bubble !== null, hurt: hurt !== null, astronaut, time: world.time + (p.id === 'dark' ? 0 : 1.3),
    });
    ctx.restore();
    ctx.globalAlpha = 1;
    if (p.power === 'shield' && strong) {
      const cy = p.y - p.h * 0.55;
      const size = 50 + Math.sin(world.time * 5) * 2;
      circle(ctx, p.x, cy, size, '#5fe3f52e');
      ctx.strokeStyle = '#24c3da';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, cy, size, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const a = world.time * 2 + (i * Math.PI * 2) / 3;
        drawStar(ctx, p.x + Math.cos(a) * size, cy + Math.sin(a) * size, 7, '#ffffff', '#24c3da');
      }
    }
    if (hurt !== null) {
      // The lost heart jumps out above her head and breaks.
      const rise = 1 - (1 - Math.min(1, hurt * 2)) ** 2;
      drawBreakingHeart(ctx, p.x, p.y - p.h - 12 - rise * 34, 24, hurt);
    }
    if (!p.bubble || p.bubble.flung || p.bubble.leap) return;
    const cy = p.y - p.h / 2;
    circle(ctx, p.x, cy, 50, '#cfefff66');
    ctx.strokeStyle = '#ffffffdd';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, cy, 50, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, cy, 38, Math.PI * 1.1, Math.PI * 1.4);
    ctx.stroke();
  }

  /** Moon dust rises slowly and hangs there. */
  private dust(x: number, y: number): void {
    for (let i = 0; i < 9; i++) {
      this.particles.push({
        x, y: y - 3, vx: (i - 4) * 16, vy: -12 - Math.random() * 28, life: 2.2, max: 2.2,
        size: 4 + Math.random() * 5, color: '#d8d4e8', star: false,
      });
    }
  }

  private drawParticles(dt: number): void {
    const { ctx } = this;
    this.particles = this.particles.filter((q) => (q.life -= dt) > 0);
    for (const q of this.particles) {
      if (q.max < 2) q.vy += 420 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      ctx.globalAlpha = Math.min(1, (q.life / q.max) * 2);
      if (q.star) drawStar(ctx, q.x, q.y, q.size, q.color);
      else circle(ctx, q.x, q.y, q.size * 0.7, q.color);
    }
    ctx.globalAlpha = 1;
  }

  /** Hearts for each girl on the left, and the shared star count. */
  private hud(world: World, view: View): void {
    const { ctx } = this;
    const gap = 23;
    const width = 106 + MAX_HEARTS * gap;
    world.players.forEach((p, i) => {
      const hurt = p.hurtTime > 0 ? 1 - p.hurtTime / HURT_TIME : null;
      const y = 14 + i * 50;
      ctx.save();
      if (hurt !== null) ctx.translate(Math.sin(hurt * 45) * 7 * (1 - hurt), 0);
      box(ctx, 14, y, width, 42, 21, hurt !== null && hurt < 0.5 ? '#ffc4d0' : '#ffffffcc');
      ctx.save();
      ctx.beginPath();
      ctx.arc(36, y + 21, 19, 0, Math.PI * 2);
      ctx.fillStyle = LOOKS[p.id].dress + '55';
      ctx.fill();
      ctx.clip();
      const s = 0.6 / LOOKS[p.id].scale;
      ctx.translate(35, y + 62);
      ctx.scale(s, s);
      drawGirl(ctx, p.id, { hurt: hurt !== null || p.out, astronaut: world.theme === 'moon' });
      ctx.restore();
      for (let h = 0; h < MAX_HEARTS; h++) {
        drawHeart(ctx, 72 + h * gap, y + 21, 9.5, h < p.hearts ? '#ff3f6c' : '#d9cfd6');
      }
      if (p.power) {
        // The ring empties as the power runs out.
        const px = width - 8;
        drawPowerIcon(ctx, p.power, px, y + 21, 14);
        ctx.strokeStyle = POWER_LOOK[p.power].color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px, y + 21, 17.5, -Math.PI / 2, -Math.PI / 2 + (p.powerTime / POWER_TIME[p.power]) * Math.PI * 2);
        ctx.stroke();
      }
      if (hurt !== null) drawBreakingHeart(ctx, 72 + p.hearts * gap, y + 21, 15, hurt);
      ctx.restore();
    });
    // On a narrow screen the stars go below the hearts, clear of the corner buttons.
    const narrow = view.w < (world.boss ? 990 : 800);
    const x = narrow ? 14 : width + 28;
    ctx.font = `700 24px ${FONT}`;
    const count = world.starGoal > 0 ? `${world.stars}/${world.starGoal}` : String(world.stars);
    const countWidth = ctx.measureText(count).width + 62;
    const y = narrow ? 14 + world.players.length * 50 : 14;
    box(ctx, x, y, countWidth, 42, 21, '#ffffffcc');
    drawStar(ctx, x + 24, y + 21, 13, '#ffd93b', '#f0a400');
    ctx.fillStyle = '#4a2a4d';
    ctx.font = `700 24px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(count, x + 46, y + 23);
    if (!world.boss) return;
    // How much the uncle can still take.
    const bx = x + countWidth + 14;
    box(ctx, bx, y, 104 + BOSS_HEALTH * 22, 42, 21, '#ffffffcc');
    ctx.fillStyle = '#4a2a4d';
    ctx.fillText('El tío', bx + 16, y + 23);
    for (let i = 0; i < BOSS_HEALTH; i++) {
      box(ctx, bx + 88 + i * 22, y + 11, 18, 20, 5, i < world.boss.health ? (world.boss.angry ? '#e02626' : '#ff6a2b') : '#d9cfd6');
    }
  }
}
