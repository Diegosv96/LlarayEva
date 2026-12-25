import { LEVELS, starKeys } from './levels';

const STORAGE_KEY = 'progress';

interface Saved {
  /** Levels passed, by name, so that changing their order later does no harm. */
  passed: string[];
  /** Places of the stars they have, by level name. */
  stars: Record<string, string[]>;
}

/** Levels passed and stars collected, kept in this browser between visits. */
export class Progress {
  private readonly passed = new Set<string>();
  private readonly stars = new Map<string, Set<string>>();

  /** Without a store, nothing is kept: the admin plays like this, to leave the girls' game alone. */
  constructor(private readonly store: Pick<Storage, 'getItem' | 'setItem'> | null) {
    let saved: Partial<Saved> = {};
    try {
      saved = JSON.parse(store?.getItem(STORAGE_KEY) ?? '{}') ?? {};
    } catch {
      // A private window, or something unreadable: start from nothing.
    }
    const passed = Array.isArray(saved.passed) ? saved.passed : [];
    for (const level of LEVELS) {
      if (passed.includes(level.name)) this.passed.add(level.name);
      // Only stars that are still on the map.
      const had = saved.stars?.[level.name];
      const real = new Set(starKeys(level));
      this.stars.set(level.name, new Set(Array.isArray(had) ? had.filter((key) => real.has(key)) : []));
    }
  }

  save(): void {
    const saved: Saved = {
      passed: [...this.passed],
      stars: Object.fromEntries([...this.stars].map(([name, keys]) => [name, [...keys]])),
    };
    try {
      this.store?.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // It still works until the page is closed.
    }
  }

  clear(): void {
    this.passed.clear();
    for (const keys of this.stars.values()) keys.clear();
    this.save();
  }

  /** The stars of a level. The game adds to this set as they are collected. */
  starsIn(index: number): Set<string> {
    return this.stars.get(LEVELS[index].name)!;
  }

  pass(index: number): void {
    this.passed.add(LEVELS[index].name);
    this.save();
  }

  isPassed(index: number): boolean {
    return this.passed.has(LEVELS[index].name);
  }

  /** The furthest level they can play: the one after the last that they have passed in a row. */
  get furthest(): number {
    const next = LEVELS.findIndex((_, i) => !this.isPassed(i));
    return next < 0 ? LEVELS.length - 1 : next;
  }

  get total(): number {
    return [...this.stars.values()].reduce((sum, keys) => sum + keys.size, 0);
  }

  get complete(): boolean {
    return this.total === ALL_STARS;
  }
}

export const ALL_STARS = LEVELS.reduce((sum, level) => sum + starKeys(level).length, 0);
