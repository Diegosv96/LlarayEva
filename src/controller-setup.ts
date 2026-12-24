import { ACTIONS, detectBinding, type Action, type Bindings, type Gamepads, type PadState } from './gamepads';

const ASK: Record<Action, string> = {
  left: 'Pulsa IZQUIERDA', right: 'Pulsa DERECHA', jump: 'Pulsa el botón de SALTAR',
};

interface Lesson {
  player: number;
  id: string;
  /** How the controller looks untouched. Null until every button has been let go. */
  rest: PadState | null;
  found: Partial<Bindings>;
  /** Waiting for the last control to be let go. */
  release: boolean;
  /** Seconds since the last answer. */
  waited: number;
}

const GIVE_UP = 15; // seconds without an answer

const copy = (p: PadState): PadState => ({
  index: p.index, id: p.id, mapping: p.mapping, axes: [...p.axes],
  buttons: p.buttons.map((b) => ({ pressed: b.pressed })),
});

/** The window that shows each girl's controller and learns the buttons of unusual ones. */
export class ControllerSetup {
  private lesson: Lesson | null = null;
  private readonly rows: HTMLElement[];
  private readonly message: HTMLElement;

  constructor(private readonly dialog: HTMLDialogElement, private readonly pads: Gamepads) {
    this.rows = [...dialog.querySelectorAll<HTMLElement>('[data-player]')];
    this.message = dialog.querySelector<HTMLElement>('.setup-message')!;
    this.rows.forEach((row, player) => {
      row.querySelector('.teach')!.addEventListener('click', () => this.start(player));
      row.querySelector('.reset')!.addEventListener('click', () => {
        const pad = this.pads.pad(player);
        if (pad) this.pads.learn(pad.id, null);
        this.lesson = null;
      });
    });
    dialog.querySelector('.swap')!.addEventListener('click', () => {
      this.lesson = null;
      this.pads.swap();
    });
    dialog.querySelector('.close')!.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => (this.lesson = null));
  }

  open(): void {
    this.dialog.showModal();
  }

  private start(player: number): void {
    const pad = this.pads.pad(player);
    if (pad) this.lesson = { player, id: pad.id, rest: null, found: {}, release: false, waited: 0 };
  }

  /** While it is learning, presses are answers and must not move around the window. */
  get learning(): boolean {
    return this.lesson !== null;
  }

  /** Call every frame, after the controllers have been polled. */
  update(dt: number): void {
    if (!this.dialog.open) return;
    this.teach(dt);
    this.rows.forEach((row, player) => {
      const pad = this.pads.pad(player);
      row.classList.toggle('joined', pad !== null);
      row.classList.toggle('teaching', this.lesson?.player === player);
      row.querySelector('.pad-name')!.textContent = pad ? pad.id : 'Pulsa un botón del mando';
      const now = this.pads.read(player);
      for (const action of ACTIONS) {
        row.querySelector(`[data-light="${action}"]`)!.classList.toggle('on', now[action] && !this.lesson);
      }
      for (const b of row.querySelectorAll<HTMLButtonElement>('button')) b.disabled = pad === null;
    });
    const next = this.lesson && ACTIONS.find((a) => !this.lesson!.found[a]);
    this.message.textContent = !this.lesson
      ? 'Prueba los botones: las flechas se encienden. Si no coinciden, pulsa «Enseñar botones».'
      : this.lesson.release || !this.lesson.rest ? 'Suelta el botón…' : ASK[next ?? 'jump'];
    this.message.classList.toggle('asking', this.lesson !== null);
  }

  private teach(dt: number): void {
    const lesson = this.lesson;
    if (!lesson) return;
    const pad = this.pads.pad(lesson.player);
    lesson.waited += dt;
    if (!pad || pad.id !== lesson.id || lesson.waited > GIVE_UP) {
      this.lesson = null; // unplugged, or nobody is answering
      return;
    }
    if (!lesson.rest) {
      if (!pad.buttons.some((b) => b.pressed)) lesson.rest = copy(pad);
      return;
    }
    const moved = detectBinding(lesson.rest, pad);
    if (lesson.release) {
      if (moved) return;
      lesson.release = false;
      const { left, right, jump } = lesson.found;
      if (left && right && jump) {
        this.pads.learn(lesson.id, { left, right, jump });
        this.lesson = null;
      }
      return;
    }
    const action = ACTIONS.find((a) => !lesson.found[a]);
    if (!moved || !action) return;
    const used = Object.values(lesson.found).some((b) => JSON.stringify(b) === JSON.stringify(moved));
    if (used) return; // the same control twice can't be right
    lesson.found[action] = moved;
    lesson.release = true;
    lesson.waited = 0;
  }
}
