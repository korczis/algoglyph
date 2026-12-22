// Synthetic endpoint coordinates in one fixed plane. A mask removes an observation,
// never a coordinate of the reference. No detector, training set or learned score.
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/core/random';
import { fromPoints } from '../src/engines/geometry/input';
import { record, type Pt } from '../src/engines/geometry/trace';
import type { RangeResult } from '../src/kernels/geometry/_range';
import { kernel } from '../src/kernels/geometry/kd-tree';
import * as S from './support/pose-search';

type Pose = [Pt, Pt, Pt, Pt]; // left wrist, right wrist, left ankle, right ankle
const reference: Pose = [
  { x: 10, y: 30 }, { x: 50, y: 30 }, { x: 20, y: 90 }, { x: 40, y: 90 },
];

function move(slot: number, x: number, y: number): Pose {
  const pose = structuredClone(reference);
  pose[slot] = { x: pose[slot].x + x, y: pose[slot].y + y };
  return pose;
}

// Keep IDs even for coincident points. Test the existing two-dimensional kernel once
// per visible landmark, then intersect its closed-square answers on the same IDs.
function retrieve(rows: Pose[], query: Pose, visible: number[], radius: number) {
  if (!visible.length) return null;
  const sets = visible.map(slot => {
    const point = query[slot];
    const { x, y } = point;
    const rect = { x0: x - radius, x1: x + radius, y0: y - radius, y1: y + radius };
    const input = fromPoints(rows.map(row => row[slot]), { point, rect });
    const trace = record(kernel, input, {}, 1, false);
    return new Set((trace.outcome.result as RangeResult).inside);
  });
  return rows.flatMap((_, i) => sets.every(set => set.has(i)) ? [i] : []);
}

describe('masked landmark retrieval against an exhaustive max-coordinate oracle', () => {
  const slots = [0, 1, 2, 3];
  const rows = [reference, ...slots.flatMap(i => [
    move(i, -2, 2), move(i, 2, -2), move(i, 3, 0), move(i, 0, -3),
  ])];

  it('preserves all hits under unilateral and simultaneous arm and leg masks', () => {
    for (const hidden of [[], [0], [1], [2], [3], [0, 2], [1, 3]]) {
      const visible = slots.filter(i => !hidden.includes(i));
      for (const query of rows) {
        for (const radius of [0, 2]) {
          const expected = rows.flatMap((row, id) => {
            const errors = visible.flatMap(i =>
              [Math.abs(row[i].x - query[i].x), Math.abs(row[i].y - query[i].y)]);
            return Math.max(...errors) <= radius ? [id] : [];
          });
          expect(retrieve(rows, query, visible, radius)).toEqual(expected);
        }
      }
    }
  });

  it('keeps ambiguity visible and distinguishes missing evidence from no hit', () => {
    const alternatives = [reference, move(1, 8, 0)];
    expect(retrieve(alternatives, reference, slots, 0)).toEqual([0]);
    expect(retrieve(alternatives, reference, [0, 2, 3], 0)).toEqual([0, 1]);
    expect(retrieve(alternatives, move(0, 1, 0), slots, 0)).toEqual([]);
    expect(retrieve(alternatives, reference, [], 0)).toBeNull();
  });
});

// The searches scripts/pose-retrieval-bench.mjs times. Only their answers are judged here.
describe('the flat scans and the persistent indexes against the same oracle', () => {
  const every = Array.from({ length: S.SLOTS }, (_, s) => s);
  const { leftArm, leftLeg, rightArm, rightLeg } = S.LIMBS;
  const masks = [[], leftArm, rightArm, leftLeg, rightLeg, [...leftArm, ...leftLeg], [...rightArm, ...rightLeg],
    every.filter((s) => s !== 2)];
  const searches = (g: S.Gallery) =>
    [S.flatRows, S.flatColumns, S.sortedAxes, S.treesIntersected, S.treeThenRows].map((make) => make(g));
  const oracle = (g: S.Gallery, q: Int32Array, visible: number[], r: number) =>
    Array.from({ length: g.n }, (_, id) => id).filter((id) => Math.max(...visible.flatMap((s) => [0, 1].map((c) =>
      Math.abs(g.xy[2 * (id * g.slots + s) + c] - q[2 * s + c])))) <= r);
  const row = (g: S.Gallery, id: number) => g.xy.slice(2 * id * g.slots, 2 * (id + 1) * g.slots);
  const sorted = (ids: number[] | null) => ids && [...ids].sort((a, b) => a - b);

  /** Asks twice, so state left by one query would show in the next; returns the hits it saw. */
  function agree(g: S.Gallery, queries: Int32Array[], visibles: number[][], radii: number[]): number {
    let hits = 0;
    const all = searches(g);
    for (const q of queries) for (const visible of visibles) for (const r of radii) {
      const expected = oracle(g, q, visible, r);
      hits += expected.length;
      for (const s of [...all, ...all]) expect(sorted(s.query(q, visible, r)), `${s.name}, r ${r}`).toEqual(expected);
    }
    return hits;
  }

  it('agrees on a synthetic gallery, for rows of it and for queries from another seed', () => {
    const g = S.stickFigures(1500, mulberry32(5));
    const other = S.stickFigures(1500, mulberry32(6));
    const queries = [0, 299, 300, 1499].flatMap((id) => [row(g, id), row(other, id)]);
    const visibles = masks.map((hidden) => S.OUTWARD_FIRST.filter((s) => !hidden.includes(s)));
    expect(agree(g, queries, visibles, [0, 16, 64])).toBeGreaterThan(queries.length);
  });

  it('agrees when most coordinates tie, zero and negative ones included', () => {
    const u = mulberry32(7);
    const g = { n: 700, slots: 3, xy: Int32Array.from({ length: 4200 }, () => Math.floor(5 * u()) - 2) };
    const queries = [row(g, 0), row(g, 699), new Int32Array(6), new Int32Array(6).fill(3)];
    expect(agree(g, queries, [[0, 1, 2], [2, 0], [1]], [0, 1, 4])).toBeGreaterThan(1000);
  });

  it('keeps every id of coincident rows, and has no hit in an empty gallery', () => {
    const same = { n: 100, slots: 2, xy: new Int32Array(400).fill(9) };
    expect(agree(same, [new Int32Array(4).fill(7)], [[0, 1], [1]], [1, 2])).toBe(200);
    expect(agree({ n: 0, slots: 2, xy: new Int32Array(0) }, [new Int32Array(4)], [[0, 1]], [5])).toBe(0);
  });

  it('abstains without a visible slot, and never loses a hit when one more is hidden', () => {
    const g = S.stickFigures(900, mulberry32(8));
    const q = row(g, 450);
    for (const s of searches(g)) {
      expect(s.query(q, [], 64), s.name).toBeNull();
      let before = new Set<number>();
      for (let k = S.SLOTS; k > 0; k--) {
        const now = new Set(s.query(q, S.OUTWARD_FIRST.slice(0, k), 32));
        expect([...before].filter((id) => !now.has(id)), s.name).toEqual([]);
        before = now;
      }
    }
  });

  it('the benchmark runs, and compares every answer with its own exhaustive scan', () => {
    const args = ['--sizes', '200,400', '--rounds', '1', '--queries', '3'];
    const run = (...more: string[]) =>
      spawnSync(process.execPath, ['scripts/pose-retrieval-bench.mjs', ...args, ...more], { encoding: 'utf8' });
    const text = run();
    expect(text.stderr.replace(/^.*(ExperimentalWarning|--trace-warnings).*$/gm, '').trim()).toBe('');
    expect(text.status).toBe(0);
    // 2 sizes, 4 masks, 2 radii, 3 queries, 5 searches
    expect(text.stdout).toContain('240 answers equal to the exhaustive scan');
    const { machine, queries } = JSON.parse(run('--json').stdout);
    expect([machine.answersCompared, queries.length]).toEqual([240, 80]);
    expect(spawnSync(process.execPath, ['scripts/pose-retrieval-bench.mjs', '--rounds', '0']).status).toBe(2);
  });
});
