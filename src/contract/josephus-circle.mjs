// The josephus-circle entries of the contract registries (ADR 0032): the independent judge of
// algorithms/josephus-circle/algorithm.rhai. The survivor comes from the recurrence on the number
// of people, and the order from an array of the people still standing, cut by index; no linked list
// is relinked and the package's check() is never called. Discovered by
// src/contract/modules.generated.mjs (npm run contract).
import { judgeWith } from './_judge.mjs';

/** The declared bound of `people` and `every` (meta().params). */
export const MAX = 200;

const isCount = (v) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX;

/** The survivor, 1-based, by J(1) = 0 and J(k) = (J(k - 1) + m) mod k. */
export function survivorByRecurrence(n, m) {
  let at = 0;
  for (let k = 2; k <= n; k++) at = (at + m) % k;
  return at + 1;
}

/** The people in the order they leave, 1-based, cut out of an array by index. */
export function orderByIndex(n, m) {
  const standing = Array.from({ length: n }, (_, i) => i + 1);
  const out = [];
  let at = 0;
  while (standing.length > 1) {
    at = (at + m - 1) % standing.length;
    out.push(...standing.splice(at, 1));
  }
  return out;
}

export const VALIDATORS = {
  'circle-in-range': {
    title: 'people and every are integers from 1 to 200',
    check(input) {
      if (!isCount(input?.people)) return `people must be an integer from 1 to ${MAX}`;
      if (!isCount(input?.every)) return `every must be an integer from 1 to ${MAX}`;
      return null;
    },
  },
};

export const PROPERTIES = {
  'josephus-survivor-by-recurrence': {
    title: 'the survivor is the one the recurrence on the number of people names',
    check(input, out) {
      const want = survivorByRecurrence(input.people, input.every);
      return out.survivor === want ? null : `survivor is ${out.survivor}, the recurrence says ${want}`;
    },
  },
  'josephus-order-replays': {
    title: 'the people leave in the order an array cut by index gives',
    check(input, out) {
      const want = orderByIndex(input.people, input.every);
      if (!Array.isArray(out.order) || out.order.length !== want.length) return `the order has ${out.order?.length} people, ${want.length} leave`;
      const i = want.findIndex((p, k) => out.order[k] !== p);
      return i < 0 ? null : `person ${out.order[i]} leaves as number ${i + 1}, the replay has ${want[i]}`;
    },
  },
  'josephus-everyone-once': {
    title: 'everyone is in the order once or is the survivor',
    check(input, out) {
      const seen = new Set([...(out.order ?? []), out.survivor]);
      const inside = [...seen].every((p) => Number.isInteger(p) && p >= 1 && p <= input.people);
      return inside && seen.size === input.people && out.order.length === input.people - 1 ? null : 'someone is missing, counted twice or not in the circle';
    },
  },
  'josephus-work-counted': {
    title: 'N - 1 removals and (N - 1)(M - 1) links followed',
    check(input, out) {
      const removals = input.people - 1;
      const links = removals * (input.every - 1);
      return out.removals === removals && out.links === links ? null : `${out.removals} removals and ${out.links} links, expected ${removals} and ${links}`;
    },
  },
};

export const ORACLES = {
  'josephus-circle-reference': {
    title: 'the recurrence for the survivor and an array cut by index for the order, both written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the recurrence, else why not. */
    caseError(c) {
      const { people, every } = c?.input ?? {};
      if (!isCount(people) || !isCount(every)) return 'the case has no circle in range';
      const want = survivorByRecurrence(people, every);
      return c.expect?.survivor === want ? null : `expects survivor ${c.expect?.survivor}, the recurrence says ${want}`;
    },
    matchesCase(c, out) {
      return out.survivor === c.expect.survivor ? null : `survivor ${out.survivor}, expected ${c.expect.survivor}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, survivor: c.expect.survivor + 1 } }; },
  },
};

export const ADAPTERS = {
  'josephus-order': {
    title: 'one person leaving per frame, from the order the script itself emitted',
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((person, i) => {
        if (!Number.isInteger(person)) throw new Error(`trace step ${i + 1}: ${JSON.stringify(person)} is not a person`);
        return { step: i + 1, person };
      });
    },
  },
};
