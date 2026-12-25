import type { GirlId } from './world';

/** Follows one girl by walking along the exact path she took, so it never gets stuck. */

const GAP = 48; // how close the cat likes to be
const WALK = 225 / 60; // pixels per step on the short walk up to her

interface Spot {
  x: number;
  y: number;
  grounded: boolean;
}

export interface Leader extends Spot {
  bubble: unknown;
}

export class Cat {
  x: number;
  y: number;
  grounded = true;
  facing: 1 | -1 = 1;
  moving = false;
  runDistance = 0;
  /** Seconds since it last moved. It sits down after a moment. */
  rest = 0;
  private path: Spot[] = [];

  constructor(readonly owner: GirlId, girl: Leader) {
    this.x = girl.x - GAP;
    this.y = girl.y;
  }

  /** Call once per game step, after the girl has moved. */
  update(girl: Leader, dt: number): void {
    const oldX = this.x;
    if (girl.bubble) {
      // Riding along in the bubble, next to her.
      this.x += (girl.x - 20 - this.x) * 0.2;
      this.y += (girl.y - this.y) * 0.2;
      this.grounded = false;
      this.path = [];
    } else {
      if (this.path.length === 0) this.path = this.walkTo(girl);
      this.path.push({ x: girl.x, y: girl.y, grounded: girl.grounded });
      this.follow(girl);
    }
    const dx = this.x - oldX;
    this.moving = Math.abs(dx) > 0.2;
    if (this.moving) this.facing = dx > 0 ? 1 : -1;
    this.runDistance += Math.abs(dx);
    this.rest = this.moving || !this.grounded ? 0 : this.rest + dt;
  }

  private follow(girl: Leader): void {
    const close = this.grounded && Math.abs(girl.x - this.x) <= GAP;
    const sameLevel = Math.abs(girl.y - this.y) < 2;
    if (close && girl.grounded && sameLevel) {
      this.path = this.walkTo(girl); // wait here, and forget any hops on the spot
      return;
    }
    if (close && !girl.grounded) return; // see where she lands first
    const steps = this.path.length > 20 ? 2 : 1; // trot to catch up
    for (let i = 0; i < steps; i++) {
      const next = this.path.shift();
      if (!next) return;
      Object.assign(this, next);
    }
  }

  private walkTo(girl: Spot): Spot[] {
    const count = Math.floor(Math.hypot(girl.x - this.x, girl.y - this.y) / WALK);
    return Array.from({ length: count }, (_, i) => {
      const k = (i + 1) / (count + 1);
      return { x: this.x + (girl.x - this.x) * k, y: this.y + (girl.y - this.y) * k, grounded: true };
    });
  }
}

// ------------------------------------------------------------------ drawing

interface Fur {
  coat: string;
  stripe: string;
  belly: string;
}

/** The brown cat goes with the dark-haired girl, and the orange one with the blonde girl. */
export const FUR: Record<GirlId, Fur> = {
  dark: { coat: '#96633f', stripe: '#5f3b24', belly: '#dcc0a8' },
  blonde: { coat: '#f07f2e', stripe: '#c4560f', belly: '#ffe3cf' },
};
const INK = '#33222b';

export interface CatPose {
  run?: number;
  moving?: boolean;
  inAir?: boolean;
  sitting?: boolean;
  /** Wears a little helmet. */
  astronaut?: boolean;
  time?: number;
}

/** Draws a cat looking right with its paws at 0,0. It is about 38 units tall. */
export function drawCat(ctx: CanvasRenderingContext2D, owner: GirlId, pose: CatPose = {}): void {
  const fur = FUR[owner];
  const time = pose.time ?? 0;
  const step = pose.inAir ? 1 : pose.moving ? Math.sin((pose.run ?? 0) / 8) : 0;
  const wag = Math.sin(time * (pose.moving ? 8 : 2.5)) * 4;

  const oval = (x: number, y: number, rx: number, ry: number, color: string, turn = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    ctx.fill();
  };
  const line = (width: number, color: string, ...points: number[]) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    if (points.length === 6) ctx.quadraticCurveTo(points[2], points[3], points[4], points[5]);
    else ctx.lineTo(points[2], points[3]);
    ctx.stroke();
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  let headX = 13;
  let headY = -23;
  if (pose.sitting) {
    headX = 5;
    headY = -28;
    line(5, fur.coat, -8, -4, -22, -2, -20 + wag * 0.5, -13);
    line(5, fur.stripe, -20.5 + wag * 0.4, -10, -20 + wag * 0.5, -13);
    oval(-2, -10, 11, 11, fur.coat);
    oval(2, -14, 8, 11, fur.coat);
    oval(5, -11, 4.5, 8, fur.belly);
    line(2.5, fur.stripe, -11, -13, -6, -12);
    line(2.5, fur.stripe, -11, -8, -6, -8);
    oval(4, -2, 4, 2.6, fur.belly);
    oval(10, -2, 4, 2.6, fur.belly);
  } else {
    line(5, fur.coat, -14, -14, -25, -16, -24 + wag, -30);
    line(5, fur.stripe, -24.3 + wag * 0.9, -27, -24 + wag, -30);
    line(5, fur.stripe, -8, -8, -8 - step * 6, -2.5);
    line(5, fur.stripe, 8, -8, 8 + step * 6, -2.5);
    oval(-1, -13, 16, 8.5, fur.coat);
    oval(1, -9, 11, 4, fur.belly);
    for (const x of [-9, -3, 3]) line(2.5, fur.stripe, x, -20.5, x - 1, -14.5);
    line(5, fur.coat, -11, -8, -11 + step * 6, -2.5);
    line(5, fur.coat, 6, -8, 6 - step * 6, -2.5);
  }

  // Head.
  ctx.translate(headX, headY);
  for (const [x, tip] of [[-7, -9], [6, 8]]) {
    ctx.fillStyle = fur.coat;
    ctx.beginPath();
    ctx.moveTo(x - 4.5, -5);
    ctx.lineTo(tip, -16);
    ctx.lineTo(x + 4.5, -7);
    ctx.fill();
    ctx.fillStyle = '#f2a0a8';
    ctx.beginPath();
    ctx.moveTo(x - 2, -7);
    ctx.lineTo(tip * 0.97, -13);
    ctx.lineTo(x + 2.2, -7.5);
    ctx.fill();
  }
  oval(0, 0, 12, 10, fur.coat);
  for (const x of [-3, 1, 5]) line(2, fur.stripe, x, -9, x, -5.5);
  oval(4, 4.5, 6, 4, fur.belly);
  const blink = time % 4.1 > 3.95;
  for (const x of [-1, 8]) {
    if (blink) line(1.8, INK, x - 2, 0, x + 2, 0);
    else {
      oval(x, -0.5, 2.3, 3, INK);
      oval(x + 0.7, -1.6, 0.9, 1.1, '#fff');
    }
  }
  oval(4.5, 3, 1.6, 1.2, '#e0707f');
  line(1, '#ffffffcc', -3, 4, -11, 3);
  line(1, '#ffffffcc', -3, 5.5, -10, 7);
  if (pose.astronaut) {
    oval(0, -4, 18, 17, '#bfe9ff44');
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -4, 18, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -4, 13.5, 12.5, 0, Math.PI * 1.55, Math.PI * 1.8);
    ctx.stroke();
  }
  ctx.restore();
}
