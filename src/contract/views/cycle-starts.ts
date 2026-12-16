// The view of the `cycle-starts` trace adapter (cycle sort): one row per start position, the filled
// prefix, the start marked and a bar as long as its cycle's writes. Discovered by src/contract/views.ts.
import { num, plural, rowsView } from '../_rows-view';

export const ADAPTER = 'cycle-starts';

interface Row { step: number; start: number; key: number; writes: number; comparisons: number }

export const view = rowsView<Row>('Cycle sort starts', ['start', 'starts'],
  (f, keys) => [{ from: 0, width: f.start, tone: 'done' }, { from: f.start, width: keys - f.start, tone: 'rest' }, { from: f.start, width: f.writes, tone: 'moved' }, { from: f.start, width: 1, tone: 'focus' }],
  (f, total) => `Start ${num(f.start)} (${num(f.step)} of ${num(total)}), key ${num(f.key)}: ${f.writes ? `a cycle of ${plural(f.writes, 'write')}` : 'already in place'}, ${plural(f.comparisons, 'comparison')}`);
