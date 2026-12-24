import type { Gamepads, MenuButtons } from './gamepads';

const NONE: MenuButtons = { left: false, right: false, up: false, down: false, ok: false, start: false };
const HOLD_TO_LEAVE = 1.5; // seconds, so that a small child doesn't quit by accident

/** Rows of things that can be chosen, from top to bottom, and where to begin. */
export interface Screen {
  rows: HTMLElement[][];
  first: HTMLElement | null;
}

/** Moves a highlight around the menus with either controller, and presses what is highlighted. */
export class MenuNav {
  private readonly before: { pad: number | null; buttons: MenuButtons }[] = [0, 1].map(() => ({
    pad: null, buttons: NONE,
  }));
  private current: HTMLElement | null = null;
  private held = 0;

  constructor(
    private readonly pads: Gamepads,
    /** The screen being shown, or null while the girls are playing. */
    private readonly screen: () => Screen | null,
    private readonly leave: () => void,
  ) {}

  /** Call every frame, after the controllers have been polled. */
  update(dt: number): void {
    const pressed = { ...NONE };
    let start = false;
    this.before.forEach((last, player) => {
      const pad = this.pads.pad(player)?.index ?? null;
      const now = this.pads.readMenu(player);
      // The press that makes a controller join must not also choose something.
      if (pad === last.pad) {
        for (const key of Object.keys(NONE) as (keyof MenuButtons)[]) {
          if (now[key] && !last.buttons[key]) pressed[key] = true;
        }
      }
      start ||= now.start;
      this.before[player] = { pad, buttons: now };
    });

    const screen = this.screen();
    if (!screen) {
      this.highlight(null);
      this.held = start ? this.held + dt : 0;
      if (this.held > HOLD_TO_LEAVE) {
        this.held = 0;
        this.leave();
      }
      return;
    }
    this.held = 0;
    const rows = screen.rows.map((row) => row.filter(usable)).filter((row) => row.length > 0);
    if (this.pads.count === 0 || rows.length === 0) {
      this.highlight(null);
      return;
    }
    if (!this.current || !rows.flat().includes(this.current)) {
      this.highlight(screen.first && usable(screen.first) ? screen.first : rows[0][0]);
    }
    if (pressed.ok) this.current?.click();
    else if (pressed.left) this.sideways(rows, -1);
    else if (pressed.right) this.sideways(rows, 1);
    else if (pressed.up) this.vertical(rows, -1);
    else if (pressed.down) this.vertical(rows, 1);
  }

  /** Continues on the next row at the end of one, so left and right alone reach everything. */
  private sideways(rows: HTMLElement[][], step: 1 | -1): void {
    const all = rows.flat();
    this.highlight(all[(all.indexOf(this.current!) + step + all.length) % all.length]);
  }

  private vertical(rows: HTMLElement[][], step: 1 | -1): void {
    const next = rows[rows.findIndex((row) => row.includes(this.current!)) + step];
    if (!next) return;
    const from = middle(this.current!);
    this.highlight(next.reduce((a, b) => (Math.abs(middle(b) - from) < Math.abs(middle(a) - from) ? b : a)));
  }

  private highlight(target: HTMLElement | null): void {
    if (target === this.current) return;
    this.current?.classList.remove('pad-focus');
    target?.classList.add('pad-focus');
    // Keep the keyboard's own focus in the same place.
    if (target) target.focus({ preventScroll: true });
    this.current = target;
  }
}

const middle = (e: HTMLElement) => {
  const box = e.getBoundingClientRect();
  return box.left + box.width / 2;
};
const usable = (e: HTMLElement) => e.getClientRects().length > 0 && !(e as HTMLButtonElement).disabled;
