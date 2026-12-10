// Colour matching: two spectra the eye cannot tell apart. The reader builds a target spectrum from
// lights, boxes, a lit surface or a measured file; three primaries are mixed to match it, by a 3×3
// solve or by hand; the plate computes both spectra's XYZ through the CIE 1931 observer (as Wyman,
// Sloan and Shirley's analytic fit, no table) and says whether they are a metamer pair. A still
// diagram of the controls; every claimed readout is checked against a closed form that never sees
// the sampled spectra.
import { optionId } from '../../../src/core/data';
import { paletteParam, ramp } from '../../../src/core/palette';
import { num, str, type PlateCode, type Stat } from '../../../src/core/plate';
import {
  at, chromaticity, cmf, N, observer, primaryMatrix, solve3, STEP, tristimulus, type XYZ,
} from './cmf';
import { cramer, gaussianXYZ, insideTriangle, lobeAreas, xyOf } from './closed';

/** The readouts the entry's claims name. */
export const R = {
  input: 'Input',
  targetXYZ: 'target XYZ',
  targetXY: 'target chromaticity x, y',
  mixXYZ: 'mixture XYZ',
  mixXY: 'mixture chromaticity x, y',
  weights: 'weights of the three primaries',
  least: 'least weight',
  verdict: 'metamer pair',
  differ: 'the spectra differ by, of the target\'s power',
  match: 'mixture XYZ against the target\'s, over the terms\' sizes',
  linear: 'XYZ of the sum against the sum of XYZs, over their sizes',
  erf: 'target XYZ against the closed form (erf)',
  cramer: 'weights against Cramer\'s rule on the closed forms',
  triangle: 'target inside the primaries\' triangle (closed form)',
  signs: 'weights\' signs against the triangle test, disagreements',
  white: 'the fit\'s white point, from its lobes\' areas',
  lobes: 'target chromaticity against the lobes\' areas',
} as const;

/** Illuminant A's colour temperature: Planck's law at 2856 K, a formula, not a table. */
const ILLUMINANT_A = 2856;
/** The diffuse floor of the lit surface's reflectance, and the share its bands take above it. */
const FLOOR = 0.04;
/** A manual mixture matches when its XYZ is within this fraction of the target's. */
const MANUAL_MATCH = 1e-3;
/** Wavelengths drawn: the visible band of the grid. */
const DRAW_LO = 380;
const DRAW_HI = 780;

const exp = (x: number) => x.toExponential(2);
const f5 = (x: number) => x.toFixed(5);
const triple = (c: XYZ) => `${f5(c[0])}, ${f5(c[1])}, ${f5(c[2])}`;
const minus = (s: string) => s.replace(/^-/, '−').replace(/, -/g, ', −');

/** A unit-area Gaussian light, centre m and spread s (nm), on the grid. */
function gaussian(m: number, s: number): Float64Array {
  const out = new Float64Array(N);
  const k = 1 / (s * Math.sqrt(2 * Math.PI));
  for (let i = 0; i < N; i++) { const t = (300 + i * STEP - m) / s; out[i] = k * Math.exp(-0.5 * t * t); }
  return out;
}

/** A unit-area box from m − h to m + h (nm), half its height on the nodes at its edges. */
function box(m: number, h: number): Float64Array {
  const out = new Float64Array(N);
  const v = 1 / (2 * h);
  for (let i = 0; i < N; i++) {
    const d = Math.abs(300 + i * STEP - m) - h;
    out[i] = Math.abs(d) < STEP / 4 ? v / 2 : d < 0 ? v : 0;
  }
  return out;
}

/** Planck's spectral radiance at temperature T, scaled to 1 at 560 nm. */
function planck(T: number): Float64Array {
  const c2 = 1.438776877e7; // hc/k in nm·K
  const at560 = 1 / (560 ** 5 * (Math.exp(c2 / (560 * T)) - 1));
  const out = new Float64Array(N);
  for (let i = 0; i < N; i++) { const l = 300 + i * STEP; out[i] = 1 / (l ** 5 * (Math.exp(c2 / (l * T)) - 1)) / at560; }
  return out;
}

const scaled = (s: Float64Array, k: number) => { const out = new Float64Array(N); for (let i = 0; i < N; i++) out[i] = s[i] * k; return out; };
const product = (a: Float64Array, b: Float64Array, k = 1) => { const out = new Float64Array(N); for (let i = 0; i < N; i++) out[i] = a[i] * b[i] * k; return out; };

interface Target { parts: Float64Array[]; text: string; lights: boolean; ok: boolean }

interface Picture {
  key: string;
  target: Float64Array; mixture: Float64Array; primaries: Float64Array[];
  t: XYZ; m: XYZ | null; w: XYZ | null; pxy: [number, number][]; txy: [number, number]; mxy: [number, number] | null;
  rows: Stat[];
}

const KEYS = ['target', 'c1', 'w1', 'c2', 'w2', 'mix', 'p1', 'p2', 'p3', 'pw', 'match', 'k1', 'k2', 'k3'];

export const colourMatching: PlateCode = {
  id: 'colour-matching',
  mode: '2d',
  aspect: 16 / 10,
  params: [
    {
      kind: 'select', key: 'target', label: 'Target spectrum', value: 'lights',
      options: [
        { value: 'lights', label: 'Two Gaussian lights' },
        { value: 'boxes', label: 'Two box lights' },
        { value: 'lit', label: 'A surface of two bands, lit by illuminant A' },
        { value: 'equal', label: 'Equal energy at every wavelength' },
      ],
    },
    { kind: 'range', key: 'c1', label: 'First light or band, centre (nm)', min: 400, max: 700, step: 1, value: 480, when: { key: 'target', values: ['lights', 'boxes', 'lit'] } },
    { kind: 'range', key: 'w1', label: 'First light or band, spread σ or half-width (nm)', min: 5, max: 60, step: 1, value: 20, when: { key: 'target', values: ['lights', 'boxes', 'lit'] } },
    { kind: 'range', key: 'c2', label: 'Second light or band, centre (nm)', min: 400, max: 700, step: 1, value: 600, when: { key: 'target', values: ['lights', 'boxes', 'lit'] } },
    { kind: 'range', key: 'w2', label: 'Second light or band, spread σ or half-width (nm)', min: 5, max: 60, step: 1, value: 30, when: { key: 'target', values: ['lights', 'boxes', 'lit'] } },
    { kind: 'range', key: 'mix', label: 'Second against first, power or band height', min: 0, max: 2, step: 0.01, value: 0.8, when: { key: 'target', values: ['lights', 'boxes', 'lit'] } },
    { kind: 'range', key: 'p1', label: 'Blue primary, centre (nm)', min: 400, max: 500, step: 1, value: 450 },
    { kind: 'range', key: 'p2', label: 'Green primary, centre (nm)', min: 500, max: 580, step: 1, value: 530 },
    { kind: 'range', key: 'p3', label: 'Red primary, centre (nm)', min: 580, max: 700, step: 1, value: 620 },
    { kind: 'range', key: 'pw', label: 'Primaries\' spread σ (nm)', min: 5, max: 40, step: 1, value: 15 },
    {
      kind: 'select', key: 'match', label: 'Mixture of the primaries', value: 'solve',
      options: [{ value: 'solve', label: 'Find a metamer (solve for the weights)' }, { value: 'manual', label: 'Set the weights by hand' }],
    },
    { kind: 'range', key: 'k1', label: 'Blue weight', min: -1, max: 3, step: 0.001, value: 0.3, when: { key: 'match', values: ['manual'] } },
    { kind: 'range', key: 'k2', label: 'Green weight', min: -1, max: 3, step: 0.001, value: 0.6, when: { key: 'match', values: ['manual'] } },
    { kind: 'range', key: 'k3', label: 'Red weight', min: -1, max: 3, step: 0.001, value: 0.6, when: { key: 'match', values: ['manual'] } },
    paletteParam('spectral'),
  ],
  pace: { kind: 'still', why: 'a diagram of the controls: both spectra, their XYZ and the weights are computed once when a control changes, and nothing in it moves' },
  create(p, ctx) {
    const params = ctx.params;
    const obs = observer();
    let pic: Picture | null = null;

    // the spectral locus: the chromaticity of each wavelength alone, from the fit
    const locus: [number, number][] = [];
    for (let l = DRAW_LO; l <= 700; l += 2) { const c = cmf(l); locus.push(chromaticity(c)); }

    const targetOf = (): Target => {
      const raw = str(params, 'target');
      const c1 = num(params, 'c1'); const w1 = num(params, 'w1');
      const c2 = num(params, 'c2'); const w2 = num(params, 'w2'); const k = num(params, 'mix');
      if (optionId(raw)) {
        const table = ctx.data?.(optionId(raw) ?? '') ?? null;
        if (!table) return { parts: [new Float64Array(N)], text: 'your data: none attached; attach a table of nm, power', lights: false, ok: false };
        const order = Array.from({ length: table.rows }, (_, i) => i).sort((i, j) => table.values[0][i] - table.values[0][j]);
        const xs = order.map((i) => table.values[0][i]);
        const ps = order.map((i) => table.values[1][i]);
        const s = new Float64Array(N);
        let j = 0;
        for (let i = 0; i < N; i++) {
          const l = 300 + i * STEP;
          if (l < xs[0] || l > xs[xs.length - 1]) continue;
          while (j + 1 < xs.length - 1 && xs[j + 1] < l) j++;
          const span = xs[j + 1] - xs[j];
          const t = span > 0 ? (l - xs[j]) / span : 0;
          s[i] = ps[j] + Math.min(1, Math.max(0, t)) * (ps[j + 1] - ps[j]);
        }
        const ok = xs.length >= 2 && xs[xs.length - 1] > xs[0];
        return { parts: [s], text: ok ? `your data, a spectrum through ${table.rows} points from ${xs[0]} to ${xs[xs.length - 1]} nm, zero outside` : 'your data: every wavelength is the same', lights: false, ok };
      }
      if (raw === 'equal') {
        return { parts: [new Float64Array(N).fill(1)], text: 'equal energy, 1 per nm from 300 to 900 nm', lights: false, ok: true };
      }
      if (raw === 'boxes') {
        return { parts: [box(c1, w1), scaled(box(c2, w2), k)], text: `boxes ${c1 - w1}–${c1 + w1} nm and ${c2 - w2}–${c2 + w2} nm at ${k} of its power`, lights: false, ok: true };
      }
      if (raw === 'lit') {
        const I = planck(ILLUMINANT_A);
        const share = (1 - FLOOR) / Math.max(1, 1 + k);
        const g1 = scaled(gaussian(c1, w1), w1 * Math.sqrt(2 * Math.PI) * share);
        const g2 = scaled(gaussian(c2, w2), w2 * Math.sqrt(2 * Math.PI) * share * k);
        return {
          parts: [scaled(I, FLOOR), product(I, g1), product(I, g2)],
          text: `illuminant A (Planck, ${ILLUMINANT_A} K) on a surface of bands at ${c1} and ${c2} nm over a floor of ${FLOOR}`,
          lights: false, ok: true,
        };
      }
      return { parts: [gaussian(c1, w1), scaled(gaussian(c2, w2), k)], text: `lights at ${c1} nm (σ ${w1}) and ${c2} nm (σ ${w2}) at ${k} of its power`, lights: true, ok: true };
    };

    const compute = (key: string): Picture => {
      const T = targetOf();
      const target = new Float64Array(N);
      for (const s of T.parts) for (let i = 0; i < N; i++) target[i] += s[i];
      const t = tristimulus(target, obs);
      const pc = [num(params, 'p1'), num(params, 'p2'), num(params, 'p3')];
      const pw = num(params, 'pw');
      const primaries = pc.map((c) => gaussian(c, pw));
      const P = primaries.map((s) => tristimulus(s, obs));
      const pxy = P.map(chromaticity);
      const txy = chromaticity(t);
      const manual = str(params, 'match') === 'manual';
      const w: XYZ | null = manual ? [num(params, 'k1'), num(params, 'k2'), num(params, 'k3')] : T.ok ? solve3(primaryMatrix(P), t) : null;
      const rows: Stat[] = [{ label: R.input, value: T.text }];
      let mixture = new Float64Array(N);
      let m: XYZ | null = null;
      let mxy: [number, number] | null = null;
      if (T.ok) {
        rows.push({ label: R.targetXYZ, value: triple(t) });
        rows.push({ label: R.targetXY, value: `${f5(txy[0])}, ${f5(txy[1])}` });
      }
      if (w) {
        for (let j = 0; j < 3; j++) { const s = primaries[j]; const k = w[j]; for (let i = 0; i < N; i++) mixture[i] += k * s[i]; }
        m = tristimulus(mixture, obs);
        mxy = chromaticity(m);
        let size = Math.max(...t.map(Math.abs));
        for (let j = 0; j < 3; j++) size += Math.abs(w[j]) * Math.max(...P[j].map(Math.abs));
        const resid = Math.max(...m.map((v, k) => Math.abs(v - t[k]))) / Math.max(size, 1e-300);
        let diff = 0; let power = 0;
        for (let i = 0; i < N; i++) { diff += Math.abs(target[i] - mixture[i]); power += Math.abs(target[i]); }
        power = Math.max(power, 1e-300);
        const least = Math.min(...w);
        const same = manual ? Math.max(...m.map((v, k) => Math.abs(v - t[k]))) <= MANUAL_MATCH * Math.max(...t.map(Math.abs)) : true;
        rows.push({ label: R.mixXYZ, value: minus(triple(m)) });
        rows.push({ label: R.mixXY, value: minus(`${f5(mxy[0])}, ${f5(mxy[1])}`) });
        rows.push({ label: R.weights, value: minus(`${f5(w[0])}, ${f5(w[1])}, ${f5(w[2])}`) });
        rows.push({ label: R.least, value: minus(f5(least)) });
        rows.push({ label: R.match, value: exp(resid) });
        rows.push({ label: R.differ, value: `${(100 * diff / power).toFixed(1)}%` });
        rows.push({
          label: R.verdict,
          value: !same ? 'no: the XYZ differ, so the eye sees two colours'
            : least < 0 ? 'no pair of lights: a negative weight means that primary is added to the target\'s side instead'
              : diff / power < 1e-6 ? 'no: the spectra are the same' : 'yes: different spectra, the same XYZ',
        });
      } else if (T.ok) {
        rows.push({ label: R.verdict, value: 'no mixture: two primaries are alike, the solve is singular' });
      }
      // linearity: the target's parts integrated one by one against the target integrated whole
      if (T.ok && T.parts.length > 1) {
        const sum: XYZ = [0, 0, 0]; let size = 0;
        for (const s of T.parts) { const c = tristimulus(s, obs); for (let k = 0; k < 3; k++) sum[k] += c[k]; size += Math.max(...c.map(Math.abs)); }
        rows.push({ label: R.linear, value: exp(Math.max(...t.map((v, k) => Math.abs(v - sum[k]))) / size) });
      }
      // the closed forms: Gaussian lights and primaries through erfc, Cramer's rule, the triangle
      if (T.lights) {
        const g1 = gaussianXYZ(num(params, 'c1'), num(params, 'w1'));
        const g2 = gaussianXYZ(num(params, 'c2'), num(params, 'w2'), num(params, 'mix'));
        const ct: XYZ = [g1[0] + g2[0], g1[1] + g2[1], g1[2] + g2[2]];
        rows.push({ label: R.erf, value: exp(Math.max(...t.map((v, k) => Math.abs(v - ct[k]))) / Math.max(...ct)) });
        const cp = pc.map((c) => gaussianXYZ(c, pw));
        const cw = cramer(cp, ct);
        if (w && !manual) rows.push({ label: R.cramer, value: exp(Math.max(...w.map((v, k) => Math.abs(v - cw[k]))) / Math.max(...cw.map(Math.abs))) });
        const cxy = cp.map(xyOf);
        const inside = insideTriangle(xyOf(ct), cxy[0], cxy[1], cxy[2]);
        rows.push({ label: R.triangle, value: inside ? 'yes' : 'no' });
        if (w && !manual) rows.push({ label: R.signs, value: String((Math.min(...w) >= 0) === inside ? 0 : 1) });
      }
      const la = lobeAreas();
      const white = xyOf(la);
      rows.push({ label: R.white, value: `${f5(white[0])}, ${f5(white[1])}` });
      if (str(params, 'target') === 'equal') {
        rows.push({ label: R.lobes, value: exp(Math.max(Math.abs(txy[0] - white[0]), Math.abs(txy[1] - white[1]))) });
      }
      if (!w) mixture = new Float64Array(N);
      return { key, target, mixture, primaries, t, m, w, pxy, txy, mxy, rows };
    };

    return {
      setup() {},
      draw() {
        const key = KEYS.map((k) => String(params[k])).join('|');
        if (!pic || pic.key !== key) pic = compute(key);
        const W = ctx.width; const H = ctx.height;
        const pal = ctx.palette();
        const fg = ctx.fg;
        p.background(ctx.bg[0], ctx.bg[1], ctx.bg[2]);
        p.textSize(Math.max(11, Math.min(15, W * 0.018)));
        const cT = ramp(pal, 0.2); const cM = ramp(pal, 0.8);

        // left: the two spectra over the visible band, the primaries scaled by their weights
        const sx = W * 0.06; const sw = W * 0.5; const sy = H * 0.1; const sh = H * 0.55;
        const i0 = Math.round((DRAW_LO - 300) / STEP); const i1 = Math.round((DRAW_HI - 300) / STEP);
        const every = 10;
        let max = 1e-300; let min = 0;
        for (let i = i0; i <= i1; i += every) {
          max = Math.max(max, pic.target[i], pic.mixture[i]);
          min = Math.min(min, pic.mixture[i]);
        }
        const span = max - min;
        const X = (i: number) => sx + (sw * (i - i0)) / (i1 - i0);
        const Y = (v: number) => sy + sh - (sh * (v - min)) / span;
        p.stroke(fg[0], fg[1], fg[2], 70); p.strokeWeight(1);
        p.line(sx, Y(0), sx + sw, Y(0));
        if (pic.w) {
          for (let j = 0; j < 3; j++) {
            const c = ramp(pal, 0.1 + 0.4 * j);
            p.stroke(c[0], c[1], c[2], 90); p.strokeWeight(1); p.noFill();
            p.beginShape();
            for (let i = i0; i <= i1; i += every) p.vertex(X(i), Y(pic.w[j] * pic.primaries[j][i]));
            p.endShape();
          }
        }
        for (const [s, c, wt] of [[pic.target, cT, 2.5], [pic.mixture, cM, 2]] as [Float64Array, number[], number][]) {
          p.stroke(c[0], c[1], c[2]); p.strokeWeight(wt); p.noFill();
          p.beginShape();
          for (let i = i0; i <= i1; i += every) p.vertex(X(i), Y(s[i]));
          p.endShape();
        }
        p.noStroke(); p.fill(fg[0], fg[1], fg[2], 190); p.textAlign(p.LEFT, p.TOP);
        p.text(`${DRAW_LO} nm`, sx, sy + sh + 4);
        p.textAlign(p.RIGHT, p.TOP);
        p.text(`${DRAW_HI} nm`, sx + sw, sy + sh + 4);
        p.textAlign(p.LEFT, p.BOTTOM);
        p.text('target (thick) and the mixture of the primaries (thin)', sx, sy - 4);

        // right: the chromaticity diagram, the locus, the primaries' triangle and both colours
        const dx = W * 0.62; const dw = W * 0.34; const dy = H * 0.08; const dh = H * 0.8;
        const cx = (x: number) => dx + (dw * x) / 0.8;
        const cy = (y: number) => dy + dh - (dh * y) / 0.9;
        p.stroke(fg[0], fg[1], fg[2], 140); p.strokeWeight(1.5); p.noFill();
        p.beginShape();
        for (const [x, y] of locus) p.vertex(cx(x), cy(y));
        p.endShape(p.CLOSE);
        const tri = pic.pxy;
        p.stroke(fg[0], fg[1], fg[2], 200); p.strokeWeight(1);
        p.triangle(cx(tri[0][0]), cy(tri[0][1]), cx(tri[1][0]), cy(tri[1][1]), cx(tri[2][0]), cy(tri[2][1]));
        p.noStroke();
        for (let j = 0; j < 3; j++) { const c = ramp(pal, 0.1 + 0.4 * j); p.fill(c[0], c[1], c[2]); p.circle(cx(tri[j][0]), cy(tri[j][1]), 7); }
        p.fill(cT[0], cT[1], cT[2]); p.circle(cx(pic.txy[0]), cy(pic.txy[1]), 12);
        if (pic.mxy) { p.stroke(cM[0], cM[1], cM[2]); p.strokeWeight(2); p.noFill(); p.circle(cx(pic.mxy[0]), cy(pic.mxy[1]), 18); }
        p.noStroke(); p.fill(fg[0], fg[1], fg[2], 190); p.textAlign(p.LEFT, p.TOP);
        p.text('chromaticity (x, y): the locus, the primaries\' triangle, the target (dot), the mixture (ring)', dx, dy + dh + 4, dw);

        // below the spectra: the weights as bars, a negative one below the axis
        if (pic.w) {
          const bx = sx; const by = H * 0.78; const bh = H * 0.1;
          const top = Math.max(1e-9, ...pic.w.map(Math.abs));
          p.stroke(fg[0], fg[1], fg[2], 70); p.strokeWeight(1); p.line(bx, by, bx + sw, by);
          p.noStroke();
          for (let j = 0; j < 3; j++) {
            const c = ramp(pal, 0.1 + 0.4 * j);
            const v = (bh * pic.w[j]) / top;
            p.fill(c[0], c[1], c[2]);
            p.rect(bx + (sw * (j + 0.2)) / 3, v >= 0 ? by - v : by, (sw * 0.6) / 3, Math.abs(v));
          }
        }

        const tPts: [number, number][] = []; const mPts: [number, number][] = [];
        for (let i = i0; i <= i1; i += 50) { tPts.push([at(i), pic.target[i]]); mPts.push([at(i), pic.mixture[i]]); }
        ctx.chart({
          title: 'Target and mixture spectra', x: { label: 'wavelength (nm)' }, y: { label: 'power per nm' },
          series: [{ name: 'target', points: tPts }, { name: 'mixture of the primaries', points: mPts }],
        });
        ctx.stats(pic.rows);
      },
    };
  },
};

export default colourMatching;
