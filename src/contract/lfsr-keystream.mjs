// The lfsr-keystream entries of the contract registries (ADR 0032): the independent judge of
// algorithms/lfsr-keystream/algorithm.rhai. The register is an array of cells moved one by one, cell
// t the t-th from the left, where the package shifts a number, and the package's check() is never
// called. Discovered by src/contract/modules.generated.mjs (npm run contract).
import { judgeWith } from './_judge.mjs';

/** The most bytes the package takes (meta().params). */
export const MAX_BYTES = 256;

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
const isByte = (v) => isInt(v) && v >= 0 && v <= 255;

/** The register as cells 1 to w from the left; the last cell holds the lowest bit of the state. */
const cellsOf = (state, w) => [...state.toString(2).padStart(w, '0')].map(Number);

/** Moves every cell one place to the right, answers the bit that leaves. */
function move(cells, taps) {
  const enters = taps.reduce((n, t) => n + cells[t - 1], 0) % 2;
  cells.unshift(enters);
  return cells.pop();
}

/** The first n bits that leave the register. */
export function cellKeystream({ width, taps, state }, n) {
  const cells = cellsOf(state, width);
  return Array.from({ length: n }, () => move(cells, taps));
}

/** The number of steps until the cells hold the starting state again. */
export function cellPeriod({ width, taps, state }) {
  const cells = cellsOf(state, width);
  const start = cells.join('');
  let n = 0;
  do { move(cells, taps); n++; } while (cells.join('') !== start);
  return n;
}

const bitsOf = (bytes) => bytes.flatMap((b) => [...b.toString(2).padStart(8, '0')].map(Number));

export const VALIDATORS = {
  'lfsr-register-valid': {
    title: 'width is 3 to 16, the taps are distinct numbers from 1 to the width with the width among them, and the state is from 1 to 2^width - 1',
    check(input) {
      const { width: w, taps, state } = input ?? {};
      if (!isInt(w) || w < 3 || w > 16) return 'width must be an integer from 3 to 16';
      if (!Array.isArray(taps) || taps.some((t) => !isInt(t) || t < 1 || t > w) || new Set(taps).size !== taps.length) return `taps must be distinct integers from 1 to ${w}`;
      if (!taps.includes(w)) return `taps must hold the width, ${w}`;
      return isInt(state) && state >= 1 && state < 2 ** w ? null : `state must be an integer from 1 to ${2 ** w - 1}`;
    },
  },
  'lfsr-message-bytes': {
    title: 'message is at most 256 bytes, each 0 to 255',
    check(input) {
      const m = input?.message;
      return Array.isArray(m) && m.length <= MAX_BYTES && m.every(isByte) ? null : `message must be a list of at most ${MAX_BYTES} bytes`;
    },
  },
};

export const PROPERTIES = {
  'lfsr-keystream-matches-cells': {
    title: 'the keystream is what leaves an array of cells moved one by one',
    check(input, out) {
      const want = cellKeystream(input, 8 * input.message.length);
      if (!Array.isArray(out.keystream) || out.keystream.length !== want.length) return `the keystream has ${out.keystream?.length} bits, the message ${want.length}`;
      const i = want.findIndex((b, k) => out.keystream[k] !== b);
      return i < 0 ? null : `keystream bit ${i + 1} is ${out.keystream[i]}, the cells give ${want[i]}`;
    },
  },
  'lfsr-cipher-decrypts': {
    title: 'the ciphertext XORed with the keystream is the message',
    check(input, out) {
      if (!Array.isArray(out.cipher) || out.cipher.length !== input.message.length || !out.cipher.every(isByte)) return 'the ciphertext is not one byte for each byte of the message';
      const key = cellKeystream(input, 8 * input.message.length);
      const back = bitsOf(out.cipher).map((b, i) => b ^ key[i]).join('');
      return back === bitsOf(input.message).join('') ? null : 'decrypting the ciphertext does not give the message';
    },
  },
  'lfsr-period-is-first-return': {
    title: 'the period is the first step at which the cells hold the starting state again',
    check(input, out) {
      const want = cellPeriod(input);
      return out.period === want ? null : `period is ${out.period}, the cells return after ${want}`;
    },
  },
  'lfsr-period-bound': {
    title: 'the period is at most 2^w - 1, the number of non-zero states',
    check(input, out) {
      const most = 2 ** input.width - 1;
      return isInt(out.period) && out.period >= 1 && out.period <= most ? null : `period ${out.period} is not from 1 to ${most}`;
    },
  },
};

const inputError = (input) => Object.values(VALIDATORS).map((v) => v.check(input)).find(Boolean) ?? null;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const ORACLES = {
  'lfsr-keystream-reference': {
    title: 'an array of cells moved one by one for the keystream, the ciphertext and the period, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the cells, else why not. */
    caseError(c) {
      const bad = inputError(c?.input);
      if (bad) return bad;
      const period = cellPeriod(c.input);
      if (c.expect?.period !== period) return `expects period ${c.expect?.period}, the cells return after ${period}`;
      return same(c.expect.keystream, cellKeystream(c.input, 8 * c.input.message.length)) ? null : 'expects another keystream than the cells give';
    },
    matchesCase(c, out) {
      if (out.period !== c.expect.period) return `period ${out.period}, expected ${c.expect.period}`;
      return same(out.keystream, c.expect.keystream) ? null : 'another keystream than expected';
    },
    contradict(c) { return { ...c, expect: { ...c.expect, period: c.expect.period + 1 } }; },
  },
};

export const ADAPTERS = {
  'lfsr-keystream-bits': {
    title: 'one shift per frame, with the bit that leaves, from the keystream the script itself emitted',
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((bit, i) => {
        if (bit !== 0 && bit !== 1) throw new Error(`trace step ${i + 1}: ${JSON.stringify(bit)} is not a bit`);
        return { step: i + 1, bit };
      });
    },
  },
};
