// The dynamic-time-warping entries of the contract registries (ADR 0032): the independent judge of
// algorithms/dynamic-time-warping/algorithm.rhai. The least warping cost is recomputed by a
// row-major dynamic programme over the band (the package fills column by column and keeps no
// flags in common with it), the path is replayed pair by pair, and the counts are derived from
// the band's definition; none of it calls the package's check(). Discovered by
// src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package (meta().params and its run()). */
export const MAX_FRAMES = 128;
export const MAX_BAND = 256;
export const MAX_VALUE = 1e6;

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Whether (i, j) lies in the Sakoe–Chiba band of radius r of an M × N matrix. */
export const inBand = (i, j, M, N, r) => Math.abs(i - (j * (M - 1)) / (N - 1)) <= r;

/** The least cost of a warping path to every cell, row by row (i outer); Infinity where no path reaches. */
export function leastCosts(a, b, r) {
  const M = a.length, N = b.length, D = Array.from({ length: M }, () => new Array(N).fill(Infinity));
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) {
    if (!inBand(i, j, M, N, r)) continue;
    const prev = i === 0 && j === 0 ? 0 : Math.min(i > 0 ? D[i - 1][j] : Infinity, j > 0 ? D[i][j - 1] : Infinity, i > 0 && j > 0 ? D[i - 1][j - 1] : Infinity);
    if (prev < Infinity) D[i][j] = Math.abs(a[i] - b[j]) + prev;
  }
  return D;
}

/** The cells of the band, counted from its definition. */
export function bandCells(M, N, r) {
  let n = 0;
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) if (inBand(i, j, M, N, r)) n++;
  return n;
}

/** The declared type of one pair of the path (the informative schema of the trace). */
export const EVENTS = { pair: { i: 'integer', j: 'integer', cost: 'number', total: 'number' } };

const seriesError = (name, s) => (!Array.isArray(s) || s.length < 2 || s.length > MAX_FRAMES ? `${name} must be a list of 2 to ${MAX_FRAMES} numbers` : s.every((x) => isNum(x) && Math.abs(x) <= MAX_VALUE) ? null : `every value of ${name} is a number within ±${MAX_VALUE}`);

export const VALIDATORS = {
  'two-bounded-series': {
    title: 'a and b are lists of 2 to 128 numbers within ±1e6',
    check(input) { return seriesError('a', input?.a) ?? seriesError('b', input?.b); },
  },
  'band-admits-a-path': {
    title: 'band is an integer from 0 to 256 whose band holds a warping path from the first pair to the last',
    check(input) {
      if (!isInt(input?.band) || input.band < 0 || input.band > MAX_BAND) return `band must be an integer from 0 to ${MAX_BAND}`;
      if (seriesError('a', input.a) || seriesError('b', input.b)) return 'the series are not valid';
      return leastCosts(input.a, input.b, input.band).at(-1).at(-1) < Infinity ? null : `a band of radius ${input.band} leaves no path from the first pair to the last`;
    },
  },
};

export const PROPERTIES = {
  'warping-path-is-valid': {
    title: 'the path starts at the first pair, ends at the last, moves one frame forward in a, b or both at every step, and stays in the band',
    check(input, out) {
      const p = out.path, M = input.a.length, N = input.b.length;
      if (!Array.isArray(p) || !p.length) return 'the output has no path';
      for (let k = 0; k < p.length; k++) { const bad = eventError(EVENTS, 'pair', p[k], `pair ${k + 1}`); if (bad) return bad; }
      if (p[0].i !== 0 || p[0].j !== 0 || p.at(-1).i !== M - 1 || p.at(-1).j !== N - 1) return `the path runs (${p[0].i}, ${p[0].j}) to (${p.at(-1).i}, ${p.at(-1).j}), not (0, 0) to (${M - 1}, ${N - 1})`;
      for (let k = 1; k < p.length; k++) { const di = p[k].i - p[k - 1].i, dj = p[k].j - p[k - 1].j; if (!(di >= 0 && dj >= 0 && di <= 1 && dj <= 1 && di + dj > 0)) return `step ${k} moves by (${di}, ${dj})`; }
      const at = p.findIndex((s) => !inBand(s.i, s.j, M, N, input.band));
      return at < 0 ? null : `pair ${at + 1} (${p[at].i}, ${p[at].j}) is outside the band of radius ${input.band}`;
    },
  },
  'path-costs-re-add': {
    title: "each pair's cost is |a[i] − b[j]|, the totals run over them, and the distance is the last total",
    check(input, out) {
      const p = Array.isArray(out.path) ? out.path : [];
      let total = 0;
      for (let k = 0; k < p.length; k++) { const c = Math.abs(input.a[p[k].i] - input.b[p[k].j]); total += c; if (p[k].cost !== c || p[k].total !== total) return `pair ${k + 1}: cost ${p[k].cost} and total ${p[k].total}, the series give ${c} and ${total}`; }
      return out.distance === total ? null : `distance ${out.distance}, the path adds up to ${total}`;
    },
  },
  'distance-is-the-least-warping-cost': {
    title: 'the distance is the least warping cost, recomputed row by row apart from the package',
    check(input, out) {
      const want = leastCosts(input.a, input.b, input.band).at(-1).at(-1);
      return isNum(out.distance) && Math.abs(out.distance - want) <= 1e-9 * (1 + Math.abs(want)) ? null : `distance ${out.distance}, the least warping cost is ${want}`;
    },
  },
  'path-counts-follow': {
    title: 'steps is the length of the path, per_step the distance over it, and cells the number of cells in the band',
    check(input, out) {
      const n = Array.isArray(out.path) ? out.path.length : -1, cells = bandCells(input.a.length, input.b.length, input.band);
      if (out.steps !== n || out.per_step !== out.distance / n) return `steps ${out.steps} and per_step ${out.per_step} do not follow from a path of ${n} pairs`;
      return out.cells === cells ? null : `cells ${out.cells}, the band holds ${cells}`;
    },
  },
};

export const ORACLES = {
  'dtw-reference': {
    title: 'a row-major dynamic programme over the band, and a replay of every pair of the path, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the recomputed least cost and band, else why not. */
    caseError(c) {
      const { a, b, band } = c?.input ?? {};
      if (VALIDATORS['two-bounded-series'].check(c?.input) || VALIDATORS['band-admits-a-path'].check(c?.input)) return 'the case input breaks a precondition';
      const want = leastCosts(a, b, band).at(-1).at(-1);
      if (!isNum(c.expect?.distance) || Math.abs(c.expect.distance - want) > 1e-9 * (1 + want)) return `expects distance ${c.expect?.distance}, the least warping cost is ${want}`;
      return c.expect.cells === undefined || c.expect.cells === bandCells(a.length, b.length, band) ? null : `expects ${c.expect.cells} cells, the band holds ${bandCells(a.length, b.length, band)}`;
    },
    matchesCase(c, out) {
      if (!isNum(out.distance) || Math.abs(out.distance - c.expect.distance) > 1e-9 * (1 + Math.abs(c.expect.distance))) return `distance ${out.distance}, expected ${c.expect.distance}`;
      return c.expect.cells === undefined || out.cells === c.expect.cells ? null : `${out.cells} cells, expected ${c.expect.cells}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, distance: c.expect.distance + 1 } }; },
  },
};

export const ADAPTERS = {
  'warping-path': {
    title: 'one pair of the path per frame, from (0, 0) to the last pair, with its cost and running total',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'pair', s, `trace step ${k + 1}`);
        if (bad) throw new Error(bad);
        return { step: k + 1, i: s.i, j: s.j, cost: s.cost, total: s.total };
      });
    },
  },
};
