// The view of the `circle-sweeps` trace adapter (circle sort): one row per sweep, every position
// swept, and a bar as long as the sweep's exchanges are many. Discovered by src/contract/views.ts.
import { num, plural, rowsView } from '../_rows-view';

export const ADAPTER = 'circle-sweeps';

interface Row { step: number; comparisons: number; exchanges: number }

export const view = rowsView<Row>('Circle sort sweeps', ['sweep', 'sweeps'],
  (f, keys) => [{ from: 0, width: keys, tone: 'done' }, { from: 0, width: Math.min(keys, f.exchanges), tone: 'moved' }],
  (f, total) => `Sweep ${num(f.step)} of ${num(total)}: ${plural(f.comparisons, 'comparison')}, ${plural(f.exchanges, 'exchange')}${f.exchanges ? '' : ', so the keys are sorted'}`);
