import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { MAX_HEARTS, TILE, World, type Controls, type Player } from '../src/world';

const DT = 1 / 60;
const VIEW = 1000;
const idle = (): Controls => ({ left: false, right: false, jump: false });

/** Runs right, and jumps at walls and pits. Ignores enemies, like a small child would. */
function simpleRunner(w: World, p: Player): Controls {
  const col = Math.floor((p.x + 34) / TILE);
  const feet = Math.round(p.y / TILE);
  const solid = (c: number, r: number) => '#B?HU='.includes(w.grid[r]?.[c] ?? ' ') && !!w.grid[r]?.[c]?.trim();
  const wall = solid(col, feet - 1);
  const pit = ![feet, feet + 1, feet + 2, feet + 3].some((r) => solid(col, r));
  return { left: false, right: true, jump: p.grounded && !p.jumpHeld && (wall || pit) };
}

function play(w: World, seconds: number, drive: (p: Player, i: number) => Controls): number {
  for (let t = 0; t < seconds; t += DT) {
    w.update(DT, w.players.map(drive), VIEW);
    if (w.won) return t;
  }
  return Infinity;
}

describe.each(LEVELS.map((level, i) => [i + 1, level] as const))('level %i', (_n, level) => {
  it.each(['dark', 'blonde'] as const)('can be finished alone by the %s girl', (girl) => {
    const w = new World(level, [girl]);
    expect(play(w, 180, (p) => simpleRunner(w, p))).toBeLessThan(180);
  });

  it('can be finished when only one of the two girls plays', () => {
    const w = new World(level, ['dark', 'blonde']);
    expect(play(w, 180, (p, i) => (i === 0 ? simpleRunner(w, p) : idle()))).toBeLessThan(180);
    for (let t = 0; t < 3; t += DT) w.update(DT, [idle(), idle()], VIEW);
    expect(Math.abs(w.players[0].x - w.players[1].x)).toBeLessThan(250);
  });

  it('survives random button mashing', () => {
    const w = new World(level, ['dark', 'blonde']);
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const held = [idle(), idle()];
    for (let i = 0; i < 60 * 180; i++) {
      for (const c of held) {
        if (random() < 0.05) c.right = random() < 0.65;
        if (random() < 0.05) c.left = random() < 0.35;
        if (random() < 0.1) c.jump = random() < 0.5;
      }
      w.update(DT, held, VIEW);
      for (const p of w.players) {
        expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
        expect(p.hearts).toBeGreaterThanOrEqual(p.bubble ? 0 : 1);
        expect(p.hearts).toBeLessThanOrEqual(MAX_HEARTS);
      }
    }
  });
});

describe('being kind to small children', () => {
  const flat = (middle: string) => ({
    theme: 'meadow' as const,
    pieces: [[middle, '#'.repeat(middle.length), '#'.repeat(middle.length)]],
  });

  it('gives the hearts back after losing them all, without ending the game', () => {
    const w = new World(flat('        s        F  '), ['dark']);
    const p = w.players[0];
    p.hearts = 1;
    let bubbled = false;
    for (let t = 0; t < 8 && !bubbled; t += DT) {
      w.update(DT, [{ ...idle(), right: p.x < 350 }], VIEW);
      bubbled = p.bubble !== null;
    }
    expect(bubbled).toBe(true);
    expect(p.hearts).toBe(0);
    expect(p.hurtTime).toBeGreaterThan(0);
    for (let t = 0; t < 3.1; t += DT) w.update(DT, [idle()], VIEW);
    expect(p.bubble).toBeNull();
    expect(p.hearts).toBe(MAX_HEARTS);
  });

  it('takes no heart for falling into the water', () => {
    const ground = '#######      #######';
    const w = new World({ theme: 'meadow', pieces: [['                 F  ', ground, ground]] }, ['blonde']);
    const p = w.players[0];
    for (let t = 0; t < 6 && !p.bubble; t += DT) w.update(DT, [{ ...idle(), right: true }], VIEW);
    expect(p.bubble).not.toBeNull();
    for (let t = 0; t < 2; t += DT) w.update(DT, [idle()], VIEW);
    expect(p.hearts).toBe(MAX_HEARTS);
    expect(p.grounded).toBe(true);
    expect(p.x).toBeLessThan(7 * TILE);
  });

  it('lets a second girl join next to the first', () => {
    const w = new World(LEVELS[0], ['blonde']);
    play(w, 6, (p) => simpleRunner(w, p));
    w.join('dark');
    expect(w.players.map((p) => p.id)).toEqual(['blonde', 'dark']);
    expect(w.cats.map((c) => c.owner)).toEqual(['blonde', 'dark']);
    for (let t = 0; t < 1; t += DT) w.update(DT, [idle(), idle()], VIEW);
    expect(w.players[1].bubble).toBeNull();
    expect(w.players[1].grounded).toBe(true);
    expect(Math.abs(w.players[0].x - w.players[1].x)).toBeLessThan(300);
  });

  it.each([
    [0, 'rainbow'], [0.4, 'giant'],
  ] as const)('protects both girls after a present (%d: %s)', (random, power) => {
    const w = new World(flat('       s          F  '), ['dark', 'blonde'], () => random);
    // Built by hand, because these small maps have no sky to put a block in.
    w.grid[6][3] = 'G';
    const [p, q] = w.players;
    p.x = 3.5 * TILE;
    for (let t = 0; t < 1.2; t += DT) w.update(DT, [{ ...idle(), jump: t < 0.1 }, idle()], VIEW);
    expect([p.power, q.power]).toEqual([power, power]);
    const [e] = w.enemies;
    for (let t = 0; t < 4 && e.state !== 'squashed'; t += DT) {
      w.update(DT, [{ ...idle(), right: e.x > p.x, left: e.x < p.x }, idle()], VIEW);
    }
    expect(e.state).toBe('squashed');
    expect(p.hearts + q.hearts).toBe(2 * MAX_HEARTS);
    for (let t = 0; t < 9; t += DT) w.update(DT, [idle(), idle()], VIEW);
    expect(p.power).toBeNull();
  });

  it('rains stars that all come down within reach', () => {
    const w = new World(flat('                  F  '), ['dark'], () => 0.99);
    w.grid[6][3] = 'G';
    w.players[0].x = 3.5 * TILE;
    for (let t = 0; t < 5; t += DT) w.update(DT, [{ ...idle(), jump: t < 0.1 }], VIEW);
    expect(w.pickups.length).toBe(14);
    for (const s of w.pickups) {
      expect(s.falling === false || s.taken).toBe(true);
      if (!s.taken) expect(s.y).toBeGreaterThan(5 * TILE);
    }
  });

  it('bounces her off a mushroom, much higher than a jump', () => {
    const w = new World(flat('      T           F  '), ['dark']);
    const p = w.players[0];
    let top = p.y;
    for (let t = 0; t < 2.5; t += DT) {
      w.update(DT, [{ ...idle(), right: p.x < 6.5 * TILE }], VIEW);
      top = Math.min(top, p.y);
    }
    expect(10 * TILE - top).toBeGreaterThan(6 * TILE);
  });

  it('squashes an enemy when landing on it', () => {
    const w = new World(flat('        s        F  '), ['dark']);
    const [p, e] = [w.players[0], w.enemies[0]];
    for (let t = 0; t < 1; t += DT) w.update(DT, [idle()], VIEW);
    Object.assign(p, { x: e.x, y: e.y - 150, grounded: false });
    for (let t = 0; t < 1; t += DT) w.update(DT, [idle()], VIEW);
    expect(e.state).toBe('squashed');
    expect(p.hearts).toBe(MAX_HEARTS);
  });
});
