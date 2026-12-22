// Where a graph's vertices are drawn: the graph is scaled to a box so that every vertex, with the
// widest ring drawn around it, stays inside the room the box has. Pure, so a test reads the same
// places the plate draws.

/** The widest mark around a plain vertex (the ring of the last one touched), past its radius. */
export const LAST_RING = 7;
/** The ring of a marked or frontier vertex, past that vertex's own radius. */
export const STATE_RING = 3;
/** A vertex sized by its value is drawn at SIZE_MIN to SIZE_MIN + SIZE_SPAN plain radii. */
export const SIZE_MIN = 0.55;
export const SIZE_SPAN = 1.6;
/** Half the thickest ring's line. */
const LINE = 1;

export interface Box { x: number; y: number; w: number; h: number }

/** The plain vertex radius for `n` vertices in a box. */
export const radius = (box: Box, n: number): number =>
  Math.max(2.2, Math.min(9, Math.min(box.w, box.h) / (Math.sqrt(n) * 4.2)));

/** How far from its centre a vertex and its rings can reach. */
export const reach = (rad: number, sized: boolean): number =>
  Math.max(rad + LAST_RING, (sized ? SIZE_MIN + SIZE_SPAN : 1) * rad + STATE_RING) + LINE;

/** The scale and offset that fit the bounds to the box, centred. */
export interface Placement { scale: number; ox: number; oy: number; rad: number }

/**
 * Fit the bounds of `n` vertices to `box`. `room` is the free space around the box: a vertex on
 * the bounds sits on the box's edge while its rings fit the room, and further in when they do not
 * (a phone's canvas leaves 8 px where a vertex and its ring take 17).
 */
export function place(box: Box, room: number, n: number, sized: boolean,
  x0: number, x1: number, y0: number, y1: number): Placement {
  const rad = radius(box, n);
  const inset = Math.max(0, reach(rad, sized) - room);
  const w = Math.max(1, box.w - 2 * inset); const h = Math.max(1, box.h - 2 * inset);
  const spanX = Math.max(1e-9, x1 - x0); const spanY = Math.max(1e-9, y1 - y0);
  const scale = Math.min(w / spanX, h / spanY);
  return {
    scale, rad,
    ox: box.x + (box.w - spanX * scale) / 2 - x0 * scale,
    oy: box.y + (box.h - spanY * scale) / 2 - y0 * scale,
  };
}

/** The room a name's letter takes, in text sizes: the drawn names average up to 0.45, so this is ample. */
export const GLYPH = 0.55;

/**
 * Where a vertex's name is written, centred on x with its top at y: under the vertex, moved in from
 * the side edges of `box` and its `room`, and over the vertex where there is no room below.
 */
export function nameAt(box: Box, room: number, name: string, size: number, x: number, y: number, rad: number): { x: number; y: number } {
  const half = (name.length * size * GLYPH) / 2;
  const left = box.x - room + half; const right = box.x + box.w + room - half;
  const below = y + rad + 2;
  return {
    x: left > right ? box.x + box.w / 2 : Math.min(right, Math.max(left, x)),
    y: below + size > box.y + box.h + room ? y - rad - 2 - size : below,
  };
}
