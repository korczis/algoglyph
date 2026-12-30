// The spectral-subtraction entries of the contract registries (ADR 0032): the independent judge of
// algorithms/spectral-subtraction/algorithm.rhai. No fast transform: every frequency of every frame is summed as
// it is defined, and every value is summed back from the frequencies of the two frames over it.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;

/** The noise, the frames' energies and the values, from the definition of the transform. */
export function subtracted({ samples, frame, quiet, over, floor }) {
  const half = frame / 2, count = samples.length, wave = Array.from({ length: frame }, (_, i) => [Math.cos((2 * Math.PI * i) / frame), Math.sin((2 * Math.PI * i) / frame)]);
  const frames = [];
  for (let from = -half; from < count; from += half) {
    const bins = [];
    for (let k = 0; k <= half; k++) {
      let re = 0, im = 0;
      for (let i = 0; i < frame; i++) {
        const v = Math.sin((Math.PI * i) / frame) ** 2 * (samples[from + i] ?? 0), [c, s] = wave[(i * k) % frame];
        re += v * c;
        im -= v * s;
      }
      bins.push({ re, im, mag: Math.hypot(re, im) });
    }
    frames.push({ from, bins });
  }
  const heard = frames.filter((f) => f.from >= 0 && f.from + frame <= quiet);
  const noise = Array.from({ length: half + 1 }, (_, k) => heard.reduce((s, f) => s + f.bins[k].mag, 0) / heard.length);
  const values = samples.map(() => 0), steps = [];
  frames.forEach(({ from, bins }, n) => {
    let before = 0, after = 0;
    const kept = bins.map(({ re, im, mag }, k) => {
      const times = k === 0 || k === half ? 1 : 2, left = Math.max(floor * mag, mag - over * noise[k]), g = mag > 0 ? left / mag : 1;
      before += (times * mag * mag) / frame;
      after += (times * left * left) / frame;
      return { re: times * g * re, im: times * g * im };
    });
    for (let i = 0; i < frame; i++) if (from + i >= 0 && from + i < count) values[from + i] += kept.reduce((t, { re, im }, k) => t + re * wave[(i * k) % frame][0] - im * wave[(i * k) % frame][1], 0) / frame;
    steps.push({ frame: n, from, before, after });
  });
  return { values, noise, steps };
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { frame: { frame: 'integer', from: 'integer', before: 'number', after: 'number' } };

export const VALIDATORS = {
  'samples-with-a-quiet-start': {
    title: 'samples holds 4 to 2048 numbers within ±1e6, and quiet of them, at least one frame, are the noise alone',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 4 && input.samples.length <= 2048 && input.samples.every((v) => within(v, -1e6, 1e6)) && Number.isInteger(input.quiet) && within(input.quiet, input.frame, input.samples.length) ? null : 'samples must be 4 to 2048 numbers within ±1e6, and quiet a whole number from the length of a frame to that of the signal'),
  },
  'frame-and-what-is-taken': {
    title: 'frame is a power of two from 4 to 256, over is from 0 to 10 and floor from 0 to 1',
    check: (input) => (Number.isInteger(Math.log2(input?.frame)) && within(input.frame, 4, 256) && within(input.over, 0, 10) && within(input.floor, 0, 1) ? null : 'frame must be a power of two from 4 to 256, over from 0 to 10 and floor from 0 to 1'),
  },
};

const loudest = (v) => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

export const PROPERTIES = {
  'noise-from-the-quiet-start': {
    title: 'noise is the mean magnitude of every frequency over the frames within the quiet start',
    check(input, out) {
      const { noise } = subtracted(input), tol = 1e-9 * input.frame * loudest(input.samples);
      if (!Array.isArray(out.noise) || out.noise.length !== noise.length) return `${out.noise?.length} frequencies of noise, a frame has ${noise.length}`;
      const k = noise.findIndex((v, i) => typeof out.noise[i] !== 'number' || !(Math.abs(out.noise[i] - v) <= tol));
      return k < 0 ? null : `frequency ${k} is said to have ${out.noise[k]} of noise, the quiet frames give ${noise[k]}`;
    },
  },
  'values-less-the-noise': {
    title: 'every value is what the two frames over it give once the noise is taken from their frequencies',
    check(input, out) {
      const { values } = subtracted(input), tol = 1e-8 * loudest(input.samples);
      if (!Array.isArray(out.values) || out.values.length !== values.length) return `${out.values?.length} values for ${values.length} samples`;
      const n = values.findIndex((v, i) => typeof out.values[i] !== 'number' || !(Math.abs(out.values[i] - v) <= tol));
      return n < 0 ? null : `value ${n} is ${out.values[n]}, the frequencies less the noise give ${values[n]}`;
    },
  },
  'energy-of-every-frame': {
    title: 'the frames lie half a frame apart, each with its energy before and after',
    check(input, out) {
      const { steps } = subtracted(input), loud = loudest(input.samples), S = out.steps;
      if (!Array.isArray(S) || S.length !== steps.length) return `${S?.length} frames, the signal has ${steps.length}`;
      for (const [k, s] of S.entries()) {
        // a frame is held to its own energy, so a loud one does not excuse a quiet one
        const bad = eventError(EVENTS, 'frame', s, `step ${k}`), want = steps[k], tol = 1e-8 * (want.before + loud * Math.sqrt(input.frame * want.before));
        if (bad) return bad;
        if (s.frame !== k || s.from !== want.from) return `frame ${s.frame} starts at ${s.from}, not ${want.from}`;
        if (!(Math.abs(s.before - want.before) <= tol) || !(Math.abs(s.after - want.after) <= tol)) return `frame ${k} has ${s.before} before and ${s.after} after, not ${want.before} and ${want.after}`;
      }
      return null;
    },
  },
};

export const ORACLES = {
  'frequencies-summed-one-by-one': {
    title: 'every frequency summed as it is defined, the noise taken, and the values summed back, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input, is = (pair, v) => Math.abs(pair?.[0] / pair?.[1] - v) <= 1e-12;
      if (!is(e.over_of, i.over) || !is(e.floor_of, i.floor)) return 'expect states another share of the noise or another floor';
      const { values, noise } = subtracted(i);
      if (e.hums?.length !== noise.length || !noise.every((v, k) => Math.abs(e.hums[k] / e.hum_dens[k] - v) <= 1e-9 * (1 + v))) return `expects the noise ${e.hums} over ${e.hum_dens}, the quiet frames give ${noise}`;
      return e.nums?.length === values.length && values.every((v, n) => Math.abs(e.nums[n] / e.dens[n] - v) <= 1e-9 * (1 + Math.abs(v))) ? null : `expects ${e.nums} over ${e.dens}, the frequencies give ${values}`;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return out.values.length === e.nums.length && out.values.every((v, n) => Math.abs(v - e.nums[n] / e.dens[n]) <= 1e-9 * (1 + Math.abs(v))) && out.noise.length === e.hums.length && out.noise.every((v, k) => Math.abs(v - e.hums[k] / e.hum_dens[k]) <= 1e-9 * (1 + v)) ? null : `values ${out.values}, expected ${e.nums} over ${e.dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: c.expect.nums.map((v, i) => (i ? v : v + c.expect.dens[0])) } }; },
  },
};

export const ADAPTERS = {
  'cleaned-frames': {
    title: 'one frame of the signal per frame: where it starts, its energy, and what is left of it',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'frame', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { frame: s.frame, from: s.from, before: s.before, after: s.after };
      });
    },
  },
};
