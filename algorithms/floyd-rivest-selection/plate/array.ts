import type { ArrayKernel, ArrayOps } from '../../../src/engines/array/trace';
import { split } from '../../../src/kernels/array/_selection';

function select(a: ArrayOps, lo: number, hi: number, k: number): void {
  while (lo < hi) {
    const n = hi - lo + 1;
    if (n > 16) {
      // The one-pivot SELECT variant. Integer rounding keeps every target reproducible.
      // Choose floor(n^(2/3)) keys, biasing the sample rank towards the longer side.
      let size = 1;
      while ((size + 1) ** 3 <= n * n) size++;
      let gap = 1;
      while (4 * (gap + 1) ** 2 <= size * Math.ceil(Math.log2(n))) gap++;
      const i = k - lo + 1;
      const offset = Math.floor(i * size / n) - Math.sign(2 * i - n) * gap;
      const left = Math.max(lo, k - Math.min(size - 1, Math.max(0, offset)));
      const right = Math.min(hi, left + size - 1);
      a.phase('Sample');
      a.range(left, right);
      select(a, left, right, k);
    }
    const { lt, gt } = split(a, lo, hi, a.get(k), n > 16 ? 'Sample pivot' : 'Direct pivot');
    if (k < lt) hi = lt - 1;
    else if (k > gt) lo = gt + 1;
    else return;
  }
}

export const kernel: ArrayKernel = {
  goal: 'select',
  roundUnit: 'Partitions',
  run(a, k) {
    select(a, 0, a.n - 1, k);
  },
};
