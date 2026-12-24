import type { Controls } from './world';

/** The part of the browser's Gamepad object that the game uses. */
export interface PadState {
  index: number;
  id: string;
  mapping: string;
  axes: readonly number[];
  buttons: readonly { pressed: boolean }[];
}

export type Action = keyof Controls;
export const ACTIONS: Action[] = ['left', 'right', 'jump'];

/**
 * One learned control. A "hat" is a D-pad that arrives as a single axis,
 * with a different value for each of its eight directions.
 */
export type Binding =
  | { type: 'button'; index: number }
  | { type: 'stick'; index: number; sign: 1 | -1 }
  | { type: 'hat'; index: number; value: number };

export type Bindings = Record<Action, Binding>;

const HAT_AXIS = 9; // where browsers put the hat of controllers they don't recognise
const HAT_REACH = 0.3; // also accept the diagonal on each side
const STICK_ON = 0.5;

function isOn(pad: PadState, b: Binding): boolean {
  if (b.type === 'button') return pad.buttons[b.index]?.pressed ?? false;
  const value = pad.axes[b.index] ?? 0;
  if (b.type === 'stick') return value * b.sign > STICK_ON;
  return Math.abs(value - b.value) < HAT_REACH;
}

/** Turns a controller into left/right/jump, using learned buttons if there are any. */
export function readPad(pad: PadState, learned?: Bindings): Controls {
  if (learned) {
    return {
      left: isOn(pad, learned.left), right: isOn(pad, learned.right), jump: isOn(pad, learned.jump),
    };
  }
  const x = pad.axes[0] ?? 0;
  const pressed = (i: number) => pad.buttons[i]?.pressed ?? false;
  if (pad.mapping === 'standard') {
    return {
      left: x < -STICK_ON || pressed(14),
      right: x > STICK_ON || pressed(15),
      jump: [0, 1, 2, 3, 4, 5, 6, 7].some(pressed), // small hands: nearly any button jumps
    };
  }
  return {
    left: x < -STICK_ON || isOn(pad, { type: 'hat', index: HAT_AXIS, value: 0.714 }),
    right: x > STICK_ON || isOn(pad, { type: 'hat', index: HAT_AXIS, value: -0.429 }),
    jump: pad.buttons.some((b) => b.pressed),
  };
}

/** Finds which control moved since `rest`, or null while nothing has. */
export function detectBinding(rest: PadState, now: PadState): Binding | null {
  const button = now.buttons.findIndex((b, i) => b.pressed && !rest.buttons[i]?.pressed);
  if (button >= 0) return { type: 'button', index: button };
  for (let index = 0; index < now.axes.length; index++) {
    const value = now.axes[index];
    const before = rest.axes[index] ?? 0;
    const resting = Math.abs(value) > 1.01; // a hat at rest reports a value outside -1..1
    if (resting || Math.abs(value - before) < 0.4) continue;
    if (index === HAT_AXIS || Math.abs(before) > 1.01) return { type: 'hat', index, value };
    if (Math.abs(value) > STICK_ON) return { type: 'stick', index, sign: value > 0 ? 1 : -1 };
  }
  return null;
}

const STORAGE_KEY = 'controllers';

/** Knows which controller belongs to which player, and the learned buttons of each model. */
export class Gamepads {
  /** Controller index of player 1 and player 2. */
  private slots: (number | null)[] = [null, null];
  private learned: Record<string, Bindings> = {};
  private pads: PadState[] = [];

  constructor(private readonly source: () => readonly (PadState | null)[]) {
    try {
      this.learned = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    } catch {
      // No storage, or something unreadable in it. The defaults still work.
    }
  }

  /** Call every frame. A controller joins when one of its buttons is pressed. */
  poll(): void {
    this.pads = this.source().filter((p): p is PadState => p !== null);
    this.slots = this.slots.map((s) => (this.pads.some((p) => p.index === s) ? s : null));
    for (const p of this.pads) {
      if (this.slots.includes(p.index) || !p.buttons.some((b) => b.pressed)) continue;
      const free = this.slots.indexOf(null);
      if (free >= 0) this.slots[free] = p.index;
    }
  }

  pad(player: number): PadState | null {
    return this.pads.find((p) => p.index === this.slots[player]) ?? null;
  }

  get count(): number {
    return this.slots.filter((s) => s !== null).length;
  }

  read(player: number): Controls {
    const pad = this.pad(player);
    return pad ? readPad(pad, this.learned[pad.id]) : { left: false, right: false, jump: false };
  }

  swap(): void {
    this.slots.reverse();
  }

  learn(id: string, bindings: Bindings | null): void {
    if (bindings) this.learned[id] = bindings;
    else delete this.learned[id];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.learned));
    } catch {
      // It will be forgotten when the page closes.
    }
  }
}

/** The browser may lack controller support, or block it. */
export function browserPads(): readonly (PadState | null)[] {
  try {
    return navigator.getGamepads?.() ?? [];
  } catch {
    return [];
  }
}
