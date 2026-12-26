// The Rhai packages of the sorting batch IR-sorting-01 (ADR 0020) agree with what their plates
// play. Each algorithms/<id>/algorithm.rhai is installed from its file into the lab module (the
// WebAssembly runtime every interface shares, ADR 0015), run on its own reference request and on
// every plate input shape, and held to the entry's kernel traced through the array engine: the
// same keys out, and the same Comparisons, Array writes and Auxiliary writes the plate reads out
// (an exchange is two writes). Sort Tapestry's package is held to the tapestry's own generators,
// row by row. Every run also passes the package's own `fn check`.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { input, SHAPES, trace, type ArrayKernel } from '../src/engines/array/trace';
import { sidecarKernel } from '../src/kernels/sorting-wasm/_adapter';
import { ALGORITHMS, type Counter } from '../algorithms/sort-tapestry/plate/algorithms';
import { testClient } from './support/lab';

const files = import.meta.glob<ArrayKernel>('../src/kernels/array/[!_]*.ts',
  { import: 'kernel', eager: true });
const kernelOf = async (id: string): Promise<ArrayKernel> =>
  files[`../src/kernels/array/${id}.ts`] ?? sidecarKernel(id);

const SORTS = [
  'binary-insertion-sort', 'bubble-sort', 'circle-sort', 'comb-sort', 'cycle-sort',
  'double-selection-sort', 'exchange-sort', 'gnome-sort', 'insertion-sort', 'library-sort',
  'odd-even-sort', 'pair-insertion-sort', 'selection-sort', 'shaker-sort', 'shellsort-knuth',
  'shellsort-sedgewick', 'two-way-insertion-sort', 'avl-tree-sort', 'cartesian-tree-sort',
];

const lab = testClient();

/** Install algorithms/<id>/algorithm.rhai from its file; its reference request. */
async function install(id: string): Promise<{ keys: number[] }> {
  const source = readFileSync(`algorithms/${id}/algorithm.rhai`, 'utf8');
  const env = await lab.ask({ op: 'install', name: `batch-${id}`, source });
  if (!env.ok) throw new Error(`${id}: ${env.error.message}`);
  const example = /fn example\(\) \{\s*#\{ keys: (\[[^\]]*\]) \}/.exec(source);
  if (!example) throw new Error(`${id}: no keys in fn example()`);
  return { keys: JSON.parse(example[1]) as number[] };
}

interface Output { sorted: number[]; comparisons: number; writes: number; aux_writes?: number }

/** Run the installed package and its own check. */
async function invoke<T>(id: string, request: { keys: number[] }): Promise<T> {
  const env = await lab.ask({ op: 'invoke', id: `user.batch-${id}`, input: request, check: true });
  if (!env.ok) throw new Error(`${id}: ${env.error.message}`);
  const { output, check } = env.result as { output: T; check: boolean | null };
  expect(check, `${id}: fn check on ${request.keys.length} keys`).toBe(true);
  return output;
}

/** The reference request and every plate input shape at two sizes. */
const requests = (example: number[]) => [
  example,
  [],
  [7],
  ...SHAPES.flatMap((shape) => [9, 40].map((n) => input(shape, n, 31 * n + 5))),
];

describe('IR-sorting-01: each Rhai package agrees with its plate', () => {
  for (const id of SORTS) {
    it(`${id}: the same keys, comparisons and writes as the kernel its plate plays`, async () => {
      const example = await install(id);
      const kernel = await kernelOf(id);
      for (const keys of requests(example.keys)) {
        const out = await invoke<Output>(id, { keys });
        const t = trace(kernel, keys);
        const at = `${id} on [${keys.length > 12 ? `${keys.length} keys` : keys.join(',')}]`;
        expect(t.truncated, at).toBe(false);
        expect(out.sorted, at).toEqual(t.output);
        expect(out.sorted, at).toEqual(keys.slice().sort((x, y) => x - y));
        expect(out.comparisons, at).toBe(t.counts.compares);
        expect(out.writes, at).toBe(t.counts.writes);
        expect(out.aux_writes ?? 0, at).toBe(t.counts.auxWrites);
      }
    });
  }

  it('sort-tapestry: every row agrees with the tapestry generator of its algorithm', async () => {
    const example = await install('sort-tapestry');
    const rows = (keys: number[]) => Object.entries(ALGORITHMS).map(([algorithm, algo]) => {
      const a = keys.slice();
      const c: Counter = { cmp: 0, wr: 0 };
      for (const _ of algo.run(a, c)) { /* drain */ }
      return { algorithm, comparisons: c.cmp, writes: c.wr, sorted: a };
    });
    for (const keys of requests(example.keys)) {
      const out = await invoke<{ n: number; algorithms: unknown[] }>('sort-tapestry', { keys });
      expect(out.n).toBe(keys.length);
      expect(out.algorithms).toEqual(rows(keys));
    }
  });

  it('sort-tapestry refuses a negative key, which its radix sort cannot place', async () => {
    await install('sort-tapestry');
    const env = await lab.ask({
      op: 'invoke', id: 'user.batch-sort-tapestry', input: { keys: [3, -1, 2] },
    });
    expect(env.ok).toBe(false);
  });
});
