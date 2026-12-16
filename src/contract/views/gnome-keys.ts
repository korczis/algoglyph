// The view of the `gnome-keys` trace adapter (gnome sort): one row per key, the way it was carried
// back from its start to where it came to rest. Discovered by src/contract/views.ts.
import { num, plural, rowsView } from '../_rows-view';

export const ADAPTER = 'gnome-keys';

interface Row { step: number; key: number; from: number; to: number; exchanges: number; comparisons: number }

export const view = rowsView<Row>('Gnome sort keys', ['key', 'keys'],
  (f) => [{ from: 0, width: f.from + 1, tone: 'done' }, { from: f.to, width: f.from - f.to + 1, tone: 'moved' }, { from: f.to, width: 1, tone: 'focus' }],
  (f, total) => `Key ${num(f.step)} of ${num(total)}, ${num(f.key)}: from position ${num(f.from)} to ${num(f.to)}, ${plural(f.exchanges, 'exchange')}, ${plural(f.comparisons, 'comparison')}`);
