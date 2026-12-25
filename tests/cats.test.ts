import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { TILE, World, type Controls } from '../src/world';

const DT = 1 / 60;
const idle: Controls = { left: false, right: false, jump: false };

function step(w: World, seconds: number, input: Partial<Controls> = {}): void {
  for (let t = 0; t < seconds; t += DT) w.update(DT, w.players.map(() => ({ ...idle, ...input })), 1000);
}

describe('the cats', () => {
  it('belong to one girl each', () => {
    expect(new World(LEVELS[0], ['dark', 'blonde']).cats.map((c) => c.owner)).toEqual(['dark', 'blonde']);
    expect(new World(LEVELS[0], ['blonde']).cats.map((c) => c.owner)).toEqual(['blonde']);
  });

  it('walk with her, stop beside her, and ignore a hop on the spot', () => {
    const w = new World(LEVELS[0], ['dark']);
    const [p, cat] = [w.players[0], w.cats[0]];
    step(w, 1.2, { right: true });
    expect(cat.moving).toBe(true);
    step(w, 1);
    const spot = cat.x;
    expect(cat.moving).toBe(false);
    expect(Math.abs(p.x - spot)).toBeGreaterThan(30);
    expect(Math.abs(p.x - spot)).toBeLessThan(60);
    step(w, 0.1, { jump: true });
    step(w, 1.5);
    expect(cat.x).toBe(spot);
    expect(cat.y).toBe(p.y);
  });

  it.each(LEVELS.filter((l) => !l.boss).map((l, i) => [i + 1, l] as const))('stay close for all of level %i, bubbles included', (_n, level) => {
    const w = new World(level, ['dark', 'blonde']);
    let farthest = 0;
    let resting = 0;
    for (let i = 0; i < 60 * 150 && !w.won; i++) {
      // Run in bursts with a pause between them, and jump often: plenty of splashes and landings.
      const go = i % 200 < 150;
      for (const p of w.players) p.hearts = 7;
      w.update(DT, w.players.map((_, n) => ({ left: false, right: go, jump: (i + n * 23) % 70 < 5 })), 1000);
      w.cats.forEach((cat, n) => {
        const p = w.players[n];
        farthest = Math.max(farthest, Math.hypot(p.x - cat.x, p.y - cat.y));
        if (cat.rest < 0.4) return;
        resting++;
        // A resting cat always has something under its paws.
        const below = [-14, 0, 14].map((dx) => w.grid[Math.round(cat.y / TILE)]?.[Math.floor((cat.x + dx) / TILE)]);
        expect(below.some((c) => c !== undefined && c !== ' ')).toBe(true);
      });
    }
    expect(resting).toBeGreaterThan(0);
    expect(farthest).toBeLessThan(400);
  });
});
