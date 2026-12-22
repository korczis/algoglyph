// One order-statistic contract across pivot strategies. The numeric sort judges the result
// independently of the strategy replay and of the script's editable check.
import { CERTIFIED, selectionErrors } from '../../scripts/lib/mcp-certificates-core.mjs';
import { judgeWith } from './_judge.mjs';

export const VALIDATORS = {
  'selection-input': {
    title: 'The list is nonempty and the zero-based rank is inside it',
    check(request) {
      const { keys, k } = request ?? {};
      if (!Array.isArray(keys) || !keys.length || keys.length > 128 ||
          !keys.every(Number.isSafeInteger)) return 'Supply 1 to 128 safe integer keys';
      return Number.isInteger(k) && k >= 0 && k < keys.length ? null : 'Rank outside the list';
    },
  },
};

const sorted = (keys) => [...keys].sort((a, b) => a - b);
const strategies = ['floyd-rivest-selection', 'introselect', 'median-of-medians', 'partial-quicksort'];

export const PROPERTIES = {
  'selection-rank': {
    title: 'The reported key equals the key at rank k in a sorted copy',
    check({ keys, k }, out) {
      return out.value === sorted(keys)[k] ? null : 'Wrong order statistic';
    },
  },
  'selection-split': {
    title: 'The output preserves multiplicities and partitions the keys around k',
    check(input, out) {
      return selectionErrors(input, out, false).join(', ') || null;
    },
  },
  'selection-prefix': {
    title: 'Every key through k is in its final sorted position',
    check({ keys, k }, out) {
      return sorted(keys).slice(0, k + 1).every((x, i) => out.keys?.[i] === x)
        ? null : 'Prefix differs from a full sort';
    },
  },
  ...Object.fromEntries(strategies.map((id) => [id + '-replay', {
    title: 'Each partition and the final arrangement follow the pivot strategy',
    check(input, out) {
      return CERTIFIED['algoglyph_' + id].predict(input, out) ? null : 'Partition replay disagrees';
    },
  }])),
};

export const ORACLES = {
  'selection-reference': {
    title: 'Numeric sort, multiset certificate and partition replay',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const all = sorted(c.input.keys);
      if (c.expect.value !== all[c.input.k]) return 'Expected key differs from a numeric sort';
      const { prefix } = c.expect;
      if (prefix !== undefined && (!Array.isArray(prefix) || prefix.length !== c.input.k + 1 ||
          prefix.some((x, i) => x !== all[i]))) {
        return 'Expected prefix differs from a numeric sort';
      }
      return null;
    },
    contradict(c) {
      // Keep the correct key on prefix cases. The negative control must detect a missing
      // element even when the reported order statistic is exactly right.
      const { prefix, value } = c.expect;
      const change = prefix ? { prefix: prefix.slice(1) } : { value: value + 1 };
      return { ...c, expect: { ...c.expect, ...change } };
    },
    matchesCase(c, out) {
      if (c.expect.value !== out?.value) return 'Wrong key';
      const { prefix } = c.expect;
      if (prefix === undefined) return null;
      const matches = Array.isArray(prefix) && prefix.length === c.input.k + 1 &&
        Array.isArray(out?.keys) && prefix.every((x, i) => x === out.keys[i]);
      return matches ? null : 'Wrong prefix';
    },
  },
};

export const ADAPTERS = {
  'selection-bands': {
    title: 'Active interval, pivot and equal band after each partition',
    frames(steps) {
      return steps.map(({ phase, lo, hi, pivot, lt, gt }) => {
        if (![lo, hi, pivot, lt, gt].every(Number.isSafeInteger) ||
            typeof phase !== 'string' || lo < 0 || lo > lt || lt > gt || gt > hi) {
          throw new Error('Invalid partition');
        }
        return { phase, lo, hi, pivot, lt, gt };
      });
    },
  },
};
