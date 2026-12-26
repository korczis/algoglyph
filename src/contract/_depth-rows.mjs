// The rows of a halving recursion, one per depth (karatsuba, strassen): how many calls of which size
// it made and what they cost on their own. The replay multiplies the calls by the branching and
// halves the size, apart from the package, which counts the calls it really makes.
import { eventError } from './_judge.mjs';

export const EVENTS = { depth: { depth: 'integer', size: 'integer', calls: 'integer', multiplications: 'integer', additions: 'integer' } };

/** The rows of a recursion from size `n`: `branching` calls a call, `cost(size)` additions in one above size 1. */
export function depthRows(n, branching, cost) {
  const rows = [];
  for (let size = n, calls = 1, depth = 0; size >= 1; size /= 2, calls *= branching, depth++) {
    rows.push({ depth, size, calls, multiplications: size === 1 ? calls : 0, additions: size === 1 ? 0 : calls * cost(size) });
  }
  return rows;
}

/** null when the output's `steps` are those rows and add up to its totals, else what differs. */
export function depthRowsError(out, want) {
  if (!Array.isArray(out.steps) || out.steps.length !== want.length) return `there are ${out.steps?.length ?? 'no'} rows, the recursion has ${want.length} depths`;
  for (const [i, w] of want.entries()) {
    for (const [k, v] of Object.entries(w)) if (out.steps[i]?.[k] !== v) return `row ${i + 1} has ${k} = ${out.steps[i]?.[k]}, the replay ${v}`;
  }
  for (const k of ['multiplications', 'additions']) {
    const sum = want.reduce((s, r) => s + r[k], 0);
    if (out[k] !== sum) return `${k} is ${out[k]}, the rows add up to ${sum}`;
  }
  return null;
}

/** The least k with 2^k >= n. */
export const levelsOf = (n) => { let k = 0; while (2 ** k < n) k++; return k; };

/** The adapter's frames: the rows as the script emitted them, each typed. */
export function depthFrames(trace) {
  if (!Array.isArray(trace)) throw new Error('the trace is not a list');
  return trace.map((s, i) => {
    const bad = eventError(EVENTS, 'depth', s, `trace step ${i + 1}`);
    if (bad) throw new Error(bad);
    return { depth: s.depth, size: s.size, calls: s.calls, multiplications: s.multiplications, additions: s.additions };
  });
}
