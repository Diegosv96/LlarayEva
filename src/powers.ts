import { drawStar } from './shapes';
import type { Power } from './world';

/** The word that pops up when a box gives each power, and its colour. */
export const POWER_LOOK: Record<Power, { name: string; color: string }> = {
  rainbow: { name: '¡Arcoíris!', color: '#8f6bff' },
  giant: { name: '¡Gigantes!', color: '#3fae4c' },
  fire: { name: '¡Bolas de fuego!', color: '#ff6a2b' },
  wings: { name: '¡Alas!', color: '#3c9bf0' },
  shield: { name: '¡Escudo!', color: '#12a5b8' },
};

export const RAINBOW = ['#ff5a5a', '#ffb13b', '#ffe94a', '#5fd36a', '#4aa8ff', '#a06bff'];

export function drawFlame(ctx: CanvasRenderingContext2D, r: number): void {
  for (const [size, color] of [[1, '#ff6a2b'], [0.6, '#ffd93b']] as const) {
    const s = r * size;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.3 + (r - s) * 0.7);
    ctx.bezierCurveTo(s * 0.4, -s * 0.5, s, 0, s * 0.75, s * 0.6);
    ctx.bezierCurveTo(s * 0.4, s * 1.1, -s * 0.4, s * 1.1, -s * 0.75, s * 0.6);
    ctx.bezierCurveTo(-s, 0, -s * 0.3, -s * 0.4, 0, -s * 1.3 + (r - s) * 0.7);
    ctx.fill();
  }
}

/** One wing pointing left from 0,0. `lift` goes from -1 to 1. */
export function drawWing(ctx: CanvasRenderingContext2D, size: number, lift: number): void {
  ctx.save();
  ctx.rotate(lift * 0.5);
  ctx.strokeStyle = '#7dbdf2';
  ctx.lineWidth = size * 0.07;
  for (const [turn, length] of [[-0.45, 0.65], [-0.1, 0.85], [0.3, 1]]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(
      -Math.cos(turn) * size * length * 0.5, -Math.sin(turn) * size * length * 0.5,
      size * length * 0.52, size * 0.19, turn, 0, Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** A round badge with a picture of the power, for a child who can't read yet. */
export function drawPowerIcon(ctx: CanvasRenderingContext2D, power: Power, x: number, y: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = POWER_LOOK[power].color;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  if (power === 'rainbow') {
    RAINBOW.slice(0, 5).forEach((color, i) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = r * 0.13;
      ctx.beginPath();
      ctx.arc(0, r * 0.4, r * (0.8 - i * 0.125), Math.PI, 0);
      ctx.stroke();
    });
  } else if (power === 'giant') {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    for (const [px, py] of [[0, -0.75], [0.6, -0.05], [0.25, -0.05], [0.25, 0.65], [-0.25, 0.65], [-0.25, -0.05], [-0.6, -0.05]]) {
      ctx.lineTo(px * r, py * r);
    }
    ctx.fill();
  } else if (power === 'fire') {
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    ctx.fill();
    drawFlame(ctx, r * 0.55);
  } else if (power === 'wings') {
    for (const side of [1, -1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.translate(-r * 0.06, r * 0.2);
      drawWing(ctx, r * 0.72, 0.5);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.7);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.45, r * 0.58, -r * 0.45);
    ctx.quadraticCurveTo(r * 0.62, r * 0.4, 0, r * 0.75);
    ctx.quadraticCurveTo(-r * 0.62, r * 0.4, -r * 0.58, -r * 0.45);
    ctx.quadraticCurveTo(-r * 0.3, -r * 0.45, 0, -r * 0.7);
    ctx.fill();
    drawStar(ctx, 0, 0, r * 0.32, POWER_LOOK.shield.color);
  }
  ctx.restore();
}
