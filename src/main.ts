import { HALF_H, HALF_W, toWorld, type Camera } from './iso';
import { moodText, Sim, type Needs } from './sim';
import { draw, type Scene } from './render';
import { COLS, ROWS, createShips, destinationAt, shipAlpha, updateShips, type Destination } from './world';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

const canvas = document.createElement('canvas');
const context = canvas.getContext('2d');
if (context === null) throw new Error('This browser has no 2D canvas');
const ctx: CanvasRenderingContext2D = context;

const hud = buildHud();
const splashTitle = document.createElement('h2');
const splashBody = document.createElement('p');
const splashWishes = document.createElement('p');
const splash = buildSplash();
app.append(canvas, hud.root, splash);
/** Set once every need is at 99 or more at the same time: the game is over and the splash shows. */
let over = false;

const sim = new Sim();
const ships = createShips();
const scene: Scene = { sim, ships, hover: null };
let cam: Camera = { originX: 0, originY: 0, scale: 1 };
let width = 0;
let height = 0;

/** Fits the whole bay into the window and keeps it centred, a little above the middle. */
function fit(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const span = COLS + ROWS;
  const scale = Math.min(1.6, (width * 0.95) / (span * HALF_W), (height * 0.82) / (span * HALF_H));
  cam = {
    scale,
    originX: width / 2 - ((COLS - ROWS) / 2) * HALF_W * scale,
    originY: height * 0.52 - ((COLS + ROWS) / 2) * HALF_H * scale,
  };
}

function destinationAtPointer(e: PointerEvent): Destination | null {
  const rect = canvas.getBoundingClientRect();
  const w = toWorld(e.clientX - rect.left, e.clientY - rect.top, cam);
  return destinationAt(Math.floor(w.x), Math.floor(w.y));
}

canvas.addEventListener('pointerdown', (e) => {
  if (over) return;
  const dest = destinationAtPointer(e);
  if (dest === null) return;
  sim.goTo(dest.stand, dest.prop);
});

canvas.addEventListener('pointermove', (e) => {
  scene.hover = destinationAtPointer(e)?.stand ?? null;
});

canvas.addEventListener('pointerleave', () => {
  scene.hover = null;
});

window.addEventListener('resize', fit);
fit();

let last = performance.now();
let time = 0;

function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;

  updateShips(ships, dt);
  // Only ships well inside the bay count as seen, not the ones fading in or out at its ends.
  const shipsInView = ships.filter((s) => shipAlpha(s.x) > 0.5).length;
  sim.update(dt, shipsInView);
  if (!over) {
    const values = Object.values(sim.needs);
    if (values.some((v) => v <= 0)) endGame('dead');
    else if (values.every((v) => v >= 99)) endGame('happy');
  }

  draw(ctx, cam, scene, time, width, height);
  updateHud(hud, sim.needs);
  requestAnimationFrame(frame);
}

/** Ends the game: 'happy' when every need is at 99% or more, 'dead' when one of them reaches 0%. */
function endGame(outcome: 'happy' | 'dead'): void {
  over = true;
  scene.hover = null;
  if (outcome === 'happy') {
    splashTitle.textContent = 'You are happy!';
    splashBody.textContent =
      'Every need of your Sim is at 99% or more. Now go and have a glass of water, get some exercise, and enjoy the day.';
    splashWishes.textContent =
      'Happy New Year, and a merry Christmas Eve! May the new year bring you calm and good company.';
  } else {
    splashTitle.textContent = 'hmm... czy może być inne zakończenie?';
    splashBody.textContent = 'One of your Sim’s needs ran out at 0%. Try again and keep all five needs up.';
    splashWishes.textContent = '';
  }
  splash.hidden = false;
}

function buildSplash(): HTMLElement {
  const root = document.createElement('div');
  root.className = 'splash';
  root.hidden = true;
  const card = document.createElement('div');
  card.className = 'card';
  const again = document.createElement('button');
  again.type = 'button';
  again.textContent = 'Play again';
  again.addEventListener('click', () => location.reload());
  card.append(splashTitle, splashBody, splashWishes, again);
  root.append(card);
  return root;
}

requestAnimationFrame(frame);

function buildHud(): { root: HTMLElement; bars: Map<keyof Needs, HTMLElement>; mood: HTMLElement } {
  const root = document.createElement('div');
  root.className = 'hud';
  const bars = new Map<keyof Needs, HTMLElement>();
  for (const [key, label] of [
    ['relax', 'Relax'],
    ['fun', 'Fun'],
    ['energy', 'Energy'],
    ['food', 'Food'],
    ['bladder', 'Bladder'],
  ] as const) {
    const row = document.createElement('div');
    row.className = 'need';
    const name = document.createElement('span');
    name.textContent = label;
    const track = document.createElement('div');
    track.className = 'track';
    const fill = document.createElement('i');
    track.append(fill);
    row.append(name, track);
    root.append(row);
    bars.set(key, fill);
  }
  const mood = document.createElement('p');
  mood.className = 'mood';
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent =
    'Click the sand to walk. Lounger: lie down. Luneta: look at the ships. Bar: eat. Toilet: go.';
  root.append(mood, hint);
  return { root, bars, mood };
}

function updateHud(h: { bars: Map<keyof Needs, HTMLElement>; mood: HTMLElement }, needs: Needs): void {
  for (const [key, el] of h.bars) {
    const v = needs[key];
    el.style.width = `${v.toFixed(1)}%`;
    el.style.background = v < 20 ? '#e74c3c' : v < 50 ? '#f4d03f' : '#3ddc5c';
  }
  const text = moodText(sim.mood);
  if (h.mood.textContent !== text) h.mood.textContent = text;
}
