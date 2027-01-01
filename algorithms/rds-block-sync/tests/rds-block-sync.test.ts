// RDS block synchronisation against references of its own: the reference cases proved in Lean, random
// streams with bits turned against the check matrix, planted mutations the independent oracle must name,
// the trace's view, and the plate's channel.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { burstTable, readStream, syndromeOf, WORDS } from '../../../src/contract/rds-block-sync.mjs';
import { view } from '../../../src/contract/views/blocks-read';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { bursts, encode, kernel, receive, remainder, rightChance } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'rds-block-sync';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Req = { bits: string; repair: number };
type Case = { id: string; input: Req; expect: { start: number; ones: number[]; at: number[]; syndromes: number[]; words: number[]; repair_of: number; kinds: number[]; datas: number[]; told: number[]; name: number[] } };
type Out = { start: number; station: number; name: string; lost: number; steps: { state: string; data: number }[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['rows-of-the-check-matrix'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: Req) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const bits26 = (word: number) => word.toString(2).padStart(26, '0');
/** A group as the station sends it. */
const group = (a: number, b: number, c: number, d: number) => [encode(a, WORDS.A), encode(b, WORDS.B), encode(c, b & 0x800 ? WORDS.C2 : WORDS.C), encode(d, WORDS.D)].map(bits26).join('');
const turn = (s: string, ...at: number[]) => [...s].map((c, i) => (at.includes(i) ? (c === '1' ? '0' : '1') : c)).join('');
const EX: Req = { bits: group(0x232a, 0x0408, 0xe0cd, 0x5241), repair: 2 };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk finds the proved blocks and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/start/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.expect.at.length);
    });
  }

  it('agrees with the check matrix on random groups with random bits turned, for every repair', async () => {
    const rnd = mulberry32(21);
    const any = () => Math.floor(65536 * rnd());
    const seen = new Set<string>();
    for (let t = 0; t < 12; t++) {
      let bits = Array.from({ length: Math.floor(40 * rnd()) }, () => (rnd() < 0.5 ? '1' : '0')).join('');
      for (let g = 0; g < 5; g++) bits += group(any(), rnd() < 0.7 ? any() & 0x0fff : any(), any(), any());
      const e = await onDisk({ bits: [...bits].map((c) => (rnd() < 0.03 ? (c === '1' ? '0' : '1') : c)).join(''), repair: t % 6 });
      (e.output as Out).steps.forEach((s) => seen.add(s.state));
    }
    expect([...seen].sort()).toEqual(['good', 'lost', 'repaired']);
  });

  it('takes back every burst it may, wherever in a block', async () => {
    for (const at of [52, 60, 73]) {
      const out = (await onDisk({ bits: turn(EX.bits, at, at + 2, at + 4), repair: 5 })).output as Out;
      expect(out.steps.map((s) => s.state)).toEqual(['good', 'good', 'repaired', 'good']);
      expect(out.steps[2].data).toBe(0xe0cd);
      expect(out.name).toBe('RA______');
    }
  });

  it('a third block damaged into the look of the other kind is not taken for it', async () => {
    // five bits in a row, whose remainder is the sum of the words C and C2
    const bits = turn(EX.bits, ...[0, 1, 4].map((k) => 52 + 1 + k)), third = async (repair: number, b = bits) => ((await onDisk({ bits: b, repair })).output as Out).steps[2];
    expect(syndromeOf(bits.slice(52, 78))).toBe(WORDS.C2);
    expect(await third(5)).toMatchObject({ block: 'C', state: 'repaired', data: 0xe0cd });
    expect(await third(2)).toMatchObject({ block: 'C', state: 'lost', data: -1 });
    // with the second block lost only the syndrome is left to go by, and it misleads
    const start = EX.bits + bits;
    expect(((await onDisk({ bits: turn(start, 104 + 30, 104 + 40, 104 + 45), repair: 2 })).output as Out).steps[6]).toMatchObject({ block: 'C2', state: 'good', data: 0x84cd });
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof Req, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ bits: '01' }, { bits: [0, 1] }, { bits: `${EX.bits}2` }]) expect(failing(over)).toEqual(['stream-of-bits']);
    for (const over of [{ repair: 6 }, { repair: 0.5 }]) expect(failing(over)).toEqual(['repair-up-to-five']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    // the last: what the package’s own check says
    const planted: [string, string, string, Req, boolean][] = [
      ['word ^= burst << after;', 'word ^= burst << (after + 1);', 'only-short-bursts-repaired', { ...EX, bits: turn(EX.bits, 60) }, false],
      ['place += 26;', 'place += 25;', 'a-block-every-26-bits', EX, false],
      ['lost += 1;\n        }\n        switch', 'lost += 2;\n        }\n        switch', 'station-name-and-losses', { ...EX, bits: turn(EX.bits, 60, 64, 71) }, false],
      ['letter(data >> 8)', 'letter(data & 0x7F)', 'station-name-and-losses', EX, false],
      ['for i in 0..max(0, at.len() - 26) {', 'for i in 30..max(0, at.len() - 26) {', 'starts-at-the-first-pair', { ...EX, bits: EX.bits + EX.bits }, false],
    ];
    for (const [find, replace, property, input, own] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), input);
      expect(loud.ownCheck, find).toBe(own);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), input);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, repair: 9 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, ones: [1] } })).toMatch(/ones/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, syndromes: [1] } })).toMatch(/check matrix/);
    const { steps } = readStream(EX);
    const judge = (s: unknown) => oracle.judge(EX, { steps: s }, ['a-block-every-26-bits']).violations[0]?.message;
    expect(judge(steps)).toBeUndefined();
    expect(judge([])).toMatch(/0 blocks/);
    expect(judge(steps.map((s) => ({ ...s, state: 'fine' })))).toMatch(/step 0/);
    expect(judge(steps.map((s) => ({ ...s, at: s.at + 1 })))).toMatch(/block A at 1/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['blocks-read'];
  const { steps } = readStream(EX);
  it('is one frame a block, and anything else is refused', () => {
    expect(adapter.frames([{ ...steps[0], more: 4 }])).toEqual([steps[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...steps[0], block: 'E' }])).toThrow(/trace step 0/);
  });

  it('draws the blocks shown, and says each in words', () => {
    const frames = [
      { at: 0, block: 'A', syndrome: 0x0fc, data: 0x232a, state: 'good' },
      { at: 26, block: 'B', syndrome: 0x199, data: 0x0408, state: 'repaired' },
      { at: 52, block: 'C2', syndrome: 0x001, data: -1, state: 'lost' },
    ];
    expect(view.svg(EX, frames, 1).match(/data-block/g)).toHaveLength(1);
    expect(view.svg(EX, frames, 9).match(/data-block/g)).toHaveLength(3);
    expect(view.svg(EX, [{ ...frames[0], block: '<b>', state: '<i>' }], 1)).not.toMatch(/<b>|<i>/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 1, 'step')).toBe('Block 1 of 3, type A at bit 0: syndrome 0FC, good, data 232A.');
    expect(view.caption(frames, 2, 'step')).toBe('Block 2 of 3, type B at bit 26: syndrome 199, repaired, data 0408.');
    expect(view.caption(frames, 3, 'step')).toBe('Block 3 of 3, type C2 at bit 52: syndrome 001, lost.');
    expect(view.caption([{ ...frames[0], block: '<b>' }], 1, 'step')).toBe('Block 1 of 1, type  at bit 0: syndrome 0FC, good, data 232A.');
    expect(view.caption([], 0, 'step')).toBe('No block read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('3 blocks in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, seed = 1) => recordAll(kernel.run({ ...base, ...over }, seed, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';

  it('divides as the check matrix adds up, and knows the same bursts', () => {
    const rnd = mulberry32(4);
    for (let t = 0; t < 200; t++) { const w = Math.floor(2 ** 26 * rnd()); expect(remainder(w)).toBe(syndromeOf(bits26(w))); }
    expect([...bursts(5).keys()].sort()).toEqual([...burstTable(5).keys()].sort());
    expect(bursts(5).size).toBe(367);
  });

  it('tells a right block from a repaired, a lost and a false one', () => {
    const sent = encode(0x232a, WORDS.A);
    const table = bursts(2);
    const fate = (errors: number) => receive(sent, errors, WORDS.A, table);
    expect(fate(0)).toEqual({ fate: 'good', data: 0x232a });
    expect(fate(3 << 12)).toEqual({ fate: 'repaired', data: 0x232a });
    expect(fate(0b10101).fate).toBe('lost');
    // errors that are a block themselves go unseen, and three far apart can pass for one burst
    expect(fate(encode(1, 0))).toEqual({ fate: 'false', data: 0x232b });
    const hidden = [...table].map(([s, b]) => [s, b] as const).find(([, b]) => b === 1)!;
    expect(fate(encode(5, hidden[0])).fate).toBe('false');
  });

  it('promises what counting every error pattern of a few bits gives', () => {
    expect(rightChance(0, bursts(2))).toBe(1);
    // up to two bits in a row: none, 26 single ones, 25 pairs
    const p = 0.03;
    expect(rightChance(p, bursts(2))).toBeCloseTo((1 - p) ** 26 + 26 * p * (1 - p) ** 25 + 25 * p * p * (1 - p) ** 24, 14);
  });

  it('measures the promised share for other seeds, and spells the name once every block comes', () => {
    for (const seed of [2, 3]) for (const over of [{}, { repair: 0 }, { errors: 6, repair: 5 }] as Params[]) {
      const v = last(over, seed);
      expect(Math.abs(parseFloat(read(v, 'Blocks right (measured)')) - parseFloat(read(v, 'By the table of bursts')))).toBeLessThan(2.5);
    }
    const clean = last({ errors: 0 });
    expect(read(clean, 'Name received')).toBe('GLYPH FM');
    expect(read(clean, 'Name complete after')).toBe('4 groups');
    expect(read(last({ errors: 10, repair: 0 }), 'Name complete after')).toBe('never');
  });
});
