import { mix, paletteParam, ramp } from '../../../src/core/palette';
import { bool, num, str, type PlateCode } from '../../../src/core/plate';
import { dft, evaluate, resample, rmsError, type Term } from './dft';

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

    return {
      setup() {
        [xs, ys] = shape(str(params, 'shape'), ctx.rnd, num(params, 'samples'));
        terms = dft(xs, ys);
        let sum = 0;
        for (let j = 0; j < xs.length; j++) sum += xs[j] ** 2 + ys[j] ** 2;
        size = Math.sqrt(sum / xs.length);
        second = secondCircle(terms);
        t = 0;
        trail = [];
        lastCount = -1;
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

        t += (num(params, 'speed') / SAMPLES) * (ctx.thumbnail ? 2 : 1);
        if (t >= 1) t -= 1;

        const [ex, ey] = evaluate(terms, count, 0);
        ctx.stats([
          { label: 'terms', value: `${count} of ${terms.length}` },
          { label: 'RMS error / size', value: `${((100 * error) / size).toFixed(2)} %` },
          { label: 'largest circle', value: `f = ${terms[0].freq}, r = ${(terms[0].amp / size).toFixed(3)}` },
          { label: 'start point', value: `(${ex.toFixed(3)}, ${ey.toFixed(3)})` },
          { label: 'second circle / largest', value: second },
        ]);
      },
    };
  },
};

export default fourierEpicycles;
