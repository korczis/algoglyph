// Synthetic endpoint coordinates in one fixed plane. A mask removes an observation,
// never a coordinate of the reference. No detector, training set or learned score.
import { describe, expect, it } from 'vitest';
import { fromPoints } from '../src/engines/geometry/input';
import { record, type Pt } from '../src/engines/geometry/trace';
import type { RangeResult } from '../src/kernels/geometry/_range';
import { kernel } from '../src/kernels/geometry/kd-tree';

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
