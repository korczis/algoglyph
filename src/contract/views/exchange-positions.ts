// The view of the `exchange-positions` trace adapter (exchange sort): one row per position, the filled
// prefix, the scanned rest and the position marked. Discovered by src/contract/views.ts.
import { num, plural, rowsView } from '../_rows-view';

export const ADAPTER = 'exchange-positions';

interface Row { step: number; position: number; comparisons: number; exchanges: number; key: number }

export const view = rowsView<Row>('Exchange sort positions', ['position', 'positions'],
  (f, keys) => [{ from: 0, width: f.position, tone: 'done' }, { from: f.position, width: keys - f.position, tone: 'rest' }, { from: f.position, width: 1, tone: 'focus' }],
  (f, total) => `Position ${num(f.position)} (${num(f.step)} of ${num(total)}): ${plural(f.comparisons, 'comparison')}, ${plural(f.exchanges, 'exchange')}, ends with key ${num(f.key)}`);
