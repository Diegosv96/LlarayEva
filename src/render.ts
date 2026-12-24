import { drawCat, type Cat } from './cats';
import { drawGirl, LOOKS } from './girls';
import { ROWS, type ThemeName } from './levels';
import {
  HURT_TIME, MAX_HEARTS, POWER_TIME, TILE, WORLD_H,
  type Enemy, type GameEvent, type Mushroom, type Player, type World,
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

export function drawStar(ctx: Ctx, x: number, y: number, r: number, fill: string, edge?: string): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? r * 0.52 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = r * 0.3;
    ctx.stroke();
  }
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawHeart(ctx: Ctx, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.8, y - r * 1.3, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.7, y - r * 0.2, x, y + r);
  ctx.fill();
}

/** A heart that cracks down the middle and falls apart as `k` goes from 0 to 1. */
function drawBreakingHeart(ctx: Ctx, x: number, y: number, r: number, k: number): void {
  const apart = Math.max(0, k - 0.25) / 0.75;
  const swell = 1 + Math.sin(Math.min(1, k * 4) * Math.PI) * 0.35;
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * (1 - apart ** 3);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x + side * apart * r * 0.9, y + apart * apart * r * 1.3);
    ctx.rotate(side * apart * 0.7);
    ctx.scale(swell, swell);
    ctx.beginPath();
    ctx.moveTo(side * r * 2, -r * 2);
    for (const [dx, dy] of [[0, -2], [0, -0.55], [0.25, -0.2], [-0.25, 0.2], [0.15, 0.55], [0, 2]]) {
      ctx.lineTo(dx * r, dy * r);
    }
    ctx.lineTo(side * r * 2, r * 2);
    ctx.clip();
    drawHeart(ctx, 0, 0, r * 1.25, '#ffffff');
    drawHeart(ctx, 0, 0, r, '#ff3f6c');
    ctx.restore();
  }
  ctx.globalAlpha = alpha;
}

function circle(ctx: Ctx, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

export function isChristmas(day: Date): boolean {
  return day.getMonth() === 11 || (day.getMonth() === 0 && day.getDate() <= 6);
}

export class Renderer {
  private particles: Particle[] = [];

  /** From December until the Three Kings, the girls wear Christmas hats. */
  private readonly festive = isChristmas(new Date());

  constructor(private readonly ctx: Ctx) {}

  clear(): void {
    this.particles = [];
  }

  /** Turns game events into little bursts of colour. */
  react(events: GameEvent[]): void {
    for (const e of events) {
      if (e.kind === 'star') this.burst(e, 8, ['#ffd93b', '#fff3b0'], true);
      if (e.kind === 'heart') this.burst(e, 10, ['#ff5d7d', '#ffc1cd'], false);
      if (e.kind === 'stomp') this.burst(e, 12, ['#ffffff', '#ffd93b', '#c79bff'], true);
      if (e.kind === 'gift') this.burst(e, 22, ['#ff4f7b', '#ffd93b', '#20b8c9', '#8f6bff', '#5cc04a'], true);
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

  draw(world: World, view: View, dt: number, playing: boolean): void {
    const { ctx } = this;
    const theme = THEMES[world.theme];
    const cam = world.cameraX;
    const top = view.h - WORLD_H - view.floor;

    this.background(world, theme, view, top);
    ctx.save();
    ctx.translate(-cam, top);
    this.water(world, theme, cam, view);
    this.house(world);
    this.tiles(world, theme, cam, view);
    for (const m of world.mushrooms) if (m.x > cam - 60 && m.x < cam + view.w + 60) this.mushroom(m);
    this.pickups(world, cam, view);
    for (const e of world.enemies) {
      if (e.x > cam - 60 && e.x < cam + view.w + 60) this.enemy(e, world.time);
    }
    if (playing) {
      for (const cat of world.cats) this.cat(cat, world.time);
      for (const p of [...world.players].reverse()) this.player(p, world);
    }
    this.drawParticles(dt);
    ctx.restore();
    if (playing) this.hud(world, view);
  }

  private background(world: World, theme: Theme, view: View, top: number): void {
    const { ctx } = this;
    const cam = world.cameraX;
    const sky = ctx.createLinearGradient(0, 0, 0, view.h - view.floor);
    sky.addColorStop(0, theme.sky[0]);
    sky.addColorStop(1, theme.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, view.w, view.h);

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
    // Layer by layer, so that no thin lines show between neighbouring tiles.
    for (const layer of ['soil', 'shade', 'grass'] as const) {
      for (let col = from; col <= to; col++) {
        for (let row = 0; row < ROWS; row++) {
          if (world.grid[row][col] === '#') this.ground(world, theme, col, row, layer);
        }
      }
    }
    for (let col = from; col <= to; col++) {
      const x = col * TILE;
      if (world.grid[ROWS - 1][col] === '#') {
        ctx.fillStyle = theme.soil;
        ctx.fillRect(x, WORLD_H - 1, TILE + 1, view.floor + 2);
      }
      for (let row = 0; row < ROWS; row++) {
        const cell = world.grid[row][col];
        const bump = world.bumps.get(`${col},${row}`) ?? 0;
        const y = row * TILE - Math.sin((bump / 0.2) * Math.PI) * 12;
        if (cell === '=') {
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
        } else if (cell === 'G') {
          const wiggle = Math.sin(world.time * 9) * Math.max(0, Math.sin(world.time * 1.5)) * 0.07;
          ctx.save();
          ctx.translate(x + 24, y + 24);
          ctx.rotate(wiggle);
          box(ctx, -21, -14, 42, 36, 6, '#8f5bff');
          box(ctx, -24, -20, 48, 14, 5, '#a97fff');
          ctx.fillStyle = '#ffd93b';
          ctx.fillRect(-5, -20, 10, 42);
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.ellipse(side * 9, -25, 9, 5.5, side * -0.5, 0, Math.PI * 2);
            ctx.fill();
          }
          circle(ctx, 0, -23, 4.5, '#f0a400');
          ctx.restore();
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
  }

  private pickups(world: World, cam: number, view: View): void {
    for (const item of world.pickups) {
      if (item.taken || item.x < cam - 30 || item.x > cam + view.w + 30) continue;
      const y = item.y + Math.sin(world.time * 3 + item.x / 50) * 4;
      if (item.kind === 'star') drawStar(this.ctx, item.x, y, 16, '#ffd93b', '#f0a400');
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

  private cat(cat: Cat, time: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(cat.x, cat.y);
    ctx.scale(cat.facing, 1);
    drawCat(ctx, cat.owner, {
      run: cat.runDistance, moving: cat.moving, inAir: !cat.grounded, sitting: cat.rest > 0.4,
      time: time + (cat.owner === 'dark' ? 0 : 1.7),
    });
    ctx.restore();
  }

  private player(p: Player, world: World): void {
    const { ctx } = this;
    const hurt = p.hurtTime > 0 ? 1 - p.hurtTime / HURT_TIME : null;
    if (!p.bubble && p.safeTime > 0 && hurt === null && !world.won) {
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
      const colors = ['#ff5a5a', '#ffb13b', '#ffe94a', '#5fd36a', '#4aa8ff', '#a06bff'];
      colors.forEach((color, i) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(p.x, p.y - p.h / 2, 62 - i * 5 + Math.sin(world.time * 8) * 2, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      });
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.facing, 1);
    if (p.power === 'giant') {
      const grown = Math.min(1, (POWER_TIME - p.powerTime) * 3, p.powerTime * 3);
      const size = 1 + 0.75 * grown + Math.sin(grown * Math.PI) * 0.25;
      ctx.scale(size, size);
    }
    if (hurt !== null) ctx.rotate(Math.sin(hurt * 28) * 0.22 * (1 - hurt));
    drawGirl(ctx, p.id, {
      run: p.runDistance, moving: Math.abs(p.vx) > 25, inAir: !p.grounded && !p.bubble,
      happy: world.won || p.bubble !== null, hurt: hurt !== null, festive: this.festive, time: world.time + (p.id === 'dark' ? 0 : 1.3),
    });
    ctx.restore();
    ctx.globalAlpha = 1;
    if (hurt !== null) {
      // The lost heart jumps out above her head and breaks.
      const rise = 1 - (1 - Math.min(1, hurt * 2)) ** 2;
      drawBreakingHeart(ctx, p.x, p.y - p.h - 12 - rise * 34, 24, hurt);
    }
    if (!p.bubble) return;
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
    const width = 70 + MAX_HEARTS * gap;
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
      drawGirl(ctx, p.id, { hurt: hurt !== null, festive: this.festive });
      ctx.restore();
      for (let h = 0; h < MAX_HEARTS; h++) {
        drawHeart(ctx, 72 + h * gap, y + 21, 9.5, h < p.hearts ? '#ff3f6c' : '#d9cfd6');
      }
      if (hurt !== null) drawBreakingHeart(ctx, 72 + p.hearts * gap, y + 21, 15, hurt);
      ctx.restore();
    });
    // On a narrow screen the stars go below the hearts, clear of the corner buttons.
    const narrow = view.w < 800;
    const x = narrow ? 14 : width + 28;
    const y = narrow ? 14 + world.players.length * 50 : 14;
    box(ctx, x, y, 96, 42, 21, '#ffffffcc');
    drawStar(ctx, x + 24, y + 21, 13, '#ffd93b', '#f0a400');
    ctx.fillStyle = '#4a2a4d';
    ctx.font = '700 24px ui-rounded, "Baloo 2", "Trebuchet MS", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(world.stars), x + 46, y + 23);
  }
}
