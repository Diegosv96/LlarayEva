import './style.css';
import { Sound } from './audio';
import { drawCat } from './cats';
import { ControllerSetup } from './controller-setup';
import { browserPads, Gamepads, SEATS } from './gamepads';
import { Fullscreen, ScreenAwake } from './screen';
import { drawGirl } from './girls';
import { Input } from './input';
import { LEVELS } from './levels';
import { MenuNav, type Screen } from './menu-nav';
import { isChristmas, Renderer, type View } from './render';
import { World, WORLD_H, TILE, type GirlId } from './world';

const STEP = 1 / 60;
const PARTY_TIME = 4.5; // seconds of celebration between levels
const MIN_VIEW_W = 620;

function el<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}

const canvas = el<HTMLCanvasElement>('game');
const ctx = canvas.getContext('2d')!;
const menu = el('menu');
const banner = el('banner');
const homeButton = el('home');
const soundButton = el('sound');
const pad = el('pad');

const gamepads = new Gamepads(browserPads);
const setup = new ControllerSetup(el<HTMLDialogElement>('setup'), gamepads);
new Fullscreen(el('fullscreen'));
const awake = new ScreenAwake();
const input = new Input(pad, gamepads);
const sound = new Sound();
const renderer = new Renderer(ctx);

let girls: GirlId[] = ['dark', 'blonde'];
let level = 0;
let world = new World(LEVELS[0], girls);
let playing = false;
let partyTime = 0;
let view: View = { w: 1000, h: WORLD_H, floor: 0 };
let scale = 1;
let touch = matchMedia('(pointer: coarse)').matches;

/** Fits the map to the screen. On touch screens the buttons sit over the soil, not over the girls. */
function resize(): void {
  const w = innerWidth;
  const h = innerHeight;
  const padHeight = playing && touch ? pad.offsetHeight : 0;
  const soil = 2 * TILE;
  scale = Math.min(h / WORLD_H, (h - padHeight) / (WORLD_H - soil), w / MIN_VIEW_W);
  view = { w: w / scale, h: h / scale, floor: Math.max(0, padHeight / scale - soil) };
  // On a tall screen, share the spare room between the sky and the soil.
  view.floor += Math.max(0, view.h - WORLD_H - view.floor) * 0.35;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  ctx.setTransform(scale * ratio, 0, 0, scale * ratio, 0, 0);
}

function loadLevel(index: number, stars: number): void {
  level = index;
  world = new World(LEVELS[index], girls);
  world.stars = stars;
  partyTime = 0;
  renderer.clear();
  banner.hidden = true;
}

function setPlaying(value: boolean): void {
  playing = value;
  menu.hidden = value;
  homeButton.hidden = !value;
  document.body.classList.toggle('playing', value);
  awake.set(value);
  if (value) input.start(girls);
  else input.stop();
  resize();
}

/** One girl for each controller. Without controllers, both of them share the keyboard. */
function whoPlays(): GirlId[] {
  return gamepads.count > 0 ? gamepads.joined : [...SEATS];
}

/** A girl whose controller joins during a game appears next to her friend. */
function dropIn(): void {
  if (!playing || world.won) return;
  for (const id of gamepads.joined) {
    if (girls.includes(id)) continue;
    girls = [...girls, id];
    world.join(id);
    input.start(girls);
    resize();
  }
}

function startGame(): void {
  sound.unlock();
  girls = whoPlays();
  const picked = menu.querySelector<HTMLInputElement>('input[name="level"]:checked');
  loadLevel(Number(picked?.value ?? 0), 0);
  setPlaying(true);
}

function showMenu(): void {
  girls = ['dark', 'blonde'];
  loadLevel(0, 0);
  setPlaying(false);
}

function celebrate(dt: number): void {
  const last = level === LEVELS.length - 1;
  if (partyTime === 0) {
    el('banner-text').textContent = last ? '¡Lo habéis conseguido!' : '¡Muy bien!';
    if (last && girls.length === 1) el('banner-text').textContent = '¡Lo has conseguido!';
    el('banner-stars').textContent = String(world.stars);
    el('again').hidden = !last;
    banner.hidden = false;
  }
  partyTime += dt;
  if (Math.random() < 0.35) renderer.confetti(world.cameraX, 0, view.w);
  if (!last && partyTime > PARTY_TIME) loadLevel(level + 1, world.stars);
}

function update(dt: number): void {
  world.update(dt, playing ? input.read() : girls.map(() => ({ left: false, right: false, jump: false })), view.w);
  renderer.react(world.events);
  if (playing) for (const e of world.events) sound.play(e.kind);
  world.events = [];
  if (world.won) celebrate(dt);
  else if (playing) sound.music();
}

let previous = performance.now();
let pending = 0;
function frame(now: number): void {
  const elapsed = Math.min(0.1, (now - previous) / 1000);
  previous = now;
  pending += elapsed;
  gamepads.poll();
  setup.update(elapsed);
  dropIn();
  nav.update(elapsed);
  showWhoPlays();
  while (pending >= STEP) {
    update(STEP);
    pending -= STEP;
  }
  renderer.draw(world, view, elapsed, playing);
  requestAnimationFrame(frame);
}

/** What the controllers can choose right now. */
function currentScreen(): Screen | null {
  const all = (from: HTMLElement, selector: string) => [...from.querySelectorAll<HTMLElement>(selector)];
  const dialog = el<HTMLDialogElement>('setup');
  if (dialog.open) {
    if (setup.learning) return { rows: [], first: null };
    const rows = [...all(dialog, 'li'), ...all(dialog, '.setup-end')].map((row) => all(row, 'button'));
    return { rows, first: dialog.querySelector<HTMLElement>('.close') };
  }
  if (!playing) {
    return {
      rows: [
        all(document.body, '.corner button'), [el('play')], all(menu, '.levels label'), [el('controllers')],
      ],
      first: el('play'),
    };
  }
  // A moment's wait, so that nobody skips the final party by still jumping.
  const again = el('again');
  return world.won && !again.hidden && partyTime > 2 ? { rows: [[again]], first: again } : null;
}
const nav = new MenuNav(gamepads, currentScreen, showMenu);

/** Keeps the menu in step with the controllers. */
function showWhoPlays(): void {
  if (playing) return;
  const count = gamepads.count;
  const who = whoPlays();
  el('controller-count').textContent = String(count);
  for (const card of el('play').querySelectorAll<HTMLElement>('[data-girl]')) {
    card.hidden = !who.includes(card.dataset.girl as GirlId);
  }
  menu.classList.toggle('with-controllers', count > 0);
  el('join-hint').textContent = [
    'Pulsa un botón de cada mando para entrar, o jugad con el teclado',
    'Para jugar dos, pulsa un botón del otro mando',
    '¡Listas las dos!',
  ][count];
}

function paintPortraits(): void {
  for (const c of document.querySelectorAll<HTMLCanvasElement>('canvas[data-girls]')) {
    const who = c.dataset.girls!.split(' ') as GirlId[];
    const g = c.getContext('2d')!;
    who.forEach((id, i) => {
      g.save();
      g.translate(c.width * ((i + 0.5) / who.length), c.height - 14);
      g.scale(3.5, 3.5);
      if (who.length === 2 && i === 1) g.scale(-1, 1);
      g.translate(-12, 0);
      drawGirl(g, id, { festive: isChristmas(new Date()) });
      g.translate(34, 0);
      drawCat(g, id, { sitting: true });
      g.restore();
    });
  }
}

el('play').addEventListener('click', startGame);
el('controllers').addEventListener('click', () => setup.open());
homeButton.addEventListener('click', showMenu);
el('again').addEventListener('click', showMenu);

const paintSound = () => {
  soundButton.classList.toggle('muted', sound.muted);
  soundButton.setAttribute('aria-pressed', String(sound.muted));
};
soundButton.addEventListener('click', () => {
  sound.toggle();
  paintSound();
  soundButton.blur();
});

const setTouch = (value: boolean) => {
  touch = value;
  document.body.classList.toggle('touch', value);
  resize();
};
// A laptop with a touch screen shows the buttons from the first touch.
addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' && !touch) setTouch(true);
});
// A game started from a controller may have no sound until the first key or click.
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => playing && sound.unlock());
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', resize);

paintPortraits();
paintSound();
setTouch(touch);
showMenu();
requestAnimationFrame(frame);
