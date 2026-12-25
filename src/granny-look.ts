/** Everything about how the grandmother looks. */
const LOOK = {
  skin: '#f3c9a5', skinShade: '#dfae88', hair: '#8a5630', hairShade: '#6d4224', streak: '#edc674',
  cardigan: '#a83a5c', cardiganShade: '#852a47', shirt: '#fff4e6', trousers: '#46557f', trousersShade: '#364368',
  slipper: '#ff9cc0', slipperShade: '#d96a95', fluff: '#fff3f7',
};
const INK = '#2b1d1a';

export interface GrannyPose {
  action: 'walk' | 'talk' | 'wait' | 'aim' | 'cheer';
  time: number;
  /** Seconds that she has been aiming. */
  aim?: number;
}

/** A slipper to wear at home, about 32 pixels long. */
export function drawSlipper(ctx: CanvasRenderingContext2D): void {
  const oval = (x: number, y: number, rx: number, ry: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  oval(0, 4, 17, 5, '#ffffff');
  oval(0, 1, 17, 6, LOOK.slipperShade);
  oval(6, -2, 11, 8, LOOK.slipper);
  for (const [x, y] of [[-4, -4], [-2, -8], [2, -10], [-5, 0]]) oval(x, y, 4, 4, LOOK.fluff);
}

/** Draws her looking right with her feet at 0,0. She is about 118 pixels tall. */
export function drawGranny(ctx: CanvasRenderingContext2D, pose: GrannyPose): void {
  const { action, time } = pose;
  const swing = action === 'walk' ? Math.sin(time * 11) : 0;
  const cheer = action === 'cheer';
  const oval = (x: number, y: number, rx: number, ry: number, color: string, turn = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    ctx.fill();
  };
  const limb = (color: string, width: number, ...p: number[]) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.stroke();
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const [x, s, color] of [[-8, -swing, LOOK.trousersShade], [8, swing, LOOK.trousers]] as const) {
    limb(color, 13, x, -36, x + s * 9, -11);
    oval(x + s * 9 + 4, -4, 11, 5.5, LOOK.slipper);
    oval(x + s * 9 + 1, -8, 6, 3.5, LOOK.fluff);
  }

  const wave = Math.sin(time * 8) * 6;
  // The arm behind.
  if (cheer) {
    limb(LOOK.cardiganShade, 11, -15, -66, -31, -92 + wave);
    oval(-33, -97 + wave, 6, 6, LOOK.skinShade);
  } else {
    limb(LOOK.cardiganShade, 11, -15, -66, -22 - swing * 7, -44);
    oval(-22 - swing * 7, -39, 6, 6, LOOK.skinShade);
  }

  // Cardigan over a light shirt.
  ctx.fillStyle = LOOK.cardigan;
  ctx.beginPath();
  ctx.moveTo(-16, -74);
  ctx.quadraticCurveTo(0, -80, 16, -74);
  ctx.quadraticCurveTo(24, -52, 21, -30);
  ctx.quadraticCurveTo(0, -25, -21, -30);
  ctx.quadraticCurveTo(-24, -52, -16, -74);
  ctx.fill();
  ctx.fillStyle = LOOK.shirt;
  ctx.beginPath();
  ctx.moveTo(-1, -77);
  ctx.lineTo(13, -76);
  ctx.lineTo(10, -28);
  ctx.lineTo(4, -28);
  ctx.fill();
  for (const y of [-60, -49, -38]) oval(1, y, 1.8, 1.8, '#ffe0a0');

  // Hair behind: a bob down to the neck.
  const sway = Math.sin(time * 3) - swing * 1.5;
  ctx.fillStyle = LOOK.hairShade;
  ctx.beginPath();
  ctx.moveTo(-22, -100);
  ctx.quadraticCurveTo(-34 + sway, -82, -25 + sway, -71);
  ctx.quadraticCurveTo(-10, -66, 0, -74);
  ctx.quadraticCurveTo(16, -68, 23 + sway, -74);
  ctx.lineTo(24, -100);
  ctx.fill();

  oval(1, -93, 21.5, 21, LOOK.skin);

  // Hair on top, swept to one side, with blonde streaks.
  ctx.fillStyle = LOOK.hair;
  ctx.beginPath();
  ctx.moveTo(-24 + sway, -73);
  ctx.quadraticCurveTo(-34, -118, -4, -120);
  ctx.quadraticCurveTo(26, -121, 26, -92);
  ctx.quadraticCurveTo(27, -82, 24 + sway, -76);
  ctx.quadraticCurveTo(20, -88, 19, -98);
  ctx.quadraticCurveTo(4, -100, -4, -110);
  ctx.quadraticCurveTo(-6, -98, -15, -93);
  ctx.quadraticCurveTo(-15, -80, -24 + sway, -73);
  ctx.fill();
  ctx.strokeStyle = LOOK.streak;
  ctx.lineWidth = 3;
  for (const [x1, y1, cx, cy, x2, y2] of [
    [-5, -117, -23, -110, -23, -82], [0, -118, -14, -112, -18, -92],
    [3, -118, 17, -116, 22, -92], [-1, -114, 8, -105, 17, -102],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }

  // Face.
  if (cheer) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    for (const x of [2, 14]) {
      ctx.beginPath();
      ctx.arc(x, -90, 3.8, Math.PI, 0);
      ctx.stroke();
    }
  } else {
    for (const x of [2, 14]) {
      oval(x, -91, 2.7, 3.8, INK);
      oval(x + 0.9, -92.4, 0.9, 1.1, '#fff');
      limb(INK, 1.6, x - 4, -93, x - 2, -94);
    }
  }
  const cross = action === 'aim' ? 2 : 0;
  limb(LOOK.hairShade, 2.4, -2, -99 - cross, 5, -100 + cross);
  limb(LOOK.hairShade, 2.4, 11, -100 + cross, 17, -98.5 - cross);
  oval(-5, -84, 4, 2.8, '#ff9a9a77');
  oval(18, -84, 3.4, 2.8, '#ff9a9a77');
  const open = cheer || (action === 'talk' && Math.sin(time * 16) > -0.2);
  if (open) {
    ctx.fillStyle = '#a32f45';
    ctx.beginPath();
    ctx.arc(8, -83, 5, 0, Math.PI);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#b5354c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(8, -86, 5, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  oval(-19, -84, 2.2, 2.2, '#ffd93b'); // earring

  // The arm in front.
  if (action === 'aim') {
    const back = Math.min(1, (pose.aim ?? 0) * 4);
    limb(LOOK.cardigan, 11, 15, -66, 25 - back * 14, -92 - back * 12);
    oval(26 - back * 14, -98 - back * 13, 6, 6, LOOK.skin);
    ctx.save();
    ctx.translate(28 - back * 14, -110 - back * 13);
    ctx.rotate(-0.6);
    drawSlipper(ctx);
    ctx.restore();
  } else if (cheer || action === 'talk') {
    limb(LOOK.cardigan, 11, 15, -66, 32, -90 - wave);
    oval(34, -96 - wave, 6, 6, LOOK.skin);
  } else {
    limb(LOOK.cardigan, 11, 15, -66, 21 + swing * 7, -44);
    oval(22 + swing * 7, -39, 6, 6, LOOK.skin);
  }
  ctx.restore();
}
