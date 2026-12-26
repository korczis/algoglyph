// The pcg-random entries of the contract registries (ADR 0032): the independent judge of
// algorithms/pcg-random/algorithm.rhai. Every word is found on its own: the state before it by the
// closed form of a linear congruential sequence, x_n = a^n x_0 + c (a^n - 1) / (a - 1), over BigInt,
// and the permutation on the state written as 64 binary digits. Nothing is stepped from word to
// word, nothing is kept in halves, and the package's check() is never called.
// Discovered by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package's parameters (meta().params). */
export const LIMITS = {
  seed: [0, Number.MAX_SAFE_INTEGER], stream: [0, Number.MAX_SAFE_INTEGER],
  skip: [0, Number.MAX_SAFE_INTEGER], bound: [0, 2 ** 32 - 1], count: [1, 1024],
};
/** How many words the trace tells about, at most. */
export const TRACED = 24;

const A = 6_364_136_223_846_793_005n;
const M = 1n << 64n;
const WORDS = 2 ** 32;

/** b^n mod m. */
function power(b, n, m) {
  let r = 1n;
  for (b %= m; n > 0n; n >>= 1n, b = b * b % m) if (n & 1n) r = r * b % m;
  return r;
}

/** The state after n steps from 0, plus the seed's own share: the reference start is two steps and an addition. */
export function stateAfter(seed, stream, n) {
  const c = 2n * BigInt(stream) + 1n;
  const x0 = ((c + BigInt(seed)) % M * A + c) % M;
  // (a^n - 1) / (a - 1) modulo 2^64: a^n is taken modulo (a - 1) 2^64, so the division is exact
  const an = power(A, n, (A - 1n) * M);
  return (an * x0 + c * ((an - 1n) / (A - 1n))) % M;
}

/** What a state shows: the fold, how far it is turned, and the word, on its binary digits. */
export function wordOf(state) {
  const digits = state.toString(2).padStart(64, '0');
  const bit = (i) => (i < 0 ? '0' : digits[i]);
  let folded = '';
  // the word's 32 digits are those at places 5 to 36 from the left, each against the one 18 before
  for (let i = 5; i < 37; i++) folded += bit(i) === bit(i - 18) ? '0' : '1';
  const turn = parseInt(digits.slice(0, 5), 2);
  return { folded: parseInt(folded, 2), turn, word: parseInt(folded.slice(32 - turn) + folded.slice(0, 32 - turn), 2) };
}

/** Of 2^32 words this many are thrown away: what does not fill the bound a whole number of times. */
export const thresholdOf = (bound) => (bound === 0 ? 0 : WORDS % bound);

/** The whole answer, each word found on its own. */
export function expected(input) {
  const below = thresholdOf(input.bound);
  const values = [], words = [];
  while (values.length < input.count) {
    const state = stateAfter(input.seed, input.stream, BigInt(input.skip) + BigInt(words.length));
    const w = { state, ...wordOf(state) };
    words.push({ ...w, kept: w.word >= below });
    if (w.word >= below) values.push(input.bound === 0 ? w.word : w.word % input.bound);
  }
  return { values, words, below, end: stateAfter(input.seed, input.stream, BigInt(input.skip) + BigInt(words.length)) };
}

let last = { key: '', answer: null };
/** The properties of one judgement ask for the same answer; it is found once. */
function answerFor(input) {
  const key = JSON.stringify([input.seed, input.stream, input.skip, input.bound, input.count]);
  if (last.key !== key) last = { key, answer: expected(input) };
  return last.answer;
}

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = {
  word: { state_high: 'integer', state_low: 'integer', folded: 'integer', turn: 'integer', word: 'integer', outcome: ['kept', 'thrown away'] },
};

const join = (high, low) => BigInt(high) * BigInt(WORDS) + BigInt(low);

export const VALIDATORS = {
  'pcg-request-in-range': {
    title: 'seed, stream and skip are integers from 0 to 2^53 - 1, bound one from 0 to 2^32 - 1 and count one from 1 to 1024',
    check(input) {
      for (const [k, [min, max]] of Object.entries(LIMITS)) {
        const v = input?.[k];
        if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) return `${k} must be an integer from ${min} to ${max}`;
      }
      return null;
    },
  },
};

export const PROPERTIES = {
  'words-by-closed-form': {
    title: 'every number is the one the closed form gives for its place, found without the words before it',
    check(input, out) {
      const { values } = answerFor(input);
      if (!Array.isArray(out.values) || out.values.length !== values.length) return `values holds ${out.values?.length ?? 'no'} numbers, not ${values.length}`;
      const i = values.findIndex((v, k) => out.values[k] !== v);
      return i < 0 ? null : `number ${i + 1} is ${out.values[i]}, the closed form gives ${values[i]}`;
    },
  },
  'fair-threshold': {
    title: 'the words thrown away are those below 2^32 modulo the bound, so every number below the bound keeps equally many, and they are counted',
    check(input, out) {
      const { words, below } = answerFor(input);
      if (out.threshold !== below) return `the threshold is ${out.threshold}, 2^32 modulo the bound is ${below}`;
      if (out.words !== words.length) return `${out.words} words read, ${words.length} are needed`;
      const thrown = words.filter((w) => !w.kept).length;
      return out.thrown_away === thrown ? null : `${out.thrown_away} words thrown away, ${thrown} lie below the threshold`;
    },
  },
  'end-state-by-closed-form': {
    title: 'the state left behind is the one the closed form gives after the skipped and the read words, so a caller can go on from it',
    check(input, out) {
      const { end } = answerFor(input);
      if (![out.state_high, out.state_low].every((v) => Number.isInteger(v) && v >= 0 && v < WORDS)) return 'state_high and state_low must be 32-bit halves';
      const got = join(out.state_high, out.state_low);
      return got === end ? null : `the state left is ${got}, the closed form gives ${end}`;
    },
  },
  'word-trace-replays': {
    title: 'the first words of the trace show the state, the fold, the turn and the outcome the closed form gives',
    check(input, out) {
      const { words } = answerFor(input);
      const want = Math.min(TRACED, words.length);
      if (!Array.isArray(out.steps) || out.steps.length !== want) return `the trace has ${out.steps?.length ?? 'no'} rows, not ${want}`;
      for (let i = 0; i < want; i++) {
        const s = out.steps[i], w = words[i], at = `word ${i + 1}`;
        const bad = eventError(EVENTS, 'word', s, at);
        if (bad) return bad;
        if (join(s.state_high, s.state_low) !== w.state) return `${at} is read from state ${join(s.state_high, s.state_low)}, the closed form gives ${w.state}`;
        for (const k of ['folded', 'turn', 'word']) if (s[k] !== w[k]) return `${at} has ${k} ${s[k]}, its state gives ${w[k]}`;
        if ((s.outcome === 'kept') !== w.kept) return `${at} is ${s.outcome}, against the threshold ${out.threshold}`;
      }
      return null;
    },
  },
};

export const ORACLES = {
  'pcg-closed-form': {
    title: 'each word found on its own over BigInt by the closed form of the sequence, its permutation on binary digits, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the closed form, else why not. */
    caseError(c) {
      const refused = VALIDATORS['pcg-request-in-range'].check(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const { values } = expected(c.input);
      return JSON.stringify(c.expect?.values) === JSON.stringify(values) ? null : `expects ${JSON.stringify(c.expect?.values)}, the closed form gives ${JSON.stringify(values)}`;
    },
    matchesCase(c, out) {
      return JSON.stringify(out.values) === JSON.stringify(c.expect.values) ? null : `values ${JSON.stringify(out.values)}, expected ${JSON.stringify(c.expect.values)}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, values: c.expect.values.map((v, i) => (i ? v : v + 1)) } }; },
  },
};

export const ADAPTERS = {
  'pcg-words': {
    title: 'one word per frame: the state it is read from, the fold of its high bits, the turn and what becomes of the word',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'word', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        const hex = (v) => v.toString(16).padStart(8, '0');
        return { step: i + 1, state: `${hex(s.state_high)} ${hex(s.state_low)}`, folded: hex(s.folded), turn: s.turn, word: hex(s.word), outcome: s.outcome };
      });
    },
  },
};
