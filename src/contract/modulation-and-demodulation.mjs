// The modulation-and-demodulation entries of the contract registries (ADR 0032): the independent judge
// of algorithms/modulation-and-demodulation/algorithm.rhai. The table is written out as the reflected
// Gray sequence, built by mirroring, and a decision is a search over every level; none of it calls the
// package's check(), its folding or its rounding. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const isPush = (v) => isInt(v, -6400, 6400);

/** The Gray labels in the order of the levels, by mirroring: each half repeats the other backwards with a leading one. */
export function labels(count) {
  let seq = [''];
  for (let k = 0; k < count; k++) seq = [...seq.map((s) => `0${s}`), ...[...seq].reverse().map((s) => `1${s}`)];
  return seq;
}
const coordinateOf = (level, levels) => 2 * level - (levels - 1);

/** The point a symbol's bits name: across, then up. */
export function pointOf(input, n) {
  const k = input.bits_per_axis; const seq = labels(k);
  const axis = (at) => coordinateOf(seq.indexOf(input.bits.slice(at, at + k).join('')), 2 ** k);
  return [axis(2 * k * n), axis(2 * k * n + k)];
}

/** How far a value in hundredths lies from its nearest level. */
const nearestDistance = (value, levels) => Math.min(...Array.from({ length: levels }, (_, l) => Math.abs(value - 100 * coordinateOf(l, levels))));

/** The level a value in hundredths is read as: a search over the table, the upper of two as near. */
function readOf(value, levels) {
  let best = 1 - levels;
  for (let l = 1; l < levels; l++) if (Math.abs(value - 100 * coordinateOf(l, levels)) <= Math.abs(value - 100 * best)) best = coordinateOf(l, levels);
  return best;
}

/** The bits a list of read points stands for. */
export function bitsOf(input, steps) {
  const seq = labels(input.bits_per_axis); const levels = seq.length;
  return steps.flatMap((s) => [s.read_i, s.read_q].flatMap((c) => [...(seq[(c + levels - 1) / 2] ?? '')].map(Number)));
}
const energyOf = (levels) => (2 * Array.from({ length: levels }, (_, l) => coordinateOf(l, levels) ** 2).reduce((a, b) => a + b, 0)) / levels;
const wrongIn = (input, received) => input.bits.filter((b, k) => b !== received[k]).length;

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { symbol: { n: 'integer', i: 'integer', q: 'integer', read_i: 'integer', read_q: 'integer' } };

export const VALIDATORS = {
  'message-in-whole-symbols': {
    title: 'bits_per_axis is 1..5, and bits is 1..640 zeros and ones that fill whole symbols of two times bits_per_axis',
    check(input) {
      if (!isInt(input?.bits_per_axis, 1, 5)) return 'bits_per_axis must be a whole number from 1 to 5';
      if (!Array.isArray(input.bits) || input.bits.length < 1 || input.bits.length > 640) return 'bits must be a list of 1 to 640 bits';
      if (!input.bits.every((b) => b === 0 || b === 1)) return 'every bit must be 0 or 1';
      return input.bits.length % (2 * input.bits_per_axis) ? 'the bits must fill whole symbols of two times bits_per_axis' : null;
    },
  },
  'push-within-the-plane': {
    title: 'push_i and push_q are whole numbers from -6400 to 6400, hundredths of half the distance between two levels',
    check(input) { return isPush(input?.push_i) && isPush(input.push_q) ? null : 'push_i and push_q must be whole numbers from -6400 to 6400'; },
  },
};

export const PROPERTIES = {
  'points-are-gray-labelled': {
    title: 'there is one step a symbol, in order, and its point stands at the levels its two halves name in the reflected Gray sequence',
    check(input, out) {
      const S = out.steps; const want = input.bits.length / (2 * input.bits_per_axis);
      if (!Array.isArray(S) || S.length !== want) return `${S?.length} steps for ${want} symbols`;
      for (let n = 0; n < want; n++) {
        const bad = eventError(EVENTS, 'symbol', S[n], `step ${n}`);
        if (bad) return bad;
        const [i, q] = pointOf(input, n);
        if (S[n].n !== n || S[n].i !== i || S[n].q !== q) return `step ${n}: the point (${S[n].i}, ${S[n].q}), the labels name (${i}, ${q})`;
      }
      return null;
    },
  },
  'decisions-are-the-nearest-points': {
    title: 'no level of the table lies nearer to the pushed point than the one it was read as',
    check(input, out) {
      const levels = 2 ** input.bits_per_axis;
      for (const s of out.steps ?? []) {
        for (const [sent, push, read] of [[s.i, input.push_i, s.read_i], [s.q, input.push_q, s.read_q]]) {
          const onTable = Math.abs(read) < levels && (read + levels - 1) % 2 === 0;
          const value = 100 * sent + push;
          if (!onTable || Math.abs(value - 100 * read) > nearestDistance(value, levels)) return `step ${s.n}: ${value / 100} was read as ${read}`;
        }
      }
      return null;
    },
  },
  'received-bits-name-the-decisions': {
    title: 'the received bits are the Gray labels of the points decided on, and bit_errors counts those that differ from the message',
    check(input, out) {
      const want = bitsOf(input, out.steps ?? []);
      if (!Array.isArray(out.received) || out.received.join() !== want.join()) return 'the received bits are not the labels of the points decided on';
      const wrong = wrongIn(input, out.received);
      return out.bit_errors === wrong ? null : `bit_errors ${out.bit_errors}, ${wrong} bits differ`;
    },
  },
  'table-energy-is-the-mean': {
    title: 'levels is two to the bits_per_axis, and mean_energy the mean of the squared distance of the table\'s points from the middle',
    check(input, out) {
      const levels = 2 ** input.bits_per_axis;
      if (out.levels !== levels) return `${out.levels} levels, two to the ${input.bits_per_axis} is ${levels}`;
      return out.mean_energy === energyOf(levels) ? null : `mean energy ${out.mean_energy}, the table's points give ${energyOf(levels)}`;
    },
  },
};

export const ORACLES = {
  'reflected-gray-table': {
    title: 'the table written out by mirroring the Gray sequence, each decision a search over every level, and the energy a sum over the points, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the table written out, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const levels = 2 ** c.input.bits_per_axis; const n = c.input.bits.length / (2 * c.input.bits_per_axis) - 1;
      const read = Array.from({ length: n + 1 }, (_, m) => pointOf(c.input, m)).map(([i, q]) => ({ read_i: readOf(100 * i + c.input.push_i, levels), read_q: readOf(100 * q + c.input.push_q, levels) }));
      const want = { levels, mean_energy: energyOf(levels), bit_errors: wrongIn(c.input, bitsOf(c.input, read)), last_i: pointOf(c.input, n)[0], last_q: pointOf(c.input, n)[1] };
      for (const [k, v] of Object.entries(want)) if (c.expect?.[k] !== v) return `expects ${k} ${c.expect?.[k]}, the table gives ${v}`;
      return null;
    },
    matchesCase(c, out) {
      const last = out.steps.at(-1);
      const got = { levels: out.levels, mean_energy: out.mean_energy, bit_errors: out.bit_errors, last_i: last.i, last_q: last.q };
      for (const [k, v] of Object.entries(got)) if (c.expect[k] !== v) return `${k} ${v}, expected ${c.expect[k]}`;
      return null;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, bit_errors: c.expect.bit_errors + 1 } }; },
  },
};

export const ADAPTERS = {
  'constellation-decisions': {
    title: 'one symbol per frame: the point sent and the point it was read as',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'symbol', s, `trace step ${k}`);
        if (bad) throw new Error(bad);
        return { n: s.n, i: s.i, q: s.q, read_i: s.read_i, read_q: s.read_q };
      });
    },
  },
};
