import { describe, expect, it } from 'vitest';
import { BOSS_HEALTH } from '../src/boss';
import { buildGrid, LEVELS, ROWS, starKeys, type LevelDef } from '../src/levels';
import { MAX_HEARTS, POWER_TIME, TILE, World, type Controls, type Player, type Power } from '../src/world';

const DT = 1 / 60;
const VIEW = 1000;
const idle = (): Controls => ({ left: false, right: false, jump: false });

/** Runs right, and jumps at walls and pits. Ignores enemies, like a small child would. */
function simpleRunner(w: World, p: Player): Controls {
  const col = Math.floor((p.x + 34) / TILE);
  const feet = Math.round(p.y / TILE);
  const solid = (c: number, r: number) => '#B?HPU='.includes(w.grid[r]?.[c] ?? ' ') && !!w.grid[r]?.[c]?.trim();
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

/** Only for finishing the map: enemies are left out, and hearts never run out. */
function calm(w: World): World {
  w.enemies.length = 0;
  return w;
}
const refill = (w: World) => w.players.forEach((p) => (p.hearts = MAX_HEARTS));

const WALKS = LEVELS.filter((l) => !l.boss);

describe.each(WALKS.map((level, i) => [i + 1, level] as const))('level %i', (_n, level) => {
  it.each(['dark', 'blonde'] as const)('can be finished alone by the %s girl', (girl) => {
    const w = calm(new World(level, [girl]));
    expect(play(w, 200, (p) => (refill(w), simpleRunner(w, p)))).toBeLessThan(200);
  });

  it('can be finished when only one of the two girls plays', () => {
    const w = calm(new World(level, ['dark', 'blonde']));
    const drive = (p: Player, i: number) => (refill(w), i === 0 ? simpleRunner(w, p) : idle());
    expect(play(w, 200, drive)).toBeLessThan(200);
    for (let t = 0; t < 3; t += DT) w.update(DT, [idle(), idle()], VIEW);
    expect(Math.abs(w.players[0].x - w.players[1].x)).toBeLessThan(250);
  });
});

describe('the adventure', () => {
  it('gets harder with every level', () => {
    const danger = WALKS.map((level) => {
      const grid = buildGrid(level);
      const baddies = grid.flat().filter((c) => 'sfb'.includes(c) && c !== ' ').length;
      const hedgehogs = grid.flat().filter((c) => c === 'e').length;
      const water = grid[grid.length - 1].filter((c) => c === ' ').length;
      return (baddies + hedgehogs * 1.5) * level.speed / level.mercy + water * 0.1;
    });
    for (let i = 1; i < danger.length; i++) expect(danger[i]).toBeGreaterThan(danger[i - 1]);
  });

  it('has the Moon fifth and the uncle last', () => {
    expect(LEVELS[4].theme).toBe('moon');
    expect(LEVELS.map((l) => Boolean(l.boss))).toEqual([false, false, false, false, false, false, true]);
  });
});

describe.each(LEVELS.map((level, i) => [i + 1, level] as const))('level %i', (_n, level) => {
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
        expect(p.hearts > 0).toBe(!p.out);
        expect(p.hearts).toBeLessThanOrEqual(MAX_HEARTS);
      }
    }
  });
});

describe('being kind to small children', () => {
  const flat = (middle: string) => ({
    name: '', theme: 'meadow' as const, speed: 1, mercy: 2.5,
    pieces: [[middle, '#'.repeat(middle.length), '#'.repeat(middle.length)]],
  });

  const push = (w: World, seconds: number, right = false) => {
    for (let t = 0; t < seconds; t += DT) w.update(DT, w.players.map(() => ({ ...idle(), right })), VIEW);
  };

  it('ends the game when a girl playing alone loses her last heart', () => {
    const w = new World(flat('        s        F  '), ['dark'], { hearts: { dark: 1 } });
    push(w, 8, true);
    expect(w.lost).toBe(true);
    expect(w.won).toBe(false);
    expect(w.events.filter((e) => e.kind === 'lose').length).toBe(1);
  });

  it('goes on while one girl is left, and a heart brings the other back', () => {
    const w = new World(flat('         s     h      F  '), ['dark', 'blonde'], { hearts: { blonde: 1 } });
    const [p, q] = w.players;
    p.safeTime = 99;
    push(w, 6); // the slime walks up to them
    expect([p.out, q.out, w.lost]).toEqual([false, true, false]);
    push(w, 3.5, true);
    expect(q.out).toBe(false);
    expect(q.hearts).toBe(2);
  });

  it('starts with the hearts from the level before', () => {
    const w = new World(LEVELS[1], ['dark', 'blonde'], { hearts: { dark: 3, blonde: 5 } });
    expect(w.players.map((p) => p.hearts)).toEqual([3, 5]);
  });

  it('takes no heart for falling into the water', () => {
    const ground = '#######      #######';
    const w = new World({ ...flat(' '), pieces: [['                 F  ', ground, ground]] }, ['blonde']);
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

  /** Puts a box above the first girl and lets her open it. */
  function withPower(power: Power, map = '       s          F  '): World {
    const all = Object.keys(POWER_TIME);
    const w = new World(flat(map), ['dark', 'blonde'], { random: () => all.indexOf(power) / all.length + 0.01 });
    w.grid[6][3] = 'P';
    w.players[0].x = 3.5 * TILE;
    for (let t = 0; t < 1.2; t += DT) w.update(DT, [{ ...idle(), jump: t < 0.1 }, idle()], VIEW);
    expect(w.players.map((p) => p.power)).toEqual([power, power]);
    return w;
  }

  it.each(['rainbow', 'giant'] as const)('%s pops baddies, hurts nobody and wears off', (power) => {
    const w = withPower(power);
    const [p] = w.players;
    const [e] = w.enemies;
    for (let t = 0; t < 4 && e.state !== 'squashed'; t += DT) {
      w.update(DT, [{ ...idle(), right: e.x > p.x, left: e.x < p.x }, idle()], VIEW);
    }
    expect(e.state).toBe('squashed');
    push(w, 9);
    expect(p.power).toBeNull();
    expect(p.hearts).toBe(MAX_HEARTS);
  });

  it('fire beats a baddie from a distance, even a hedgehog', () => {
    const w = withPower('fire', '        e         F  ');
    push(w, 2.5);
    expect(w.enemies[0].state).toBe('squashed');
    expect(w.players[0].hearts).toBe(MAX_HEARTS);
  });

  it('wings let her climb by pressing jump again and again', () => {
    const w = withPower('wings', '                  F  ');
    const p = w.players[0];
    p.x = 8 * TILE;
    for (let i = 0; i < 90; i++) w.update(DT, [{ ...idle(), jump: i % 20 < 5 }, idle()], VIEW);
    expect(10 * TILE - p.y).toBeGreaterThan(4 * TILE);
  });

  it('the shield takes one hit', () => {
    const w = withPower('shield', '                  F  ');
    const p = w.players[0];
    p.safeTime = 0;
    w.enemies.push({
      kind: 'hedgehog', state: 'alive', t: 0, dir: 1, x: p.x, y: p.y, homeX: p.x, homeY: p.y,
      vx: 0, vy: 0, w: 36, h: 32, grounded: true,
    });
    push(w, 0.1);
    expect(p.power).toBeNull();
    expect(p.hearts).toBe(MAX_HEARTS);
  });

  it('a hedgehog cannot be jumped on', () => {
    const w = new World(flat('        e        F  '), ['dark']);
    const [p, e] = [w.players[0], w.enemies[0]];
    push(w, 1.5);
    Object.assign(p, { x: e.x, y: e.y - 120, grounded: false });
    push(w, 0.6);
    expect(e.state).toBe('alive');
    expect(p.hearts).toBe(MAX_HEARTS - 1);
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

describe('the uncle', () => {
  const den = LEVELS[LEVELS.length - 1];

  const wait = (w: World, seconds: number) => play(w, seconds, () => idle());

  /** Runs at him, jumping over what comes, and then onto his head. */
  const attack = (w: World, p: Player): Controls => {
    const dx = w.boss!.x - p.x;
    const shoe = w.boss!.shoes.some((s) => Math.abs(s.x - p.x) < 110 && (p.x - s.x) * s.vx > 0 && s.y > p.y - 90);
    return { left: dx < -8, right: dx > 8, jump: (Math.abs(dx) < 150 || shoe) && (!p.jumpHeld || p.vy < 0) };
  };

  it.each([['dark'], ['blonde'], ['dark', 'blonde']] as const)('can be beaten by %s %s', (...girls) => {
    const w = new World(den, girls.filter(Boolean) as ('dark' | 'blonde')[]);
    const time = play(w, 150, (p) => (refill(w), attack(w, p)));
    expect(time).toBeLessThan(150);
    expect(w.boss!.health).toBe(0);
    expect(w.players.every((p) => !p.out)).toBe(true);
  });

  it('fights back', () => {
    const w = new World(den, ['dark']);
    for (let t = 0; t < 90 && !w.lost; t += DT) w.update(DT, [idle()], VIEW);
    expect(w.lost).toBe(true);
    expect(w.boss!.health).toBe(BOSS_HEALTH);
  });

  it('has no power boxes, and drops hearts as he loses', () => {
    const w = new World(den, ['dark']);
    expect(w.grid.flat()).not.toContain('P');
    play(w, 150, (p) => (refill(w), attack(w, p)));
    expect(w.pickups.filter((i) => i.kind === 'heart').length).toBe(BOSS_HEALTH - 1);
  });

  it('sends them flying to the other end when he gets up', () => {
    const w = new World(den, ['dark', 'blonde']);
    wait(w, 2);
    const boss = w.boss!;
    Object.assign(w.players[0], { x: boss.x, y: boss.y - 200, vy: 100, grounded: false });
    Object.assign(w.players[1], { x: boss.x - 150, safeTime: 9 });
    wait(w, 0.5);
    expect(boss.state).toBe('hit');
    expect(boss.health).toBe(BOSS_HEALTH - 1);
    wait(w, 3.2);
    // Each one lands well away from him.
    expect(w.players.every((p) => Math.abs(p.x - boss.x) > 350)).toBe(true);
    expect(boss.health).toBe(BOSS_HEALTH - 1);
  });

  it.each(['a flip-flop', 'touching him'])('throws her back after %s', (what) => {
    const w = new World(den, ['dark']);
    wait(w, 1.8);
    const [p, boss] = [w.players[0], w.boss!];
    p.x = boss.x - (what === 'touching him' ? 30 : 200);
    if (what === 'a flip-flop') boss.shoes.push({ x: p.x + 10, y: p.y - 20, vx: -200, vy: 0, spin: 0, low: true });
    const from = p.x;
    wait(w, 1);
    expect(p.hearts).toBe(MAX_HEARTS - 1);
    expect(p.x).toBeLessThan(from - 250);
  });

  it('gets angry and throws faster when he has little left', () => {
    const throws = (health: number) => {
      const w = new World(den, ['dark']);
      w.boss!.health = health;
      let count = 0;
      for (let t = 0; t < 12; t += DT) {
        refill(w);
        w.events = [];
        w.update(DT, [idle()], VIEW);
        count += w.events.filter((e) => e.kind === 'throw').length;
      }
      return count;
    };
    expect(throws(2)).toBeGreaterThan(throws(BOSS_HEALTH) * 2);
  });
});

describe('help when they get stuck', () => {
  const water = (level: LevelDef) => {
    const bottom = new World(level, ['dark']).grid[ROWS - 1];
    return bottom.flatMap((cell, col) => (cell !== '#' && bottom[col - 1] === '#' ? [col] : []));
  };
  /** Drops her into the water, and waits for the bubble to bring her back. */
  const fall = (w: World, col: number) => {
    const p = w.players[0];
    // From just before the water, as when she walks into it.
    Object.assign(p, { x: (col + 0.5) * TILE, y: 12 * TILE + 15, vy: 300, bubble: null, grounded: false });
    p.safeX = (col - 2) * TILE;
    w.update(DT, [idle()], VIEW);
    expect(p.bubble).not.toBeNull();
    play(w, 1.6, () => idle());
  };

  it.each(WALKS.map((l, i) => [i + 1, l] as const))('level %i: after three falls a mushroom takes her across any water', (_n, level) => {
    const starts = water(level);
    expect(starts.length).toBeGreaterThan(0);
    for (const start of starts) {
      const w = calm(new World(level, ['dark']));
      const p = w.players[0];
      for (let i = 0; i < 2; i++) fall(w, start);
      expect(w.helped).toEqual([]);
      fall(w, start);
      expect(w.helped).toEqual([start]);
      // Now she only has to walk.
      const m = w.mushrooms.find((q) => q.over === start)!;
      Object.assign(p, { x: m.x - 34, y: m.y, vx: 0, vy: 0, bubble: null, grounded: true });
      let splashed = false;
      for (let t = 0; t < 6 && !(p.x > m.x + 60 && p.grounded); t += DT) {
        w.events = [];
        w.update(DT, [{ ...idle(), right: !p.bubble }], VIEW);
        splashed ||= w.events.some((e) => e.kind === 'splash');
      }
      expect(splashed).toBe(false);
      expect(w.grid[ROWS - 1][Math.floor(p.x / TILE)]).toBe('#');
      expect(p.x).toBeGreaterThan(start * TILE);
    }
  });

  it('starts counting again when she gets across', () => {
    const level = WALKS[0];
    const [start] = water(level);
    const w = calm(new World(level, ['dark']));
    const p = w.players[0];
    for (let i = 0; i < 2; i++) fall(w, start);
    Object.assign(p, { x: (start + 7) * TILE, y: 10 * TILE, vy: 0, bubble: null });
    play(w, 0.3, () => idle());
    for (let i = 0; i < 2; i++) fall(w, start);
    expect(w.helped).toEqual([]);
  });

  it('keeps the mushrooms when the level starts again', () => {
    const [start] = water(WALKS[0]);
    expect(new World(WALKS[0], ['dark'], { helped: [start] }).helped).toEqual([start]);
  });

  it.each(LEVELS.map((l, i) => [i + 1, l] as const))('level %i: the power box at the beginning can be reached', (_n, level) => {
    expect(new World(level, ['dark']).grid[7].slice(0, 8)).not.toContain('P');
    const w = calm(new World(level, ['dark'], { powerBox: true }));
    const boxX = (w.grid[7].indexOf('P') + 0.5) * TILE;
    const seen = () => w.events.some((e) => e.kind === 'power');
    for (let t = 0; t < 6 && !seen(); t += DT) {
      const dx = boxX - w.players[0].x;
      w.update(DT, [{ left: dx < -6, right: dx > 6, jump: Math.abs(dx) < 14 && Math.floor(t * 4) % 2 === 0 }], VIEW);
    }
    expect(seen()).toBe(true);
  });
});

describe('all the stars', () => {
  it.each(WALKS.map((l, i) => [i + 1, l] as const))('level %i: every star can be reached', (_n, level) => {
    const make = () => calm(new World(level, ['blonde'])); // the shorter one
    const map = make();
    const solid = (c: number, r: number) => '#B?HPU='.includes(map.grid[r]?.[c] || 'x');
    const missed: string[] = [];
    const targets = [
      ...map.pickups.filter((i) => i.kind === 'star').map((i) => [Math.floor(i.x / TILE), Math.floor(i.y / TILE)]),
      ...map.grid.flatMap((cells, r) => cells.flatMap((cell, c) => (cell === '?' ? [[c, r]] : []))),
    ];
    for (const [col, row] of targets) {
      // From somewhere she can stand nearby, one run and one jump must be enough.
      const from = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6].map((d) => col + d);
      const reached = from.some((c) => Array.from({ length: ROWS }, (_, r) => r).some((r) => {
        if (c < 0 || !solid(c, r) || solid(c, r - 1) || solid(c, r - 2)) return false;
        return [-1, 0, 1].some((dir) => [0, 0.25, 9].some((delay) => {
          const w = make();
          const p = w.players[0];
          Object.assign(p, { x: (c + 0.5) * TILE, y: r * TILE });
          for (let t = 0; t < 2.5; t += DT) {
            w.events = [];
            w.update(DT, [{ left: dir < 0, right: dir > 0, jump: t >= delay }], VIEW);
            const got = w.pickups.some((i) => i.taken && Math.floor(i.x / TILE) === col && Math.floor(i.y / TILE) === row);
            if (got || (map.grid[row][col] === '?' && w.grid[row][col] === 'U')) return true;
          }
          return false;
        }));
      }));
      if (!reached) missed.push(`${col},${row}`);
    }
    expect(missed).toEqual([]);
  });

  it('does not give twice the ones they already had', () => {
    const level = WALKS[1];
    const keys = starKeys(level);
    const collected = new Set(keys.slice(0, 5));
    const w = calm(new World(level, ['dark'], { collected }));
    expect([w.stars, w.starGoal]).toEqual([5, keys.length]);
    play(w, 120, (p) => simpleRunner(w, p));
    expect(w.won).toBe(true);
    expect(collected.size).toBe(w.stars);
    expect(w.stars).toBeGreaterThan(5);
    expect(w.stars).toBeLessThanOrEqual(keys.length);
  });
});

describe('the grandmother', () => {
  const den = LEVELS[LEVELS.length - 1];

  it('stays at home unless she is asked', () => {
    expect(new World(den, ['dark']).granny).toBeNull();
    expect(new World(LEVELS[0], ['dark'], { granny: 5 }).granny).toBeNull();
  });

  it('talks first, while the uncle waits', () => {
    const w = new World(den, ['dark'], { granny: 5 });
    play(w, 4.5, () => idle());
    expect(w.granny!.talking).toBe(true);
    expect(w.boss!.state).toBe('arriving');
    expect(w.players[0].hearts).toBe(MAX_HEARTS);
  });

  it('sends the uncle flying and takes health from him, but never the last bit', () => {
    const w = new World(den, ['dark'], { granny: 3 });
    const boss = w.boss!;
    let flights = 0;
    let before = boss.state;
    for (let t = 0; t < 120; t += DT) {
      refill(w);
      w.update(DT, [idle()], VIEW);
      if (boss.state === 'flung' && before !== 'flung') flights++;
      before = boss.state;
    }
    expect(flights).toBeGreaterThan(BOSS_HEALTH);
    expect(boss.health).toBe(1);
    expect(w.won).toBe(false);
  });
});
