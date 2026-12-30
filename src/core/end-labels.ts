// Where the names at the ends of a chart's lines stand. A name belongs beside its line's last point;
// lines that end together would print their names on one another, so those that share the place are
// moved apart, in the order of their lines and inside the plot.

/** A name beside the last point of its line: the point in pixels, and the room the name takes. */
export interface EndLabel { x: number; y: number; width: number }

/** How far each name moves down (up if negative) so that none covers another between top and bottom. */
export function spread(labels: readonly EndLabel[], height: number, top: number, bottom: number): number[] {
  const order = labels.map((_, i) => i).sort((a, b) => labels[a].y - labels[b].y || a - b);
  const at = labels.map((l) => l.y);
  const meet = (a: number, b: number) => labels[a].x < labels[b].x + labels[b].width && labels[b].x < labels[a].x + labels[a].width;
  /** Each name in turn keeps clear of those before it; sign 1 moves down from the top, -1 up from the bottom. */
  const pass = (names: number[], sign: 1 | -1, edge: number) => names.forEach((i, n) => {
    for (const j of names.slice(0, n)) if (meet(i, j)) at[i] = sign * Math.max(sign * at[i], sign * at[j] + height);
    at[i] = sign * Math.max(sign * at[i], sign * edge);
  });
  pass(order, 1, top);
  pass([...order].reverse(), -1, bottom);
  return at.map((y, i) => y - labels[i].y);
}
