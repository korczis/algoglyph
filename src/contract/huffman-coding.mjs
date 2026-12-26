// The huffman-coding entries of the contract registries (ADR 0032): the independent judge of
// algorithms/huffman-coding/algorithm.rhai. The least encoded length comes from the package-merge
// algorithm of Larmore and Hirschberg over BigInt, which builds no tree and takes no two lightest;
// the merges are judged against a sorted list, and a heap of bare weights is replayed only to count
// comparisons. It never calls the package's check(). Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package's request (meta().params). */
export const MAX_SYMBOLS = 64;
export const MAX_WEIGHT = 10_000_000_000_000;
export const MAX_MESSAGE = 1000;

const byValue = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** The least sum of weight times length over the prefix codes of these weights, by package-merge. */
export function leastLength(weights) {
  const n = weights.length;
  if (n === 1) return 0n;
  const coins = weights.map(BigInt).sort(byValue);
  let row = coins;
  // a code of n symbols needs no word longer than n − 1 bits: one list of coins per bit
  for (let bit = 2; bit < n; bit++) {
    const pairs = [];
    for (let i = 0; i + 1 < row.length; i += 2) pairs.push(row[i] + row[i + 1]);
    row = [...coins, ...pairs].sort(byValue);
  }
  return row.slice(0, 2 * n - 2).reduce((a, b) => a + b, 0n);
}

/** The merges from a list kept in order: each takes the two lightest. */
export function mergesOf(weights) {
  const forest = [...weights].sort((a, b) => a - b), merges = [];
  while (forest.length > 1) {
    const [left, right] = forest.splice(0, 2), weight = left + right;
    const at = forest.findIndex((w) => w > weight);
    forest.splice(at < 0 ? forest.length : at, 0, weight);
    merges.push({ left, right, weight });
  }
  return merges;
}

/** How many comparisons a binary heap of bare weights makes: every leaf in, then two out and one in per merge. */
export function comparisonsOf(weights) {
  const heap = [0];
  let count = 0;
  const less = (i, j) => { count++; return heap[i] < heap[j]; };
  const swap = (i, j) => { [heap[i], heap[j]] = [heap[j], heap[i]]; };
  const put = (w) => {
    heap.push(w);
    for (let k = heap.length - 1; k > 1 && less(k, k >> 1); k >>= 1) swap(k, k >> 1);
  };
  const take = () => {
    const top = heap[1], last = heap.pop();
    if (heap.length > 1) heap[1] = last;
    for (let k = 1; 2 * k < heap.length;) {
      let j = 2 * k;
      if (j + 1 < heap.length && less(j + 1, j)) j++;
      if (!less(j, k)) break;
      swap(j, k);
      k = j;
    }
    return top;
  };
  weights.forEach(put);
  while (heap.length > 2) put(take() + take());
  return count;
}

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = { merge: { left: 'integer', right: 'integer', weight: 'integer' } };

/** null for a valid request, else what is wrong with it. */
function requestError(input) {
  const { symbols, weights, message } = input ?? {};
  if (typeof symbols !== 'string' || typeof message !== 'string') return 'symbols and message must be texts';
  const s = [...symbols];
  if (s.length < 1 || s.length > MAX_SYMBOLS || new Set(s).size !== s.length) return `symbols must hold 1 to ${MAX_SYMBOLS} different characters`;
  if (!Array.isArray(weights) || weights.length !== s.length || !weights.every((w) => Number.isInteger(w) && w >= 1 && w <= MAX_WEIGHT)) return `weights must hold one integer from 1 to ${MAX_WEIGHT} per symbol`;
  const m = [...message];
  if (m.length > MAX_MESSAGE || !m.every((c) => s.includes(c))) return `message must hold at most ${MAX_MESSAGE} of the symbols`;
  return s.length === 1 && m.length ? 'one symbol has the empty code, so its message must be empty' : null;
}

export const VALIDATORS = {
  'weighted-alphabet-and-its-text': {
    title: '1 to 64 different symbols with one weight each, and a message over them',
    check: (input) => requestError(input),
  },
};

export const PROPERTIES = {
  'codes-are-prefix-free': {
    title: 'every symbol has its weight and a code of bits, no code begins another, and no code could be added',
    check(input, out) {
      const symbols = [...input.symbols];
      if (out.codes?.length !== symbols.length) return `${out.codes?.length ?? 'no'} codes for ${symbols.length} symbols`;
      for (const [i, c] of out.codes.entries()) {
        if (c.symbol !== symbols[i] || c.weight !== input.weights[i]) return `code ${i + 1} is for ${c.symbol} of weight ${c.weight}, not ${symbols[i]} of ${input.weights[i]}`;
        if (!/^[01]*$/.test(c.code) || c.length !== c.code.length) return `the code of ${c.symbol} is ${JSON.stringify(c.code)} with length ${c.length}`;
      }
      // in the order of the text a word stands right before the words it begins
      const words = out.codes.map((c) => c.code).sort();
      for (let i = 1; i < words.length; i++) if (words[i].startsWith(words[i - 1])) return `the code ${words[i - 1]} begins the code ${words[i]}`;
      const longest = Math.max(...words.map((x) => x.length));
      if (out.longest_code !== longest) return `longest_code is ${out.longest_code}, not ${longest}`;
      const kraft = words.reduce((a, x) => a + (1n << BigInt(longest - x.length)), 0n);
      return kraft === 1n << BigInt(longest) ? null : `the codes leave room: Kraft's sum is ${kraft}/${1n << BigInt(longest)}`;
    },
  },
  'encoded-length-is-least': {
    title: 'the sum of weight times code length is the least of any prefix code, found by package-merge',
    check(input, out) {
      const spent = out.codes.reduce((a, c) => a + BigInt(c.weight) * BigInt(c.code.length), 0n);
      const least = leastLength(input.weights);
      if (spent !== least) return `the codes spend ${spent} bits, the least is ${least}`;
      return BigInt(out.encoded_length) === least ? null : `encoded_length is ${out.encoded_length}, not ${least}`;
    },
  },
  'lightest-trees-merged': {
    title: 'every merge joins the two lightest trees, the lighter on the left, until one holds the whole weight',
    check(input, out) {
      const want = mergesOf(input.weights);
      if (out.merges?.length !== want.length) return `${out.merges?.length ?? 'no'} merges, not ${want.length}`;
      for (const [i, m] of want.entries()) for (const k of ['left', 'right', 'weight']) if (out.merges[i]?.[k] !== m[k]) return `merge ${i + 1} has ${k} ${out.merges[i]?.[k]}, the two lightest give ${m[k]}`;
      const total = input.weights.reduce((a, b) => a + b, 0);
      return out.total_weight === total ? null : `total_weight is ${out.total_weight}, not ${total}`;
    },
  },
  'message-reads-back': {
    title: 'the bits are the codes of the message end to end, and the table alone reads the message out of them',
    check(input, out) {
      const code = new Map(out.codes.map((c) => [c.symbol, c.code]));
      const bits = [...input.message].map((s) => code.get(s)).join('');
      if (out.bits !== bits || out.message_bits !== bits.length) return `bits is ${JSON.stringify(out.bits)} (${out.message_bits}), the codes give ${JSON.stringify(bits)} (${bits.length})`;
      const symbol = new Map(out.codes.map((c) => [c.code, c.symbol]));
      let read = '', word = '';
      for (const b of bits) {
        word += b;
        if (symbol.has(word)) { read += symbol.get(word); word = ''; }
      }
      if (word || read !== input.message) return `the bits read back as ${JSON.stringify(read)}, not ${JSON.stringify(input.message)}`;
      return out.decoded === input.message ? null : `decoded is ${JSON.stringify(out.decoded)}, not ${JSON.stringify(input.message)}`;
    },
  },
  'comparisons-replayed': {
    title: 'the comparisons are those of a binary heap of the bare weights, replayed',
    check(input, out) {
      const want = comparisonsOf(input.weights);
      return out.comparisons === want ? null : `comparisons is ${out.comparisons}, the replay makes ${want}`;
    },
  },
};

export const expected = (input) => ({ encoded_length: Number(leastLength(input.weights)) });

export const ORACLES = {
  'huffman-coding-reference': {
    title: 'the least encoded length by package-merge over BigInt, with no tree, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = requestError(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const want = expected(c.input).encoded_length;
      return c.expect?.encoded_length === want ? null : `expects ${c.expect?.encoded_length} bits, package-merge gives ${want}`;
    },
    matchesCase: (c, out) => (out.encoded_length === c.expect.encoded_length ? null : `encoded_length is ${out.encoded_length}, expected ${c.expect.encoded_length}`),
    contradict: (c) => ({ ...c, expect: { ...c.expect, encoded_length: c.expect.encoded_length + 1 } }),
  },
};

export const ADAPTERS = {
  'forest-merges': {
    title: 'one merge per frame: the two lightest trees, the weight of their parent, and how many trees are left',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'merge', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { merge: i + 1, left: s.left, right: s.right, weight: s.weight, trees: trace.length - i };
      });
    },
  },
};
