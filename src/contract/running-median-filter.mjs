// The running-median-filter entries of the contract registries (ADR 0032): the independent judge of
// algorithms/running-median-filter/algorithm.rhai. It keeps no window from one sample to the next: every
// one is cut out of the signal and sorted afresh. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** The window of `width` samples around the n-th, sorted; the ends repeated beyond the signal. */
export const sortedWindow = ({ samples, width }, n) => {
  const h = (width - 1) / 2, before = Math.max(0, h - n), after = Math.max(0, n + h - samples.length + 1);
  return [...Array(before).fill(samples[0]), ...samples.slice(Math.max(0, n - h), n + h + 1), ...Array(after).fill(samples[samples.length - 1])].sort((a, b) => a - b);
};

/** How many values lie between where one goes out and where another comes in, for every step. */
const shifts = (input) => input.samples.reduce((sum, _, n) => {
  const now = sortedWindow(input, n), h = (input.width - 1) / 2, at = (k) => input.samples[Math.min(input.samples.length - 1, Math.max(0, k))];
  const rest = [...now], came = at(n + h), left = at(n - h - 1);
  rest.splice(rest.indexOf(came), 1);
  const rank = (v) => rest.filter((u) => u < v).length;
  return sum + Math.abs(rank(left) - rank(came));
}, 0);

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', left: 'number', came: 'number', low: 'number', high: 'number', value: 'number' } };

export const VALIDATORS = {
  'samples-to-smooth': {
    title: 'samples holds 1 to 1024 numbers within ±1e9',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 1 && input.samples.length <= 1024 && input.samples.every((v) => Number.isFinite(v) && Math.abs(v) <= 1e9) ? null : 'samples must be 1 to 1024 numbers within ±1e9'),
  },
  'odd-width': {
    title: 'width is an odd number from 1 to 63',
    check: (input) => (Number.isInteger(input?.width) && input.width >= 1 && input.width <= 63 && input.width % 2 === 1 ? null : 'width must be an odd number from 1 to 63'),
  },
};

export const PROPERTIES = {
  'middle-of-the-sorted-window': {
    title: 'every value is the middle one of its window sorted, with the lowest and the highest beside it',
    check(input, out) {
      const S = out.steps, h = (input.width - 1) / 2;
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        const w = sortedWindow(input, n);
        if (S[n].n !== n || S[n].value !== w[h]) return `sample ${n}: ${S[n].value}, the middle of its window is ${w[h]}`;
        if (S[n].low !== w[0] || S[n].high !== w[w.length - 1]) return `sample ${n}: from ${S[n].low} to ${S[n].high}, the window reaches from ${w[0]} to ${w[w.length - 1]}`;
      }
      return null;
    },
  },
  'one-out-one-in': {
    title: 'each step takes the oldest sample out of the window and the newest in',
    check(input, out) {
      const x = input.samples, h = (input.width - 1) / 2, at = (k) => x[Math.min(x.length - 1, Math.max(0, k))];
      const bad = (out.steps ?? []).findIndex((s, n) => s.left !== at(n - h - 1) || s.came !== at(n + h));
      return bad < 0 ? null : `step ${bad}: ${out.steps[bad].left} out and ${out.steps[bad].came} in, not ${at(bad - h - 1)} and ${at(bad + h)}`;
    },
  },
  'changes-and-shifts-counted': {
    title: 'changed counts the samples the filter altered, moved the places between the values that left and came',
    check(input, out) {
      const h = (input.width - 1) / 2, changed = input.samples.filter((v, n) => sortedWindow(input, n)[h] !== v).length, moved = shifts(input);
      return out.changed === changed && out.moved === moved ? null : `${out.changed} changed and ${out.moved} moved, not ${changed} and ${moved}`;
    },
  },
};

export const ORACLES = {
  'windows-sorted-afresh': {
    title: 'every window cut out of the signal and sorted anew, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, h = (c.input.width - 1) / 2, want = c.input.samples.map((_, n) => sortedWindow(c.input, n)[h]);
      return e.half === h && `${e.samples}` === `${c.input.samples}` && `${e.values}` === `${want}` ? null : `expects ${e.values}, the sorted windows give ${want}`;
    },
    matchesCase(c, out) {
      return `${out.steps.map((s) => s.value)}` === `${c.expect.values}` ? null : `values ${out.steps.map((s) => s.value)}, expected ${c.expect.values}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, values: c.expect.values.map((v, i) => (i ? v : v + 1)) } }; },
  },
};

export const ADAPTERS = {
  'median-windows': {
    title: 'one sample per frame: the value that left, the one that came, the window’s reach and its median',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, left: s.left, came: s.came, low: s.low, high: s.high, value: s.value };
      });
    },
  },
};
