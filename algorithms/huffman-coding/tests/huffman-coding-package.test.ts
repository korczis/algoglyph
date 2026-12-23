// Huffman coding's package against the plate's kernel, on the plate's own weights and on others,
// and against oracles written here apart from both: the least cost over every binary tree on small
// alphabets, and Kraft's sum and the decoding by a plain reading of the code table.
import { describe, expect, it } from 'vitest';
import { MAX_SYMBOLS, NIL, SHAPES, SIZE, trace, workload, type Workload } from '../../../src/engines/tree/trace';
import { kernel } from '../../../src/kernels/tree/huffman-coding';
import { checkFile, example, ints, runFile } from '../../../test/support/package';

const ID = 'huffman-coding';
interface Code { symbol: string; weight: number; code: string; length: number }
interface Merge { left: number; right: number; weight: number }
interface Out {
  codes: Code[]; merges: Merge[]; total_weight: number; encoded_length: number;
  longest_code: number; comparisons: number; bits: string; message_bits: number; decoded: string;
}
interface Req { symbols: string; weights: number[]; message: string }

const REFERENCE: Req = {
  symbols: 'abcdefghijklmn',
  weights: workload('weights', 'zipf', SIZE.weights.value, 4242).weights,
  message: 'feedbackhelm',
};

/** The package's result from the file in the tree, its own check holding. */
async function result(req: Req): Promise<Out> {
  const { output, check } = await runFile(ID, req);
  expect(check).toBe(true);
  return output as unknown as Out;
}

/** A message of `len` symbols drawn from the alphabet. */
const text = (symbols: string, len: number, seed: number) =>
  ints(len, 1 << 16, seed).map((x) => symbols[(x >> 4) % symbols.length]).join('');

/** What the kernel's run leaves: each symbol's path, the merge weights and its comparisons. */
function kernelResult(w: Workload) {
  const t = trace(kernel, w);
  expect(t.truncated).toBe(false);
  const s = t.store;
  const roots = s.roots.filter((x) => x !== NIL);
  expect(roots).toHaveLength(1);
  const codes = new Map<string, string>();
  const walk = (x: number, path: string) => {
    if (s.kids[x].length === 0) codes.set(s.keys[x][0] as string, path);
    else s.kids[x].forEach((c, i) => walk(c, path + i));
  };
  walk(roots[0], '');
  // nodes are made in the order of the merges, after one leaf per symbol
  const merges = s.kids.slice(w.symbols.length)
    .map(([a, b], i) => ({ left: s.info[a], right: s.info[b], weight: s.info[w.symbols.length + i] }));
  return { codes: w.symbols.map((c) => codes.get(c)), merges, compares: t.counts.compares };
}

/** The least Σ weight × depth over every binary tree on these leaves, by trying every split. */
function leastCost(weights: number[]): number {
  const n = weights.length;
  const best = new Array<number>(1 << n).fill(Infinity);
  for (let m = 1; m < 1 << n; m++) {
    if ((m & (m - 1)) === 0) { best[m] = 0; continue; }
    const sum = weights.reduce((a, w, i) => a + ((m >> i) & 1 ? w : 0), 0);
    for (let a = (m - 1) & m; a > 0; a = (a - 1) & m) {
      best[m] = Math.min(best[m], best[a] + best[m ^ a] + sum);
    }
  }
  return best[(1 << n) - 1];
}

/** Kraft's sum Σ 2^(63 − length) as an exact integer: 2^63 when the sum is 1. */
const kraft = (codes: Code[]) => codes.reduce((a, c) => a + (1n << BigInt(63 - c.code.length)), 0n);

/** The message cut out of the bits by the code table: at each place exactly one code fits. */
function decode(codes: Code[], bits: string): string {
  let out = '';
  for (let at = 0; at < bits.length;) {
    const fits = codes.filter((c) => bits.startsWith(c.code, at));
    expect(fits, `codes that fit at bit ${at}`).toHaveLength(1);
    out += fits[0].symbol;
    at += fits[0].code.length;
  }
  return out;
}

describe('huffman-coding (algorithm.rhai)', () => {
  it('its reference request is the plate\'s default input, coded as the kernel codes it', async () => {
    expect(await example(ID)).toEqual(REFERENCE);
    const out = await result(REFERENCE);
    const k = kernelResult(workload('weights', 'zipf', SIZE.weights.value, 4242));
    expect(out.codes.map((c) => c.code)).toEqual(k.codes);
    expect(out.merges).toEqual(k.merges);
    expect(out.comparisons).toBe(k.compares);
    expect(decode(out.codes, out.bits)).toBe(REFERENCE.message);
    expect(out.decoded).toBe(REFERENCE.message);
  });

  it('agrees with the kernel on every shape of the plate\'s weights, code by code', async () => {
    for (const { value: shape } of SHAPES.weights) {
      for (const n of [2, 3, 7, 14, 33, MAX_SYMBOLS]) {
        for (const seed of [4242, 7]) {
          const w = workload('weights', shape, n, seed);
          const symbols = w.symbols.join('');
          const message = text(symbols, 40, seed);
          const out = await result({ symbols, weights: w.weights, message });
          const k = kernelResult(w);
          const at = `${shape} n ${n} seed ${seed}`;
          expect(out.codes.map((c) => c.code), at).toEqual(k.codes);
          expect(out.merges, at).toEqual(k.merges);
          expect(out.comparisons, at).toBe(k.compares);
          expect(kraft(out.codes), at).toBe(1n << 63n);
          expect(decode(out.codes, out.bits), at).toBe(message);
          expect(out.decoded, at).toBe(message);
        }
      }
    }
  });

  it('spends the least bits of any binary tree, found by trying every split', async () => {
    for (let n = 2; n <= 9; n++) {
      for (const [seed, max] of [[1, 5], [2, 100], [3, 100_000]]) {
        const weights = ints(n, max, seed * 31 + n).map((x) => x + 1);
        const symbols = 'abcdefghi'.slice(0, n);
        const out = await result({ symbols, weights, message: symbols });
        expect(out.encoded_length, `weights ${weights}`).toBe(leastCost(weights));
        expect(out.encoded_length).toBe(out.codes.reduce((a, c) => a + weights[symbols.indexOf(c.symbol)] * c.code.length, 0));
        expect(out.message_bits).toBe(out.codes.reduce((a, c) => a + c.code.length, 0));
      }
    }
  });

  it('takes the edges: one symbol, 64 symbols at the largest weight, characters past ASCII', async () => {
    const one = await result({ symbols: 'a', weights: [7], message: '' });
    expect(one.codes).toEqual([{ symbol: 'a', weight: 7, code: '', length: 0 }]);
    expect([one.merges, one.encoded_length, one.comparisons, one.bits]).toEqual([[], 0, 0, '']);

    const symbols = Array.from({ length: 64 }, (_, i) => String.fromCodePoint(0x1f600 + i));
    const message = symbols.join('').repeat(3);
    const wide = await result({ symbols: symbols.join(''), weights: new Array(64).fill(1e13), message });
    expect(new Set(wide.codes.map((c) => c.length))).toEqual(new Set([6]));
    expect(wide.encoded_length).toBe(6 * 64 * 1e13);
    expect(wide.decoded).toBe(message);
    // the message may be empty, and may leave symbols out
    expect((await result({ ...REFERENCE, message: '' })).bits).toBe('');
  });

  it('gives Fibonacci weights the deepest tree, one level per merge', async () => {
    const weights = [1, 1];
    while (weights.length < 40) weights.push(weights[weights.length - 1] + weights[weights.length - 2]);
    const symbols = workload('weights', 'fibonacci', 40, 1).symbols.join('');
    expect((await result({ symbols, weights, message: symbols })).longest_code).toBe(39);
  });

  it('refuses a request that is not an alphabet with weights and a text over it', async () => {
    const bad: [string, Partial<Req>, RegExp][] = [
      ['no symbols', { symbols: '', weights: [], message: '' }, /1 to 64 symbols/],
      ['a weight missing', { symbols: 'abc', weights: [1, 2], message: '' }, /one weight/],
      ['a symbol twice', { symbols: 'aba', weights: [1, 2, 3], message: '' }, /listed twice/],
      ['weight zero', { symbols: 'ab', weights: [0, 1], message: '' }, /integer from 1/],
      ['a weight past the bound', { symbols: 'ab', weights: [1e13 + 1, 1], message: '' }, /integer from 1/],
      ['a fractional weight', { symbols: 'ab', weights: [1.5, 1], message: '' }, /./],
      ['a character outside the alphabet', { symbols: 'ab', weights: [1, 1], message: 'abc' }, /not a symbol/],
      ['a message over one symbol', { symbols: 'a', weights: [1], message: 'a' }, /empty code/],
      ['a message too long', { symbols: 'ab', weights: [1, 1], message: 'a'.repeat(1001) }, /at most 1,000/],
      ['65 symbols', { symbols: String.fromCodePoint(...Array.from({ length: 65 }, (_, i) => 0x4e00 + i)), weights: new Array(65).fill(1), message: '' }, /./],
    ];
    for (const [what, req, why] of bad) await expect(runFile(ID, req), what).rejects.toThrow(why);
  });

  it('its check refuses every planted lie', async () => {
    const out = await result(REFERENCE);
    expect(await checkFile(ID, REFERENCE, out)).toBe(true);
    const recode = (f: (code: string, i: number) => string) => {
      const codes = out.codes.map((c, i) => ({ ...c, code: f(c.code, i), length: f(c.code, i).length }));
      const bits = [...REFERENCE.message].map((ch) => codes.find((c) => c.symbol === ch)!.code).join('');
      return { ...out, codes, bits, message_bits: bits.length };
    };
    const order = out.codes.map((_, i) => i).sort((x, y) => out.codes[x].length - out.codes[y].length);
    const [short, deep] = [order[0], order[order.length - 1]];
    expect(out.codes[short].length).toBeLessThan(out.codes[deep].length);
    const swapped = recode((_, i) => out.codes[i === short ? deep : i === deep ? short : i].code);
    const cost = (o: Out) => o.codes.reduce((a, c) => a + c.weight * c.length, 0);
    const patchMerge = (p: Partial<Merge>) => ({ ...out, merges: [{ ...out.merges[0], ...p }, ...out.merges.slice(1)] });
    const lies: Record<string, unknown> = {
      'a complete prefix code that is not the shortest': { ...swapped, encoded_length: cost(swapped) },
      'its cost still claimed as the least': swapped,
      'a code that prefixes another': recode((c, i) => (i === deep ? c.slice(0, -1) : c)),
      'a code that prefixes another, every length and cost kept': recode((c, i) => (
        i === deep ? out.codes[short].code.padEnd(c.length, '0') : c)),
      'a code one bit too long, Kraft below 1': recode((c, i) => (i === deep ? `${c}0` : c)),
      'a code with a character that is no bit': recode((c, i) => (i === deep ? `${c.slice(0, -1)}2` : c)),
      'a wrong length column': { ...out, codes: out.codes.map((c, i) => (i ? c : { ...c, length: c.length + 1 })) },
      'a wrong weight': { ...out, codes: out.codes.map((c, i) => (i ? c : { ...c, weight: c.weight + 1 })) },
      'two symbols renamed': { ...out, codes: out.codes.map((c, i) => ({ ...c, symbol: out.codes[i ^ 1].symbol })) },
      'a symbol dropped': { ...out, codes: out.codes.slice(1) },
      'a merge dropped': { ...out, merges: out.merges.slice(1) },
      'a merge of another weight': patchMerge({ weight: out.merges[0].weight + 1 }),
      'a merge that took a heavier tree': patchMerge({ right: out.merges[0].right + 1, weight: out.merges[0].weight + 1 }),
      'an encoded length one short': { ...out, encoded_length: out.encoded_length - 1 },
      'another total': { ...out, total_weight: out.total_weight + 1 },
      'another depth': { ...out, longest_code: out.longest_code + 1 },
      'a flipped bit': { ...out, bits: (out.bits[0] === '0' ? '1' : '0') + out.bits.slice(1) },
      'a bit lost': { ...out, bits: out.bits.slice(0, -1), message_bits: out.message_bits - 1 },
      'another bit count': { ...out, message_bits: out.message_bits + 1 },
      'another message read back': { ...out, decoded: 'feedbackhelp' },
      'more comparisons than the heap can make': { ...out, comparisons: 10_000 },
    };
    for (const [what, lie] of Object.entries(lies)) expect(await checkFile(ID, REFERENCE, lie), what).toBe(false);
  });
});
