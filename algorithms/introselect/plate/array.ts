import type { ArrayKernel } from '../../../src/engines/array/trace';
import { deterministic, split } from '../../../src/kernels/array/_selection';

export const kernel: ArrayKernel = {
  goal: 'select',
  roundUnit: 'Partitions',
  run(a, k) {
    let lo = 0;
    let hi = a.n - 1;
    // Charge for every key scanned. A depth limit alone can spend n log n before switching.
    let budget = 2 * a.n;
    while (lo < hi) {
      budget -= hi - lo + 1;
      if (budget < 0) return deterministic(a, lo, hi, k);
      const { lt, gt } = split(a, lo, hi, a.get(hi), 'Quickselect');
      if (k < lt) hi = lt - 1;
      else if (k > gt) lo = gt + 1;
      else return;
    }
  },
};
