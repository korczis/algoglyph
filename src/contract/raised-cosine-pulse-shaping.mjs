// The raised-cosine-pulse-shaping entries of the contract registries (ADR 0032): the independent judge of
// algorithms/raised-cosine-pulse-shaping/algorithm.rhai. The formula of the pulse is not used: the pulse is added
// up from its spectrum, level up to the slope and half a cosine wave down it, and the line is taken apart again
// symbol by symbol until nothing is left. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

// the places and weights of a sum over a short piece that is exact up to the seventh power
const PLACES = [[0.8611363115940526, 0.34785484513745385], [0.33998104358485626, 0.6521451548625461]];
const PIECES = 64;

/** The pulse `t` symbols from its middle, from the spectrum with the slope `rolloff`. */
export function fromSpectrum(t, rolloff) {
  const level = t === 0 ? 1 - rolloff : Math.sin(Math.PI * (1 - rolloff) * t) / (Math.PI * t);
  let slope = 0;
  for (let k = 0; k < PIECES; k++) for (const [place, weight] of PLACES) for (const side of [-1, 1]) {
    // x runs over the slope from one end to the other, half below the edge of the narrowest band and half above
    const x = (k + 0.5 + (side * place) / 2) / PIECES - 0.5;
    slope += (weight / 2 / PIECES) * (1 - Math.sin(Math.PI * x)) * Math.cos(2 * Math.PI * (0.5 + rolloff * x) * t);
  }
  return level + rolloff * slope;
}

const TAPS = new Map();
/** The whole pulse, kept for the inputs asked for last. */
export function pulseTaps({ per_symbol, reach, rolloff }) {
  const key = `${per_symbol} ${reach} ${rolloff}`;
  if (!TAPS.has(key)) {
    if (TAPS.size > 50) TAPS.clear();
    const side = Array.from({ length: per_symbol * reach + 1 }, (_, i) => fromSpectrum(i / per_symbol, rolloff));
    TAPS.set(key, [...side.slice(1).reverse(), ...side]);
  }
  return TAPS.get(key);
}

const loudest = (symbols) => symbols.reduce((m, s) => Math.max(m, Math.abs(s)), 0);

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { instant: { symbol: 'integer', at: 'integer', before: 'number', value: 'number' } };

export const VALIDATORS = {
  'symbols-to-send': {
    title: 'symbols holds 1 to 64 numbers within ±1e6',
    check: (input) => (Array.isArray(input?.symbols) && whole(input.symbols.length, 1, 64) && input.symbols.every((s) => Number.isFinite(s) && Math.abs(s) <= 1e6) ? null : 'symbols must be 1 to 64 numbers within ±1e6'),
  },
  'pulse-to-send-with': {
    title: 'per_symbol is a whole number from 1 to 16, reach one from 1 to 8, and rolloff from 0 to 1',
    check: (input) => (whole(input?.per_symbol, 1, 16) && whole(input.reach, 1, 8) && Number.isFinite(input.rolloff) && input.rolloff >= 0 && input.rolloff <= 1 ? null : 'per_symbol must be a whole number from 1 to 16, reach one from 1 to 8, and rolloff from 0 to 1'),
  },
};

export const PROPERTIES = {
  'pulse-has-its-spectrum': {
    title: 'the pulse is what its spectrum adds up to, level and then half a cosine wave down',
    check(input, out) {
      const want = pulseTaps(input);
      if (!Array.isArray(out.taps) || out.taps.length !== want.length) return `${out.taps?.length} taps for a pulse of ${want.length}`;
      const n = want.findIndex((w, i) => !(Math.abs(out.taps[i] - w) <= 1e-9));
      return n < 0 ? null : `tap ${n} is ${out.taps[n]}, the spectrum gives ${want[n]}`;
    },
  },
  'nothing-left-of-line': {
    title: 'the pulses of all symbols taken off again leave nothing of the line',
    check(input, out) {
      const { symbols, per_symbol: per } = input, pulse = pulseTaps(input), size = pulse.length + (symbols.length - 1) * per;
      if (!Array.isArray(out.values) || out.values.length !== size) return `${out.values?.length} values for a line of ${size}`;
      const rest = [...out.values];
      symbols.forEach((s, k) => pulse.forEach((h, i) => { rest[k * per + i] -= s * h; }));
      const n = rest.findIndex((v) => !(Math.abs(v) <= 1e-8 * loudest(symbols)));
      return n < 0 ? null : `${rest[n]} is left of the line at sample ${n}`;
    },
  },
  'symbols-read-back': {
    title: 'at the instant of every symbol nothing stood before it was added, and then the symbol itself, in the trace and in the line',
    check(input, out) {
      const { symbols, per_symbol: per, reach } = input, S = out.steps, near = (a, b) => Math.abs(a - b) <= 1e-9 * loudest(symbols);
      if (!Array.isArray(S) || S.length !== symbols.length) return `${S?.length} steps for ${symbols.length} symbols`;
      for (let k = 0; k < S.length; k++) {
        const bad = eventError(EVENTS, 'instant', S[k], `step ${k}`), at = (reach + k) * per;
        if (bad) return bad;
        if (S[k].symbol !== k || S[k].at !== at) return `step ${k} is symbol ${S[k].symbol} at sample ${S[k].at}, not ${k} at ${at}`;
        if (!near(S[k].before, 0)) return `${S[k].before} stood at the instant of symbol ${k} before it was sent`;
        if (!near(S[k].value, symbols[k]) || !near(out.values?.[at], symbols[k])) return `symbol ${k} is ${symbols[k]}, but ${S[k].value} and ${out.values?.[at]} are read`;
      }
      return null;
    },
  },
};

export const ORACLES = {
  'line-taken-apart': {
    title: 'the pulse from its spectrum and the line taken apart symbol by symbol, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, over = (nums, dens) => (nums ?? []).map((v, i) => v / dens?.[i]);
      const [taps, values] = [over(e.taps, e.tap_dens), over(e.values, e.value_dens)];
      return PROPERTIES['pulse-has-its-spectrum'].check(c.input, { taps }) ?? PROPERTIES['nothing-left-of-line'].check(c.input, { values })
        ?? (Math.abs(e.rolloff_of?.[0] / e.rolloff_of?.[1] - c.input.rolloff) <= 1e-12 ? null : 'expect states another roll-off');
    },
    matchesCase(c, out) {
      const e = c.expect, same = (got, nums, dens) => got.length === nums.length && got.every((v, i) => Math.abs(v - nums[i] / dens[i]) <= 1e-9);
      if (!same(out.taps, e.taps, e.tap_dens)) return `taps ${out.taps}, expected ${e.taps} over ${e.tap_dens}`;
      return same(out.values, e.values, e.value_dens) ? null : `values ${out.values}, expected ${e.values} over ${e.value_dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, values: c.expect.values.map((v, i) => (i ? v : v + 1)) } }; },
  },
};

export const ADAPTERS = {
  'symbols-at-their-instants': {
    title: 'one symbol per frame: the sample of its instant, what stood there before and what stands there now',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'instant', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { symbol: s.symbol, at: s.at, before: s.before, value: s.value };
      });
    },
  },
};
