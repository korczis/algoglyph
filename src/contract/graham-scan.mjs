// The graham-scan entries of the contract registries (ADR 0032): the independent judge of
// algorithms/graham-scan/algorithm.rhai. The hull comes from the monotone chain of _hulls.mjs; the
// scan is replayed over BigInt only to count its work and to judge its trace. The precondition and
// the hull property are gift-wrapping's. It never calls the package's check(). Discovered by
// src/contract/modules.generated.mjs (npm run contract).
import { HULL, HULL_CASES, lowestOf, rowsError, turn } from './_hulls.mjs';
import { eventError, judgeWith } from './_judge.mjs';

/** The scan on its own: a row per point in angular order, and the orientation tests it takes. */
export function scanOf(pts) {
  const o = lowestOf(pts);
  const far = (i) => Math.abs(pts[i][0] - pts[o][0]) + Math.abs(pts[i][1] - pts[o][1]);
  const order = pts.map((_, i) => i).filter((i) => i !== o).sort((i, j) => {
    const t = turn(pts[o], pts[i], pts[j]);
    return t > 0n ? -1 : t < 0n ? 1 : far(i) - far(j);
  });
  const stack = [o], steps = [];
  let tests = 0;
  for (const p of order) {
    const before = stack.length;
    while (stack.length > 1 && turn(pts[stack.at(-2)], pts[stack.at(-1)], pts[p]) <= 0n) stack.pop();
    tests += before - stack.length + Number(stack.length > 1);
    stack.push(p);
    steps.push({ point: p, x: pts[p][0], y: pts[p][1], popped: before + 1 - stack.length, depth: stack.length });
  }
  return { steps, tests };
}

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = { push: { point: 'integer', x: 'integer', y: 'integer', popped: 'integer', depth: 'integer' } };

export const PROPERTIES = {
  'scan-cost-counted': {
    title: 'every point that is no corner is popped once, and the orientation tests are those of a replayed scan',
    check(input, out) {
      const { steps, tests } = scanOf(input.points);
      const pops = steps.reduce((s, r) => s + r.popped, 0);
      if (out.pops !== pops) return `pops is ${out.pops}, not ${pops}`;
      return out.scan_tests === tests ? null : `scan_tests is ${out.scan_tests}, not ${tests}`;
    },
  },
  'scan-trace-replays': {
    title: 'the rows take the points in angular order, each with the points it popped and the depth of the stack',
    check: (input, out) => rowsError(out, scanOf(input.points).steps),
  },
};

export const ORACLES = {
  'graham-scan-reference': {
    title: "the hull by Andrew's monotone chain over BigInt, and a replay of the scan for its work, written apart from the package",
    judge: judgeWith({ ...HULL, ...PROPERTIES }),
    ...HULL_CASES,
  },
};

export const ADAPTERS = {
  'stack-pushes': {
    title: 'one point per frame in angular order: where it lies, how many points it popped, and the depth of the stack',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'push', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, point: s.point, x: s.x, y: s.y, popped: s.popped, depth: s.depth };
      });
    },
  },
};
