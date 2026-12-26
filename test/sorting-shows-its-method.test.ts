// A plate named for a method shows that method as it opens (issue #163). Four hybrids run their own
// phase only above a full-size constant (a block of 128 keys, a cache of 512), so their plates open
// with a smaller one, and the weak heap redraws its reverse bits at every flip. For each: at the
// plate's own defaults the phase runs, on every input the plate opens with; at the kernel's own
// value and the same size it does not, which is what the plate showed before.
import { describe, expect, it } from 'vitest';
import { CATALOGUE } from '../src/core/catalogue';
import { fits } from '../src/core/pace';
import { defaults, type Params } from '../src/core/plate';
import { optionValues, Replay } from '../src/engines/array';
import { input, OP, trace, type Shape, type Trace } from '../src/engines/array/trace';
import { loadSorting, SOP, STRIDE } from '../src/kernels/sorting-wasm/_abi';
import { optionWords, seedOf, sidecarKernel, type WasmArrayKernel } from '../src/kernels/sorting-wasm/_adapter';
import { loadPlate } from '../src/registry';
import { installBrowserStubs } from './support/p5-stub';

installBrowserStubs();
const S = await loadSorting();
/** The seeds of the plate's first runs: its canonical one, then the ones its loop makes. */
const SEEDS = Array.from({ length: 12 }, (_, g) => 4242 + 7919 * g);

/** How many times a kernel's run marks a range, enters a phase or writes a structure so labelled. */
function times(k: WasmArrayKernel, keys: number[], options: Record<string, number>, label: string): number {
  const r = S.run(k.kernelId, keys, { seed: seedOf(keys), options });
  let c = 0;
  for (let e = 0; e < r.steps.length; e += STRIDE) {
    const op = r.steps[e] & 15;
    const id = op === SOP.mark ? r.steps[e + 2] : op === SOP.phase || op === SOP.auxWrite ? r.steps[e] >>> 8 : -1;
    if (id >= 0 && r.strings[id] === label) c++;
  }
  return c;
}

/**
 * The compares and exchanges at which the reverse bits on the auxiliary row are not the heap's.
 * The heap's bits are recomputed from the exchanges alone: an exchange of the two keys just
 * compared is a join, and flips the bit of the lower one; any other moves a maximum to its place.
 */
function staleBits(t: Trace): number {
  const r = new Replay(t);
  const bits = new Array<number>(t.input.length).fill(0);
  let stale = 0;
  let building = false;
  for (let e = 0; e < t.length; e++) {
    const [op, i, j] = t.events.subarray(3 * e, 3 * e + 3);
    if (op === OP.phase) building = true; // the bits are drawn once before the first phase
    if (building && (op === OP.compare || op === OP.swap) && r.aux.some((b, k) => b !== bits[k])) stale++;
    r.advance(1);
    if (op === OP.swap && t.events[3 * e - 3] === OP.compare && t.events[3 * e - 2] === j && t.events[3 * e - 1] === i) {
      bits[j] = 1 - bits[j];
    }
  }
  return stale;
}

const METHODS: { id: string; label: string }[] = [
  { id: 'crumsort', label: 'fulcrum' },
  { id: 'blockquicksort', label: 'offsetsL' },
  { id: 'blockquicksort', label: 'offsetsR' },
  { id: 'wolfsort', label: 'distribute into buckets (stable)' },
  { id: 'wikisort', label: 'block merge' },
];

async function opened(id: string) {
  const plate = (await loadPlate(id))!;
  const params: Params = defaults(plate);
  const kernel = await sidecarKernel(id);
  const inputs = SEEDS.map((seed) => input(params.shape as Shape, params.n as number, seed));
  return { plate, kernel, inputs, options: optionValues(kernel, params) };
}

describe('a plate opens on the method it is named for', () => {
  it('every record that opens off the kernel\'s own value is proven here', () => {
    const scaled = Object.entries(CATALOGUE.sidecar ?? {})
      .filter(([, r]) => (r as { options?: { own?: number }[] }).options?.some((o) => o.own !== undefined)).map(([id]) => id);
    expect(scaled.sort()).toEqual([...new Set(METHODS.map((m) => m.id)), 'weak-heapsort'].sort());
  });

  for (const { id, label } of METHODS) {
    it(`${id}: "${label}" happens in every opening run, and in none at the kernel's own value`, async () => {
      const { kernel, inputs, options } = await opened(id);
      for (const [g, keys] of inputs.entries()) {
        expect(times(kernel, keys, optionWords(kernel.options!, options), label), `run ${g}`).toBeGreaterThan(0);
        expect(times(kernel, keys, optionWords(kernel.options!), label), `run ${g}, own value`).toBe(0);
      }
    });
  }

  it('weak-heapsort: the reverse bits are the heap\'s at every comparison and exchange of the run', async () => {
    const { kernel, inputs, options } = await opened('weak-heapsort');
    for (const [g, keys] of inputs.entries()) {
      expect(staleBits(trace(kernel, keys, 0, undefined, undefined, options)), `run ${g}`).toBe(0);
      expect(staleBits(trace(kernel, keys)), `run ${g}, own value`).toBeGreaterThan(keys.length);
    }
  });

  it('and each opening run sorts, is short enough to watch, and its control says the full-size value', async () => {
    for (const id of new Set([...METHODS.map((m) => m.id), 'weak-heapsort'])) {
      const { plate, kernel, inputs, options } = await opened(id);
      const t = trace(kernel, inputs[0], 0, undefined, undefined, options);
      expect(t.output, id).toEqual([...inputs[0]].sort((a, b) => a - b));
      expect(fits('replay', t.length), `${id}: ${t.length} operations`).toBe(true);
      const o = kernel.options![0];
      expect(plate.params.find((d) => d.key === o.name)!.label, id).toContain(String(o.own));
    }
  });
});
