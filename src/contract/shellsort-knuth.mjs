// The shellsort-knuth entries of the contract registries (ADR 0032): the independent judge of
// algorithms/shellsort-knuth/algorithm.rhai. The sorted list is held to the shared sorting
// properties (a reference sort and a multiset count, quicksort's module); the increments are held
// to their closed form (3^k − 1)/2, computed by powers, never by the recurrence h = 3h + 1; the
// work of every pass is predicted from its h-chains without running an h-sort: within a chain the
// shifts are its inversions (a merge-sort count), the comparisons those inversions plus one stop
// for every key not smaller than all the keys before it, the drops the keys with a larger key
// before them; the chain is then replaced by its stable reference sort. Each pass row is replayed
// against that prediction. shellsort-sedgewick builds its entries with `shellsortEntries` below.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';
import { ORACLES as QUICKSORT, PROPERTIES as SORTING } from './quicksort.mjs';
import { inversions } from './binary-insertion-sort.mjs';

export const MAX_KEYS = 1024;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events a Shellsort package emits in `steps`: one per pass. */
export const EVENTS = { pass: { step: 'integer', gap: 'integer', comparisons: 'integer', shifts: 'integer', writes: 'integer' } };

/** Knuth's increments below n, largest first, from the closed form (3^k − 1)/2; just 1 when none is below n. */
export function knuthGaps(n) {
  const hs = [];
  for (let k = 1; (3 ** k - 1) / 2 < n; k++) hs.unshift((3 ** k - 1) / 2);
  return hs.length ? hs : [1];
}

/**
 * The work of one h-sort of `a`, predicted from its chains (the keys h apart from each residue):
 * returns the counts and the array after the pass, each chain replaced by its stable sort.
 */
export function passOf(a, h) {
  const out = [...a];
  let comparisons = 0;
  let shifts = 0;
  let drops = 0;
  for (let r = 0; r < h && r < a.length; r++) {
    const at = [];
    for (let i = r; i < a.length; i += h) at.push(i);
    const chain = at.map((i) => a[i]);
    const inv = inversions(chain);
    let minima = 0;
    let moved = 0;
    for (let p = 1, lo = chain[0], hi = chain[0]; p < chain.length; p++) {
      if (chain[p] < lo) { minima++; lo = chain[p]; }
      if (chain[p] < hi) moved++;
      else hi = chain[p];
    }
    comparisons += inv + (chain.length - 1) - minima;
    shifts += inv;
    drops += moved;
    const sorted = chain.map((k, i) => [k, i]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(([k]) => k);
    at.forEach((i, p) => { out[i] = sorted[p]; });
  }
  return { comparisons, shifts, writes: shifts + drops, after: out };
}

/** What a Shellsort with the increments `gaps` must report for `keys`, pass by pass, without running it. */
export function predictWith(keys, gaps) {
  const n = keys.length;
  let a = [...keys];
  const passes = [];
  for (const h of gaps) {
    if (h >= n) continue;
    const p = passOf(a, h);
    passes.push({ gap: h, comparisons: p.comparisons, shifts: p.shifts, writes: p.writes });
    a = p.after;
  }
  const sum = (k) => passes.reduce((s, p) => s + p[k], 0);
  return { n, gaps, comparisons: sum('comparisons'), shifts: sum('shifts'), writes: sum('writes'), passes };
}

export const predict = (keys) => predictWith(keys, knuthGaps(keys.length));

/**
 * The registry entries of a Shellsort package: its validator, its own properties prefixed by the
 * package id, its oracle and its pass-row adapter, all judged by `gapsOf` (the closed form of its
 * increments). `named` is the sequence's name in the messages.
 */
export function shellsortEntries(id, gapsOf, named, max = MAX_KEYS) {
  const forecast = (keys) => predictWith(keys, gapsOf(keys.length));
  const validator = `${id}-keys-are-integers-${max}`;
  const VALIDATORS = {
    [validator]: {
      title: `keys is a list of at most ${max} integers`,
      check(input) {
        const a = input?.keys;
        if (!Array.isArray(a)) return 'keys must be a list';
        if (a.length > max) return `keys has ${a.length} items, at most ${max}`;
        return a.every(isInt) ? null : 'every key must be an integer';
      },
    },
  };
  const OWN = {
    [`${id}-gaps-are-sequence`]: {
      title: `the increments are ${named} below n, largest first, ending with 1`,
      check(input, out) {
        const want = gapsOf(input.keys.length);
        return JSON.stringify(out.gaps) === JSON.stringify(want) ? null : `gaps ${JSON.stringify(out.gaps)}, the closed form gives ${JSON.stringify(want)}`;
      },
    },
    [`${id}-shifts-equal-chain-inversions`]: {
      title: 'the shifts are the inversions of every h-chain, pass by pass, each chain then sorted',
      check(input, out) {
        const want = forecast(input.keys).shifts;
        return out.shifts === want ? null : `${out.shifts} shifts, the chains' inversions are ${want}`;
      },
    },
    [`${id}-comparisons-predicted`]: {
      title: 'the comparisons are, in every h-chain, its inversions plus one stop for every key not smaller than all the keys before it',
      check(input, out) {
        const want = forecast(input.keys).comparisons;
        return out.comparisons === want ? null : `${out.comparisons} comparisons, the chains predict ${want}`;
      },
    },
    [`${id}-writes-are-shifts-plus-moved`]: {
      title: 'the array writes are the shifts plus one drop for every key with a larger key before it in its chain',
      check(input, out) {
        const want = forecast(input.keys).writes;
        return out.writes === want ? null : `${out.writes} writes, the chains predict ${want}`;
      },
    },
    [`${id}-rows-consistent`]: {
      title: 'one typed row per increment below n, in order, each replayed against the predicted pass: its increment, comparisons, shifts and writes; the row sums are the totals',
      check(input, out) {
        const keys = input.keys;
        const rows = out.steps;
        if (!Array.isArray(rows)) return 'the output has no steps';
        const want = forecast(keys).passes;
        if (rows.length !== want.length) return `${rows.length} rows, the input needs ${want.length} passes`;
        const total = { comparisons: 0, shifts: 0, writes: 0 };
        for (let k = 0; k < rows.length; k++) {
          const r = rows[k];
          const bad = eventError(EVENTS, 'pass', r, `row ${k + 1}`);
          if (bad) return bad;
          if (r.step !== k + 1) return `row ${k + 1}: step ${r.step}, expected ${k + 1}`;
          const w = want[k];
          if (r.gap !== w.gap) return `row ${k + 1}: increment ${r.gap}, the sequence has ${w.gap}`;
          for (const f of ['comparisons', 'shifts', 'writes']) {
            if (r[f] !== w[f]) return `row ${k + 1}: ${r[f]} ${f}, the ${w.gap}-chains predict ${w[f]}`;
            total[f] += r[f];
          }
        }
        if (out.n !== keys.length) return `n = ${out.n}, the input has ${keys.length} keys`;
        for (const f of ['comparisons', 'shifts', 'writes']) if (total[f] !== out[f]) return `rows sum to ${total[f]} ${f}, the total says ${out[f]}`;
        return null;
      },
    },
  };
  const JUDGED = {
    'sorted-is-ascending': SORTING['sorted-is-ascending'],
    'sorted-is-permutation': SORTING['sorted-is-permutation'],
    'agrees-with-reference-sort': SORTING['agrees-with-reference-sort'],
    ...OWN,
  };
  const COUNTS = ['comparisons', 'shifts', 'writes'];
  const reference = (keys) => [...keys].sort((x, y) => x - y);
  const ORACLES = {
    [`${id}-reference`]: {
      title: `a reference sort, a multiset count, the closed form of ${named}, every pass predicted from its h-chains and the rows replayed, written apart from the package`,
      judge: judgeWith(JUDGED),
      caseError(c) {
        const keys = c?.input?.keys;
        if (!Array.isArray(keys) || !keys.every(isInt) || keys.length > max) return 'the case has no valid keys';
        const ref = reference(keys);
        if (JSON.stringify(c.expect?.sorted) !== JSON.stringify(ref)) return `expects sorted ${JSON.stringify(c.expect?.sorted)}, a reference sort gives ${JSON.stringify(ref)}`;
        const p = forecast(keys);
        if (c.expect.gaps !== undefined && JSON.stringify(c.expect.gaps) !== JSON.stringify(p.gaps)) return `expects gaps ${JSON.stringify(c.expect.gaps)}, the closed form gives ${JSON.stringify(p.gaps)}`;
        for (const k of COUNTS) if (c.expect[k] !== undefined && c.expect[k] !== p[k]) return `expects ${c.expect[k]} ${k}, the prediction is ${p[k]}`;
        return null;
      },
      matchesCase(c, out) {
        if (JSON.stringify(out.sorted) !== JSON.stringify(c.expect.sorted)) return `sorted ${JSON.stringify(out.sorted)}, expected ${JSON.stringify(c.expect.sorted)}`;
        if (c.expect.gaps !== undefined && JSON.stringify(out.gaps) !== JSON.stringify(c.expect.gaps)) return `gaps ${JSON.stringify(out.gaps)}, expected ${JSON.stringify(c.expect.gaps)}`;
        for (const k of COUNTS) if (c.expect[k] !== undefined && out[k] !== c.expect[k]) return `${out[k]} ${k}, expected ${c.expect[k]}`;
        return null;
      },
      // the same planted contradiction as quicksort's: a key appended to the expected sorted list
      contradict: QUICKSORT['quicksort-reference'].contradict,
    },
  };
  const ADAPTERS = {
    [`${id}-rows`]: {
      title: 'one pass per frame: the increment h, the comparisons of its h-sort, the keys it shifted h places and its writes',
      events: EVENTS,
      frames(trace) {
        if (!Array.isArray(trace)) throw new Error('the trace is not a list');
        return trace.map((s, i) => {
          const bad = eventError(EVENTS, 'pass', s, `trace step ${i + 1}`);
          if (bad) throw new Error(bad);
          return { step: s.step, gap: s.gap, comparisons: s.comparisons, shifts: s.shifts, writes: s.writes };
        });
      },
    },
  };
  return { VALIDATORS, PROPERTIES: OWN, ORACLES, ADAPTERS };
}

const KNUTH = shellsortEntries('shellsort-knuth', knuthGaps, 'Knuth\'s (3^k − 1)/2');
export const VALIDATORS = KNUTH.VALIDATORS;
export const PROPERTIES = KNUTH.PROPERTIES;
export const ORACLES = KNUTH.ORACLES;
export const ADAPTERS = KNUTH.ADAPTERS;
