// The view of the `shaker-sweeps` trace adapter (cocktail shaker sort): one row per sweep, its window
// as a band and the new end of the window it leaves marked. Discovered by src/contract/views.ts.
import { num, plural, rowsView } from '../_rows-view';

export const ADAPTER = 'shaker-sweeps';

interface Row { step: number; pass: number; direction: 'forward' | 'backward'; from: number; to: number; comparisons: number; exchanges: number; bound: number }

export const view = rowsView<Row>('Cocktail shaker sweeps', ['sweep', 'sweeps'],
  (f) => [{ from: f.from, width: f.to - f.from + 1, tone: 'rest' }, { from: f.bound, width: 1, tone: f.direction === 'forward' ? 'focus' : 'other' }],
  (f, total) => `Sweep ${num(f.step)} of ${num(total)}, pass ${num(f.pass)} ${f.direction === 'forward' ? 'forward' : 'backward'} over ${num(f.from)} to ${num(f.to)}: ${plural(f.comparisons, 'comparison')}, ${plural(f.exchanges, 'exchange')}, that end of the window now at ${num(f.bound)}`);
