import type { BossState } from './boss';

/** Everything about how the uncle looks. */
const LOOK = {
  skin: '#e0aa80', skinShade: '#c98f66', hair: '#241812', hairLight: '#3d2a20',
  hoodie: '#3f7d5a', hoodieShade: '#2d6045', jeans: '#3c5488', jeansShade: '#2e4170', sole: '#ffb52e',
};
const INK = '#2b1d1a';

export interface UnclePose {
  state: BossState;
  /** Seconds in that state. */
  t: number;
  walked: number;
  time: number;
}

/** A flip-flop, about 34 pixels long. */
export function drawShoe(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#c9780a';
  ctx.beginPath();
  ctx.ellipse(0, 2, 18, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = LOOK.sole;
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d8fd1';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -8);
  ctx.quadraticCurveTo(4, -5, 11, 0);
  ctx.quadraticCurveTo(4, 5, -4, 8);
  ctx.stroke();
}

/** Draws him looking right with his feet at 0,0. He is about 135 pixels tall. */
export function drawUncle(ctx: CanvasRenderingContext2D, pose: UnclePose): void {
  const { state, t, time } = pose;
  const swing = state === 'walking' ? Math.sin(pose.walked / 14) : 0;
  const hurt = state === 'hit';
  const beaten = state === 'beaten';
  const dizzy = state === 'dizzy';
  const crouch = state === 'crouching' ? Math.min(1, t * 4) : hurt ? Math.max(0, 1 - t * 2.5) : 0;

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
  if (hurt) ctx.rotate(Math.sin(t * 22) * 0.12 * Math.max(0, 1 - t));
  ctx.scale(1 + crouch * 0.16, 1 - crouch * 0.24);

  // Legs. Once beaten he sits on the floor.
  if (beaten) {
    ctx.translate(0, 24);
    limb(LOOK.jeansShade, 17, -8, -34, 26, -32);
    limb(LOOK.jeans, 17, 4, -31, 40, -29);
    oval(36, -34, 7, 10, LOOK.skinShade);
    oval(50, -32, 7, 10, LOOK.skin);
  } else {
    const air = state === 'jumping' || state === 'arriving' ? 1 : 0;
    for (const [x, s, color, skin] of [
      [-11, -swing, LOOK.jeansShade, LOOK.skinShade], [11, swing, LOOK.jeans, LOOK.skin],
    ] as const) {
      limb(color, 17, x, -42, x + s * 13 - air * 7, -13);
      oval(x + s * 13 + 5 - air * 7, -5, 12, 6, skin);
      oval(x + s * 13 + 5 - air * 7, -1.5, 13, 3, LOOK.sole);
    }
  }

  // The arm behind.
  const cheer = beaten ? Math.sin(time * 6) * 7 : 0;
  if (beaten) limb(LOOK.hoodieShade, 14, -20, -74, -34, -96 + cheer);
  else if (dizzy || hurt) limb(LOOK.hoodieShade, 14, -20, -74, -36, -62);
  else limb(LOOK.hoodieShade, 14, -20, -74, -28 - swing * 9, -48);

  // Hoodie.
  ctx.fillStyle = LOOK.hoodie;
  ctx.beginPath();
  ctx.moveTo(-20, -84);
  ctx.quadraticCurveTo(0, -92, 20, -84);
  ctx.quadraticCurveTo(29, -60, 25, -36);
  ctx.quadraticCurveTo(0, -30, -25, -36);
  ctx.quadraticCurveTo(-29, -60, -20, -84);
  ctx.fill();
  limb(LOOK.hoodieShade, 4, -22, -38, 22, -38);
  ctx.fillStyle = LOOK.hoodieShade;
  ctx.beginPath();
  ctx.roundRect(-10, -58, 24, 13, 6);
  ctx.fill();
  limb('#ffffff', 2, -2, -82, -3, -69);
  limb('#ffffff', 2, 7, -82, 8, -70);

  // Hair behind: medium long, down to the shoulders.
  const sway = Math.sin(time * 3) * 1.5 - swing * 2;
  ctx.fillStyle = LOOK.hair;
  ctx.beginPath();
  ctx.moveTo(-26, -112);
  ctx.quadraticCurveTo(-37 + sway, -92, -31 + sway, -78);
  ctx.quadraticCurveTo(-20, -72, -8, -80);
  ctx.lineTo(16, -82);
  ctx.quadraticCurveTo(25 + sway, -76, 27, -86);
  ctx.lineTo(24, -112);
  ctx.fill();

  // Head.
  oval(2, -106, 25, 25, LOOK.skin);
  oval(-20, -102, 5, 6.5, LOOK.skinShade);

  // Hair on top, parted, with a lock falling at each side.
  ctx.fillStyle = LOOK.hair;
  ctx.beginPath();
  ctx.moveTo(-25, -86);
  ctx.quadraticCurveTo(-36, -132, -4, -137);
  ctx.quadraticCurveTo(28, -139, 30, -104);
  ctx.quadraticCurveTo(30, -94, 27, -89);
  ctx.quadraticCurveTo(26, -112, 9, -124);
  ctx.quadraticCurveTo(-8, -120, -15, -106);
  ctx.quadraticCurveTo(-17, -94, -25, -86);
  ctx.fill();
  ctx.strokeStyle = LOOK.hairLight;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(8, -125);
  ctx.quadraticCurveTo(-14, -124, -22, -106);
  ctx.stroke();

  // Face.
  if (hurt || (beaten && t < 1)) {
    for (const [x, d] of [[3, 1], [17, -1]]) limb(INK, 3, x - 4 * d, -110, x + 3 * d, -106, x - 4 * d, -102);
    oval(11, -92, 5, 5, INK);
  } else if (dizzy) {
    for (const x of [3, 17]) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let a = 0; a < 11; a += 0.5) ctx.lineTo(x + Math.cos(a + time * 8) * a * 0.5, -106 + Math.sin(a + time * 8) * a * 0.5);
      ctx.stroke();
    }
    limb(INK, 2.5, 5, -91, 9, -93, 13, -91, 17, -93);
  } else if (beaten) {
    for (const x of [3, 17]) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, -104, 4.5, Math.PI, 0);
      ctx.stroke();
    }
    ctx.fillStyle = '#8d2f35';
    ctx.beginPath();
    ctx.arc(10, -96, 8, 0, Math.PI);
    ctx.fill();
  } else {
    for (const x of [3, 17]) {
      oval(x, -105, 5, 6, '#fff');
      oval(x + 1.5, -104, 2.7, 3.7, INK);
    }
    limb(INK, 4, -4, -116, 7, -112);
    limb(INK, 4, 24, -116, 14, -112);
    // A cheeky grin.
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1, -95);
    ctx.quadraticCurveTo(11, -92, 21, -97);
    ctx.quadraticCurveTo(14, -84, 1, -95);
    ctx.fill();
    ctx.stroke();
  }
  oval(12, -99, 3.4, 2.6, LOOK.skinShade);

  // The arm in front. It lifts a flip-flop before he throws it.
  if (state === 'aiming') {
    const back = Math.min(1, t * 3);
    limb(LOOK.hoodie, 14, 20, -75, 32 - back * 14, -100 - back * 12);
    oval(32 - back * 14, -104 - back * 14, 7, 7, LOOK.skin);
    ctx.save();
    ctx.translate(34 - back * 14, -117 - back * 16);
    ctx.rotate(-0.7 + Math.sin(time * 30) * 0.12);
    drawShoe(ctx);
    ctx.restore();
  } else if (beaten) {
    // The white flag.
    limb('#8b5a35', 4, 38, -88 - cheer, 44, -150 - cheer);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(44, -150 - cheer);
    ctx.quadraticCurveTo(60, -160 - cheer, 80, -148 - cheer);
    ctx.lineTo(77, -122 - cheer);
    ctx.quadraticCurveTo(58, -132 - cheer, 42, -124 - cheer);
    ctx.fill();
    limb(LOOK.hoodie, 14, 20, -75, 36, -90 - cheer);
    oval(39, -94 - cheer, 7, 7, LOOK.skin);
  } else if (dizzy || hurt) {
    limb(LOOK.hoodie, 14, 20, -75, 38, -62);
    oval(41, -59, 7, 7, LOOK.skin);
  } else {
    limb(LOOK.hoodie, 14, 20, -75, 26 + swing * 9, -48);
    oval(27 + swing * 10, -42, 7, 7, LOOK.skin);
  }

  if (dizzy || hurt) {
    for (let i = 0; i < 4; i++) {
      const a = time * 5 + (i * Math.PI) / 2;
      const [x, y] = [2 + Math.cos(a) * 36, -146 + Math.sin(a) * 9];
      ctx.fillStyle = '#ffd93b';
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        const r = j % 2 ? 4 : 8;
        ctx.lineTo(x + Math.cos((j * Math.PI) / 5 - 1.57) * r, y + Math.sin((j * Math.PI) / 5 - 1.57) * r);
      }
      ctx.fill();
    }
  }
  ctx.restore();
}
