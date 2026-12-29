// The cic-decimator entries of the contract registries (ADR 0032): the independent judge of
// algorithms/cic-decimator/algorithm.rhai. The filter's weights are worked out once, as a block of ones
// folded with itself, and laid over the samples in whole numbers of any size; no running sum, no
// register and nothing of the package's check(). Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** The weights of `stages` moving sums of `length` samples, the newest first. */
export function weights(length, stages) {
  let h = [1n];
  for (let s = 0; s < stages; s++) {
    const next = Array(h.length + length - 1).fill(0n);
    h.forEach((w, i) => { for (let j = 0; j < length; j++) next[i + j] += w; });
    h = next;
  }
  return h;
}

/** Every down-th weighted sum, in whole numbers of any size. */
export function weighted({ samples, down, stages, delay }) {
  const h = weights(down * delay, stages), out = [];
  for (let n = down - 1; n < samples.length; n += down) {
    let sum = 0n;
    for (let j = 0; j < h.length && j <= n; j++) sum += h[j] * BigInt(samples[n - j]);
    out.push(sum);
  }
  return out;
}

const gainOf = ({ down, delay, stages }) => (down * delay) ** stages;
const largest = (samples) => samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { output: { m: 'integer', sum: 'integer', value: 'integer' } };

export const VALIDATORS = {
  'whole-samples-that-fit': {
    title: 'bits is a whole number from 2 to 48, and samples holds 1 to 1024 whole numbers that fit so many bits',
    check(input) {
      if (!isInt(input?.bits, 2, 48)) return 'bits must be a whole number from 2 to 48';
      const half = 2 ** (input.bits - 1);
      return Array.isArray(input.samples) && input.samples.length >= 1 && input.samples.length <= 1024 && input.samples.every((x) => isInt(x, -half, half - 1))
        ? null : 'samples must hold 1 to 1024 whole numbers that fit the register';
    },
  },
  'sizes-and-gain': {
    title: 'down is 1 to 64, stages 1 to 6, delay 1 or 2, (down·delay)^stages at most 2^40 and, times the largest sample, below 2^62',
    check(input) {
      if (!isInt(input?.down, 1, 64) || !isInt(input.stages, 1, 6) || !isInt(input.delay, 1, 2)) return 'down, stages and delay must be whole numbers in their ranges';
      if (gainOf(input) > 2 ** 40) return 'the gain is above 2^40';
      const whole = Array.isArray(input.samples) && input.samples.every(Number.isInteger);
      return whole && BigInt(gainOf(input)) * BigInt(largest(input.samples)) >= 2n ** 62n ? 'the gain times the largest sample is not below 2^62' : null;
    },
  },
};

export const PROPERTIES = {
  'one-output-a-block': {
    title: 'there is one step for every full block of samples, in order, and its numbers fit the register',
    check(input, out) {
      const S = out.steps, want = Math.floor(input.samples.length / input.down), half = 2 ** (input.bits - 1);
      if (!Array.isArray(S) || S.length !== want) return `${S?.length} outputs for ${want} blocks`;
      for (let m = 0; m < S.length; m++) {
        const bad = eventError(EVENTS, 'output', S[m], `step ${m}`);
        if (bad) return bad;
        if (S[m].m !== m) return `step ${m}: numbered ${S[m].m}`;
        if (![S[m].sum, S[m].value].every((v) => v >= -half && v < half)) return `step ${m}: ${S[m].sum} or ${S[m].value} does not fit ${input.bits} bits`;
      }
      return null;
    },
  },
  'values-are-the-weighted-sums': {
    title: 'every value is the sum of the samples under the filter’s weights, exactly where the register is wide enough and else but for a multiple of its size',
    check(input, out) {
      const want = weighted(input), wide = BigInt(gainOf(input)) * BigInt(largest(input.samples)) < 2n ** BigInt(input.bits - 1);
      const at = want.findIndex((w, m) => {
        const v = out.steps?.[m]?.value;
        return !Number.isInteger(v) || (wide ? BigInt(v) !== w : BigInt.asIntN(input.bits, w) !== BigInt(v));
      });
      return at < 0 ? null : `step ${at}: value ${out.steps?.[at]?.value}, the weights give ${want[at]}`;
    },
  },
  'sums-are-the-samples-added-up': {
    title: 'every running sum kept is the samples so far, each as often as the stages count it, but for a multiple of the register’s size',
    check(input, out) {
      // the sample j places back is counted C(j + stages - 1, stages - 1) times
      const { samples, down, stages, bits } = input;
      const ways = samples.reduce((w, _, j) => [...w, j ? (w[j - 1] * BigInt(j + stages - 1)) / BigInt(j) : 1n], []);
      const at = (out.steps ?? []).findIndex((s, m) => {
        const n = (m + 1) * down - 1;
        let sum = 0n;
        for (let j = 0; j <= n; j++) sum += ways[j] * BigInt(samples[n - j]);
        return !Number.isInteger(s.sum) || BigInt.asIntN(bits, sum) !== BigInt(s.sum);
      });
      return at < 0 ? null : `step ${at}: the running sum ${out.steps[at].sum} is not the samples added up`;
    },
  },
  'gain-and-width': {
    title: 'gain is the sum of the weights, needed the fewest bits that hold gain times the largest sample, and fits compares them',
    check(input, out) {
      const gain = gainOf(input), needed = 1 + (BigInt(gain) * BigInt(largest(input.samples)) || 0n).toString(2).replace(/^0$/, '').length;
      return out.gain === gain && out.needed === needed && out.fits === (input.bits >= needed) ? null : `gain ${out.gain} in ${out.needed} bits, the weights ask for ${gain} in ${needed}`;
    },
  },
  'wraps-of-the-running-sums': {
    title: 'the wraps are the additions whose exact result does not fit the register, one after the other',
    check(input, out) {
      const { samples, down, stages, delay, bits } = input, sums = Array(stages).fill(0n), lines = Array.from({ length: stages }, () => []);
      let wraps = 0;
      const wrap = (v) => { const w = BigInt.asIntN(bits, v); if (w !== v) wraps++; return w; };
      samples.forEach((x, n) => {
        let v = BigInt(x);
        for (let s = 0; s < stages; s++) { sums[s] = wrap(sums[s] + v); v = sums[s]; }
        if ((n + 1) % down) return;
        for (const line of lines) { line.push(v); v = wrap(v - (line[line.length - 1 - delay] ?? 0n)); }
      });
      return out.wraps === wraps ? null : `${out.wraps} wraps, the additions wrap ${wraps} times`;
    },
  },
};

export const ORACLES = {
  'weights-of-the-moving-sums': {
    title: 'the filter’s weights worked out and laid over the samples in whole numbers of any size, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const want = weighted(c.input);
      return `${c.expect?.values}` === `${want}` ? null : `expects ${c.expect?.values}, the weights give ${want}`;
    },
    matchesCase(c, out) {
      const got = out.steps.map((s) => s.value);
      return `${got}` === `${c.expect.values}` ? null : `values ${got}, expected ${c.expect.values}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, values: c.expect.values.map((v) => v + 1) } }; },
  },
};

export const ADAPTERS = {
  'kept-values': {
    title: 'one output per frame: the last running sum when it was kept, and the value after the differences',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'output', s, `trace step ${k}`);
        if (bad) throw new Error(bad);
        return { m: s.m, sum: s.sum, value: s.value };
      });
    },
  },
};
