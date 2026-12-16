// The reader's own curve (#73): a stroke drawn with a pointer or a finger, or a path entered point
// by point with the keys, turned into the plate's declared input `path` (ADR 0010, the entry's
// `data`), so the page validates it with the shared parser, the data card shows and edits it as
// text, and a copied link carries it. Pure functions only: the plate wires them to its canvas.

export type Point = [number, number];

/** The declared input's id (algorithms/fourier-epicycles/README.md, `data`). */
export const PATH_ID = 'path';
/** The bound of either coordinate, in the plate's units (the declaration's min and max). */
export const BOUND = 2.5;
/** The most points a drawn stroke keeps, so that its text fits the link (the declaration's url_bytes). */
export const MAX_STROKE = 64;
/** The most points the keys add (the declaration's rows.max). */
export const MAX_ROWS = 512;
/** The fewest points that make a closed curve (the declaration's rows.min). */
export const MIN_POINTS = 3;
/** A stroke shorter than this, in the plate's units, is a tap and not a curve. */
export const MIN_LENGTH = 0.05;
/** How far an arrow key moves the pen, in the plate's units, and with Shift held. */
export const STEP = 0.05;
export const BIG_STEP = 0.25;

/** Where the plate draws: the centre of the canvas and the pixels of one unit. */
export interface Frame { cx: number; cy: number; scale: number }

/** The plate's frame on a canvas of this size: the same one its curves are drawn in. */
export function frame(width: number, height: number): Frame {
  return { cx: width * 0.5, cy: height * 0.5, scale: Math.min(width, height) * 0.36 };
}

/** A coordinate as the link writes it: three decimals, inside the bound, never −0. */
export function tidy(v: number): number {
  const r = Math.round(Math.max(-BOUND, Math.min(BOUND, v)) * 1000) / 1000;
  return r === 0 ? 0 : r;
}

/** A canvas pixel in the plate's units. */
export function toUnits(f: Frame, px: number, py: number): Point {
  return [tidy((px - f.cx) / f.scale), tidy((py - f.cy) / f.scale)];
}

/** The length of an open polyline. */
export function pathLength(pts: Point[]): number {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return s;
}

/** The points without a point equal to the one before it. */
function distinct(pts: Point[]): Point[] {
  return pts.filter((q, i) => i === 0 || q[0] !== pts[i - 1][0] || q[1] !== pts[i - 1][1]);
}

/**
 * A drawn stroke as the plate's input: at most `max` points evenly spaced along it (the stroke
 * as it is when it has fewer), each tidied. Null for a tap or a stroke of fewer than three
 * distinct points: nothing to transform.
 */
export function simplify(stroke: Point[], max = MAX_STROKE): Point[] | null {
  const pts = distinct(stroke.map(([x, y]) => [tidy(x), tidy(y)] as Point));
  const total = pathLength(pts);
  if (pts.length < MIN_POINTS || total < MIN_LENGTH) return null;
  if (pts.length <= max) return pts;
  const out: Point[] = [];
  let seg = 0;
  let acc = 0;
  for (let j = 0; j < max; j++) {
    const d = (j / (max - 1)) * total;
    let len = Math.hypot(pts[seg + 1][0] - pts[seg][0], pts[seg + 1][1] - pts[seg][1]);
    while (acc + len < d && seg < pts.length - 2) {
      acc += len;
      seg++;
      len = Math.hypot(pts[seg + 1][0] - pts[seg][0], pts[seg + 1][1] - pts[seg][1]);
    }
    const u = len > 0 ? Math.min(1, (d - acc) / len) : 0;
    out.push([tidy(pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * u), tidy(pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * u)]);
  }
  const kept = distinct(out);
  return kept.length >= MIN_POINTS ? kept : null;
}

/** The points as the declared input's text: a header of its keys, one row per point. */
export function toCsv(pts: Point[]): string {
  return ['x,y', ...pts.map(([x, y]) => `${x},${y}`)].join('\n');
}

/** A validated table of the declared input (columns x, y) as points. */
export function fromTable(t: { values: ArrayLike<number>[]; rows: number }): Point[] {
  return Array.from({ length: t.rows }, (_, i) => [t.values[0][i], t.values[1][i]] as Point);
}

/** True when the points enclose some length: a curve the transform can draw. */
export function drawable(pts: Point[] | null): pts is Point[] {
  return !!pts && pts.length >= MIN_POINTS && pathLength(pts) > 0;
}

/** What a key did to the path being entered: the new pen and points, and whether to withdraw it. */
export interface KeyResult { pen: Point; points: Point[]; withdraw: boolean }

/**
 * The keyboard way to enter and edit a path (WCAG 2.1.1): the arrows move a pen (Shift: farther),
 * Enter or Space adds the pen's point, Backspace takes the last point back, Delete or Escape
 * withdraws the drawing (the plate returns to its chosen curve) and Home brings the pen to the
 * centre. Null for any other key, which the page keeps for its shortcuts.
 */
export function keyEdit(pen: Point, points: Point[], key: string, shift: boolean): KeyResult | null {
  const step = shift ? BIG_STEP : STEP;
  const move = (dx: number, dy: number): KeyResult => ({ pen: [tidy(pen[0] + dx), tidy(pen[1] + dy)], points, withdraw: false });
  switch (key) {
    case 'ArrowLeft': return move(-step, 0);
    case 'ArrowRight': return move(step, 0);
    case 'ArrowUp': return move(0, -step);
    case 'ArrowDown': return move(0, step);
    case 'Home': return { pen: [0, 0], points, withdraw: false };
    case 'Enter':
    case ' ': {
      const last = points[points.length - 1];
      const same = last && last[0] === pen[0] && last[1] === pen[1];
      return { pen, points: same || points.length >= MAX_ROWS ? points : [...points, pen], withdraw: false };
    }
    case 'Backspace': return { pen, points: points.slice(0, -1), withdraw: false };
    case 'Delete':
    case 'Escape': return { pen, points: [], withdraw: true };
    default: return null;
  }
}
