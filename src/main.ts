import './style.css';
import { Admin } from './admin';
import { Sound } from './audio';
import { drawCat } from './cats';
import { ControllerSetup } from './controller-setup';
import { browserPads, Gamepads, SEATS } from './gamepads';
import { Fullscreen, ScreenAwake } from './screen';
import { drawGirl } from './girls';
import { Input } from './input';
import { LEVELS, starKeys } from './levels';
import { MenuNav, type Screen } from './menu-nav';
import { ALL_STARS, Progress } from './progress';
import { Renderer, type View } from './render';
import { World, WORLD_H, TILE, type GirlId } from './world';

const STEP = 1 / 60;
const PARTY_TIME = 3; // seconds of celebration before the next level
const BUTTON_TIME = 4.5; // seconds of the last scene before the button to play again
const LOSSES_FOR_HELP = 3; // in the same level, before a power box waits at the beginning
const LOST_TIME = 2.6; // seconds before starting the level again
/** Seconds of each part of the change of level: the circle closes, the card, the circle opens. */
const CLOSE_TIME = 0.7;
const CARD_TIME = 2.6;
const OPEN_TIME = 0.7;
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
const levels = menu.querySelector<HTMLElement>('.levels')!;

const gamepads = new Gamepads(browserPads);
const setup = new ControllerSetup(el<HTMLDialogElement>('setup'), gamepads);
new Fullscreen(el('fullscreen'));
const admin = new Admin(el<HTMLDialogElement>('admin-dialog'), showAdmin);
const awake = new ScreenAwake();
const input = new Input(pad, gamepads);
const sound = new Sound();
const renderer = new Renderer(ctx);

function browserStore(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null; // blocked by the browser
  }
}

/** The girls' own game, and the one being played: the admin's is thrown away. */
const saved = new Progress(browserStore());
let progress = saved;

let girls: GirlId[] = ['dark', 'blonde'];
let level = 0;
let world = new World(LEVELS[0], girls);
let playing = false;
let partyTime = 0;
/** The secret ending: with every star in the game, their grandmother helps with the uncle. */
let granny = false;
/** Times they have lost in this level. */
let losses = 0;
/** The change of level going on. `t` runs through its three parts, and `next` loads the level. */
let change: { t: number; next: (() => void) | null; noCard?: boolean } | null = null;
/** Seconds of the last scene, or null while it isn't on. */
let ending: number | null = null;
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

type Hearts = Partial<Record<GirlId, number>>;

function loadLevel(index: number, hearts: Hearts = {}, helped: number[] = []): void {
  level = index;
  const invited = admin.on && el<HTMLInputElement>('with-granny').checked;
  granny = LEVELS[index].boss === true && (progress.complete || invited);
  world = new World(LEVELS[index], girls, {
    hearts, helped, collected: progress.starsIn(index), powerBox: losses >= LOSSES_FOR_HELP,
    // The whole speech the first time, and a short one when they try again.
    granny: granny ? (losses === 0 ? 8 : 3.5) : undefined,
  });
  if (world.boss) {
    // There are none here, so the counter shows those of the whole game.
    world.stars = progress.total;
    world.starGoal = ALL_STARS;
  }
  partyTime = 0;
  ending = null;
  renderer.clear();
  banner.hidden = true;
  banner.classList.remove('ending');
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
  if (!playing || world.won || world.lost) return;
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
  losses = 0;
  progress = admin.on ? new Progress(null) : saved;
  const picked = levels.querySelector<HTMLInputElement>('[name="level"]:checked');
  loadLevel(Number(picked?.value ?? 0));
  change = { t: CLOSE_TIME, next: null };
  setPlaying(true);
}

function showMenu(): void {
  girls = ['dark', 'blonde'];
  change = null;
  // Next time, on from where they are.
  if (playing) pickLevel(Math.min(level, saved.furthest));
  progress = new Progress(null); // the map behind the menu, with all its stars
  loadLevel(0);
  showLevels();
  setPlaying(false);
}

function showBanner(text: string, button: boolean): void {
  el('banner-text').textContent = text;
  el('banner-stars').textContent = `${world.stars} de ${world.starGoal}`;
  el('again').hidden = !button;
  banner.hidden = false;
}

function celebrate(dt: number): void {
  const last = level === LEVELS.length - 1;
  if (partyTime === 0) {
    const beaten = girls.length > 1 ? '¡Habéis ganado al tío!' : '¡Has ganado al tío!';
    const all = world.stars === world.starGoal ? '¡Todas las estrellas!' : '¡Muy bien!';
    showBanner(last ? beaten : progress.complete ? '¡Final secreto desbloqueado!' : all, false);
    progress.pass(level);
  }
  partyTime += dt;
  if (Math.random() < 0.35) renderer.confetti(world.cameraX, 0, view.w);
  if (partyTime < PARTY_TIME) return;
  if (last) {
    change = { t: 0, noCard: true, next: startEnding };
    banner.hidden = true;
    return;
  }
  // The hearts they have left go with them.
  const hearts: Hearts = Object.fromEntries(world.players.map((p) => [p.id, p.hearts]));
  losses = 0;
  banner.hidden = true;
  change = { t: 0, next: () => loadLevel(level + 1, hearts) };
}

function startEnding(): void {
  ending = 0;
  renderer.clear();
  sound.play('win');
}

/** The girls and their uncle celebrate until somebody wants to play again. */
function updateEnding(dt: number): void {
  if (ending === null) return;
  const before = ending;
  ending += dt;
  if (before < BUTTON_TIME && ending >= BUTTON_TIME) {
    banner.classList.add('ending');
    showBanner('', true);
  }
  if (ending > 2.5) sound.music();
}

/** Nobody has hearts left: the same level again, with all the hearts. */
function mourn(dt: number): void {
  if (partyTime === 0) {
    losses++;
    showBanner('¡Oh, no! ¡Otra vez!', false);
  }
  partyTime += dt;
  if (partyTime < LOST_TIME) return;
  banner.hidden = true;
  const { helped } = world;
  change = { t: 0, next: () => loadLevel(level, {}, helped) };
}

function updateChange(dt: number): void {
  if (!change) return;
  change.t += dt;
  if (change.t >= CLOSE_TIME && change.next) {
    change.next();
    change.next = null;
    if (change.noCard) change.t = CLOSE_TIME + CARD_TIME;
  }
  if (change.t > CLOSE_TIME + CARD_TIME + OPEN_TIME) change = null;
}

function drawChange(): void {
  if (!change) return;
  const card = change.t - CLOSE_TIME;
  if (card < 0) renderer.iris(world, view, 1 - change.t / CLOSE_TIME, change.noCard);
  else if (card < CARD_TIME) renderer.card(world, view, level + 1, LEVELS.length, card);
  else renderer.iris(world, view, (card - CARD_TIME) / OPEN_TIME, change.noCard);
}

const NO_KEYS = { left: false, right: false, jump: false };

function update(dt: number): void {
  if (change) {
    updateChange(dt);
    return;
  }
  if (ending !== null) {
    updateEnding(dt);
    return;
  }
  world.update(dt, playing ? input.read() : girls.map(() => NO_KEYS), view.w);
  renderer.react(world.events);
  if (playing) for (const e of world.events) sound.play(e.kind);
  if (playing && world.events.some((e) => e.kind === 'star')) progress.save();
  world.events = [];
  if (world.won) celebrate(dt);
  else if (world.lost) mourn(dt);
  else if (playing) sound.music(world.boss !== null);
}

/** What the grandmother says when she comes in. */
function greeting(): string[] {
  if (losses > 0) return ['¡Otra vez!', `¡Que la abuela ${girls.length > 1 ? 'os' : 'te'} ayuda!`];
  return girls.length > 1
    ? ['¡Muy bien, chicas!', '¡Habéis conseguido todas las estrellas!', '¡La abuela os ayuda a acabar con el tío!']
    : ['¡Muy bien, cariño!', '¡Has conseguido todas las estrellas!', '¡La abuela te ayuda a acabar con el tío!'];
}

function praise(): string {
  const best = girls.length > 1 ? '¡Sois las mejores!' : '¡Eres la mejor!';
  return granny ? `¡Final secreto! ${best}` : best;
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
  if (ending === null) renderer.draw(world, view, elapsed, playing, greeting());
  else renderer.ending(view, ending, elapsed, praise(), granny);
  drawChange();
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
  if (admin.asking) return { rows: [], first: null };
  if (!playing) {
    return {
      rows: [
        all(document.body, '.corner button'), [el('play')], all(levels, 'label:not(.locked)'), [el('controllers')],
      ],
      first: el('play'),
    };
  }
  const again = el('again');
  return !change && !banner.hidden && !again.hidden ? { rows: [[again]], first: again } : null;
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

function listLevels(): void {
  LEVELS.forEach((def, i) => {
    const label = document.createElement('label');
    label.title = def.name;
    label.className = 'level';
    label.innerHTML = `<input type="radio" name="level" value="${i}" /><span>${i + 1}</span><small></small>`;
    levels.append(label);
  });
  pickLevel(saved.furthest);
}

function pickLevel(index: number): void {
  levels.querySelector<HTMLInputElement>(`[value="${index}"]`)!.checked = true;
}

/** Which levels can be chosen: those they have reached, or all of them for the admin. */
function showLevels(): void {
  const furthest = admin.on ? LEVELS.length - 1 : saved.furthest;
  levels.hidden = furthest === 0;
  levels.querySelectorAll<HTMLElement>('.level').forEach((label, i) => {
    const locked = i > furthest;
    const goal = starKeys(LEVELS[i]).length;
    const got = saved.starsIn(i).size;
    label.classList.toggle('locked', locked);
    label.classList.toggle('full', goal > 0 && got === goal);
    label.querySelector('input')!.disabled = locked;
    label.querySelector('small')!.textContent = locked || goal === 0 ? '' : `★ ${got}/${goal}`;
  });
  el('secret-count').textContent = saved.total > 0 ? ` ${saved.total}/${ALL_STARS}` : '';
  el('secret-text').textContent = saved.complete
    ? '¡Final secreto desbloqueado! Está en el nivel 7'
    : '¡Consigue todas las estrellas para desbloquear un final secreto!';
}

function showAdmin(): void {
  const { on } = admin;
  el('admin').textContent = on ? 'Salir de administrador' : 'Administrador';
  for (const id of ['granny-choice', 'forget']) el(id).hidden = !on;
  el('secret-hint').hidden = on; // its place is for the button to delete
  forgetButton.textContent = FORGET;
  if (!on) pickLevel(saved.furthest);
  showLevels();
}

const FORGET = 'Borrar progreso';
const forgetButton = el('forget');
/** Asks once more before deleting everything the girls have. */
forgetButton.addEventListener('click', () => {
  if (forgetButton.textContent === FORGET) {
    forgetButton.textContent = '¿Seguro? Pulsa otra vez';
    return;
  }
  saved.clear();
  forgetButton.textContent = 'Borrado';
  showLevels();
});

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
      drawGirl(g, id);
      g.translate(34, 0);
      drawCat(g, id, { sitting: true });
      g.restore();
    });
  }
}

el('play').addEventListener('click', startGame);
el('admin').addEventListener('click', () => admin.toggle());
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

listLevels();
paintPortraits();
paintSound();
setTouch(touch);
showMenu();
requestAnimationFrame(frame);
