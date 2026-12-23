// The view of the `bubble-passes` trace adapter (bubble sort): one row per pass, its window 0..hi as
// a band on the key positions and the key it settles at hi marked. Discovered by src/contract/views.ts.
import { num, plural, rowsView } from '../_rows-view';

export const ADAPTER = 'bubble-passes';

interface Row { step: number; hi: number; comparisons: number; exchanges: number; settled: number }

export const view = rowsView<Row>('Bubble sort passes', ['pass', 'passes'],
  (f, keys) => [{ from: 0, width: f.hi + 1, tone: 'rest' }, { from: f.hi, width: 1, tone: 'focus' }, { from: f.hi + 1, width: keys - f.hi - 1, tone: 'done' }],
  (f, total) => `Pass ${num(f.step)} of ${num(total)}: positions 0 to ${num(f.hi)}, ${plural(f.comparisons, 'comparison')}, ${plural(f.exchanges, 'exchange')}, key ${num(f.settled)} settles at ${num(f.hi)}`);
