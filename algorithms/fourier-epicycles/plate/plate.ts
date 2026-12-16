import { mix, paletteParam, ramp } from '../../../src/core/palette';
import { optionId } from '../../../src/core/data';
import { bool, num, str, type PlateCode } from '../../../src/core/plate';
import { dft, evaluate, resample, rmsError, type Term } from './dft';
import { drawable, frame, fromTable, keyEdit, MIN_POINTS, PATH_ID, simplify, toCsv, toUnits,
  type Point } from './drawing';

/** The path's default number of samples, and the frames one turn takes at speed 1. */
export const SAMPLES = 256;

type Shape = [Float64Array, Float64Array];

function parametric(f: (t: number) => [number, number], n: number): Shape {
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  for (let j = 0; j < n; j++) [xs[j], ys[j]] = f(j / n);
  return [xs, ys];
}

function polygon(k: number, inner: number, rnd: () => number, jitter: number, n: number): Shape {
  const pts: [number, number][] = [];
  for (let i = 0; i < k * (inner > 0 ? 2 : 1); i++) {
    const r = inner > 0 && i % 2 === 1 ? inner : 1;
    const a = -Math.PI / 2 + (i * Math.PI * 2) / (k * (inner > 0 ? 2 : 1));
    const w = 1 + (rnd() - 0.5) * jitter;
    pts.push([Math.cos(a) * r * w, Math.sin(a) * r * w]);
  }
  return resample(pts, n);
}

/** Shapes normalised to roughly [-1, 1], sampled at n points; y grows downwards like the canvas.
 * The seeded blob draws its jitter per vertex, so every n draws the same random numbers. */
export function shape(id: string, rnd: () => number, n = SAMPLES): Shape {
  switch (id) {
    case 'square':
      return polygon(4, 0, rnd, 0, n);
    case 'star':
      return polygon(5, 0.42, rnd, 0, n);
    case 'trefoil':
      return parametric((t) => {
        const a = 2 * Math.PI * t;
        const r = 0.35 + 0.65 * Math.cos(3 * a) ** 2;
        return [r * Math.cos(a), r * Math.sin(a)];
      }, n);
    case 'blob':
      return polygon(9, 0, rnd, 0.9, n);
    default: {
      // the classic heart curve, scaled into the unit box
      return parametric((t) => {
        const a = 2 * Math.PI * t;
        const x = 16 * Math.sin(a) ** 3;
        const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
        return [x / 17, -y / 17];
      }, n);
    }
  }
}

/** The second-largest circle's radius over the largest's, and its frequency: the first ratio of
 * the series, which a known curve fixes in closed form (the heart's 6/25, the trefoil's 13/54, the
 * sampled square's sin²(π/N)/sin²(3π/N)). */
export function secondCircle(terms: Term[]): string {
  if (terms.length < 2 || terms[0].amp === 0) return '– (one circle)';
  return `${(terms[1].amp / terms[0].amp).toFixed(6)} at f = ${terms[1].freq}`;
}

/** What the canvas says to a screen reader and to a keyboard: how to draw on it. */
export const DRAW_LABEL = 'Draw a closed curve for the epicycles: drag with a pointer or a finger, '
  + 'or with the keys, the arrows move the pen (Shift: farther), Enter or Space adds a point, '
  + 'Backspace removes the last, Home centres the pen, Delete or Escape returns to the chosen curve.';

export const fourierEpicycles: PlateCode = {
  id: 'fourier-epicycles',
  mode: '2d',
  aspect: 16 / 10,
  thumbnailFrames: 180,
  params: [
    {
      kind: 'select', key: 'shape', label: 'Curve', value: 'heart', rebuild: true,
      options: [
        { value: 'heart', label: 'Heart' },
        { value: 'square', label: 'Square' },
        { value: 'star', label: 'Star' },
        { value: 'trefoil', label: 'Trefoil' },
        { value: 'blob', label: 'Seeded blob' },
      ],
    },
    {
      // the DFT of the samples runs once, in setup: a new count rebuilds it
      kind: 'select', key: 'samples', label: 'Samples of the path', value: String(SAMPLES), rebuild: true,
      options: [64, 128, SAMPLES].map((n) => ({ value: String(n), label: `${n} samples` })),
    },
    { kind: 'range', key: 'terms', label: 'Terms', min: 1, max: SAMPLES, step: 1, value: 24 },
    { kind: 'range', key: 'speed', label: 'Speed', min: 0.1, max: 4, step: 0.1, value: 1 },
    { kind: 'toggle', key: 'circles', label: 'Show circles', value: true },
    { kind: 'toggle', key: 'target', label: 'Show the target curve', value: true },
    paletteParam('ember'),
  ],
  pace: { kind: 'stream', emergent: 'the epicycles turn in continuous time: its speed scales simulated time' },
  create(p, ctx) {
    const params = ctx.params;
    let xs: Float64Array;
    let ys: Float64Array;
    let terms: Term[] = [];
    let t = 0;
    let trail: [number, number][] = [];
    let lastCount = -1;
    let error = 0;
    let size = 1;
    let second = '';
    /** The reader's curve the plate runs on (the declared input `path`), or null for the chosen one. */
    let mine: Point[] | null = null;
    /** Points entered with the keys that do not make a curve yet. */
    let draft: Point[] | null = null;
    /** The stroke a pointer is drawing now. */
    let stroke: Point[] | null = null;
    let pen: Point = [0, 0];
    let canvas: HTMLCanvasElement | null = null;
    const off = new AbortController();

    /** The samples of the curve shown (the reader's or the chosen one) and their transform. */
    function transform(): void {
      [xs, ys] = mine ? resample(mine, num(params, 'samples')) : shape(str(params, 'shape'), ctx.rnd, num(params, 'samples'));
      terms = dft(xs, ys);
      let sum = 0;
      for (let j = 0; j < xs.length; j++) sum += xs[j] ** 2 + ys[j] ** 2;
      size = Math.sqrt(sum / xs.length);
      second = secondCircle(terms);
      t = 0;
      trail = [];
      lastCount = -1;
    }

    /** Draw again now when the stage is paused, so an edit shows at once. */
    function poke(): void {
      if (!p.isLooping()) p.redraw();
    }

    /** Run on the reader's points and hand them to the page (the link and the data card), or keep a draft. */
    function take(points: Point[]): void {
      if (!drawable(points)) { draft = points; return; }
      mine = points;
      draft = null;
      transform();
      ctx.offer?.(PATH_ID, toCsv(points));
    }

    /** Withdraw the reader's curve: the page returns the select to its default, which runs again. */
    function withdraw(): void {
      mine = null;
      draft = null;
      ctx.offer?.(PATH_ID, null);
      transform();
    }

    /** The canvas takes a pointer, a finger and the keys: only on the plate's own page. */
    function listen(c: HTMLCanvasElement): void {
      const signal = off.signal;
      c.tabIndex = 0;
      c.setAttribute('role', 'application');
      c.setAttribute('aria-label', DRAW_LABEL);
      const at = (e: PointerEvent): Point => {
        const r = c.getBoundingClientRect();
        return toUnits(frame(ctx.width, ctx.height), ((e.clientX - r.left) * ctx.width) / r.width,
          ((e.clientY - r.top) * ctx.height) / r.height);
      };
      c.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        c.setPointerCapture(e.pointerId);
        stroke = [at(e)];
      }, { signal });
      c.addEventListener('pointermove', (e) => {
        if (!stroke) return;
        const q = at(e);
        const last = stroke[stroke.length - 1];
        if (Math.hypot(q[0] - last[0], q[1] - last[1]) >= 0.01) stroke.push(q);
        poke();
      }, { signal });
      c.addEventListener('pointerup', (e) => {
        if (!stroke) return;
        const done = simplify([...stroke, at(e)]);
        stroke = null;
        if (done) { pen = done[done.length - 1]; take(done); }
        poke();
      }, { signal });
      c.addEventListener('pointercancel', () => { stroke = null; poke(); }, { signal });
      c.addEventListener('keydown', (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const from = draft ?? mine ?? [];
        const r = keyEdit(pen, from, e.key, e.shiftKey);
        if (!r) return;
        // the page's shortcuts (Space pauses, the arrows change the plate) wait while the pen has the keys
        e.preventDefault();
        e.stopPropagation();
        pen = r.pen;
        if (r.withdraw) withdraw();
        else if (r.points !== from) take(r.points);
        poke();
      }, { signal });
      for (const ev of ['focus', 'blur'] as const) c.addEventListener(ev, poke, { signal });
    }

    return {
      setup() {
        const id = optionId(params.shape);
        const table = id === PATH_ID ? ctx.data?.(PATH_ID) ?? null : null;
        mine = table ? fromTable(table) : null;
        if (mine?.length) pen = mine[mine.length - 1];
        transform();
        if (ctx.thumbnail || ctx.interactive === false) return;
        const c = (p.drawingContext as CanvasRenderingContext2D | undefined)?.canvas;
        if (c && typeof c.addEventListener === 'function') { canvas = c; listen(c); }
      },
      dispose() {
        off.abort();
      },
      draw() {
        const count = Math.max(1, Math.min(terms.length, Math.round(num(params, 'terms'))));
        if (count !== lastCount) {
          error = rmsError(terms, count, xs, ys);
          lastCount = count;
          trail = [];
        }
        const pal = ctx.palette();
        const scale = Math.min(ctx.width, ctx.height) * 0.36;
        const cx = ctx.width * 0.5;
        const cy = ctx.height * 0.5;
        p.background(...ctx.bg);
        // a finger on the canvas draws instead of scrolling the page
        if (canvas && canvas.style.touchAction !== 'none') canvas.style.touchAction = 'none';

        if (bool(params, 'target')) {
          p.noFill();
          p.stroke(...mix(ctx.bg, ctx.fg, 0.18));
          p.strokeWeight(1);
          p.beginShape();
          for (let j = 0; j < xs.length; j++) p.vertex(cx + xs[j] * scale, cy + ys[j] * scale);
          p.endShape(p.CLOSE);
        }

        // the chain: each circle centred on the tip of the previous one
        let x = cx;
        let y = cy;
        const showCircles = bool(params, 'circles');
        for (let i = 0; i < count; i++) {
          const term = terms[i];
          const a = 2 * Math.PI * term.freq * t + term.phase;
          const r = term.amp * scale;
          const nx = x + r * Math.cos(a);
          const ny = y + r * Math.sin(a);
          if (showCircles && r > 0.4) {
            const c = mix(ctx.bg, ctx.fg, i === 0 ? 0.3 : Math.max(0.08, 0.3 - i * 0.004));
            p.noFill();
            p.stroke(...c);
            p.strokeWeight(1);
            p.circle(x, y, 2 * r);
            p.stroke(...mix(ctx.bg, ctx.fg, 0.55));
            p.line(x, y, nx, ny);
          }
          x = nx;
          y = ny;
        }
        trail.push([x, y]);
        // the trail and the turn are counted in frames, the same at every sample count
        if (trail.length > SAMPLES * 1.5) trail.shift();

        p.noFill();
        p.strokeWeight(2);
        for (let k = 1; k < trail.length; k++) {
          const c = ramp(pal, k / trail.length);
          p.stroke(c[0], c[1], c[2], 60 + (195 * k) / trail.length);
          p.line(trail[k - 1][0], trail[k - 1][1], trail[k][0], trail[k][1]);
        }
        p.noStroke();
        p.fill(...ctx.fg);
        p.circle(x, y, 6);

        // the reader's hand: the stroke being drawn, and the pen with its points while the keys draw
        const focused = !!canvas && canvas.ownerDocument?.activeElement === canvas;
        if (stroke) {
          p.noFill();
          p.stroke(...ctx.fg);
          p.strokeWeight(2);
          p.beginShape();
          for (const [u, v] of stroke) p.vertex(cx + u * scale, cy + v * scale);
          p.endShape();
        }
        if (focused) {
          p.noStroke();
          p.fill(...ramp(pal, 0.85));
          for (const [u, v] of draft ?? mine ?? []) p.circle(cx + u * scale, cy + v * scale, 7);
          const [u, v] = pen;
          p.stroke(...ctx.fg);
          p.strokeWeight(2);
          p.noFill();
          p.circle(cx + u * scale, cy + v * scale, 14);
          p.line(cx + u * scale - 11, cy + v * scale, cx + u * scale + 11, cy + v * scale);
          p.line(cx + u * scale, cy + v * scale - 11, cx + u * scale, cy + v * scale + 11);
        }

        t += (num(params, 'speed') / SAMPLES) * (ctx.thumbnail ? 2 : 1);
        if (t >= 1) t -= 1;

        const [ex, ey] = evaluate(terms, count, 0);
        // a curve of no size (every point at the centre) reads 0 rather than 0 / 0
        const rel = (v: number) => (size > 0 ? v / size : 0);
        ctx.stats([
          ...(draft ? [{ label: 'Input', value: `your points, ${draft.length}: add ${MIN_POINTS - draft.length} more for a curve` }]
            : mine ? [{ label: 'Input', value: `your data, ${mine.length} points` }] : []),
          ...(focused ? [{ label: 'Pen', value: `(${pen[0].toFixed(2)}, ${pen[1].toFixed(2)})` }] : []),
          { label: 'terms', value: `${count} of ${terms.length}` },
          { label: 'RMS error / size', value: `${(size > 0 ? (100 * error) / size : 0).toFixed(2)} %` },
          { label: 'largest circle', value: `f = ${terms[0].freq}, r = ${rel(terms[0].amp).toFixed(3)}` },
          { label: 'start point', value: `(${ex.toFixed(3)}, ${ey.toFixed(3)})` },
          { label: 'second circle / largest', value: second },
        ]);
      },
    };
  },
};

export default fourierEpicycles;
