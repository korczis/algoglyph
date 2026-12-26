// The tunable constants of the wasm sorting kernels (catalogue/sorting-sidecar.yaml `options`),
// as the adapter (src/kernels/sorting-wasm/) sends them and the module runs them. Every case is
// generated from the sidecar: an option a record declares is tested here without a line of code
// naming its kernel. What each option does to the counted run, the law of its algorithm, is
// asserted per law below, across the option's whole range.
import { describe, expect, it } from 'vitest';
import { CATALOGUE, ENTRIES } from '../src/core/catalogue';
import { PACING } from '../src/core/pace';
import { GROUNDS, palette as lookupPalette } from '../src/core/palette';
import { defaults as defaultsOf, type Params, type PlateContext, type Stat } from '../src/core/plate';
import { mulberry32 } from '../src/core/random';
import { parse, serialise } from '../src/core/share';
import { optionParams, optionValues } from '../src/engines/array';
import { loadPlate } from '../src/registry';
import { EVENT_CAP, input, SHAPES, type KernelOption } from '../src/engines/array/trace';
import { loadSorting, SOP, STRIDE, type WasmRun } from '../src/kernels/sorting-wasm/_abi';
import {
  optionWords, seedOf, sidecarKernel, traceCache, traceKey, traceOf, wasmKernel,
} from '../src/kernels/sorting-wasm/_adapter';
import { kernelOf, optionsOf } from '../src/kernels/sorting-wasm/_sidecar';
import { corners } from './support/budget';
import { installBrowserStubs, p5Stub } from './support/p5-stub';

installBrowserStubs();

const S = await loadSorting();
/** Every entry whose sidecar record declares options, with its kernel and the options. */
const TUNED = Object.keys(CATALOGUE.sidecar ?? {})
  .filter((id) => optionsOf(id)?.length)
  .map((id) => ({ id, kernel: kernelOf(id)!, options: optionsOf(id)! }));
const defaults = (options: readonly KernelOption[]) => Object.fromEntries(options.map((o) => [o.name, o.default]));
/** The kernel's own value of an option: its default, unless the plate opens at another. */
const own = (o: KernelOption) => o.own ?? o.default;
/** Every value an option's slider offers. */
const grid = (o: KernelOption) => Array.from({ length: (o.max - o.min) / o.step + 1 }, (_, i) => o.min + i * o.step);
const same = (a: WasmRun, b: WasmRun) => {
  expect(a.counts).toEqual(b.counts);
  expect(a.output).toEqual(b.output);
  expect(a.steps).toEqual(b.steps);
  expect(a.strings).toEqual(b.strings);
};

describe('sorting options: the adapter', () => {
  it('has kernels to tune, each a live array entry', () => {
    expect(TUNED.length).toBeGreaterThan(0);
    for (const t of TUNED) expect(ENTRIES.find((e) => e.id === t.id), t.id).toMatchObject({ status: 'live', engine: 'array' });
  });

  it('offers only options the module says the kernel reads', () => {
    for (const t of TUNED) {
      for (const o of t.options) expect(S.meta(t.kernel)!.options, `${t.id}: ${o.name}`).toContain(o.name);
    }
    const t = TUNED[0];
    const foreign = S.options.find((o) => !S.meta(t.kernel)!.options.includes(o))!;
    expect(() => wasmKernel(S, t.kernel, undefined, [{ ...t.options[0], name: foreign }]))
      .toThrow(`sorting-wasm: ${t.kernel} does not read ${foreign}`);
    expect(() => S.run(t.kernel, [3, 1, 2], { options: { [foreign]: 2 } })).toThrow(/does not read an option/);
    expect(() => S.run(t.kernel, [3, 1, 2], { options: { [t.options[0].name]: 1.5 } })).toThrow(/not a whole u32/);
  });

  it("at every option's own value, runs exactly what the kernel runs with no option set", () => {
    // the sidecar's own value (its default, unless the plate opens elsewhere) is the kernel's constant
    for (const t of TUNED) {
      for (const shape of SHAPES) {
        for (const n of [2, 33, 200, 512]) {
          const keys = input(shape, n, 900 + n);
          same(S.run(t.kernel, keys, { seed: seedOf(keys), options: Object.fromEntries(t.options.map((o) => [o.name, own(o)])) }),
            S.run(t.kernel, keys, { seed: seedOf(keys) }));
        }
      }
    }
  });

  it('sends each option snapped onto its slider, and the kernel\'s own when a run gives none', () => {
    const o: KernelOption = { name: 'memory', label: 'M', min: 0, max: 64, step: 4, default: 0 };
    expect(optionWords([o])).toEqual({ memory: 0 });
    expect(optionWords([o], { memory: 13 })).toEqual({ memory: 12 });
    expect(optionWords([o], { memory: 1000 })).toEqual({ memory: 64 });
    expect(optionWords([o], { memory: -5 })).toEqual({ memory: 0 });
    expect(optionWords([o], { memory: Number.NaN })).toEqual({ memory: 0 });
    // a plate that opens at a scaled value: a run that names none (a lab, a flow) is the kernel's own
    const scaled = { ...o, own: 64, default: 8 };
    expect(optionWords([scaled])).toEqual({ memory: 64 });
    expect(optionWords([scaled], { memory: 8 })).toEqual({ memory: 8 });
    expect(optionValues({ run() {}, options: [scaled] }, {})).toEqual({ memory: 8 });
    expect(() => optionWords([o], { k: 2 })).toThrow('sorting-wasm: no option k');
  });

  it('re-traces when an option changes, and recalls the run when it does not', async () => {
    for (const t of TUNED) {
      const k = await sidecarKernel(t.id);
      expect(k.options, t.id).toEqual(t.options);
      // below every threshold a plate opens under (wolfsort distributes from 256 keys at its own)
      const keys = new Int32Array(input('random', 200, 5));
      const o = t.options[0];
      const other = own(o) === o.max ? o.min : o.max;
      const a = traceOf(S, t.kernel, keys, optionWords(t.options));
      expect(traceOf(S, t.kernel, keys, optionWords(t.options))).toBe(a);
      const b = traceOf(S, t.kernel, keys, optionWords(t.options, { [o.name]: other }));
      expect(b, `${t.id}: ${o.name} ${own(o)} -> ${other}`).not.toBe(a);
      expect(traceKey(t.kernel, keys, { options: { [o.name]: other } }))
        .not.toBe(traceKey(t.kernel, keys, { options: { [o.name]: own(o) || other + o.step } }));
      // the recorded run differs (a parallel kernel's p may move only its lanes, never its work)
      expect(b.steps, `${t.id}: ${o.name} changes the recorded run`).not.toEqual(a.steps);
    }
    expect(traceCache(S).stats().values).toBeGreaterThan(0);
  });

  it('every value of every slider gives a sorted run within the step limit at the largest n', () => {
    for (const t of TUNED) {
      const keys = input('random', 512, 41);
      for (const o of t.options) {
        for (const v of grid(o)) {
          const r = S.run(t.kernel, keys, { seed: seedOf(keys), options: { ...defaults(t.options), [o.name]: v }, trace: false });
          expect(r.outcome, `${t.id} ${o.name}=${v}`).toBe('sorted');
          expect(Array.from(r.output), `${t.id} ${o.name}=${v}`).toEqual([...keys].sort((x, y) => x - y));
        }
      }
    }
  });
});

describe('sorting options: the plate', () => {
  /** A tuned entry's plate, its params at their defaults with `set` over them, run to its end. */
  async function ran(id: string, set: Params): Promise<Stat[]> {
    const plate = (await loadPlate(id))!;
    const params: Params = { ...defaultsOf(plate), n: 128, pace: PACING.pace.max, loop: false, ...set };
    let rows: Stat[] = [];
    const ctx: PlateContext = {
      width: 1440, height: 810, params, seed: 77, rnd: mulberry32(77), theme: 'dark', bg: GROUNDS.dark.bg,
      fg: GROUNDS.dark.fg, thumbnail: false, palette: () => lookupPalette('spectral'),
      stats(r) { rows = r; }, chart() {},
    };
    const sim = plate.create(p5Stub(), ctx);
    sim.setup();
    for (let f = 0; f < 20000 && !rows.some((r) => r.label === 'Result'); f++) sim.draw();
    return rows;
  }
  const row = (rows: Stat[], label: string) => rows.find((r) => r.label === label)?.value;

  it('offers every option as a slider of its own, before the pace, at the kernel default', async () => {
    for (const t of TUNED) {
      const plate = (await loadPlate(t.id))!;
      const keys = plate.params.map((d) => d.key);
      for (const o of t.options) {
        const d = plate.params.find((p) => p.key === o.name);
        expect(d, `${t.id}: ${o.name}`).toMatchObject({ kind: 'range', min: o.min, max: o.max, step: o.step,
          value: o.default, rebuild: true });
        expect(d!.label.startsWith(o.label), `${t.id}: ${o.name} label`).toBe(true);
        expect(keys.indexOf(o.name), `${t.id}: ${o.name} before the pace`).toBeLessThan(keys.indexOf('pace'));
      }
    }
  });

  it('round-trips every value of every option through a shared link', async () => {
    for (const t of TUNED) {
      const plate = (await loadPlate(t.id))!;
      const d = defaultsOf(plate);
      for (const o of t.options) {
        for (const v of grid(o)) {
          const want = { ...d, [o.name]: v };
          const query = serialise(plate.params, want, 5);
          expect(query.includes(`${o.name}=`), `${t.id}: ${o.name}=${v} in ${query}`).toBe(v !== o.default);
          expect({ ...d, ...parse(plate.params, query).params }, `${t.id}: ${o.name}=${v}`).toEqual(want);
        }
        // a link off the grid or outside the range opens on the slider, never past it
        expect(parse(plate.params, `seed=5&${o.name}=${o.max + 10 * o.step}`).params[o.name]).toBe(o.max);
        expect(parse(plate.params, `seed=5&${o.name}=x`).params).toEqual({});
      }
    }
  });

  it('runs the plate with the option the controls hold', async () => {
    for (const t of TUNED) {
      const o = t.options[0];
      const other = o.default === o.min ? o.max : o.min;
      const [a, b] = [await ran(t.id, {}), await ran(t.id, { [o.name]: other })];
      expect(row(a, 'Result'), t.id).toBe('ascending, verified');
      expect(row(b, 'Result'), t.id).toBe('ascending, verified');
      expect(row(b, 'Progress'), `${t.id}: ${o.name} ${o.default} -> ${other}`).not.toBe(row(a, 'Progress'));
    }
  });

  it("puts every option at both ends of its slider, at the largest input, among the budget gate's corners", async () => {
    // the gate (test/support/budget.ts) derives its heavy corners from the plate's own controls,
    // so each option is measured at its extremes with no subject listed by hand (npm run test:budget)
    for (const t of TUNED) {
      const plate = (await loadPlate(t.id))!;
      const nMax = (plate.params.find((d) => d.key === 'n') as { max: number }).max;
      const cs = corners(plate.params);
      for (const o of t.options) {
        for (const end of [o.min, o.max]) {
          expect(cs.some((c) => c[o.name] === end && c.n === nMax), `${t.id}: ${o.name} = ${end}`).toBe(true);
        }
      }
    }
  });

  it('refuses an option that would shadow a control of the plate', () => {
    const k = { run() {}, options: [{ name: 'n', label: 'N', min: 1, max: 2, step: 1, default: 1 }] };
    expect(() => optionParams(k, ['shape', 'n'])).toThrow('array engine: option n is already a control of the plate');
    expect(optionValues(k, {})).toEqual({ n: 1 });
    expect(optionValues(k, { n: 2 })).toEqual({ n: 2 });
  });
});

// ---------------------------------------------------------------------------------------------
// The laws. Each option a sidecar record declares has one here, keyed `<kernel>:<option>`, and
// is asserted at every value of its slider (the other options at their defaults unless the law
// varies them together). The expected values are computed from the algorithm's definition, by
// integer arithmetic, never from the kernel's output.

/** The smallest p with base^p >= x: ceil(log_base x), by multiplication. */
function ceilLog(base: number, x: number): number {
  let p = 0;
  for (let reach = 1; reach < x; reach *= base) p++;
  return p;
}
/** Digits of `range` in base b: the smallest d >= 1 with b^d > range (an LSD sort's passes). */
const digits = (b: number, range: number) => Math.max(1, ceilLog(b, range + 1));
/** The default memory of the external sorts: ceil(sqrt n), at least 4. */
function autoMemory(n: number): number {
  let m = 4;
  while (m * m < n) m++;
  return m;
}
/** Distinct lanes of a run, from its own lane words. */
function lanes(r: WasmRun): number {
  const seen = new Set<number>();
  for (let e = 0; e < r.steps.length; e += STRIDE) if ((r.steps[e] & 15) === SOP.lane) seen.add(r.steps[e + 1]);
  return seen.size;
}
/** The labels of a run's range marks, in order. */
function markLabels(r: WasmRun): string[] {
  const out: string[] = [];
  for (let e = 0; e < r.steps.length; e += STRIDE) if ((r.steps[e] & 15) === SOP.mark) out.push(r.strings[r.steps[e + 2]] ?? '');
  return out;
}
/** A permutation of 1..n (its key range is n - 1). */
const perm = (n: number) => input('random', n, 3 * n + 1);
const run = (kernel: string, keys: number[], options: Record<string, number>) => {
  const r = S.run(kernel, keys, { seed: seedOf(keys), options, maxSteps: EVENT_CAP });
  expect(r.outcome, `${kernel} ${JSON.stringify(options)}`).toBe('sorted');
  return r;
};
const valuesOf = (kernel: string, name: string) => {
  const o = TUNED.find((t) => t.kernel === kernel)!.options.find((x) => x.name === name)!;
  return grid(o);
};

type Law = (kernel: string) => void;
const lanesAreP: Law = (kernel) => {
  for (const n of [128, 512]) {
    for (const p of valuesOf(kernel, 'k')) expect(lanes(run(kernel, perm(n), { k: p })), `${kernel} n ${n} p ${p}`).toBe(p);
  }
};
const LAWS: Record<string, { law: string; check: Law }> = {
  'external-merge-sort:k': {
    law: 'passes = 1 + ceil(log_k ceil(n / M)), across k (and M)',
    check: (kernel) => {
      for (const n of [64, 200, 512]) {
        for (const k of valuesOf(kernel, 'k')) {
          for (const m of valuesOf(kernel, 'memory')) {
            const runs = Math.ceil(n / (m || autoMemory(n)));
            expect(run(kernel, perm(n), { k, memory: m }).counts.rounds, `n ${n} k ${k} M ${m}`).toBe(1 + ceilLog(k, runs));
          }
        }
      }
    },
  },
  'external-merge-sort:memory': {
    law: 'passes = 1 + ceil(log_k ceil(n / M)), across M (and k): fall as M grows',
    check: (kernel) => {
      const at = (m: number) => run(kernel, perm(512), { k: 2, memory: m }).counts.rounds;
      expect(valuesOf(kernel, 'memory').filter((m) => m).map(at))
        .toEqual(valuesOf(kernel, 'memory').filter((m) => m).map((m) => 1 + ceilLog(2, Math.ceil(512 / m))));
      expect([at(4), at(16), at(64)]).toEqual([8, 6, 4]);
      expect(at(0)).toBe(1 + ceilLog(2, Math.ceil(512 / 23)));
    },
  },
  'tape-merge-sort:memory': {
    law: 'passes = 1 + 2 ceil(log_2 ceil(n / M)) across M',
    check: (kernel) => {
      for (const n of [64, 200, 512]) {
        for (const m of valuesOf(kernel, 'memory')) {
          const runs = Math.ceil(n / (m || autoMemory(n)));
          expect(run(kernel, perm(n), { memory: m }).counts.rounds, `n ${n} M ${m}`).toBe(1 + 2 * ceilLog(2, runs));
        }
      }
    },
  },
  'k-way-merge-sort:k': {
    law: 'merges = (n - 1) / (k - 1) at n = k^j, and one per range of two or more keys of its k-way split',
    check: (kernel) => {
      const merges = (r: WasmRun) => markLabels(r).filter((l) => /^\d+-way merge$/.test(l));
      for (const k of valuesOf(kernel, 'k')) {
        for (let n = k; n <= 512; n *= k) expect(merges(run(kernel, perm(n), { k })).length, `k ${k} n ${n}`).toBe((n - 1) / (k - 1));
        // any n: one merge per range of at least two keys, a range of m split into min(k, m) parts
        const count = (m: number): number => {
          if (m < 2) return 0;
          const parts = Math.min(k, m);
          let c = 1;
          for (let p = 0; p < parts; p++) c += count(Math.floor(((p + 1) * m) / parts) - Math.floor((p * m) / parts));
          return c;
        };
        for (const n of [100, 333, 512]) {
          const ms = merges(run(kernel, perm(n), { k }));
          expect(ms.length, `k ${k} n ${n}`).toBe(count(n));
          expect(ms.at(-1), `k ${k} n ${n}: the last merge is the top one`).toBe(`${Math.min(k, n)}-way merge`);
        }
      }
    },
  },
  'd-ary-heapsort:k': {
    law: 'on equal keys a sift stops after one look at its children: (n - 1) + sum min(d, e - 1) comparisons',
    check: (kernel) => {
      for (const n of [2, 17, 100, 512]) {
        const keys = new Array<number>(n).fill(7);
        for (const d of valuesOf(kernel, 'k')) {
          let extract = 0;
          for (let e = 2; e <= n - 1; e++) extract += Math.min(d, e - 1);
          expect(run(kernel, keys, { k: d }).counts.cmp, `n ${n} d ${d}`).toBe(n - 1 + extract);
        }
      }
      // and no sift climbs more levels than the heap is deep: depth(end - 1) for a heap of `end`
      const keys = perm(512);
      for (const d of valuesOf(kernel, 'k')) {
        const depth = (i: number): number => (i === 0 ? 0 : 1 + depth(Math.floor((i - 1) / d)));
        const r = run(kernel, keys, { k: d });
        let end = 512;
        let swaps = -1; // the swap that moves the maximum out is not a level of the sift
        let inExtract = false;
        for (let e = 0; e < r.steps.length; e += STRIDE) {
          const op = r.steps[e] & 15;
          if (op === SOP.phase) inExtract = r.strings[r.steps[e] >>> 8] === 'extract maxima';
          if (!inExtract) continue;
          if (op === SOP.swap) swaps++;
          if (op === SOP.mark) {
            end--;
            expect(swaps, `d ${d}: sift of a heap of ${end}`).toBeLessThanOrEqual(depth(Math.max(0, end - 1)));
            swaps = -1;
          }
        }
        expect(end, `d ${d}: one sift per extraction`).toBe(1);
      }
    },
  },
  'psrs:k': { law: 'lanes = p', check: lanesAreP },
  'parallel-samplesort:k': { law: 'lanes = p', check: lanesAreP },
  'parallel-counting-sort:k': { law: 'lanes = p', check: lanesAreP },
  'ps4o:k': { law: 'lanes = p', check: lanesAreP },
  'terasort:k': { law: 'lanes = p', check: lanesAreP },
  'mapreduce-sort:k': { law: 'lanes = p', check: lanesAreP },
  'parallel-merge-sort:k': {
    law: 'one lane per non-empty block of ceil(n / p) keys, B = ceil(n / ceil(n / p)) (p when every block has keys), '
      + 'and rounds = 1 + ceil(log_2 B): a local sort, then pairwise merges',
    check: (kernel) => {
      for (const n of [128, 512]) {
        for (const p of valuesOf(kernel, 'k')) {
          const blocks = Math.ceil(n / Math.ceil(n / p));
          const r = run(kernel, perm(n), { k: p });
          expect([lanes(r), r.counts.rounds], `n ${n} p ${p}`).toEqual([blocks, 1 + ceilLog(2, blocks)]);
        }
      }
      // at n = 512 every block of every p on the slider has keys: lanes = p exactly
      for (const p of valuesOf(kernel, 'k')) expect(lanes(run(kernel, perm(512), { k: p })), `p ${p}`).toBe(p);
    },
  },
  'parallel-radix-sort:k': { law: 'lanes = p', check: lanesAreP },
  'parallel-radix-sort:base': {
    law: 'two rounds and n writes per digit: rounds = 2 d, writes = d n, d = digits of the key range in base b',
    check: (kernel) => {
      for (const n of [128, 512]) {
        for (const b of valuesOf(kernel, 'base')) {
          const r = run(kernel, perm(n), { base: b });
          const d = digits(b, n - 1);
          expect([r.counts.rounds, r.counts.write], `n ${n} b ${b}`).toEqual([2 * d, d * n]);
        }
      }
    },
  },
  'external-radix-sort:base': {
    law: 'one pass and n writes per digit: passes = d, writes = d n, d = digits of the key range in base b',
    check: (kernel) => {
      for (const n of [128, 512]) {
        for (const b of valuesOf(kernel, 'base')) {
          const r = run(kernel, perm(n), { base: b });
          const d = digits(b, n - 1);
          expect([r.counts.rounds, r.counts.write], `n ${n} b ${b}`).toEqual([d, d * n]);
        }
      }
    },
  },
  // the constants that decide whether a method runs at all (issue #163)
  'crumsort:k': {
    law: 'the fulcrum partitions exactly the ranges of more than k keys',
    check: (kernel) => {
      for (const k of valuesOf(kernel, 'k')) {
        expect(markSpans(run(kernel, perm(k), { k }), 'fulcrum'), `n = k = ${k}`).toEqual([]);
        for (const n of [k + 1, 200, 512]) {
          const spans = markSpans(run(kernel, perm(n), { k }), 'fulcrum');
          expect(spans[0], `n ${n} k ${k}: the whole array first`).toBe(n);
          expect(Math.min(...spans), `n ${n} k ${k}`).toBeGreaterThan(k);
        }
      }
    },
  },
  'blockquicksort:k': {
    law: 'offsets below B are buffered from the first size with more than 2B keys beside the pivot',
    check: (kernel) => {
      for (const b of valuesOf(kernel, 'k')) {
        expect(auxOf(run(kernel, perm(2 * b + 1), { k: b })).size, `B ${b} n ${2 * b + 1}`).toBe(0);
        // a range of at most 16 keys is insertion sort's, whatever the block
        for (const n of [Math.max(17, 2 * b + 2), 512]) {
          const aux = auxOf(run(kernel, perm(n), { k: b }));
          // one side of one partition may have nothing out of place; over 512 keys both buffers fill
          expect(aux.size, `B ${b} n ${n}`).toBeGreaterThan(0);
          if (n === 512) expect([...aux.keys()].sort(), `B ${b}`).toEqual(['offsetsL', 'offsetsR']);
          for (const { cell, key } of aux.values()) expect(Math.max(cell, key), `B ${b} n ${n}`).toBeLessThan(b);
        }
      }
    },
  },
  'wolfsort:k': {
    law: 'a permutation of n keys fills max(2, floor(n / 16)) buckets from n = k on, and none below',
    check: (kernel) => {
      const buckets = (n: number, k: number) =>
        [...auxOf(run(kernel, perm(n), { k })).keys()].filter((s) => s.startsWith('bucket ')).length;
      for (const k of valuesOf(kernel, 'k')) {
        expect(buckets(k - 1, k), `n ${k - 1} k ${k}`).toBe(0);
        for (const n of [k, 512]) expect(buckets(n, k), `n ${n} k ${k}`).toBe(Math.max(2, Math.floor(n / 16)));
      }
    },
  },
  'wikisort:k': {
    law: 'the cache never holds more than k keys, and runs longer than both k and a block are block-merged',
    check: (kernel) => {
      for (const k of valuesOf(kernel, 'k')) {
        const r = run(kernel, perm(512), { k });
        expect(auxOf(r).get('cache')?.cell ?? 0, `cache ${k}`).toBeLessThan(k);
        // 512 keys: blocks of 32, and 464 keys beside the 48 of the tags and the buffer, so runs of 64, 128, 256
        const longest = 256;
        expect(markSpans(r, 'block merge').length > 0, `cache ${k}`).toBe(longest > k);
        for (const s of markSpans(r, 'block merge')) expect(s, `cache ${k}`).toBeGreaterThan(Math.max(k, 32));
      }
    },
  },
  'weak-heapsort:k': {
    law: 'at 1 every flip is one auxiliary write after the n first drawn: writes = exchanges + 1; the sort is the same',
    check: (kernel) => {
      for (const n of [2, 17, 128, 512]) {
        const [phase, live] = [run(kernel, perm(n), { k: 0 }), run(kernel, perm(n), { k: 1 })];
        expect(live.counts.auxWrites, `n ${n}`).toBe(live.counts.swap + 1);
        expect({ ...live.counts, auxWrites: 0 }, `n ${n}`).toEqual({ ...phase.counts, auxWrites: 0 });
        expect(live.output, `n ${n}`).toEqual(phase.output);
      }
    },
  },
};

/** The [from, to) lengths of a run's range marks under `label`. */
function markSpans(r: WasmRun, label: string): number[] {
  const out: number[] = [];
  for (let e = 0; e < r.steps.length; e += STRIDE) {
    if ((r.steps[e] & 15) === SOP.mark && r.strings[r.steps[e + 2]] === label) out.push(r.steps[e + 1] - (r.steps[e] >>> 8));
  }
  return out;
}
/** The auxiliary structures a run writes, by name, each with the largest cell and key it wrote. */
function auxOf(r: WasmRun): Map<string, { cell: number; key: number }> {
  const out = new Map<string, { cell: number; key: number }>();
  for (let e = 0; e < r.steps.length; e += STRIDE) {
    if ((r.steps[e] & 15) !== SOP.auxWrite) continue;
    const name = r.strings[r.steps[e] >>> 8];
    const was = out.get(name) ?? { cell: 0, key: 0 };
    out.set(name, { cell: Math.max(was.cell, r.steps[e + 1]), key: Math.max(was.key, r.steps[e + 2]) });
  }
  return out;
}
describe('sorting options: the counted law of each, across its range', () => {
  it('every option a sidecar declares has its law here, and every law an option', () => {
    const declared = TUNED.flatMap((t) => t.options.map((o) => `${t.kernel}:${o.name}`)).sort();
    expect(Object.keys(LAWS).sort()).toEqual(declared);
  });
  for (const [key, { law, check }] of Object.entries(LAWS)) {
    it(`${key}: ${law}`, () => check(key.split(':')[0]));
  }
});
