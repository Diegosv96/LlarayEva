import { describe, expect, it } from 'vitest';
import { detectBinding, Gamepads, readMenuPad, readPad, type Bindings, type PadState } from '../src/gamepads';

const HAT = { rest: 1.286, left: 0.714, right: -0.429, upLeft: 1, upRight: -0.714, up: -1, down: 0.143 };

function pad(options: { index?: number; mapping?: string; down?: number[]; axes?: number[] } = {}): PadState {
  const { index = 0, mapping = '', down = [], axes = [0, 0] } = options;
  return {
    index, mapping, id: 'clone', axes,
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i) })),
  };
}
const hat = (value: number, down: number[] = []) => pad({ down, axes: [0, 0, 0, 0, 0, 0, 0, 0, 0, value] });

describe('reading a controller', () => {
  it('uses the D-pad, stick and face buttons of a recognised one', () => {
    expect(readPad(pad({ mapping: 'standard', down: [14] }))).toEqual({ left: true, right: false, jump: false });
    expect(readPad(pad({ mapping: 'standard', axes: [0.9, 0] }))).toEqual({ left: false, right: true, jump: false });
    expect(readPad(pad({ mapping: 'standard', down: [15, 2] }))).toEqual({ left: false, right: true, jump: true });
  });

  it('understands a D-pad that arrives as a hat, diagonals included', () => {
    for (const v of [HAT.left, HAT.upLeft]) expect(readPad(hat(v))).toMatchObject({ left: true, right: false });
    for (const v of [HAT.right, HAT.upRight]) expect(readPad(hat(v))).toMatchObject({ left: false, right: true });
    for (const v of [HAT.rest, HAT.up, HAT.down, 0]) expect(readPad(hat(v))).toMatchObject({ left: false, right: false });
  });
});

describe('reading a controller for the menus', () => {
  it('finds up and down on every kind of D-pad', () => {
    expect(readMenuPad(pad({ mapping: 'standard', down: [12] }))).toMatchObject({ up: true, down: false, ok: false });
    expect(readMenuPad(pad({ mapping: 'standard', down: [13] }))).toMatchObject({ up: false, down: true, ok: false });
    expect(readMenuPad(pad({ axes: [0, -1] }))).toMatchObject({ up: true, down: false });
    expect(readMenuPad(hat(HAT.up))).toMatchObject({ up: true, down: false, left: false, right: false });
    expect(readMenuPad(hat(HAT.down))).toMatchObject({ up: false, down: true, left: false, right: false });
    for (const v of [HAT.rest, 0]) expect(readMenuPad(hat(v))).toMatchObject({ up: false, down: false });
  });

  it('chooses with any button, and with Start', () => {
    expect(readMenuPad(pad({ mapping: 'standard', down: [2] }))).toMatchObject({ ok: true, start: false });
    expect(readMenuPad(pad({ mapping: 'standard', down: [9] }))).toMatchObject({ ok: true, start: true });
  });
});

describe('learning buttons', () => {
  it('recognises buttons, sticks and hats', () => {
    expect(detectBinding(pad(), pad())).toBeNull();
    expect(detectBinding(pad(), pad({ down: [7] }))).toEqual({ type: 'button', index: 7 });
    expect(detectBinding(pad(), pad({ axes: [-1, 0] }))).toEqual({ type: 'stick', index: 0, sign: -1 });
    expect(detectBinding(hat(HAT.rest), hat(HAT.right))).toEqual({ type: 'hat', index: 9, value: HAT.right });
    // Browsers report 0 for the hat until it is first touched.
    expect(detectBinding(hat(0), hat(HAT.rest))).toBeNull();
    expect(detectBinding(hat(0), hat(HAT.right))).toMatchObject({ type: 'hat' });
  });

  it('uses only the learned buttons', () => {
    const learned: Bindings = {
      left: { type: 'button', index: 7 }, right: { type: 'button', index: 5 }, jump: { type: 'button', index: 14 },
    };
    expect(readPad(pad({ down: [7] }), learned)).toEqual({ left: true, right: false, jump: false });
    expect(readPad(pad({ down: [5, 14] }), learned)).toEqual({ left: false, right: true, jump: true });
  });
});

describe('giving each girl a controller', () => {
  it('goes by the first button press, and keeps the other girl when one is unplugged', () => {
    let state: (PadState | null)[] = [pad({ index: 0 }), pad({ index: 1 })];
    const pads = new Gamepads(() => state);
    pads.poll();
    expect(pads.count).toBe(0);
    state = [pad({ index: 0 }), pad({ index: 1, down: [0] })];
    pads.poll();
    state = [pad({ index: 0, down: [0] }), pad({ index: 1 })];
    pads.poll();
    expect([pads.pad(0)?.index, pads.pad(1)?.index]).toEqual([1, 0]);
    state = [pad({ index: 0 }), null];
    pads.poll();
    expect([pads.pad(0)?.index, pads.pad(1)?.index]).toEqual([undefined, 0]);
    state = [pad({ index: 0 }), pad({ index: 1, down: [3] })];
    pads.poll();
    pads.swap();
    expect([pads.pad(0)?.index, pads.pad(1)?.index]).toEqual([0, 1]);
  });
});
