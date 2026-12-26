// Union by rank against references written apart from the kernel: the partition against a
// brute-force labelling that relabels a whole set on every merge, and the rank bounds of
// Tarjan's analysis (rank ≤ ⌊lg n⌋, a root of rank r holds at least 2^r sites, no site deeper
// than ⌊lg n⌋), on every input shape, at several sizes and seeds, with and without compression.
import { describe, expect, it } from 'vitest';
import { SHAPES, trace, workload, type Trace } from '../../../src/engines/tree/trace';
import { kernel } from '../../../src/kernels/tree/union-by-rank';

const run = (shape: string, n: number, seed: number, compress = 0, perSite = 1.5): Trace =>
  trace(kernel, workload('pairs', shape, n, seed, { perSite, compress }));

/** Set labels by repeated merging: on each connection every site of one label takes the other. */
function labels(n: number, pairs: [number, number][]): number[] {
  const label = Array.from({ length: n }, (_, i) => i);
  for (const [p, q] of pairs) {
    const from = label[q]; const to = label[p];
    if (from !== to) for (let i = 0; i < n; i++) if (label[i] === from) label[i] = to;
  }
  return label;
}

function forest(t: Trace) {
  const n = t.workload.sites;
  const a = t.store.arr;
  const rootOf = (i: number) => { let x = i; for (let g = 0; a[x] !== x; g++) { if (g > n) throw new Error('cycle'); x = a[x]; } return x; };
  const depthOf = (i: number) => { let d = 0; for (let x = i; a[x] !== x; x = a[x]) d++; return d; };
  const roots = Array.from({ length: n }, (_, i) => rootOf(i));
  const depths = Array.from({ length: n }, (_, i) => depthOf(i));
  const size = new Map<number, number>();
  const height = new Map<number, number>();
  roots.forEach((r, i) => {
    size.set(r, (size.get(r) ?? 0) + 1);
    height.set(r, Math.max(height.get(r) ?? 0, depths[i]));
  });
  return { n, roots, depths, size, height, rank: (r: number) => a[n + r] };
}

const SIZES = [1, 2, 3, 8, 31, 64, 128];
const SEEDS = [1, 7, 4242];

describe('union by rank', () => {
  for (const { value: shape } of SHAPES.pairs) {
    for (const compress of [0, 1]) {
      it(`${shape}, ${compress ? 'compressing' : 'plain'} finds: partition and rank bounds`, () => {
        for (const n of SIZES) {
          for (const seed of SEEDS) {
            for (const perSite of [0.5, 1, 1.5]) {
              const t = run(shape, n, seed, compress, perSite);
              const f = forest(t);
              const lgn = Math.floor(Math.log2(n));
              const want = labels(n, t.workload.pairs);
              for (let p = 0; p < n; p++) {
                for (let q = p + 1; q < n; q++) {
                  expect(f.roots[p] === f.roots[q], `${shape} n=${n} seed=${seed}: ${p}~${q}`)
                    .toBe(want[p] === want[q]);
                }
              }
              for (const [r, sz] of f.size) {
                expect(f.rank(r), `rank of ${r} ≤ ⌊lg n⌋`).toBeLessThanOrEqual(lgn);
                expect(sz, `size of ${r} ≥ 2^rank`).toBeGreaterThanOrEqual(2 ** f.rank(r));
                // without compression a rank is exactly its tree's height; with it, a bound
                if (compress) expect(f.height.get(r)!).toBeLessThanOrEqual(f.rank(r));
                else expect(f.height.get(r), `height of ${r} = rank`).toBe(f.rank(r));
              }
              expect(Math.max(...f.depths), 'no site deeper than ⌊lg n⌋').toBeLessThanOrEqual(lgn);
            }
          }
        }
      });
    }
  }

  it('balanced pairing of 64 sites ends in one tree of rank 6 and depth 6 = lg 64', () => {
    for (const seed of SEEDS) {
      const f = forest(run('balanced', 64, seed, 0, 1));
      expect(f.size.size).toBe(1);
      const [r] = f.size.keys();
      expect(f.rank(r)).toBe(6);
      expect(Math.max(...f.depths)).toBe(6);
    }
  });

  it('random pairing of 64 sites stays within the bound and, on these seeds, below the worst case', () => {
    for (const seed of SEEDS) {
      const f = forest(run('random', 64, seed, 0, 1));
      expect(Math.max(...f.depths)).toBeLessThan(6);
    }
  });

  it('records one already-connected answer per pair whose sites the labelling had joined', () => {
    const t = run('random', 40, 3, 0, 1.5);
    const label = Array.from({ length: 40 }, (_, i) => i);
    t.workload.pairs.forEach(([p, q], i) => {
      expect(t.found[i].yes).toBe(label[p] === label[q]);
      const from = label[q]; const to = label[p];
      if (from !== to) for (let k = 0; k < 40; k++) if (label[k] === from) label[k] = to;
    });
  });
});
