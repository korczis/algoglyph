// The plate's own prefix (plate/kernel.ts) against the contract's oracle, which counts elementary
// segments and sweeps sorted intervals, and the run it draws: one step per arrival, the reach and
// the waiting list in the chart, a seeded request that covers the window unless a gap is asked for.
import { describe, expect, it } from 'vitest';
import { answersBySegments, reachBySweep } from '../../../src/contract/interval-cover.mjs';
import { cover, HI, kernel, LO, requestOf } from '../plate/kernel';

describe('interval-cover plate kernel', () => {
  it('answers after every arrival as the segments do, for every seed, count and gap', () => {
    for (let seed = 1; seed <= 60; seed += 7) {
      for (const count of [2, 3, 10, 24]) {
        for (const gap of [0, 1]) {
          const ivs = requestOf({ order: seed, count, gap });
          expect(ivs).toHaveLength(count);
          const rows = cover(LO, HI, ivs);
          expect(rows.map((r) => r.covered)).toEqual(answersBySegments(LO, HI, ivs));
          expect(rows.at(-1)!.reach).toBe(reachBySweep(LO, ivs));
          // without a gap the chain covers the window; with one it never does
          expect(rows.at(-1)!.covered, `${seed} ${count} ${gap}`).toBe(gap === 0);
          expect(rows.at(-1)!.waiting).toBe(gap === 0 ? 0 : rows.at(-1)!.waiting);
        }
      }
    }
  });

  it('classifies each arrival against the reach and keeps the longer end for one start', () => {
    const rows = cover(0, 10, [[4, 5], [4, 9], [0, 2], [1, 3], [3, 4], [2, 10]]);
    expect(rows.map((r) => r.action)).toEqual(['waits', 'waits', 'extends', 'extends', 'extends', 'extends']);
    expect(rows[1].waiting).toBe(1);
    expect(rows[4].absorbed).toEqual([[4, 9]]);
    expect(rows[4].reach).toBe(9);
    expect(rows[5].covered).toBe(true);
    expect(cover(0, 10, [[0, 6], [1, 5]])[1].action).toBe('behind');
    expect(cover(0, 10, [[6, 10], [0, 6]]).map((r) => r.absorbed)).toEqual([[], [[6, 10]]]);
  });

  it('clamps its parameters', () => {
    expect(requestOf({ count: 1 })).toHaveLength(2);
    expect(requestOf({ count: 99 })).toHaveLength(24);
    expect(requestOf({})).toEqual(requestOf({ count: 10, order: 7, gap: 0 }));
  });

  it('runs one step per arrival and charts the reach and the waiting list', () => {
    for (const params of [{ count: 10, order: 7, gap: 0 }, { count: 6, order: 3, gap: 1 }, { count: 24, order: 60, gap: 0 }]) {
      const run = kernel.run({ seed: 1, params });
      const rows = cover(LO, HI, requestOf(params));
      expect(run.steps).toHaveLength(params.count);
      expect(run.panels).toHaveLength(1);
      run.steps.forEach((s, k) => {
        expect(s.stats[0].value).toContain(`${k + 1} of ${params.count}`);
        expect(s.stats[1].value.startsWith(rows[k].action)).toBe(true);
        expect(s.stats.at(-1)!.value).toBe(rows[k].covered ? 'yes' : 'not yet');
      });
      const [reach, waiting] = run.chart!.series;
      expect(reach.points.map((p) => p[1])).toEqual(rows.map((r) => r.reach));
      expect(waiting.points.map((p) => p[1])).toEqual(rows.map((r) => r.waiting));
    }
  });
});
