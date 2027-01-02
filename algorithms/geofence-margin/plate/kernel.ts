import { dots, line, poly, type GeometryKernel, type Mark, type Pt } from '../../../src/engines/geometry/trace';

const COLOUR = { inside: 0.85, outside: 0.1, unknown: 0.5 } as const;
export type Side = keyof typeof COLOUR;
export const FENCES = ['polygon', 'hole', 'circle', 'corridor'] as const;
export type Fence = (typeof FENCES)[number];

/** The rings a fence is made of: the outline, and for `hole` a copy at 0.4 of its size about the
 * centre, which a star-shaped outline holds whole. A corridor's path is the outline left open. */
export function ringsOf(fence: Fence, outline: Pt[], centre: Pt): Pt[][] {
  if (fence === 'circle') return [];
  if (fence !== 'hole') return [outline];
  return [outline, outline.map((p) => ({ x: centre.x + 0.4 * (p.x - centre.x), y: centre.y + 0.4 * (p.y - centre.y) }))];
}

// One signed number per position: metres inside the fence, negative outside. A circle's is the
// radius minus the distance to the centre; a polygon's is the distance to its nearest edge, signed
// by the parity of the crossings of a ray to the right over every ring; a corridor's is its half
// width minus the distance to its path. The side is decided only beyond hysteresis + accuracy. One
// unit of the plane is a metre here; the package measures on the globe.
export const kernel: GeometryKernel = {
  task: 'geofence',
  input: 'polygon',
  shapes: ['star'],
  n: { min: 1, max: 400, value: 80, step: 1, label: 'Positions' },
  params: [
    {
      kind: 'select', key: 'fence', label: 'Fence', value: 'hole',
      options: [
        { value: 'polygon', label: 'Polygon' }, { value: 'hole', label: 'Polygon with a hole' },
        { value: 'circle', label: 'Circle' }, { value: 'corridor', label: 'Corridor along a path' },
      ],
    },
    { kind: 'range', key: 'm', label: 'Vertices', min: 6, max: 60, step: 1, value: 14 },
    { kind: 'range', key: 'size', label: 'Radius or half width (m)', min: 20, max: 440, step: 10, value: 120 },
    { kind: 'range', key: 'hysteresis', label: 'Hysteresis (m)', min: 0, max: 60, step: 5, value: 15 },
    { kind: 'range', key: 'accuracy', label: 'Accuracy of a position (m)', min: 0, max: 120, step: 5, value: 25 },
  ],
  counters: [['edge', 'Edges examined'], ['inside', 'Inside'], ['outside', 'Outside'], ['unknown', 'Unknown']],
  scaling: [8, 16, 32, 64, 128, 256],
  *run(g) {
    const fence = (FENCES as readonly string[]).includes(String(g.params.fence)) ? g.params.fence as Fence : 'hole';
    const size = Number(g.params.size ?? 120);
    const accuracy = Number(g.params.accuracy ?? 25);
    const band = Number(g.params.hysteresis ?? 15) + accuracy;
    const { box } = g.input;
    const centre = { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 };
    const rings = ringsOf(fence, g.input.polygon, centre);
    const closed = fence !== 'corridor';
    const ground: Mark[] = fence === 'circle'
      ? [{ t: 'o', x: centre.x, y: centre.y, rad: size, fill: true, c: 0.6, a: 35 }, { t: 'o', x: centre.x, y: centre.y, rad: size, c: 0.6, w: 1.5 }]
      : rings.map((r) => poly(r, { close: closed, c: 0.6, w: 1.5 }));
    if (fence === 'corridor') {
      // the corridor's border: a circle at every point of the path and a line on either side of it
      rings[0].forEach((b, i) => {
        ground.push({ t: 'o', x: b.x, y: b.y, rad: size, c: 0.6, a: 60 });
        if (i === 0) return;
        const a = rings[0][i - 1];
        const k = size / Math.max(Math.hypot(b.x - a.x, b.y - a.y), 1e-9);
        for (const s of [k, -k]) {
          const [ox, oy] = [-(b.y - a.y) * s, (b.x - a.x) * s];
          ground.push(line({ x: a.x + ox, y: a.y + oy }, { x: b.x + ox, y: b.y + oy }, { c: 0.6, a: 60, w: 1 }));
        }
      });
    }
    g.base(ground);

    const groups: Record<Side, Pt[]> = { inside: [], outside: [], unknown: [] };
    const settled = (): Mark[] => (Object.keys(groups) as Side[]).flatMap((s) => dots(groups[s], { c: COLOUR[s], r: 3, a: 220 }));
    const result: { margin: number; side: Side }[] = [];
    for (const p of g.input.points) {
      let nearest = Infinity;
      let foot = centre;
      let odd = false;
      if (fence === 'circle') {
        g.count('edge');
        nearest = g.dist(centre, p);
      }
      for (const ring of rings) {
        for (let i = closed ? 0 : 1; i < ring.length; i++) {
          g.count('edge');
          const a = ring[(i + ring.length - 1) % ring.length]; const b = ring[i];
          const [dx, dy] = [b.x - a.x, b.y - a.y];
          const len2 = dx * dx + dy * dy;
          // the nearest point of a segment is never past its ends
          const t = len2 > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
          const at = { x: a.x + t * dx, y: a.y + t * dy };
          const d = g.dist(at, p);
          if (d < nearest) { nearest = d; foot = at; }
          if (a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) * dx) / dy) odd = !odd;
        }
      }
      const margin = fence === 'circle' || fence === 'corridor' ? size - nearest : odd ? nearest : -nearest;
      const side: Side = margin > band ? 'inside' : margin < -band ? 'outside' : 'unknown';
      result.push({ margin, side });
      g.count(side);
      yield;
      groups[side].push(p);
      g.frame(() => [...settled(), line(p, foot, { c: COLOUR[side], w: 2 }), { t: 'o', x: p.x, y: p.y, rad: accuracy, c: COLOUR[side], a: 160 },
        ...dots([p], { c: COLOUR[side], r: 5 })], `margin ${margin.toFixed(1)} m, band ±${band} m: ${side === 'inside' ? 'inside' : side === 'outside' ? 'outside' : 'unknown'}`);
    }
    g.last(settled, 'every position judged');
    const least = Math.min(...result.map((r) => Math.abs(r.margin)));
    return {
      result,
      rows: [
        { label: 'Nearest to the boundary', value: `${least.toFixed(1)} m` },
        { label: 'Not decided', value: `${groups.unknown.length} of ${result.length} positions` },
      ],
    };
  },
};
