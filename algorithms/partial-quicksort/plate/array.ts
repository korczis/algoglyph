import type { ArrayKernel } from '../../../src/engines/array/trace';
import { split } from '../../../src/kernels/array/_selection';

export const kernel: ArrayKernel = {
  goal: 'select',
  roundUnit: 'Partitions',
  run(a, k) {
    // Depth-first, pushing the right side first. A band strictly past k needs no work.
    const pending = [[0, a.n - 1]];
    while (pending.length) {
      const [lo, hi] = pending.pop()!;
      if (lo >= hi) continue;
      const mid = Math.floor((lo + hi) / 2);
      const { lt, gt } = split(a, lo, hi, a.get(mid), 'Order prefix');
      if (gt < k && gt + 1 < hi) pending.push([gt + 1, hi]);
      if (lo + 1 < lt) pending.push([lo, lt - 1]);
    }
  },
};
