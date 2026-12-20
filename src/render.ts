import { toScreen, type Camera } from './iso';
import {
  COLS,
  ROWS,
  isSea,
  isWalkable,
  PROPS,
  shipAlpha,
  shoreRow,
  type Cell,
  type Prop,
  type Ship,
} from './world';
import type { Sim } from './sim';

export interface Scene {
  sim: Sim;
  ships: Ship[];
  hover: Cell | null;
}

const DAY_TOP = '#5fbdf0';
const DAY_LOW = '#d6f1ff';
const DUSK_TOP = '#ef8a62';
const DUSK_LOW = '#ffd7a0';
const SEA_DEEP = '#1d6f94';
const SEA_SHALLOW = '#5fcfd0';
const SAND = '#f2dba8';
const SAND_ALT = '#ead094';
const WET_SAND = '#d2b07a';
const SKIN = '#f2c29b';
const HAIR = '#4a2c17';
const SHIRT = '#3aa0ff';
const PANTS = '#2c3e50';
const PLUMBOB = '#3ddc5c';
const PLUMBOB_EDGE = '#17692c';

function parseHex(hex: string): number[] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Blends two hex colours. t = 0 gives a, t = 1 gives b. */
function mix(a: string, b: string, t: number): string {
  const pa = parseHex(a);
  const pb = parseHex(b);
  const [r, g, bl] = [0, 1, 2].map((k) => Math.round(pa[k]! + (pb[k]! - pa[k]!) * t));
  return `rgb(${r},${g},${bl})`;
}

/** Draws the whole scene back to front: sky, ground, hover, ships, then props and the Sim sorted by depth. */
export function draw(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  scene: Scene,
  time: number,
  width: number,
  height: number,
): void {
  drawSky(ctx, time, width, height);
  for (let s = 0; s <= COLS + ROWS - 2; s++) {
    for (let i = Math.max(0, s - (ROWS - 1)); i <= Math.min(COLS - 1, s); i++) {
      drawTile(ctx, i, s - i, cam, time);
    }
  }
  if (scene.hover !== null && isWalkable(scene.hover.i, scene.hover.j)) drawHover(ctx, scene.hover, cam);
  for (const ship of scene.ships) drawShip(ctx, ship, cam);

  const drawables: { depth: number; draw: () => void }[] = PROPS.map((prop) => ({
    depth: depthOf(prop),
    draw: () => drawProp(ctx, prop, cam, time),
  }));
  drawables.push({ depth: scene.sim.x + scene.sim.y, draw: () => drawSim(ctx, scene.sim, cam, time) });
  drawables.sort((a, b) => a.depth - b.depth);
  for (const d of drawables) d.draw();
}

function depthOf(prop: Prop): number {
  // Flat things (loungers, the luneta's foot) sit under anything standing on the same tile.
  return prop.kind === 'lounger' || prop.kind === 'luneta' ? prop.i + prop.j + 0.2 : prop.i + prop.j + 1;
}

function drawSky(ctx: CanvasRenderingContext2D, time: number, w: number, h: number): void {
  // A slow cycle, about two minutes, from bright day to a warm sunset and back.
  const dusk = ((1 - Math.cos(time * 0.05)) / 2) * 0.6;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, mix(DAY_TOP, DUSK_TOP, dusk));
  sky.addColorStop(0.7, mix(DAY_LOW, DUSK_LOW, dusk));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const sunX = w * 0.7;
  const sunY = h * 0.16;
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, Math.max(w, h) * 0.25);
  glow.addColorStop(0, 'rgba(255,250,220,0.9)');
  glow.addColorStop(1, 'rgba(255,250,220,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
}

function tilePath(ctx: CanvasRenderingContext2D, i: number, j: number, cam: Camera): void {
  const a = toScreen(i, j, cam);
  const b = toScreen(i + 1, j, cam);
  const c = toScreen(i + 1, j + 1, cam);
  const d = toScreen(i, j + 1, cam);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
}

function drawTile(ctx: CanvasRenderingContext2D, i: number, j: number, cam: Camera, time: number): void {
  const sea = isSea(i, j);
  let fill: string;
  if (sea) {
    const depth = shoreRow(i) - j;
    fill = mix(SEA_SHALLOW, SEA_DEEP, Math.min(1, (depth - 1) / 3));
  } else if (j === shoreRow(i)) {
    fill = WET_SAND;
  } else {
    fill = (i + j) % 2 === 0 ? SAND : SAND_ALT;
  }
  tilePath(ctx, i, j, cam);
  ctx.fillStyle = fill;
  ctx.fill();
  // A thin stroke in the same colour hides hairline gaps between neighbouring tiles.
  ctx.strokeStyle = fill;
  ctx.lineWidth = 1;
  ctx.stroke();

  if (sea && Math.sin(time * 1.7 + i * 0.9 + j * 2.3) > 0.9) {
    const c = toScreen(i + 0.5, j + 0.5, cam);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.5 * cam.scale;
    ctx.beginPath();
    ctx.moveTo(c.x - 9 * cam.scale, c.y);
    ctx.lineTo(c.x + 9 * cam.scale, c.y);
    ctx.stroke();
  }
}

/** The green diamond of The Sims, marking the tile under the pointer. */
function drawHover(ctx: CanvasRenderingContext2D, cell: Cell, cam: Camera): void {
  tilePath(ctx, cell.i, cell.j, cam);
  ctx.fillStyle = 'rgba(61,220,92,0.28)';
  ctx.fill();
  ctx.strokeStyle = PLUMBOB;
  ctx.lineWidth = 2.5 * cam.scale;
  ctx.stroke();
}

function drawShip(ctx: CanvasRenderingContext2D, ship: Ship, cam: Camera): void {
  const alpha = shipAlpha(ship.x);
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  const p = toScreen(ship.x, ship.y, cam);
  const k = cam.scale * (0.7 + ship.y * 0.08);
  const dir = ship.speed >= 0 ? 1 : -1;
  const X = (v: number): number => p.x + v * k * dir;
  const Y = (v: number): number => p.y + v * k;

  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(1, 2 * k);
  ctx.beginPath();
  ctx.moveTo(X(-30), Y(8));
  ctx.lineTo(X(-62), Y(10));
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(X(-30), Y(0));
  ctx.lineTo(X(30), Y(0));
  ctx.lineTo(X(22), Y(9));
  ctx.lineTo(X(-22), Y(9));
  ctx.closePath();
  ctx.fillStyle = ship.hull;
  ctx.fill();

  if (ship.kind === 'sail') {
    ctx.strokeStyle = '#3b2412';
    ctx.lineWidth = Math.max(1, 1.6 * k);
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0));
    ctx.lineTo(X(0), Y(-54));
    ctx.stroke();
    ctx.fillStyle = ship.accent;
    ctx.beginPath();
    ctx.moveTo(X(2), Y(-52));
    ctx.lineTo(X(2), Y(-8));
    ctx.lineTo(X(28), Y(-10));
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(X(-2), Y(-44));
    ctx.lineTo(X(-2), Y(-10));
    ctx.lineTo(X(-18), Y(-12));
    ctx.closePath();
    ctx.fill();
  } else {
    // Cargo: two containers on deck.
    const box = (lx: number, ly: number, w: number, h: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.fillRect(dir > 0 ? X(lx) : X(lx + w), Y(ly), w * k, h * k);
    };
    box(-22, -16, 12, 16, ship.accent);
    box(-8, -16, 12, 16, '#f3f0e6');
  }
  ctx.globalAlpha = 1;
}

function drawProp(ctx: CanvasRenderingContext2D, prop: Prop, cam: Camera, time: number): void {
  switch (prop.kind) {
    case 'palm':
      return drawPalm(ctx, prop, cam, time);
    case 'umbrella':
      return drawUmbrella(ctx, prop, cam);
    case 'lounger':
      return drawLounger(ctx, prop, cam);
    case 'luneta':
      return drawLuneta(ctx, prop, cam);
    case 'bar':
      return drawBar(ctx, prop, cam);
    case 'toilet':
      return drawToilet(ctx, prop, cam);
  }
}

/** A box on a tile, drawn with its top and the two faces that look towards the viewer. */
function drawBox(
  ctx: CanvasRenderingContext2D,
  prop: Prop,
  cam: Camera,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  height: number,
  colors: { top: string; right: string; left: string },
): void {
  const s = cam.scale;
  const at = (u: number, v: number, h: number): { x: number; y: number } => {
    const p = toScreen(prop.i + u, prop.j + v, cam);
    return { x: p.x, y: p.y - h * s };
  };
  const face = (pts: { x: number; y: number }[], color: string): void => {
    ctx.beginPath();
    ctx.moveTo(pts[0]!.x, pts[0]!.y);
    for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  // Right face (at u1), then left face (at v1), then the roof.
  face([at(u1, v0, 0), at(u1, v1, 0), at(u1, v1, height), at(u1, v0, height)], colors.right);
  face([at(u0, v1, 0), at(u1, v1, 0), at(u1, v1, height), at(u0, v1, height)], colors.left);
  face([at(u0, v0, height), at(u1, v0, height), at(u1, v1, height), at(u0, v1, height)], colors.top);
}

function drawBar(ctx: CanvasRenderingContext2D, prop: Prop, cam: Camera): void {
  const s = cam.scale;
  // Wooden hut with a green thatched roof and a counter on the sand side.
  drawBox(ctx, prop, cam, 0.05, 0.05, 0.95, 0.95, 30 * s, {
    top: '#2a9d8f',
    right: '#c98a4b',
    left: '#a86f36',
  });
  drawBox(ctx, prop, cam, 0.2, 0.95, 0.8, 1.12, 12 * s, {
    top: '#f1e3c4',
    right: '#e4cfa0',
    left: '#d4bb85',
  });
  const sign = toScreen(prop.i + 0.5, prop.j + 0.5, cam);
  ctx.fillStyle = '#fff7e8';
  ctx.beginPath();
  ctx.arc(sign.x, sign.y - 42 * s, 5 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawToilet(ctx: CanvasRenderingContext2D, prop: Prop, cam: Camera): void {
  const s = cam.scale;
  // White cabin with a blue roof and a blue door on the viewer's side.
  drawBox(ctx, prop, cam, 0.1, 0.1, 0.9, 0.9, 34 * s, {
    top: '#3a7bd5',
    right: '#f1f5f9',
    left: '#dbe3ec',
  });
  const a = toScreen(prop.i + 0.35, prop.j + 0.9, cam);
  const b = toScreen(prop.i + 0.55, prop.j + 0.9, cam);
  ctx.fillStyle = '#3a7bd5';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(b.x, b.y - 22 * s);
  ctx.lineTo(a.x, a.y - 22 * s);
  ctx.closePath();
  ctx.fill();
}

function drawPalm(ctx: CanvasRenderingContext2D, prop: Prop, cam: Camera, time: number): void {
  const s = cam.scale;
  const base = toScreen(prop.i + 0.5, prop.j + 0.5, cam);
  const top = { x: base.x + 6 * s + Math.sin(time * 1.1 + prop.i) * 2 * s, y: base.y - 84 * s };
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8b5e34';
  ctx.lineWidth = 7 * s;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.quadraticCurveTo(base.x - 10 * s, base.y - 40 * s, top.x, top.y);
  ctx.stroke();
  ctx.strokeStyle = '#2f8f46';
  ctx.lineWidth = 8 * s;
  for (const a of [-3.0, -2.4, -1.7, -0.9, -0.2, 0.3]) {
    const tipX = top.x + Math.cos(a) * 44 * s;
    const tipY = top.y + Math.sin(a) * 26 * s + 14 * s;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.quadraticCurveTo(top.x + Math.cos(a) * 22 * s, top.y + Math.sin(a) * 22 * s - 6 * s, tipX, tipY);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

function drawUmbrella(ctx: CanvasRenderingContext2D, prop: Prop, cam: Camera): void {
  const s = cam.scale;
  const base = toScreen(prop.i + 0.5, prop.j + 0.5, cam);
  const cx = base.x;
  const cy = base.y - 48 * s;
  ctx.strokeStyle = '#7d5a3c';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(cx, cy);
  ctx.stroke();
  const r = 34 * s;
  for (let k = 0; k < 4; k++) {
    ctx.fillStyle = k % 2 === 0 ? '#e4572e' : '#fff7e8';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, Math.PI + (k * Math.PI) / 4, Math.PI + ((k + 1) * Math.PI) / 4);
    ctx.closePath();
    ctx.fill();
  }
}

function drawLounger(ctx: CanvasRenderingContext2D, prop: Prop, cam: Camera): void {
  const s = cam.scale;
  const lift = 10 * s;
  const at = (u: number, v: number, h: number): { x: number; y: number } => {
    const p = toScreen(prop.i + u, prop.j + v, cam);
    return { x: p.x, y: p.y - h };
  };
  ctx.strokeStyle = '#8a6d3b';
  ctx.lineWidth = 2 * s;
  for (const [u, v] of [
    [0.2, 0.2],
    [0.8, 0.2],
    [0.8, 0.8],
    [0.2, 0.8],
  ] as const) {
    const foot = at(u, v, 0);
    const top = at(u, v, lift);
    ctx.beginPath();
    ctx.moveTo(foot.x, foot.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
  }
  // Backrest, along the far edge.
  const back0 = at(0.2, 0.2, lift + 9 * s);
  const back1 = at(0.8, 0.2, lift + 9 * s);
  ctx.strokeStyle = '#e05a4f';
  ctx.lineWidth = 6 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(back0.x, back0.y);
  ctx.lineTo(back1.x, back1.y);
  ctx.stroke();
  ctx.lineCap = 'butt';
  // Seat.
  const corners = [at(0.2, 0.2, lift), at(0.8, 0.2, lift), at(0.8, 0.8, lift), at(0.2, 0.8, lift)];
  ctx.beginPath();
  ctx.moveTo(corners[0]!.x, corners[0]!.y);
  for (const c of corners.slice(1)) ctx.lineTo(c.x, c.y);
  ctx.closePath();
  ctx.fillStyle = '#fbfbfb';
  ctx.fill();
  ctx.strokeStyle = '#c9c9c9';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Stripes on the seat.
  ctx.strokeStyle = '#e05a4f';
  ctx.lineWidth = 2 * s;
  for (const u of [0.4, 0.6]) {
    const a = at(u, 0.2, lift);
    const b = at(u, 0.8, lift);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

/** A luneta: a handheld spyglass with brass bands, on a single post with a round foot. */
function drawLuneta(ctx: CanvasRenderingContext2D, prop: Prop, cam: Camera): void {
  const s = cam.scale;
  const base = toScreen(prop.i + 0.5, prop.j + 0.5, cam);
  const top = { x: base.x, y: base.y - 26 * s };
  ctx.fillStyle = '#6b4f2a';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, 7 * s, 3 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b4f2a';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  const end = { x: top.x + 14 * s, y: top.y - 12 * s };
  ctx.strokeStyle = '#3a4a5c';
  ctx.lineWidth = 6 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.strokeStyle = '#d4a017';
  ctx.lineWidth = 2 * s;
  for (const t of [0.35, 0.7]) {
    const bx = top.x + (end.x - top.x) * t;
    const by = top.y + (end.y - top.y) * t;
    ctx.beginPath();
    ctx.moveTo(bx - 2 * s, by + 3 * s);
    ctx.lineTo(bx + 2 * s, by - 3 * s);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#9ee6ff';
  ctx.beginPath();
  ctx.arc(end.x, end.y, 3.5 * s, 0, Math.PI * 2);
  ctx.fill();
}

function plumbob(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - 8 * s);
  ctx.lineTo(x + 5 * s, y);
  ctx.lineTo(x, y + 8 * s);
  ctx.lineTo(x - 5 * s, y);
  ctx.closePath();
  ctx.fillStyle = PLUMBOB;
  ctx.fill();
  ctx.strokeStyle = PLUMBOB_EDGE;
  ctx.lineWidth = 1.5 * s;
  ctx.stroke();
}

function drawSim(ctx: CanvasRenderingContext2D, sim: Sim, cam: Camera, time: number): void {
  const s = cam.scale;
  const p = toScreen(sim.x, sim.y, cam);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, 11 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  let headY: number;
  if (sim.mood === 'lying') {
    // Lying along the lounger: the body runs along the iso x axis.
    ctx.save();
    ctx.translate(p.x, p.y - 12 * s);
    ctx.rotate(Math.atan(0.5));
    ctx.fillStyle = PANTS;
    ctx.fillRect(-28 * s, -4 * s, 12 * s, 8 * s);
    ctx.fillStyle = SHIRT;
    ctx.fillRect(-16 * s, -5 * s, 24 * s, 10 * s);
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.arc(11 * s, -1 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = HAIR;
    ctx.beginPath();
    ctx.arc(11 * s, -1 * s, 6.5 * s, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    headY = p.y - 26 * s;
  } else {
    const swing = sim.mood === 'walking' ? Math.sin(sim.stride) : 0;
    const hipY = p.y - 16 * s;
    ctx.lineCap = 'round';
    ctx.strokeStyle = PANTS;
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(p.x, hipY);
    ctx.lineTo(p.x - 3 * s + swing * 4 * s, p.y);
    ctx.moveTo(p.x, hipY);
    ctx.lineTo(p.x + 3 * s - swing * 4 * s, p.y);
    ctx.stroke();
    ctx.strokeStyle = SHIRT;
    ctx.lineWidth = 3.5 * s;
    ctx.beginPath();
    ctx.moveTo(p.x - 6 * s, p.y - 28 * s);
    ctx.lineTo(p.x - 8 * s - swing * 3 * s, p.y - 17 * s);
    ctx.moveTo(p.x + 6 * s, p.y - 28 * s);
    ctx.lineTo(p.x + 8 * s + swing * 3 * s, p.y - 17 * s);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = SHIRT;
    ctx.fillRect(p.x - 6 * s, p.y - 32 * s, 12 * s, 17 * s);
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 38 * s, 6.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = HAIR;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 39 * s, 7 * s, Math.PI, Math.PI * 2);
    ctx.fill();
    headY = p.y - 46 * s;
  }
  plumbob(ctx, p.x, headY - 10 * s + Math.sin(time * 3) * 1.5 * s, s);
}
