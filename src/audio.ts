import type { EventKind } from './world';

type Note = [frequency: number, start: number, length: number];

const EFFECTS: Partial<Record<EventKind, { wave: OscillatorType; notes: Note[]; slide?: number }>> = {
  jump: { wave: 'triangle', notes: [[330, 0, 0.16]], slide: 1.8 },
  star: { wave: 'sine', notes: [[988, 0, 0.08], [1319, 0.07, 0.18]] },
  heart: { wave: 'sine', notes: [[523, 0, 0.1], [659, 0.09, 0.1], [784, 0.18, 0.22]] },
  stomp: { wave: 'square', notes: [[300, 0, 0.14]], slide: 0.45 },
  hurt: { wave: 'triangle', notes: [[260, 0, 0.25]], slide: 0.6 },
  bump: { wave: 'triangle', notes: [[150, 0, 0.09]] },
  splash: { wave: 'sine', notes: [[500, 0, 0.3]], slide: 0.3 },
  pop: { wave: 'sine', notes: [[500, 0, 0.09]], slide: 2.2 },
  boing: { wave: 'sine', notes: [[180, 0, 0.35]], slide: 4 },
  power: { wave: 'triangle', notes: [[659, 0, 0.1], [784, 0.09, 0.1], [988, 0.18, 0.1], [1319, 0.27, 0.35]] },
  fire: { wave: 'triangle', notes: [[520, 0, 0.12]], slide: 0.4 },
  flap: { wave: 'sine', notes: [[280, 0, 0.13]], slide: 1.7 },
  shieldBreak: { wave: 'sine', notes: [[900, 0, 0.1], [600, 0.08, 0.2]], slide: 0.7 },
  lose: { wave: 'triangle', notes: [[523, 0, 0.2], [494, 0.2, 0.2], [440, 0.4, 0.2], [349, 0.6, 0.5]] },
  thud: { wave: 'triangle', notes: [[95, 0, 0.35]], slide: 0.4 },
  throw: { wave: 'sine', notes: [[420, 0, 0.2]], slide: 1.9 },
  shout: { wave: 'square', notes: [[170, 0, 0.35], [120, 0.05, 0.4]], slide: 0.5 },
  rage: { wave: 'square', notes: [[110, 0, 0.18], [147, 0.18, 0.18], [196, 0.36, 0.5]], slide: 1.2 },
  bossHit: { wave: 'square', notes: [[220, 0, 0.12], [150, 0.1, 0.22]], slide: 0.6 },
  beaten: { wave: 'triangle', notes: [[700, 0, 0.7]], slide: 0.15 },
  win: {
    wave: 'triangle',
    notes: [[523, 0, 0.15], [659, 0.15, 0.15], [784, 0.3, 0.15], [1047, 0.45, 0.3], [784, 0.75, 0.15], [1047, 0.9, 0.5]],
  },
};

/** An original little tune, as semitones above middle C. null is a rest. One step is an eighth note. */
const TUNE = [
  7, null, 4, 7, 9, null, 7, null, 5, null, 4, 5, 7, null, null, null,
  9, null, 5, 9, 12, null, 9, null, 7, 5, 4, 2, 0, null, null, null,
  4, null, 0, 4, 5, null, 9, null, 7, null, 12, 11, 9, null, 7, null,
  5, 9, 7, 5, 4, null, 7, null, 2, 4, 5, 2, 0, null, null, null,
];
const BASS = [0, 0, 5, 7, 5, 9, 7, 0, 0, 5, 9, 7, 5, 0, 7, 0];
const STEP = 0.19;
const pitch = (semitones: number) => 261.63 * 2 ** (semitones / 12);

export class Sound {
  muted: boolean;
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private step = 0;
  private nextTime = 0;

  constructor() {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem('muted');
    } catch {
      // Storage can be blocked. The game works without it.
    }
    this.muted = saved === '1';
  }

  /** Browsers only allow sound after a tap or a key, so call this from one. */
  unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.muted ? 0 : 1;
      this.out.connect(this.ctx.destination);
    }
    void this.ctx.resume();
  }

  toggle(): void {
    this.muted = !this.muted;
    if (this.out) this.out.gain.value = this.muted ? 0 : 1;
    try {
      localStorage.setItem('muted', this.muted ? '1' : '0');
    } catch {
      // See above.
    }
  }

  play(kind: EventKind): void {
    const effect = EFFECTS[kind];
    if (!effect || !this.ctx) return;
    for (const [frequency, start, length] of effect.notes) {
      this.note(effect.wave, frequency, this.ctx.currentTime + start, length, 0.13, effect.slide);
    }
  }

  /** Call every frame while playing. The music stops by itself when the calls stop. */
  music(boss = false): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.nextTime < now) this.nextTime = now + 0.05;
    while (this.nextTime < now + 0.15) {
      const i = this.step % TUNE.length;
      const melody = TUNE[i];
      const key = boss ? -5 : 0; // the same tune, lower and faster
      if (melody !== null) this.note('triangle', pitch(melody + key), this.nextTime, 0.17, 0.045);
      if (i % 4 === 0) this.note('sine', pitch(BASS[i / 4] - 12 + key), this.nextTime, 0.4, 0.07);
      this.step++;
      this.nextTime += boss ? STEP * 0.72 : STEP;
    }
  }

  private note(wave: OscillatorType, frequency: number, at: number, length: number, volume: number, slide = 1): void {
    if (!this.ctx || !this.out) return;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, at);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * slide, at + length);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    oscillator.connect(gain).connect(this.out);
    oscillator.start(at);
    oscillator.stop(at + length);
  }
}
