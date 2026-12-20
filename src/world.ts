/** A tile of the grid. i runs along the beach, j runs from the sea (small j) towards the viewer (large j). */
export interface Cell {
  i: number;
  j: number;
}

export const COLS = 26;
export const ROWS = 18;

export type PropKind = 'palm' | 'umbrella' | 'lounger' | 'luneta' | 'bar' | 'toilet';

export interface Prop {
  kind: PropKind;
  i: number;
  j: number;
}

/** Props the Sim goes to and uses. Palms and umbrellas are decoration; the bar and the toilet are solid buildings. */
export const ACTION_KINDS: readonly PropKind[] = ['lounger', 'luneta', 'bar', 'toilet'];

export const PROPS: readonly Prop[] = [
  { kind: 'palm', i: 3, j: 11 },
  { kind: 'palm', i: 22, j: 12 },
  { kind: 'palm', i: 19, j: 16 },
  { kind: 'palm', i: 6, j: 16 },
  { kind: 'umbrella', i: 10, j: 11 },
  { kind: 'lounger', i: 10, j: 12 },
  { kind: 'umbrella', i: 15, j: 12 },
  { kind: 'lounger', i: 15, j: 13 },
  { kind: 'luneta', i: 21, j: 10 },
  { kind: 'bar', i: 3, j: 14 },
  { kind: 'toilet', i: 23, j: 15 },
];

/**
 * The shoreline. Every tile with a smaller j than this is sea. The line wiggles so the bay is not straight.
 * It stays between rows 4 and 8, so the sea is always at least four rows deep.
 */
export function shoreRow(i: number): number {
  return 6 + Math.round(Math.sin(i * 0.42) * 1.4 + Math.sin(i * 1.1) * 0.5);
}

export function inBounds(i: number, j: number): boolean {
  return i >= 0 && i < COLS && j >= 0 && j < ROWS;
}

export function isSea(i: number, j: number): boolean {
  return j < shoreRow(i);
}

function blocked(i: number, j: number): boolean {
  return PROPS.some(
    (p) => p.i === i && p.j === j && (p.kind === 'palm' || p.kind === 'umbrella' || p.kind === 'bar' || p.kind === 'toilet'),
  );
}

export function isWalkable(i: number, j: number): boolean {
  return inBounds(i, j) && !isSea(i, j) && !blocked(i, j);
}

export function propAt(i: number, j: number): Prop | undefined {
  return PROPS.find((p) => p.i === i && p.j === j);
}

/** The walkable tile the Sim stands on to use a prop: the prop's own tile, or a free tile next to a building. */
export function standCell(prop: Prop): Cell | null {
  if (isWalkable(prop.i, prop.j)) return { i: prop.i, j: prop.j };
  for (const [di, dj] of [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
  ] as const) {
    if (isWalkable(prop.i + di, prop.j + dj)) return { i: prop.i + di, j: prop.j + dj };
  }
  return null;
}

export interface Destination {
  stand: Cell;
  prop: Prop | null;
}

/** Where a click on a tile sends the Sim, or null if the click does nothing. */
export function destinationAt(i: number, j: number): Destination | null {
  const prop = propAt(i, j);
  if (prop === undefined) return isWalkable(i, j) ? { stand: { i, j }, prop: null } : null;
  if (!ACTION_KINDS.includes(prop.kind)) return null;
  const stand = standCell(prop);
  return stand === null ? null : { stand, prop };
}

/** Breadth-first search over walkable tiles. Returns the tiles to step on, excluding the start. */
export function findPath(from: Cell, to: Cell): Cell[] | null {
  const id = (c: Cell): number => c.i * ROWS + c.j;
  const parent = new Map<number, Cell>();
  const queue: Cell[] = [from];
  parent.set(id(from), from);
  const steps = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head]!;
    if (cur.i === to.i && cur.j === to.j) break;
    for (const [di, dj] of steps) {
      const next: Cell = { i: cur.i + di, j: cur.j + dj };
      if (!isWalkable(next.i, next.j) || parent.has(id(next))) continue;
      parent.set(id(next), cur);
      queue.push(next);
    }
  }
  if (!parent.has(id(to))) return null;
  const path: Cell[] = [];
  let c = to;
  while (id(c) !== id(from)) {
    path.push(c);
    c = parent.get(id(c))!;
  }
  return path.reverse();
}

export interface Ship {
  kind: 'sail' | 'cargo';
  /** Position in tile units. y stays in the sea rows. */
  x: number;
  y: number;
  /** Tiles per second. Negative means sailing left. */
  speed: number;
  hull: string;
  accent: string;
}

export function createShips(): Ship[] {
  return [
    { kind: 'sail', x: 3, y: 2.2, speed: 0.5, hull: '#7a3e1d', accent: '#fff8ec' },
    { kind: 'cargo', x: 14, y: 1.4, speed: -0.35, hull: '#2f4858', accent: '#e4572e' },
    { kind: 'sail', x: 21, y: 3.1, speed: 0.7, hull: '#4a2c17', accent: '#ffd166' },
    { kind: 'cargo', x: 7, y: 3.6, speed: 0.28, hull: '#33415c', accent: '#f3a712' },
  ];
}

/** Ships sail across the bay and wrap around at the edges, so there is always traffic. */
export function updateShips(ships: Ship[], dt: number): void {
  for (const s of ships) {
    s.x += s.speed * dt;
    if (s.x > COLS) s.x -= COLS;
    else if (s.x < 0) s.x += COLS;
  }
}

/** Ships fade in and out over the last two tiles at each end of the bay, so none sails off the water. */
export function shipAlpha(x: number): number {
  return Math.min(1, Math.max(0, Math.min(x, COLS - x) / 2));
}
