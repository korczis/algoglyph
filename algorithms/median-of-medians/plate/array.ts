import type { ArrayKernel } from '../../../src/engines/array/trace';
import { deterministic } from '../../../src/kernels/array/_selection';

export const kernel: ArrayKernel = {
  goal: 'select',
  roundUnit: 'Partitions',
  run(a, k) {
    deterministic(a, 0, a.n - 1, k);
  },
};
