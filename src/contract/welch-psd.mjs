// The welch-psd entries of the contract registries (ADR 0032): the independent judge of
// algorithms/welch-psd/algorithm.rhai. No transform is made: the density is the cosine sum of the
// autocorrelation of the weighted segments, and a segment's power is added up from its samples.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const WINDOW_NAMES = ['hann', 'rect'];

/** The density at every frequency, the power of every segment, and each segment's share of every frequency. */
export function correlated({ samples, rate, segment: N, hop, window }) {
  const w = Array.from({ length: N }, (_, i) => (window === 'hann' ? Math.sin((Math.PI * i) / N) ** 2 : 1)), U = w.reduce((s, v) => s + v * v, 0);
  const cos = Array.from({ length: N }, (_, i) => Math.cos((2 * Math.PI * i) / N)), count = Math.floor((samples.length - N) / hop) + 1;
  const powers = [], shares = [], density = new Array(N / 2 + 1).fill(0);
  for (let s = 0; s < count; s++) {
    const y = w.map((v, i) => v * samples[s * hop + i]), r = new Array(N).fill(0);
    for (let d = 0; d < N; d++) for (let i = 0; i + d < N; i++) r[d] += y[i] * y[i + d];
    powers.push(r[0] / U);
    shares.push(density.map((_, k) => {
      let t = r[0];
      for (let d = 1; d < N; d++) t += 2 * r[d] * cos[(k * d) % N];
      return ((k === 0 || k === N / 2 ? 1 : 2) * t) / (N * U);
    }));
    shares[s].forEach((v, k) => { density[k] += (v * N) / (rate * count); });
  }
  return { density, powers, shares };
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { segment: { n: 'integer', start: 'integer', power: 'number', strongest: 'integer' } };

export const VALIDATORS = {
  'signal-of-a-segment': {
    title: 'samples holds 2 to 4096 numbers within ±1e6, at least one segment, and rate is from 0.001 to 1e10',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 2 && input.samples.length <= 4096 && input.samples.every((v) => within(v, -1e6, 1e6)) && !(input.samples.length < input.segment) && within(input.rate, 0.001, 1e10)
      ? null : 'samples must be 2 to 4096 numbers within ±1e6 and at least one segment, rate from 0.001 to 1e10'),
  },
  'segment-hop-and-window': {
    title: 'segment is a power of two from 2 to 256, hop a whole number from a quarter of it to all of it, window hann or rect',
    check: (input) => (Number.isInteger(input?.segment) && within(input.segment, 2, 256) && Number.isInteger(Math.log2(input.segment)) && Number.isInteger(input.hop) && within(input.hop, input.segment / 4, input.segment) && WINDOW_NAMES.includes(input.window)
      ? null : 'segment must be a power of two from 2 to 256, hop a whole number from a quarter of it to all of it, window hann or rect'),
  },
};

const mean = (v) => v.reduce((s, x) => s + x, 0) / v.length;

export const PROPERTIES = {
  'density-of-the-autocorrelation': {
    title: 'the density is the cosine sum of the segments\' autocorrelation, over the rate, the window\'s energy and their count',
    check(input, out) {
      const { density, powers } = correlated(input), tol = (1e-9 * mean(powers) * input.segment) / input.rate;
      if (out.density?.length !== density.length) return `${out.density?.length} values of the density, ${density.length} frequencies`;
      const bad = density.findIndex((v, k) => !(Math.abs(out.density[k] - v) <= tol));
      return bad < 0 ? null : `the density at place ${bad} is ${out.density[bad]}, the autocorrelation gives ${density[bad]}`;
    },
  },
  'power-of-the-segments': {
    title: 'every segment has the power of its weighted samples, its strongest frequency holds most of it, and power is their mean',
    check(input, out) {
      const { powers, shares } = correlated(input), S = out.steps;
      if (!Array.isArray(S) || S.length !== powers.length) return `${S?.length} steps for ${powers.length} segments`;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'segment', S[n], `step ${n}`);
        if (bad) return bad;
        if (S[n].n !== n || S[n].start !== n * input.hop) return `segment ${n} starts at ${n * input.hop}, not ${S[n].start}`;
        if (!(Math.abs(S[n].power - powers[n]) <= 1e-9 * powers[n])) return `segment ${n} has the power ${powers[n]}, not ${S[n].power}`;
        if (!(shares[n][S[n].strongest] >= Math.max(...shares[n]) - 1e-9 * powers[n])) return `segment ${n} is not strongest at place ${S[n].strongest}`;
      }
      return Math.abs(out.power - mean(powers)) <= 1e-9 * mean(powers) ? null : `power is ${out.power}, the segments have ${mean(powers)} on average`;
    },
  },
};

export const ORACLES = {
  'autocorrelation-of-the-segments': {
    title: 'the cosine sum of the autocorrelation, without any transform, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input, { density, powers } = correlated(i);
      if (2 ** e.depth !== i.segment || e.count !== powers.length || e.halves?.length !== i.segment || e.halves.some((h, k) => Math.abs(h / 2 - (i.window === 'hann' ? Math.sin((Math.PI * k) / i.segment) ** 2 : 1)) > 1e-12)) return 'expect states other segments or another window';
      return e.nums?.length === density.length && density.every((v, k) => Math.abs(e.nums[k] / e.dens[k] - v) <= 1e-9 * (1 + v)) ? null : `expects ${e.nums} over ${e.dens}, the autocorrelation gives ${density}`;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return out.density.length === e.nums.length && out.steps.length === e.count && out.density.every((v, k) => Math.abs(v - e.nums[k] / e.dens[k]) <= 1e-9 * (1 + v)) ? null : `density ${out.density} of ${out.steps.length} segments, expected ${e.nums} over ${e.dens} of ${e.count}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: c.expect.nums.map((v, i) => (i ? v : v + c.expect.dens[0])) } }; },
  },
};

export const ADAPTERS = {
  'averaged-segments': {
    title: 'one segment per frame: where it starts, its power and the place of its strongest frequency',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'segment', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, start: s.start, power: s.power, strongest: s.strongest };
      });
    },
  },
};
