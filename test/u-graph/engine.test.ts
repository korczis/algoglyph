// U-graph (ADR 0010): the graph engine reads a reader's edge list, and on every seeded input every
// graph kernel's plate must run exactly as before. The current engine and the engine as it was
// before U-graph (test/fixtures/u-graph-before: index.ts and trace.ts) make each kernel's plate,
// and both record every p5 call, every pixel of every blit and every readout, frame by frame,
// within one run: at the defaults and at every option of every select. The clock is a counter
// reset per recording, so time-sliced work slices the same in both. A planted change (a select
// moved to its next option on one side, or a range nudged a step) must fail the same comparison.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Params, PlateCode } from '../../src/core/plate';
import { engine as now } from '../../src/engines/graph/index';
import type { GraphKernel } from '../../src/engines/graph/trace';
import { engine as before } from '../fixtures/u-graph-before/src/engines/graph/index';
import { firstDifference, record, type Recording } from '../support/identity';

const FRAMES = 30;
// a control can act late in a run, so the planted change is looked for over windows that grow
const PLANTED_WINDOWS = [FRAMES, 4 * FRAMES, 16 * FRAMES];

const KERNELS = Object.entries(import.meta.glob<GraphKernel>('../../src/kernels/graph/*.ts', { import: 'kernel', eager: true }))
  .map(([path, kernel]) => [path.replace(/^.*\/(.*)\.ts$/, '$1'), kernel] as const)
  .filter(([id, kernel]) => !id.startsWith('_') && kernel);

let clock = 0;
// a canvas whose padding holds the widest vertex and ring: on a smaller one the engine now moves the
// graph in from the edge (#153, test/graph-layout.test.ts), which the engine before did not
const CANVAS = { width: 1440, height: 810 };
const run = (plate: PlateCode, over: Params, frames = FRAMES): Recording => { clock = 0; return record(plate, over, frames, CANVAS); };

/** The defaults, and each option of each select in turn. */
function corners(plate: PlateCode): Params[] {
  const out: Params[] = [{}];
  for (const d of plate.params) if (d.kind === 'select' && !d.cosmetic) for (const o of d.options) out.push({ [d.key]: o.value });
  return out;
}

describe('U-graph: every graph kernel\'s seeded run is the run it was', () => {
  beforeEach(() => { vi.spyOn(performance, 'now').mockImplementation(() => (clock += 0.05)); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('finds the graph kernels', () => {
    expect(KERNELS.length).toBeGreaterThan(40);
  });

  for (const [id, kernel] of KERNELS) {
    const info = { id, title: id, group: 'u-graph' };
    it(`${id}: records exactly what the engine before recorded, at the defaults and every option`, () => {
      const a = now.plate(info, kernel); const b = before.plate(info, kernel);
      for (const c of corners(b)) expect(firstDifference(run(a, c), run(b, c)), JSON.stringify(c)).toBe(-1);
    }, 120_000);
  }

  // the planted control, on the first kernels with a control to plant it on
  for (const [id, kernel] of KERNELS.slice(0, 3)) {
    const info = { id, title: id, group: 'u-graph' };
    it(`${id}: a planted change (a select moved to its next option, or a range nudged a step) fails the same comparison`, () => {
      const a = now.plate(info, kernel); const b = before.plate(info, kernel);
      const sel = b.params.find((q) => q.kind === 'select' && !q.cosmetic && q.options.length > 1);
      const rng = b.params.find((q) => q.kind === 'range' && q.key !== 'pace');
      let mine: Params; let theirs: Params;
      if (sel && sel.kind === 'select') {
        mine = { [sel.key]: sel.options[1].value }; theirs = { [sel.key]: sel.options[0].value };
      } else if (rng && rng.kind === 'range') {
        const v = rng.value as number;
        mine = { [rng.key]: v + rng.step <= rng.max ? v + rng.step : v - rng.step }; theirs = { [rng.key]: v };
      } else throw new Error(`${id}: no control to plant a change on`);
      let at = -1;
      for (const w of PLANTED_WINDOWS) {
        at = firstDifference(run(a, mine, w), run(b, theirs, w));
        if (at >= 0) break;
      }
      expect(at).toBeGreaterThanOrEqual(0);
    }, 120_000);
  }
});
