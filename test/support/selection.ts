import { expect, it } from 'vitest';
import { input, SHAPES, trace, type ArrayKernel } from '../../src/engines/array/trace';
import { ascending } from './package';
import { testClient } from './lab';

export function checkSelection(id: string, kernel: ArrayKernel, prefix = false) {
  function verify(keys: number[], k: number) {
    const expected = ascending(keys);
    const t = trace(kernel, keys, k);
    expect(t.truncated).toBe(false);
    expect(ascending(t.output)).toEqual(expected);
    expect(t.output[k]).toBe(expected[k]);
    expect(t.output.slice(0, k).every((x) => x <= expected[k])).toBe(true);
    expect(t.output.slice(k + 1).every((x) => x >= expected[k])).toBe(true);
    if (prefix) expect(t.output.slice(0, k + 1)).toEqual(expected.slice(0, k + 1));
    return t;
  }

  it('places every rank with signed keys, ties and short final groups', () => {
    for (const n of [1, 2, 4, 5, 6, 16, 17, 26, 33]) {
      for (const shape of SHAPES) {
        const keys = input(shape, n, 88).map((x) => x - 5);
        for (let k = 0; k < n; k++) verify(keys, k);
      }
    }
    for (const k of [0, 255, 511]) verify(input('organ-pipe', 512, 33), k);
  });

  it('the WASM package reproduces the plate and checks the result independently', async () => {
    const lab = testClient();
    for (const shape of SHAPES) {
      for (const k of [0, 23, 47]) {
        const keys = input(shape, 48, 776);
        const t = verify(keys, k);
        const reply = await lab.ask({
          op: 'invoke', id: 'algoglyph.' + id, input: { keys, k }, check: true,
        });
        if (!reply.ok) throw new Error(reply.error.message);
        expect(reply.result).toMatchObject({
          check: true, output: { keys: t.output, value: t.output[k] },
        });
        const { output } = reply.result as { output: { steps: unknown[] } };
        expect(output.steps).toHaveLength(t.marks.rounds);
      }
    }
  });
}
