// The bin-packing entries of the contract registries (ADR 0032): the independent judge of
// algorithms/bin-packing/algorithm.rhai. First fit decreasing is re-run here with the host's own
// stable sort (not the package's merge sort), the packing is re-added from its assignment, the
// placements are replayed as first-fit steps, and the any-fit property and the volume bound are
// checked; none of it calls the package's check(). Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package (meta().params). */
export const MAX_CAPACITY = 1_000_000;
export const MAX_ITEMS = 512;

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** First fit decreasing by the host's stable sort (largest first, ties in arrival order): the bin of every item. */
export function firstFitDecreasing(capacity, sizes) {
  const order = sizes.map((s, k) => [s, k]).sort((x, y) => y[0] - x[0]).map(([, k]) => k);
  const loads = [], assignment = new Array(sizes.length);
  for (const k of order) {
    let bin = loads.findIndex((l) => l + sizes[k] <= capacity);
    if (bin < 0) { loads.push(0); bin = loads.length - 1; }
    loads[bin] += sizes[k];
    assignment[k] = bin;
  }
  return { assignment, loads, bins: loads.length };
}

/** ⌈Σ size / capacity⌉: no packing uses fewer bins. */
export const volumeBound = (capacity, sizes) => Math.ceil(sizes.reduce((s, x) => s + x, 0) / capacity);

/** The loads an assignment gives, or null when it does not put every item in a bin of the answer. */
function reAdd(input, out) {
  if (!Array.isArray(out.assignment) || out.assignment.length !== input.sizes.length || !isInt(out.bins)) return null;
  const loads = new Array(Math.max(0, out.bins)).fill(0);
  for (const [k, b] of out.assignment.entries()) { if (!isInt(b) || b < 0 || b >= out.bins) return null; loads[b] += input.sizes[k]; }
  return loads;
}

/** The declared type of one placement (the informative schema of the trace). */
export const EVENTS = { placement: { item: 'integer', size: 'integer', bin: 'integer', opened: [true, false], tests: 'integer' } };

export const VALIDATORS = {
  'capacity-in-range': {
    title: 'capacity is an integer from 1 to 1,000,000',
    check(input) { return isInt(input?.capacity) && input.capacity >= 1 && input.capacity <= MAX_CAPACITY ? null : `capacity must be an integer from 1 to ${MAX_CAPACITY}`; },
  },
  'sizes-fit-a-bin': {
    title: 'sizes is a list of at most 512 integers, each from 1 to the capacity',
    check(input) {
      const s = input?.sizes;
      if (!Array.isArray(s) || s.length > MAX_ITEMS) return `sizes must be a list of at most ${MAX_ITEMS} integers`;
      return s.every((x) => isInt(x) && x >= 1 && x <= input.capacity) ? null : 'every size is an integer from 1 to the capacity';
    },
  },
};

export const PROPERTIES = {
  'every-item-once': {
    title: 'every item is assigned to exactly one bin, and the placements place each item once, where the assignment says',
    check(input, out) {
      if (!reAdd(input, out)) return 'the assignment does not put every item in one of the bins';
      const p = Array.isArray(out.placements) ? out.placements : [];
      for (let k = 0; k < p.length; k++) { const bad = eventError(EVENTS, 'placement', p[k], `placement ${k + 1}`); if (bad) return bad; }
      const items = new Set(p.map((x) => x.item));
      if (items.size !== input.sizes.length || p.length !== input.sizes.length) return `the placements place ${items.size} distinct items of ${input.sizes.length}`;
      const bad = p.findIndex((x) => out.assignment[x.item] !== x.bin || input.sizes[x.item] !== x.size);
      return bad < 0 ? null : `placement ${bad + 1} puts item ${p[bad].item} in bin ${p[bad].bin}, the assignment says ${out.assignment[p[bad].item]}`;
    },
  },
  'no-bin-over-capacity': {
    title: 'the loads re-add from the assignment, and no bin is empty or over capacity',
    check(input, out) {
      const loads = reAdd(input, out);
      if (!loads) return 'the assignment does not name a bin for every item';
      if (!Array.isArray(out.loads) || out.loads.length !== loads.length || loads.some((l, k) => l !== out.loads[k])) return `the loads ${JSON.stringify(out.loads)} do not re-add to ${JSON.stringify(loads)}`;
      const k = loads.findIndex((l) => l === 0 || l > input.capacity);
      return k < 0 ? null : `bin ${k} holds ${loads[k]}, capacity ${input.capacity}`;
    },
  },
  'bins-at-least-volume-bound': {
    title: 'lower_bound is ⌈Σ size / capacity⌉ and the packing uses at least that many bins',
    check(input, out) {
      const lb = volumeBound(input.capacity, input.sizes);
      return out.lower_bound === lb && out.bins >= lb ? null : `lower_bound ${out.lower_bound} and bins ${out.bins}; ⌈Σ size / capacity⌉ is ${lb}`;
    },
  },
  'matches-first-fit-decreasing': {
    title: 'the assignment is the one first fit decreasing gives, re-run with the host\'s stable sort',
    check(input, out) {
      const want = firstFitDecreasing(input.capacity, input.sizes);
      return out.bins === want.bins && Array.isArray(out.assignment) && want.assignment.every((b, k) => out.assignment[k] === b) ? null : `bins ${out.bins}, assignment ${JSON.stringify(out.assignment)}; first fit decreasing gives ${want.bins} bins, ${JSON.stringify(want.assignment)}`;
    },
  },
  'fit-tests-follow': {
    title: 'an item put into bin k took a fit test for each of bins 0 to k, one that opened a bin as many as were open, and tests is their sum',
    check(input, out) {
      const p = Array.isArray(out.placements) ? out.placements : [];
      let open = 0, sum = 0;
      for (let k = 0; k < p.length; k++) { const want = p[k].opened ? open : p[k].bin + 1; if (p[k].tests !== want || (p[k].opened && p[k].bin !== open) || (!p[k].opened && p[k].bin >= open)) return `placement ${k + 1}: ${p[k].tests} tests into bin ${p[k].bin} with ${open} open, first fit takes ${want}`; if (p[k].opened) open++; sum += p[k].tests; }
      return out.tests === sum ? null : `tests ${out.tests}, the placements add up to ${sum}`;
    },
  },
  'any-two-bins-overflow': {
    title: 'any two bins together exceed the capacity (the any-fit property), so bins < 2·Σ size / capacity + 1',
    check(input, out) {
      const l = Array.isArray(out.loads) ? [...out.loads].sort((x, y) => x - y) : [];
      return l.length < 2 || l[0] + l[1] > input.capacity ? null : `bins of ${l[0]} and ${l[1]} fit together in ${input.capacity}`;
    },
  },
};

export const ORACLES = {
  'ffd-reference': {
    title: 'first fit decreasing re-run with the host\'s stable sort, the packing re-added, the placements replayed, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the re-run first fit decreasing and the volume bound, else why not. */
    caseError(c) {
      if (VALIDATORS['capacity-in-range'].check(c?.input) || VALIDATORS['sizes-fit-a-bin'].check(c?.input)) return 'the case input breaks a precondition';
      const { capacity, sizes } = c.input, want = firstFitDecreasing(capacity, sizes).bins;
      if (c.expect?.bins !== want) return `expects ${c.expect?.bins} bins, first fit decreasing uses ${want}`;
      return c.expect.lower_bound === volumeBound(capacity, sizes) ? null : `expects lower bound ${c.expect.lower_bound}, ⌈Σ size / capacity⌉ is ${volumeBound(capacity, sizes)}`;
    },
    matchesCase(c, out) {
      if (out.bins !== c.expect.bins) return `${out.bins} bins, expected ${c.expect.bins}`;
      return out.lower_bound === c.expect.lower_bound ? null : `lower bound ${out.lower_bound}, expected ${c.expect.lower_bound}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, bins: c.expect.bins + 1 } }; },
  },
};

export const ADAPTERS = {
  placements: {
    title: 'one placement per frame, largest item first: the bin it went into, whether it opened one, and its fit tests',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'placement', s, `trace step ${k + 1}`);
        if (bad) throw new Error(bad);
        return { step: k + 1, item: s.item, size: s.size, bin: s.bin, opened: s.opened, tests: s.tests };
      });
    },
  },
};
