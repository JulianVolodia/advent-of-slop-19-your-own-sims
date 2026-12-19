/** Width of one tile in CSS pixels at scale 1. Tiles are twice as wide as they are tall (2:1 isometric). */
export const TILE_W = 60;
export const HALF_W = TILE_W / 2;
export const HALF_H = TILE_W / 4;

export interface Vec {
  x: number;
  y: number;
}

/** Where the grid sits on the canvas and how large a tile is drawn. */
export interface Camera {
  originX: number;
  originY: number;
  scale: number;
}

/** World (tile) coordinates to screen pixels. Tile (0, 0) is the top corner of the diamond. */
export function toScreen(x: number, y: number, cam: Camera): Vec {
  return {
    x: cam.originX + (x - y) * HALF_W * cam.scale,
    y: cam.originY + (x + y) * HALF_H * cam.scale,
  };
}

/** Screen pixels back to world (tile) coordinates. The exact inverse of toScreen. */
export function toWorld(sx: number, sy: number, cam: Camera): Vec {
  const a = (sx - cam.originX) / (HALF_W * cam.scale); // x - y
  const b = (sy - cam.originY) / (HALF_H * cam.scale); // x + y
  return { x: (a + b) / 2, y: (b - a) / 2 };
}
