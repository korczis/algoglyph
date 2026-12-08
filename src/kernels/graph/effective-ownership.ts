import type { GraphKernel } from '../../engines/graph/trace';
import { CROSS_HOLDINGS_PARAM } from './_holdings';

export interface OwnershipResult {
  eff: number[]; rounds: number;
  /** The last round moved no value by 1e-12; false when the cap or a value past every float stopped it. */
  converged: boolean;
}

// The target owns all of itself; everyone else owns, through each holding, the share held times
// what the held company owns of the target: e(v) = sum over v -> u of share(v, u) * e(u), with
// e(target) = 1. That sums the product of shares over every ownership path into the target,
// cross-holdings included (the cycles repeat with ever smaller products). Iterated from zero
// until no value moves by 1e-12; it converges because nobody holds more than 95 % of a company.
// A reader's holdings need not (ADR 0010): shares that multiply to 1 or more round a cycle have no
// finite answer, so a run that diverges stops there or at the round cap, and the readouts say so.
export const kernel: GraphKernel<OwnershipResult> = {
  goal: 'ownership',
  inputs: ['ownership'],
  n: { min: 4, max: 200, value: 50 },
  params: [CROSS_HOLDINGS_PARAM],
  // a reader's edge list (ADR 0010), each row a holding of `from` in `to`, its weight the share
  reads: { directed: true },
  pick: 't',
  endpoints: 't',
  view: { colour: 'value', size: true },
  names: { value: 'Effective share' },
  readouts: ['rounds', 'scans', 'values', 'change'],
  chart: { title: 'Change per round', x: 'rounds', y: 'total change', series: ['change'], log: true },
  *steps(ops, { t }) {
    const g = ops.g;
    let e = new Array<number>(g.n).fill(0);
    e[t] = 1;
    for (let v = 0; v < g.n; v++) ops.value(v, e[v]);
    let rounds = 0;
    let converged = false;
    for (; rounds < 5000; rounds++) {
      const next = new Array<number>(g.n).fill(0);
      next[t] = 1;
      let moved = 0;
      for (let v = 0; v < g.n; v++) {
        if (v === t) continue;
        for (const f of g.out[v]) { ops.scan(f); next[v] += g.w[f] * e[g.ev[f]]; }
        if (next[v] !== e[v]) { moved = Math.max(moved, Math.abs(next[v] - e[v])); ops.value(v, next[v]); }
      }
      e = next;
      ops.round();
      yield;
      if (moved < 1e-12) { converged = true; break; }
      // a value past every float (or Infinity less Infinity) never comes back
      if (!Number.isFinite(moved)) { rounds++; break; }
    }
    return { eff: e, rounds, converged };
  },
  report(r, _g, { t }) {
    let top = -1;
    for (let v = 0; v < r.eff.length; v++) if (v !== t && (top < 0 || r.eff[v] > r.eff[top])) top = v;
    const rows = [{ label: 'Largest effective owner', value: top < 0 ? 'none' : `vertex ${top}: ${(100 * r.eff[top]).toFixed(1)} % of vertex ${t}` }];
    // a seeded input always converges, so its readouts are as they were
    if (!r.converged) {
      rows.push({ label: 'Not converged', value: `still moving after ${r.rounds} rounds, so the shares shown are not final: holdings that pass on 100 % or more round a cycle have no finite answer` });
    }
    return rows;
  },
};
