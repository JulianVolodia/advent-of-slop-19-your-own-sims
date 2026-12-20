import { HALF_H, HALF_W, toWorld, type Camera } from './iso';
import { moodText, Sim, type Needs } from './sim';
import { draw, type Scene } from './render';
import { COLS, ROWS, createShips, isWalkable, propAt, shipAlpha, updateShips, type Cell } from './world';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

const canvas = document.createElement('canvas');
const context = canvas.getContext('2d');
if (context === null) throw new Error('This browser has no 2D canvas');
const ctx: CanvasRenderingContext2D = context;

const hud = buildHud();
app.append(canvas, hud.root);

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

function cellAt(e: PointerEvent): Cell | null {
  const rect = canvas.getBoundingClientRect();
  const w = toWorld(e.clientX - rect.left, e.clientY - rect.top, cam);
  const cell = { i: Math.floor(w.x), j: Math.floor(w.y) };
  return isWalkable(cell.i, cell.j) ? cell : null;
}

canvas.addEventListener('pointerdown', (e) => {
  const cell = cellAt(e);
  if (cell === null) return;
  const prop = propAt(cell.i, cell.j);
  const action = prop?.kind === 'lounger' || prop?.kind === 'telescope' ? prop : null;
  sim.goTo(cell, action);
});

canvas.addEventListener('pointermove', (e) => {
  scene.hover = cellAt(e);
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

  draw(ctx, cam, scene, time, width, height);
  updateHud(hud, sim.needs);
  requestAnimationFrame(frame);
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
    'Click the sand to walk. Click a lounger to lie down, or the telescope to look at the ships.';
  root.append(mood, hint);
  return { root, bars, mood };
}

function updateHud(h: { bars: Map<keyof Needs, HTMLElement>; mood: HTMLElement }, needs: Needs): void {
  for (const [key, el] of h.bars) el.style.width = `${needs[key].toFixed(1)}%`;
  const text = moodText(sim.mood);
  if (h.mood.textContent !== text) h.mood.textContent = text;
}
