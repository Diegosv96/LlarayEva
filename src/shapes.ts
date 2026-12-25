export function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, edge?: string): void {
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

export function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.8, y - r * 1.3, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.7, y - r * 0.2, x, y + r);
  ctx.fill();
}

/** A heart that cracks down the middle and falls apart as `k` goes from 0 to 1. */
export function drawBreakingHeart(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, k: number): void {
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

export function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}
