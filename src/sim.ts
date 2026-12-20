import { findPath, type Cell, type Prop } from './world';

export type Mood = 'standing' | 'walking' | 'lying' | 'looking' | 'eating' | 'toilet';

/** Each need runs from 0 to 100. */
export interface Needs {
  relax: number;
  fun: number;
  energy: number;
  food: number;
  bladder: number;
}

const WALK_SPEED = 2.8; // tiles per second
const EAT_TIME = 3; // seconds at the bar
const TOILET_TIME = 3; // seconds in the toilet

function clamp(v: number): number {
  return Math.min(100, Math.max(0, v));
}

/** The Sim: walks to a tile, and uses a lounger, the luneta, the bar or the toilet when it gets there. */
export class Sim {
  /** Position in tile units, at the centre of a tile when standing still. */
  x = 10.5;
  y = 12.5;
  mood: Mood = 'standing';
  readonly needs: Needs = { relax: 70, fun: 60, energy: 90, food: 80, bladder: 85 };
  /** Grows while walking; the renderer uses it to swing the legs. */
  stride = 0;
  private path: Cell[] = [];
  private goal: Prop | null = null;
  /** Seconds left in an action (eating, using the toilet). */
  private busy = 0;

  /** Walks to a tile. The optional prop is used once the Sim arrives. Returns false if there is no way there. */
  goTo(tile: Cell, prop: Prop | null): boolean {
    const path = findPath({ i: Math.floor(this.x), j: Math.floor(this.y) }, tile);
    if (path === null) return false;
    this.path = path;
    this.goal = prop;
    this.busy = 0; // a new order cancels whatever the Sim was doing
    if (path.length === 0) this.arrive();
    return true;
  }

  update(dt: number, shipsInView: number): void {
    if (this.path.length > 0) this.walk(dt);
    if (this.mood === 'walking') this.stride += dt * 9;

    if (this.busy > 0) {
      this.busy -= dt;
      if (this.busy <= 0) this.mood = 'standing';
    }

    const n = this.needs;
    const m = this.mood;
    const lying = m === 'lying';
    const looking = m === 'looking';
    const walking = m === 'walking';
    // Needs fall slowly, so one round of the bay can top them all up before any drops below 99.
    n.relax = clamp(n.relax + (lying ? 12 : -0.03) * dt);
    n.fun = clamp(n.fun + ((looking ? 12 : 0) + (lying || looking ? 0.8 * shipsInView : 0) - 0.03) * dt);
    n.energy = clamp(n.energy + (lying ? 8 : walking ? -0.1 : 0) * dt);
    n.food = clamp(n.food + (m === 'eating' ? 40 : -0.02) * dt);
    n.bladder = clamp(n.bladder + (m === 'toilet' ? 50 : -0.02) * dt);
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
    if (goal !== null && (goal.kind === 'lounger' || goal.kind === 'luneta')) {
      this.x = goal.i + 0.5;
      this.y = goal.j + 0.5;
    }
    switch (goal?.kind) {
      case 'lounger':
        this.mood = 'lying';
        break;
      case 'luneta':
        this.mood = 'looking';
        break;
      case 'bar':
        this.mood = 'eating';
        this.busy = EAT_TIME;
        break;
      case 'toilet':
        this.mood = 'toilet';
        this.busy = TOILET_TIME;
        break;
      default:
        this.mood = 'standing';
    }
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
      return 'Looking through the luneta at the ships.';
    case 'eating':
      return 'Eating a snack at the beach bar.';
    case 'toilet':
      return 'In the toilet.';
  }
}
