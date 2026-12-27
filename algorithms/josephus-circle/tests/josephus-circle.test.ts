// The Josephus package against an oracle of its own: people are struck off a row of flags, walked
// one by one, which shares no step with the package's linked list, its recurrence or its replay.
import { describe, expect, it } from 'vitest';
import cases from '../cases.json';
import { runChecked } from '../../../test/support/package';
import { josephus } from '../plate/josephus';

type Result = { survivor: number; removals: number; links: number; order: number[] };
const play = async (people: number, every: number) => (await runChecked('josephus-circle', { people, every })) as unknown as Result;

function byFlags(n: number, m: number): number[] {
  const gone = new Array<boolean>(n).fill(false);
  const order: number[] = [];
  let at = -1;
  while (order.length < n) {
    for (let k = 0; k < m; k++) do at = (at + 1) % n; while (gone[at]);
    gone[at] = true;
    order.push(at + 1);
  }
  return order;
}

describe('josephus-circle (algorithm.rhai)', () => {
  it('removes the people a walk over flags removes, and leaves the last one', async () => {
    for (let n = 1; n <= 12; n++) {
      for (const m of [1, 2, 3, 5, 12, 13]) {
        const want = byFlags(n, m);
        const r = await play(n, m);
        expect([...r.order, r.survivor], `N = ${n}, M = ${m}`).toEqual(want);
        expect([r.removals, r.links]).toEqual([n - 1, (n - 1) * (m - 1)]);
      }
    }
  });

  it('gives person 2L + 1 for M = 2 and 2^a + L people', async () => {
    for (const [a, l] of [[0, 0], [3, 0], [3, 5], [6, 63], [7, 72]]) expect((await play(2 ** a + l, 2)).survivor).toBe(2 * l + 1);
  });

  it('agrees with the plate on every reference case', async () => {
    for (const c of cases.cases) {
      const r = await play(c.input.people, c.input.every);
      const plate = josephus(c.input.people, c.input.every);
      expect(r.survivor, c.id).toBe(c.expect.survivor);
      expect([plate.order.map((p) => p + 1), plate.links, plate.survivor + 1], c.id).toEqual([r.order, r.links, r.survivor]);
    }
  });

  it('refuses a circle outside its bounds', async () => {
    for (const input of [{ people: 0, every: 2 }, { people: 201, every: 2 }, { people: 5, every: 0 }, { people: 5, every: 201 }]) {
      await expect(play(input.people, input.every)).rejects.toThrow(/out_of_range/);
    }
  });
});
