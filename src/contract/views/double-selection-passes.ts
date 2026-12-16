// The view of the `double-selection-passes` trace adapter (double selection sort): one row per pass,
// the unsorted middle lo..hi as a band, the minimum and the maximum it found marked. Discovered by
// src/contract/views.ts.
import { num, plural, rowsView } from '../_rows-view';

export const ADAPTER = 'double-selection-passes';

interface Row { step: number; lo: number; hi: number; min: number; max: number; comparisons: number; exchanges: number }

export const view = rowsView<Row>('Double selection sort passes', ['pass', 'passes'],
  (f, keys) => [{ from: 0, width: f.lo, tone: 'done' }, { from: f.hi + 1, width: keys - f.hi - 1, tone: 'done' }, { from: f.lo, width: f.hi - f.lo + 1, tone: 'rest' },
    { from: f.min, width: 1, tone: 'focus' }, { from: f.max, width: 1, tone: 'other' }],
  (f, total) => `Pass ${num(f.step)} of ${num(total)} over ${num(f.lo)} to ${num(f.hi)}: minimum at ${num(f.min)}, maximum at ${num(f.max)}, ${plural(f.comparisons, 'comparison')}, ${plural(f.exchanges, 'exchange')}`);
