import { beforeEach, describe, expect, it } from 'vitest';
import { LEVELS, starKeys } from '../src/levels';
import { ALL_STARS, Progress } from '../src/progress';

let data: Record<string, string>;
const store = {
  getItem: (key: string) => data[key] ?? null,
  setItem: (key: string, value: string) => { data[key] = value; },
};
beforeEach(() => { data = {}; });

describe('progress', () => {
  it('starts with the first level only', () => {
    const p = new Progress(store);
    expect([p.furthest, p.total, p.complete]).toEqual([0, 0, false]);
  });

  it('remembers levels and stars', () => {
    const p = new Progress(store);
    const [first, second] = starKeys(LEVELS[0]);
    p.starsIn(0).add(first).add(second);
    p.pass(0);
    const again = new Progress(store);
    expect([again.furthest, again.total]).toEqual([1, 2]);
    expect(again.starsIn(0).has(first)).toBe(true);
  });

  it('is complete with every star, whatever the order', () => {
    const p = new Progress(store);
    for (const i of [3, 0, 5, 1, 4, 2]) for (const key of starKeys(LEVELS[i])) p.starsIn(i).add(key);
    p.save();
    expect(new Progress(store).total).toBe(ALL_STARS);
    expect(new Progress(store).complete).toBe(true);
  });

  it('ignores stars that are no longer on the map, and rubbish', () => {
    data.progress = JSON.stringify({ passed: ['?'], stars: { [LEVELS[0].name]: ['999,999'] } });
    expect(new Progress(store).total).toBe(0);
    for (const bad of ['{', 'null', '[]', '{"passed":3,"stars":{"La pradera":7}}']) {
      data.progress = bad;
      expect(new Progress(store).furthest).toBe(0);
    }
  });

  it('forgets everything when asked, and keeps nothing without a store', () => {
    const p = new Progress(store);
    p.pass(0);
    p.clear();
    expect(new Progress(store).furthest).toBe(0);
    new Progress(null).pass(0);
    expect(new Progress(store).furthest).toBe(0);
  });
});
