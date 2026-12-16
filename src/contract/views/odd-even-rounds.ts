// The view of the `odd-even-rounds` trace adapter (odd-even transposition sort): one row per round,
// each of its disjoint pairs of neighbours drawn on the key positions. Discovered by src/contract/views.ts.
import { num, plural, rowsView, type Mark } from '../_rows-view';

export const ADAPTER = 'odd-even-rounds';

interface Row { step: number; start: number; comparisons: number; exchanges: number }

export const view = rowsView<Row>('Odd-even transposition rounds', ['round', 'rounds'],
  (f, keys) => {
    const out: Mark[] = [];
    for (let i = f.start; i + 1 < keys; i += 2) out.push({ from: i, width: 2, tone: f.exchanges ? 'rest' : 'done' }, { from: i, width: 1, tone: 'focus' });
    return out;
  },
  (f, total) => `Round ${num(f.step)} of ${num(total)}, ${f.start === 1 ? 'odd' : 'even'} pairs: ${plural(f.comparisons, 'comparison')}, ${plural(f.exchanges, 'exchange')}`);
