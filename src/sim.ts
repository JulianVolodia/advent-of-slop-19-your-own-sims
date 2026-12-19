import { findPath, type Cell, type Prop } from './world';

export type Mood = 'standing' | 'walking' | 'lying' | 'looking';

/** Each need runs from 0 to 100. */
export interface Needs {
  relax: number;
  fun: number;
  energy: number;
}

const WALK_SPEED = 2.8; // tiles per second

function clamp(v: number): number {
  return Math.min(100, Math.max(0, v));
}

/** The Sim: walks to a tile, and uses a lounger or the telescope when it gets there. */
export class Sim {
  /** Position in tile units, at the centre of a tile when standing still. */
  x = 10.5;
  y = 12.5;
  mood: Mood = 'standing';
  readonly needs: Needs = { relax: 70, fun: 60, energy: 90 };
  /** Grows while walking; the renderer uses it to swing the legs. */
  stride = 0;
  private path: Cell[] = [];
  private goal: Prop | null = null;

  /** Walks to a tile. The optional prop is used once the Sim arrives. Returns false if there is no way there. */
  goTo(tile: Cell, prop: Prop | null): boolean {
    const path = findPath({ i: Math.floor(this.x), j: Math.floor(this.y) }, tile);
    if (path === null) return false;
    this.path = path;
    this.goal = prop;
    if (path.length === 0) this.arrive();
    return true;
  }

  update(dt: number, shipsInView: number): void {
    if (this.path.length > 0) this.walk(dt);
    if (this.mood === 'walking') this.stride += dt * 9;

    const n = this.needs;
    const lying = this.mood === 'lying';
    const looking = this.mood === 'looking';
    const walking = this.mood === 'walking';
    n.relax = clamp(n.relax + (lying ? 5 : -0.25) * dt);
    n.fun = clamp(n.fun + ((looking ? 9 : 0) + (lying || looking ? 0.8 * shipsInView : 0) - 0.35) * dt);
    n.energy = clamp(n.energy + (lying ? 3 : walking ? -0.6 : 0) * dt);
  }

  private walk(dt: number): void {
    this.mood = 'walking';
    let budget = WALK_SPEED * dt;
    while (budget > 0 && this.path.length > 0) {
      const next = this.path[0]!;
      const tx = next.i + 0.5;
      const ty = next.j + 0.5;
      const dx = tx - this.x;
      const dy = ty - this.y;
      const d = Math.hypot(dx, dy);
      if (d <= budget) {
        this.x = tx;
        this.y = ty;
        budget -= d;
        this.path.shift();
      } else {
        this.x += (dx / d) * budget;
        this.y += (dy / d) * budget;
        budget = 0;
      }
    }
    if (this.path.length === 0) this.arrive();
  }

  private arrive(): void {
    const goal = this.goal;
    this.goal = null;
    if (goal !== null) {
      this.x = goal.i + 0.5;
      this.y = goal.j + 0.5;
    }
    if (goal?.kind === 'lounger') this.mood = 'lying';
    else if (goal?.kind === 'telescope') this.mood = 'looking';
    else this.mood = 'standing';
  }
}

export function moodText(mood: Mood): string {
  switch (mood) {
    case 'standing':
      return 'Standing on the sand.';
    case 'walking':
      return 'Strolling along the beach.';
    case 'lying':
      return 'Lying on the lounger, watching the ships.';
    case 'looking':
      return 'Looking through the telescope at the ships.';
  }
}
