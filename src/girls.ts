import type { GirlId } from './world';

interface Look {
  hair: string;
  hairShade: string;
  dress: string;
  dressShade: string;
  bow: string;
  scale: number;
}

/** Everything that makes each girl look different. Change colours here. */
export const LOOKS: Record<GirlId, Look> = {
  dark: {
    hair: '#4a2a1c', hairShade: '#33190f', dress: '#ff4f7b', dressShade: '#d92e5c',
    bow: '#ffd23f', scale: 0.72,
  },
  blonde: {
    hair: '#ffd257', hairShade: '#eaae2b', dress: '#20b8c9', dressShade: '#1290a3',
    bow: '#ff6fa5', scale: 0.61,
  },
};

const SKIN = '#ffd9bd';
const SKIN_SHADE = '#f2b999';
const INK = '#3a2430';

export interface Pose {
  /** Distance walked, in pixels. Swings the legs and arms. */
  run?: number;
  moving?: boolean;
  inAir?: boolean;
  happy?: boolean;
  hurt?: boolean;
  /** Wears a space suit. */
  astronaut?: boolean;
  time?: number;
}

/** Draws a girl looking right with her feet at 0,0. She is about 90 units tall before scaling. */
export function drawGirl(ctx: CanvasRenderingContext2D, id: GirlId, pose: Pose = {}): void {
  const look = LOOKS[id];
  const time = pose.time ?? 0;
  const swing = pose.inAir ? 0.7 : pose.moving ? Math.sin((pose.run ?? 0) / 13) : 0;
  const bob = pose.moving && !pose.inAir ? Math.abs(swing) * 2 : Math.sin(time * 3) * 0.8;
  const armsUp = pose.inAir || pose.happy;

  ctx.save();
  ctx.scale(look.scale, look.scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const limb = (x1: number, y1: number, x2: number, y2: number, width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const oval = (x: number, y: number, rx: number, ry: number, color: string, turn = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    ctx.fill();
  };
  const leg = (x: number, s: number, color: string) => {
    const footX = x + s * 10;
    const footY = -4 - Math.max(0, s) * 4;
    limb(x, -20, footX, footY - 3, 7, color);
    oval(footX + 2, footY, 7, 4.5, look.dressShade);
  };
  const arm = (x: number, s: number, color: string) => {
    if (armsUp) limb(x, -36, x + (x < 0 ? -11 : 13), -50, 6, color);
    else limb(x, -36, x + s * 10 + (x < 0 ? -3 : 3), -23, 6, color);
  };

  const suit = pose.astronaut;
  leg(-5, -swing, suit ? '#c9cfdf' : SKIN_SHADE);
  leg(5, swing, suit ? '#eef1f8' : SKIN);
  ctx.translate(0, -bob);

  if (suit) {
    // Backpack, and the back of the helmet. The hair is cut off by the glass.
    ctx.fillStyle = '#aab3c8';
    ctx.beginPath();
    ctx.roundRect(-23, -44, 14, 27, 5);
    ctx.fill();
    oval(0, -67, 32, 31, '#dff3ff');
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -67, 30, 29, 0, 0, Math.PI * 2);
    ctx.clip();
  }

  // Hair behind the head.
  const sway = swing * 2 + (pose.inAir ? -4 : 0);
  if (id === 'dark') {
    ctx.fillStyle = look.hairShade;
    ctx.beginPath();
    ctx.moveTo(-23, -68);
    ctx.quadraticCurveTo(-32 - sway, -44, -25 - sway, -28);
    ctx.quadraticCurveTo(-8, -22, 10, -32);
    ctx.lineTo(18, -62);
    ctx.fill();
  } else {
    oval(-27 - sway * 0.6, -56, 8.5, 15, look.hairShade, 0.35);
    oval(21, -55, 6.5, 12, look.hairShade, -0.3);
  }

  if (suit) ctx.restore();

  arm(-10, swing, suit ? '#c9cfdf' : SKIN_SHADE);

  // Dress.
  ctx.fillStyle = suit ? '#f4f6fb' : look.dress;
  ctx.beginPath();
  ctx.moveTo(-9, -43);
  ctx.lineTo(9, -43);
  ctx.quadraticCurveTo(12, -28, 18, -16);
  ctx.quadraticCurveTo(0, -9, -18, -16);
  ctx.quadraticCurveTo(-12, -28, -9, -43);
  ctx.fill();
  ctx.strokeStyle = suit ? look.dress : look.dressShade;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-16.5, -18.5);
  ctx.quadraticCurveTo(0, -12, 16.5, -18.5);
  ctx.stroke();
  if (suit) {
    ctx.fillStyle = look.dress;
    ctx.beginPath();
    ctx.roundRect(-6, -36, 13, 9, 3);
    ctx.fill();
    oval(-2, -31.5, 1.8, 1.8, '#ffd93b');
    oval(3, -31.5, 1.8, 1.8, '#ffffff');
  } else for (const [x, y] of [[-7, -25], [1, -31], [8, -24]]) oval(x, y, 2, 2, '#ffffffcc');

  if (suit) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -67, 30, 29, 0, 0, Math.PI * 2);
    ctx.clip();
  }

  // Head.
  oval(0, -65, 22, 21, SKIN);
  oval(-16, -62, 4, 5, SKIN_SHADE);
  oval(4, -57.5, 4.2, 2.8, '#ff9d9d99');
  oval(19, -57.5, 2.6, 2.8, '#ff9d9d99');

  // Hair on top.
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  ctx.arc(-1, -67, 23.5, Math.PI * 0.86, Math.PI * 1.97);
  if (id === 'dark') {
    ctx.quadraticCurveTo(14, -78, 5, -74);
    ctx.quadraticCurveTo(-8, -73, -13, -64);
    ctx.quadraticCurveTo(-14, -52, -22, -50);
  } else {
    ctx.quadraticCurveTo(12, -74, 4, -82);
    ctx.quadraticCurveTo(-4, -70, -15, -66);
  }
  ctx.fill();

  // Bows.
  const bow = (x: number, y: number, s: number) => {
    oval(x - 5 * s, y, 5.5 * s, 4 * s, look.bow, 0.5);
    oval(x + 5 * s, y, 5.5 * s, 4 * s, look.bow, -0.5);
    oval(x, y, 2.6 * s, 2.6 * s, '#ffffff');
  };
  if (id === 'dark') bow(-8, -87, 1.15);
  else {
    bow(-22, -69, 0.85);
    bow(20, -68, 0.6);
  }

  // Face.
  const blink = !pose.happy && time % 3.4 > 3.26;
  if (pose.hurt) {
    // Eyes squeezed shut.
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    for (const [x, d] of [[4, 1], [15, -1]]) {
      ctx.beginPath();
      ctx.moveTo(x - 3 * d, -67);
      ctx.lineTo(x + 2.5 * d, -64);
      ctx.lineTo(x - 3 * d, -61);
      ctx.stroke();
    }
  } else if (pose.happy || blink) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    for (const x of [4, 15]) {
      ctx.beginPath();
      ctx.arc(x, -63, 3, Math.PI, 0);
      ctx.stroke();
    }
  } else {
    for (const x of [4, 15]) {
      oval(x, -64, 2.7, 4, INK);
      oval(x + 0.9, -65.6, 1, 1.3, '#fff');
    }
  }
  ctx.strokeStyle = '#b5394f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (pose.hurt) ctx.arc(10, -52, 4, 1.15 * Math.PI, 1.85 * Math.PI);
  else ctx.arc(10, -57, 4, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  if (suit) {
    ctx.restore();
    oval(0, -67, 31, 30, '#bfe9ff33');
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -67, 31, 30, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, -67, 24, 23, 0, Math.PI * 1.55, Math.PI * 1.8);
    ctx.stroke();
    limb(-11, -41, 11, -41, 6, look.dress);
  }
  arm(10, -swing, suit ? '#eef1f8' : SKIN);
  ctx.restore();
}
