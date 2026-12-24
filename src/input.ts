import { ACTIONS, SEATS, type Action, type Gamepads } from './gamepads';
import type { Controls, GirlId } from './world';

const KEYS: Record<GirlId, Record<string, Action>> = {
  dark: { KeyA: 'left', KeyD: 'right', KeyW: 'jump' },
  blonde: { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump' },
};
/** When a girl plays alone, all of these work for her. */
const SOLO_KEYS: Record<string, Action> = { ...KEYS.dark, ...KEYS.blonde, Space: 'jump' };

const ICONS: Record<Action, string> = {
  left: '<path d="M15 5 L7 12 L15 19 Z"/>',
  right: '<path d="M9 5 L17 12 L9 19 Z"/>',
  jump: '<path d="M5 15 L12 7 L19 15 Z"/>',
};
const LABELS: Record<Action, string> = { left: 'Izquierda', right: 'Derecha', jump: 'Saltar' };

/** Keyboard, controllers and touch buttons, all turned into left/right/jump for each girl. */
export class Input {
  private girls: GirlId[] = [];
  private readonly keys = new Set<string>();
  private readonly touches = new Map<number, HTMLElement>();

  constructor(private readonly pad: HTMLElement, private readonly gamepads: Gamepads) {
    addEventListener('keydown', (e) => {
      if (this.girls.length === 0 || !(e.code in SOLO_KEYS)) return;
      e.preventDefault();
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());

    // One listener for the whole pad, so that a finger can slide from one button to the next.
    const track = (e: PointerEvent) => {
      if (e.type === 'pointermove' && !this.touches.has(e.pointerId)) return;
      e.preventDefault();
      const button = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-action]');
      this.setTouch(e.pointerId, button ?? this.touches.get(e.pointerId));
    };
    pad.addEventListener('pointerdown', track);
    addEventListener('pointermove', track, { passive: false });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      addEventListener(type, (e) => this.setTouch(e.pointerId, undefined));
    }
  }

  start(girls: GirlId[]): void {
    this.release();
    this.girls = girls;
    const button = (girl: GirlId, action: Action) =>
      `<button type="button" class="pad-button ${girl}" data-girl="${girl}" data-action="${action}"
        aria-label="${LABELS[action]}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[action]}</svg></button>`;
    const group = (...buttons: string[]) => `<div class="pad-group">${buttons.join('')}</div>`;
    this.pad.innerHTML =
      girls.length === 1
        ? group(button(girls[0], 'left'), button(girls[0], 'right')) + group(button(girls[0], 'jump'))
        : girls.map((g) => group(button(g, 'left'), button(g, 'right'), button(g, 'jump'))).join('');
  }

  stop(): void {
    this.release();
    this.girls = [];
    this.pad.innerHTML = '';
  }

  read(): Controls[] {
    return this.girls.map((girl) => {
      const result: Controls = { left: false, right: false, jump: false };
      const map = this.girls.length === 1 ? SOLO_KEYS : KEYS[girl];
      for (const code of this.keys) if (map[code]) result[map[code]] = true;
      for (const b of this.touches.values()) {
        if (b.dataset.girl === girl) result[b.dataset.action as Action] = true;
      }
      // Alone, she can use either controller.
      const players = this.girls.length === 1 ? [0, 1] : [SEATS.indexOf(girl)];
      for (const n of players) {
        const pad = this.gamepads.read(n);
        for (const action of ACTIONS) if (pad[action]) result[action] = true;
      }
      return result;
    });
  }

  private release(): void {
    this.keys.clear();
    this.touches.clear();
    this.paint();
  }

  private setTouch(id: number, button: HTMLElement | undefined): void {
    if (button) this.touches.set(id, button);
    else if (!this.touches.delete(id)) return;
    this.paint();
  }

  private paint(): void {
    const down = new Set(this.touches.values());
    for (const b of this.pad.querySelectorAll<HTMLElement>('[data-action]')) {
      b.classList.toggle('down', down.has(b));
    }
  }
}
