// The Algorithm Contract against the real package, run in the lab module (the Rust runtime in
// wasm) as the IDE runs it: reference cases, the independent oracle, broken variants named by the
// invariant they break, and a rewritten check() that cannot vouch for a wrong run().
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, stamp, type Contract } from '../src/contract/run';
import { epistemicStatus, ORACLES, PROPERTIES } from '../src/contract/registry.mjs';
import { testClient } from './support/lab';

const ROOT = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(ROOT, p), 'utf8');
const contract = JSON.parse(text('algorithms/binary-search/contract.json')) as Contract;
const source = text('algorithms/binary-search/algorithm.rhai');
const cases = JSON.parse(text('algorithms/binary-search/cases.json')).cases as { id: string; input: { keys: number[]; key: number }; expect: unknown }[];
const lab = testClient();
const KEYS = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47];
const props = contract.declarations.contract.properties;

describe('the reference package', () => {
  for (const c of cases) {
    it(`case ${c.id}: the run matches the independent expectation and the oracle holds`, async () => {
      const e = await evaluate(lab, contract, source, c.input);
      expect(e.status).toBe('ok');
      expect(ORACLES['binary-search-reference'].matchesCase(c, e.output)).toBeNull();
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      expect(e.ownCheck).toBe(true);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(e.output!.probes as number);
    });
  }
  it('frames are the trace the script emitted, one per probe, never synthetic', async () => {
    const e = await evaluate(lab, contract, source, { keys: KEYS, key: 31 });
    expect(e.frames.map((f) => f.mid)).toEqual((e.output!.steps as { mid: number }[]).map((s) => s.mid));
    expect(e.frames.at(-1)).toMatchObject({ went: 'found', value: 31 });
  });
});

describe('preconditions', () => {
  it('an unsorted request is refused by the validator before it runs', async () => {
    const e = await evaluate(lab, contract, source, { keys: [3, 1, 2], key: 1 });
    expect(e.status).toBe('precondition');
    expect(e.failures[0].validator).toBe('sorted-ascending');
    expect(e.output).toBeNull();
  });
  it('a non-integer key is refused', async () => {
    const e = await evaluate(lab, contract, source, { keys: [1], key: 'x' });
    expect(e.failures[0].validator).toBe('keys-are-integers');
  });
});

describe('runtime errors', () => {
  it('a script that does not parse is an error, not a verdict', async () => {
    const e = await evaluate(lab, contract, 'fn run(', { keys: KEYS, key: 1 });
    expect(e.status).toBe('error');
    expect(e.verdict).toBeNull();
  });
  it('a run() with no trace is judged, and its missing trace is named', async () => {
    const lazy = mutate(source, [{ find: 'steps.push(', replace: 'let ignored = (' }]);
    const e = await evaluate(lab, contract, lazy, { keys: KEYS, key: 31 });
    expect(e.status).toBe('ok');
    expect(e.verdict!.violations.map((v) => v.property)).toContain('trace-replays');
    expect(e.frames).toEqual([]);
  });
});

describe('broken variants: the oracle names the violated invariant', () => {
  for (const ex of contract.declarations.pedagogy.exercises) {
    it(`exercise ${ex.id}`, async () => {
      const broken = mutate(source, ex.mutations!);
      const e = await evaluate(lab, contract, broken, ex.input);
      expect(e.status).toBe('ok');
      expect(e.verdict!.ok).toBe(false);
      const named = e.verdict!.violations.map((v) => v.property);
      for (const want of ex.violates!) expect(named).toContain(want);
      for (const v of e.verdict!.violations) expect(v.message.length).toBeGreaterThan(10);
    });
  }
  it('a check() rewritten to return true passes itself and is still refused by the oracle', async () => {
    const lying = contract.declarations.pedagogy.exercises.find((x) => x.id === 'check-lies')!;
    const honest = contract.declarations.pedagogy.exercises.find((x) => x.id === 'skip-a-key')!;
    const a = await evaluate(lab, contract, mutate(source, lying.mutations!), lying.input);
    const b = await evaluate(lab, contract, mutate(source, honest.mutations!), honest.input);
    expect(a.ownCheck).toBe(true);
    expect(a.verdict!.ok).toBe(false);
    expect(b.ownCheck).toBe(false);
    expect(epistemicStatus({ formal: { relation_to_rhai: 'model-only', proved: true }, oracleOk: a.verdict!.ok }).id).toBe('not-verified');
  });
  it('a wrong answer that no check() mentions is caught by every property it breaks', async () => {
    const wrong = mutate(source, [{ find: 'index = mid;', replace: 'index = mid + 1;' }]);
    const e = await evaluate(lab, contract, wrong, { keys: KEYS, key: 19 });
    expect(e.verdict!.violations.map((v) => v.property)).toContain('found-index-holds-key');
  });
});

describe('the properties, one by one, on a hand-made output', () => {
  const input = { keys: [1, 3, 5], key: 3 };
  const good = { n: 3, found: true, index: 1, probes: 1, bound: 2, steps: [{ probe: 1, lo: 0, hi: 2, mid: 1, value: 3, went: 'found' }] };
  it('hold on a good output', () => { for (const [id, p] of Object.entries(PROPERTIES).filter(([k]) => props.includes(k))) expect((p as { check: (a: unknown, b: unknown) => unknown }).check(input, good), id).toBeNull(); });
  const bad: [string, Record<string, unknown>][] = [
    ['found-index-holds-key', { ...good, index: 2 }],
    ['found-index-holds-key', { ...good, index: 9 }],
    ['miss-is-real', { ...good, found: false, index: -1 }],
    ['miss-is-real', { ...good, found: false, index: 3 }],
    ['agrees-with-linear-scan', { ...good, found: false, index: -1 }],
    ['probes-within-bound', { ...good, probes: 5 }],
    ['probes-within-bound', { ...good, probes: 2 }],
    ['trace-replays', { ...good, steps: [{ ...good.steps[0], mid: 0 }] }],
    ['trace-replays', { ...good, steps: [{ ...good.steps[0], lo: 1 }] }],
    ['trace-replays', { ...good, steps: [{ ...good.steps[0], value: 9 }] }],
    ['trace-replays', { ...good, steps: [{ ...good.steps[0], went: 'left' }] }],
    ['trace-replays', { ...good, steps: [] , probes: 0 }],
    ['trace-replays', { ...good, steps: undefined }],
  ];
  for (const [id, out] of bad) it(`${id} is violated by ${JSON.stringify(out).slice(0, 70)}`, () => expect((PROPERTIES[id] as { check: (a: unknown, b: unknown) => unknown }).check(input, out)).toEqual(expect.any(String)));
  it('trace-replays follows a miss to an empty interval and refuses probes past it', () => {
    const miss = { keys: [1, 3, 5], key: 4 };
    const steps = [{ probe: 1, lo: 0, hi: 2, mid: 1, value: 3, went: 'right' }, { probe: 2, lo: 2, hi: 2, mid: 2, value: 5, went: 'left' }];
    const out = { found: false, index: -1, probes: 2, steps };
    expect(PROPERTIES['trace-replays'].check(miss, out)).toBeNull();
    expect(PROPERTIES['trace-replays'].check(miss, { ...out, probes: 3, steps: [...steps, steps[1]] })).toMatch(/empty/);
    expect(PROPERTIES['trace-replays'].check(miss, { ...out, steps: [steps[0]] })).toMatch(/ends before/);
  });
  it('the oracle reports a property it does not know and one that throws', () => {
    expect(ORACLES['binary-search-reference'].judge(input, good, ['nope']).violations[0].message).toMatch(/no such property/);
    expect(ORACLES['binary-search-reference'].judge(input, null, props).ok).toBe(false);
  });
  it('reference cases that disagree with a scan are refused', () => {
    const o = ORACLES['binary-search-reference'];
    expect(o.caseError({ input: { keys: [1], key: 1 }, expect: { found: true, index: 0, probes: 1 } })).toBeNull();
    expect(o.caseError({ input: { keys: [1], key: 1 }, expect: { found: false, index: -1 } })).toMatch(/linear scan/);
    expect(o.caseError({ input: { keys: [1], key: 1 }, expect: { found: true, index: 3 } })).toMatch(/sits at/);
    expect(o.caseError({ input: { keys: [1], key: 2 }, expect: { found: false, index: 0 } })).toMatch(/-1/);
    expect(o.caseError({ input: { keys: [1], key: 1 }, expect: { found: true, index: 0, probes: 9 } })).toMatch(/bound/);
    expect(o.caseError({ input: {}, expect: {} })).toMatch(/no keys/);
    expect(o.matchesCase({ expect: { found: true, index: 0, probes: 1 } }, { found: false })).toMatch(/found/);
    expect(o.matchesCase({ expect: { found: true, index: 0 } }, { found: true, index: 1 })).toMatch(/index 1/);
    expect(o.matchesCase({ expect: { found: false } }, { found: false, index: 2 })).toMatch(/-1/);
    expect(o.matchesCase({ expect: { found: false, probes: 1 } }, { found: false, index: -1, probes: 2 })).toMatch(/probes/);
  });
});

describe('what the IDE says about the proof', () => {
  it('a model proof is never a proof of the Rhai', () => {
    const f = { relation_to_rhai: 'model-only', proved: true };
    expect(epistemicStatus({ formal: f, oracleOk: true }).label).toMatch(/Lean proves the model, not this Rhai/);
    expect(epistemicStatus({ formal: null, oracleOk: true }).label).toMatch(/conformance-tested/);
    expect(epistemicStatus({ formal: null, oracleOk: null }).label).toBe('Implementation not formally verified');
    expect(epistemicStatus({ formal: { relation_to_rhai: 'bridged', proved: true }, oracleOk: true }).id).toBe('model-proved');
    expect(epistemicStatus({ formal: f, oracleOk: false }).label).toMatch(/violates/);
  });
  it('a stamp tells an edited source from the one a result was computed from', () => {
    expect(stamp('a', '{}')).toBe(stamp('a', '{}'));
    expect(stamp('a', '{}')).not.toBe(stamp('b', '{}'));
    expect(stamp('a', '{}')).not.toBe(stamp('a', '{ }'));
  });
});
