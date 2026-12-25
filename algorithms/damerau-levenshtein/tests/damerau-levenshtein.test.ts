// The damerau-levenshtein package, read from disk and run on the lab module (the Rust runtime in
// wasm): every reference case, random texts judged by the shortest way, the definition itself on
// short words (a breadth-first search over whole strings), the laws of a distance, what it refuses,
// and each exercise's mutation caught by the properties it names. Then the plate's own kernel
// against the package.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { costOf, distances, MAX_LENGTH, PROPERTIES, VALIDATORS, VARIANTS, type EditRequest, type EditStep, type Variant } from '../../../src/contract/damerau-levenshtein.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { input, KINDS } from '../../../src/engines/string/inputs';
import { trace } from '../../../src/engines/string/trace';
import { kernel } from '../plate/string';
import { testClient } from '../../../test/support/lab';
import { ints } from '../../../test/support/package';

const DIR = 'algorithms/damerau-levenshtein';
const source = readFileSync(`${DIR}/algorithm.rhai`, 'utf8');
const contract = JSON.parse(readFileSync(`${DIR}/contract.json`, 'utf8')) as Contract & {
  declarations: { pedagogy: { exercises: { id: string; input: EditRequest; mutations?: { find: string; replace: string }[]; violates?: string[] }[] } };
};
const file = JSON.parse(readFileSync(`${DIR}/cases.json`, 'utf8')) as {
  cases: { id: string; input: EditRequest; expect: { distance: number } }[];
  refused: { id: string; validator: string; input: EditRequest }[];
};
const lab = testClient();

interface Output { distance: number; swaps: number; cells: number; steps: EditStep[]; table: number[][] }

/** The package's answer, judged on the way: the oracle holds and the package's own check passes. */
async function answer(a: string, b: string, variant: Variant): Promise<Output> {
  const request = { a, b, variant };
  const e = await evaluate(lab, contract, source, request as never);
  expect(e.status, `${e.message} for ${JSON.stringify(request)}`).toBe('ok');
  expect(e.verdict, JSON.stringify(request)).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck, JSON.stringify(request)).toBe(true);
  return e.output as unknown as Output;
}

const text = (n: number, letters: string, salt: number) => ints(n, letters.length, salt).map((i) => letters[i]).join('');

/** The fewest single edits from `a` to every word of at most `longest` letters: the definition. */
function fewest(a: string, letters: string, longest: number): Map<string, number> {
  const far = new Map([[a, 0]]);
  const queue = [a];
  for (const w of queue) {
    const next: string[] = [];
    for (let i = 0; i <= w.length; i++) {
      if (w.length < longest) for (const l of letters) next.push(w.slice(0, i) + l + w.slice(i));
      if (i === w.length) continue;
      next.push(w.slice(0, i) + w.slice(i + 1));
      for (const l of letters) next.push(w.slice(0, i) + l + w.slice(i + 1));
      if (i + 1 < w.length) next.push(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2));
    }
    for (const v of next) if (!far.has(v)) { far.set(v, far.get(w)! + 1); queue.push(v); }
  }
  return far;
}

describe('damerau-levenshtein (algorithm.rhai)', () => {
  it('answers every reference case', async () => {
    for (const c of file.cases) expect((await answer(c.input.a, c.input.b, c.input.variant)).distance, c.id).toBe(c.expect.distance);
  });

  it('agrees with the shortest way on texts of every length, in both variants', async () => {
    for (let i = 0; i < 24; i++) {
      const letters = 'abcdeřž'.slice(0, 2 + (i % 6));
      await answer(text(i * 2, letters, 3 + i), text((i * 7) % 45, letters, 40 + i), VARIANTS[i % 2]);
    }
    const long = await answer(text(MAX_LENGTH, 'abc', 1), text(MAX_LENGTH, 'abc', 2), 'unrestricted');
    expect(long.cells).toBe(4096);
  });

  it('is the fewest single edits, by a search over whole words', async () => {
    // a shortest way never needs a word longer than the longer end by more than one
    for (const a of ['', 'ab', 'abc', 'cabb', 'abab']) {
      const far = fewest(a, 'abc', 5);
      for (const [w, d] of far) if (w.length <= 4) expect(distances(a, w, 'unrestricted').at(-1)!.at(-1), `${a} to ${w}`).toBe(d);
      for (const w of ['bca', 'cba', 'bbca', 'acab']) expect((await answer(a, w, 'unrestricted')).distance, `${a} to ${w}`).toBe(far.get(w));
    }
  });

  it('keeps the laws of a distance, and the restricted one breaks the third', async () => {
    const words = ['', 'ca', 'ac', 'abc', 'cab', 'bbac', 'accb'];
    const d = async (a: string, b: string, v: Variant) => (await answer(a, b, v)).distance;
    for (const v of VARIANTS) for (const a of words) for (const b of words) {
      const ab = await d(a, b, v);
      expect(ab === 0).toBe(a === b);
      expect(ab).toBe(distances(b, a, v).at(-1)!.at(-1));
      expect(ab).toBeGreaterThanOrEqual(Math.abs(a.length - b.length));
      expect(ab).toBeLessThanOrEqual(Math.max(a.length, b.length));
      if (v === 'unrestricted') for (const c of words) expect(ab).toBeLessThanOrEqual(distances(a, c, v).at(-1)!.at(-1)! + distances(c, b, v).at(-1)!.at(-1)!);
    }
    expect(await d('ca', 'abc', 'restricted')).toBe(3);
    expect(await d('ca', 'ac', 'restricted') + await d('ac', 'abc', 'restricted')).toBe(2);
  });

  it('refuses every listed request by the contract and by the package\'s own bounds', async () => {
    for (const r of file.refused) {
      expect(VALIDATORS[r.validator].check(r.input), r.id).not.toBeNull();
      expect((await evaluate(lab, contract, source, r.input as never)).status, r.id).toBe('precondition');
    }
    expect(VALIDATORS['edit-strings-at-most-64'].check(null)).toMatch(/a must be a string/);
    await lab.ask({ op: 'install', name: 'damerau-levenshtein', source });
    for (const r of file.refused.filter((x) => x.id !== 'no-second-string')) expect((await lab.ask({ op: 'invoke', id: 'user.damerau-levenshtein', input: r.input })).ok, r.id).toBe(false);
  });

  it('each exercise\'s mutation is caught by the properties it names', async () => {
    const broken = contract.declarations.pedagogy.exercises.filter((x) => x.mutations);
    expect(broken).toHaveLength(3);
    for (const x of broken) {
      const e = await evaluate(lab, contract, mutate(source, x.mutations!), x.input as never);
      const named = (e.verdict?.violations ?? []).map((v) => v.property);
      expect(named.sort(), `${x.id}: ${JSON.stringify(e.verdict)}`).toEqual([...x.violates!].sort());
      expect(e.ownCheck, x.id).toBe(x.id === 'check-lies');
    }
  });

  it('the judge names what is wrong with an answer that was changed', async () => {
    const request: EditRequest = { a: 'ca', b: 'abc', variant: 'unrestricted' };
    const out = await answer('ca', 'abc', 'unrestricted') as unknown as Record<string, unknown>;
    const steps = out.steps as EditStep[], table = out.table as number[][];
    const but = (row: Partial<EditStep>) => ({ ...out, steps: [{ ...steps[0], ...row }, ...steps.slice(1)] });
    const wrong: [string, Record<string, unknown>, RegExp][] = [
      ['distance-by-shortest-way', { ...out, distance: 1 }, /a shortest way takes 2/],
      ['script-makes-the-second', { ...out, steps: undefined }, /no steps/],
      ['script-makes-the-second', but({ op: 'jump' }), /op is "jump"/],
      ['script-makes-the-second', but({ op: 'keep' }), /is no keep/],
      ['script-makes-the-second', but({ cost: 1 }), /costs 2, not 1/],
      ['script-makes-the-second', but({ row: 1 }), /ends in row 1/],
      ['script-makes-the-second', { ...out, steps: [] }, /lead from "" to ""/],
      ['script-makes-the-second', { ...out, distance: 3 }, /cost 2, the distance is 3/],
      ['script-makes-the-second', { ...out, swaps: 0 }, /0 swaps are claimed/],
      ['table-of-every-prefix', { ...out, table: undefined }, /no rows/],
      ['table-of-every-prefix', { ...out, table: [table[0].slice(1), ...table.slice(1)] }, /row 0 has 3 cells/],
      ['table-of-every-prefix', { ...out, table: [[1, ...table[0].slice(1)], ...table.slice(1)] }, /row 0, column 0 holds 1/],
      ['table-of-every-prefix', { ...out, cells: 5 }, /6 were filled/],
    ];
    for (const [id, o, why] of wrong) expect(PROPERTIES[id].check(request, o), id).toMatch(why);
    // the same script is not allowed where no part may be edited twice
    expect(PROPERTIES['script-makes-the-second'].check({ ...request, variant: 'restricted' }, out)).toMatch(/is no swap/);
    expect(costOf({ op: 'replace', from: 'a', to: 'a' }, 'restricted')).toBeNull();
    expect(costOf({ op: 'delete', from: 'ab', to: '' }, 'restricted')).toBeNull();
    expect(costOf({ op: 'insert', from: 'a', to: 'b' }, 'restricted')).toBeNull();
    expect(costOf({ op: 'swap', from: 'ab', to: 'bc' }, 'unrestricted')).toBeNull();
  });
});

describe('damerau-levenshtein plate kernel', () => {
  type Run = { distance: number; plain: number; script: string[] };
  const drawn = (a: string, b: string, variant: string) => trace(kernel, { a, b } as never, { variant }).result as Run;

  it('draws the package\'s distance, and what it would be without swaps', async () => {
    expect(drawn('recieve', 'receive', 'unrestricted')).toEqual({ distance: 1, plain: 2, script: ['=r', '=e', '=c', '×ie→ei', '=v', '=e'] });
    expect(drawn('ca', 'abc', 'restricted').distance).toBe(3);
    expect(drawn('ca', 'abc', 'unrestricted').script).toEqual(['×ca→abc']);
    for (const shape of KINDS.slips.shapes) for (const seed of [1, 2, 3, 4, 5]) for (const swaps of [0, 2, 4]) {
      const { a, b } = input('slips', 12, shape.value, seed, { swaps }) as { a: string; b: string };
      for (const v of VARIANTS) {
        const run = drawn(a, b, v);
        expect(run.distance, `${a} to ${b}`).toBe(distances(a, b, v).at(-1)!.at(-1));
        expect(run.plain).toBeGreaterThanOrEqual(run.distance);
        // one slip and the swaps that were asked for make at most so many edits; the restricted
        // variant may need more, when two letters changed places over a missing one
        if (v === 'unrestricted') expect(run.distance).toBeLessThanOrEqual(swaps + 1);
      }
    }
  });

  it('replaces one letter, then swaps as many pairs as asked while there is room, no letter twice', () => {
    const drawnPair = (n: number, seed: number, swaps?: number) => input('slips', n, 'person', seed, swaps === undefined ? {} : { swaps }) as { a: string; b: string };
    for (let seed = 1; seed <= 60; seed++) for (const [n, swaps] of [[24, 0], [24, 3], [4, 40]]) {
      const { a, b } = drawnPair(n, seed, swaps);
      const before = [...drawnPair(n, seed, 0).b], after = [...b];
      expect(before.filter((c, i) => c !== [...a][i]), a).toHaveLength(1);
      // read the pairs back: a swapped pair starts with a letter that was not there
      const alone: number[] = [];
      let pairs = 0;
      for (let i = 0; i < before.length; i++) {
        if (after[i] === before[i]) { alone.push(i); continue; }
        expect([after[i], after[i + 1]], `${before.join('')} to ${b} at ${i}`).toEqual([before[i + 1], before[i]]);
        pairs++;
        i++;
      }
      if (n === 24) expect(pairs).toBe(swaps);
      // no room is left: two letters that stayed side by side are the same
      else for (const i of alone) if (alone.includes(i + 1)) expect(before[i]).toBe(before[i + 1]);
      if (!swaps) for (const v of VARIANTS) expect(drawn(a, b, v)).toMatchObject({ distance: 1, plain: 1 });
    }
    expect(drawnPair(12, 3)).toEqual(drawnPair(12, 3, 2));
  });

  it('the package\'s own check refuses a cell no script passes through', async () => {
    const lie = 'fn run(input) { let o = honest(input); o.table[0][2] -= 1; o }\n\nfn honest(input) {';
    const e = await evaluate(lab, contract, mutate(source, [{ find: 'fn run(input) {', replace: lie }]), { a: 'recieve', b: 'receive', variant: 'unrestricted' } as never);
    expect(e.status, `${e.message}`).toBe('ok');
    expect(e.ownCheck).toBe(false);
  });
});
