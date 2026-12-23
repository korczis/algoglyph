import { expect, it } from 'vitest';
import { input, trace } from '../../../src/engines/array/trace';
import { measure, report } from '../../../test/support/bench';
import { kernel } from '../plate/array';

it('measures a complete selection trace on a fixed permutation', async () => {
  const keys = input('random', 512, 71);
  const run = () => trace(kernel, keys, 255);
  expect(run().output[255]).toBe(256);
  report('floyd-rivest-selection', await measure(run));
});
