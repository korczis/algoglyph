// The view of the `comb-passes` trace adapter (comb sort): one row per pass, the n - gap left keys
// each compared with the key one gap further on, the gap itself marked. Discovered by src/contract/views.ts.
import { num, plural, rowsView } from '../_rows-view';

export const ADAPTER = 'comb-passes';

interface Row { step: number; gap: number; comparisons: number; exchanges: number }

export const view = rowsView<Row>('Comb sort passes', ['pass', 'passes'],
  (f) => [{ from: 0, width: f.comparisons, tone: f.exchanges ? 'rest' : 'done' }, { from: 0, width: f.gap, tone: 'focus' }],
  (f, total) => `Pass ${num(f.step)} of ${num(total)}, gap ${num(f.gap)}: ${plural(f.comparisons, 'comparison')}, ${plural(f.exchanges, 'exchange')}`);
