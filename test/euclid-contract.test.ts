// The euclid-gcd contract (ADR 0032): the independent oracle, the reference cases against the real
// Rhai runtime, the broken variants, and the Lean maturity the files earn.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ADAPTERS, ORACLES, VALIDATORS } from '../src/contract/registry.mjs';
import { divisionCount, steinGcd } from '../src/contract/euclid-gcd.mjs';
import { genericView, viewFor } from '../src/contract/views';
import { evaluate, mutate, type Contract } from '../src/contract/run';
import { testClient } from './support/lab';
// @ts-expect-error -- plain ESM shared with the node tooling
import { applyMutations, canonical, leanLevel, sha } from '../scripts/lib/contract.mjs';

const ROOT = resolve(__dirname, '..');
const oracle = ORACLES['euclid-gcd-reference'];
const PROPS = ['gcd-matches-binary-gcd', 'gcd-divides-both', 'division-rows-replay', 'divisions-match-rows', 'lame-bound'];
const rows = (a: number, b: number) => {
  const out = [];
  let x = a;
  let y = b;
  while (y !== 0) { out.push({ a: x, b: y, q: Math.floor(x / y), r: x % y }); [x, y] = [y, x % y]; }
  return { gcd: x, divisions: out.length, steps: out };
};

describe('the independent reference', () => {
  it("Stein's gcd agrees with known values and Euclid's division count with the Fibonacci worst case", () => {
    expect(steinGcd(1071, 462)).toBe(21n);
    expect(steinGcd(956722026041, 591286729879)).toBe(1n);
    expect(divisionCount(956722026041, 591286729879)).toBe(57);
    expect(divisionCount(462, 1071)).toBe(4);
  });
  it('judges a correct run clean, including a < b (the swap row)', () => {
    for (const [a, b] of [[1071, 462], [462, 1071], [7, 7], [1, 1], [956722026041, 591286729879]]) {
      expect(oracle.judge({ a, b }, rows(a, b), PROPS)).toEqual({ ok: true, violations: [] });
    }
  });
  it('names each broken output', () => {
    const good = rows(1071, 462);
    const names = (o: object) => oracle.judge({ a: 1071, b: 462 }, o, PROPS).violations.map((v: { property: string }) => v.property);
    expect(names({ ...good, gcd: 3 })).toContain('gcd-matches-binary-gcd');
    expect(names({ ...good, steps: good.steps.map((s) => ({ ...s, q: s.q + 1 })) })).toEqual(['division-rows-replay']);
    expect(names({ ...good, steps: good.steps.slice(0, 2) })).toContain('division-rows-replay');
    expect(names({ ...good, divisions: 9 })).toContain('divisions-match-rows');
    expect(names({ ...good, gcd: 0 })).toContain('gcd-divides-both');
  });
  it('refuses operands out of range and a trace the adapter cannot type', () => {
    expect(VALIDATORS['operands-in-range'].check({ a: 0, b: 1 })).toMatch(/a must be/);
    expect(VALIDATORS['operands-in-range'].check({ a: 5, b: 1.5 })).toMatch(/b must be/);
    expect(() => ADAPTERS['division-rows'].frames([{ a: 1, b: 1, q: '1', r: 0 }])).toThrow(/q is "1"/);
    expect(ADAPTERS['division-rows'].frames(rows(10, 4).steps)).toHaveLength(2);
  });
  it('checks its cases against the oracle and refuses a contradicted one', () => {
    const doc = JSON.parse(readFileSync(resolve(ROOT, 'algorithms/euclid-gcd/cases.json'), 'utf8'));
    for (const c of doc.cases) expect(oracle.caseError(c), c.id).toBeNull();
    expect(oracle.caseError(oracle.contradict(doc.cases[0]))).toMatch(/Stein/);
  });
});

describe('the package on the real runtime (the lab module, as the IDE runs it)', () => {
  const lab = testClient();
  const text = (p: string) => readFileSync(resolve(ROOT, p), 'utf8');
  const contract = JSON.parse(text('algorithms/euclid-gcd/contract.json')) as Contract;
  const source = text('algorithms/euclid-gcd/algorithm.rhai');
  const doc = JSON.parse(text('algorithms/euclid-gcd/cases.json'));
  for (const c of doc.cases) {
    it(`case ${c.id}: the run matches the independent expectation, the oracle and its own check hold`, async () => {
      const e = await evaluate(lab, contract, source, c.input);
      expect(e.status).toBe('ok');
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      expect(e.ownCheck).toBe(true);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.expect.divisions);
    });
  }
  it('a broken quotient is refused by the oracle even when check() is rewritten to true', async () => {
    const lie = contract.declarations.pedagogy.exercises.find((x) => x.id === 'check-lies')!;
    const e = await evaluate(lab, contract, mutate(source, lie.mutations ?? []), lie.input as object);
    expect(e.ownCheck).toBe(true);
    expect(e.verdict!.ok).toBe(false);
    expect(e.verdict!.violations.map((v) => v.property)).toEqual(['division-rows-replay']);
  });
  it('the planted edit of the walk is the declared one and applies once', () => {
    expect(applyMutations(source, [contract.declarations.contract.walk!.edit])).not.toBe(source);
  });
});

describe('the view and the Lean maturity', () => {
  it('draws division rows, not a probe map', () => {
    const v = viewFor('division-rows');
    expect(v).not.toBe(genericView);
    expect(v.svg({}, ADAPTERS['division-rows'].frames(rows(1071, 462).steps), 2)).toContain('1071 = 2 x 462 + 147');
    expect(v.caption(ADAPTERS['division-rows'].frames(rows(1071, 462).steps), 2, 'step')).toBe('Division 2 of 3: 462 = 3 x 147 + 21');
  });
  it('earns level 4 only with fresh case theorems, never 5 without a bridge', () => {
    const lean = 'theorem t : 1 = 1 := rfl';
    expect(leanLevel({ text: null }).level).toBe(1);
    expect(leanLevel({ text: 'def f := 1' }).level).toBe(2);
    expect(leanLevel({ text: lean, relation: 'model-only' }).level).toBe(3);
    expect(leanLevel({ text: lean, relation: 'model-only', caseTheoremsFresh: true, caseCount: 8 }).level).toBe(4);
    expect(leanLevel({ text: 'theorem t : 1 = 1 := by sorry' }).level).toBe(2);
    const c = JSON.parse(readFileSync(resolve(ROOT, 'algorithms/euclid-gcd/contract.json'), 'utf8'));
    expect(c.epistemics.lean_level).toMatchObject({ level: 4, name: 'output-correspondence' });
    expect(c.epistemics.relation_to_rhai).toBe('model-only');
    const { digest, ...rest } = c;
    expect(digest).toBe(sha(canonical(rest)));
  });
});

describe('the typed DAG node, derived', async () => {
  const { sha, nodeDescriptor, parse, serialize, graph, checkGraph, runGraph, encodeGraph, decodeGraph } = await import('../src/contract/_node.mjs');
  const lab = testClient();
  const text = (p: string) => readFileSync(resolve(ROOT, p), 'utf8');
  const contract = JSON.parse(text('algorithms/euclid-gcd/contract.json')) as Contract;
  const source = text('algorithms/euclid-gcd/algorithm.rhai');
  const cap = JSON.parse(text('public/capabilities.json')).capabilities.find((c: { id: string }) => c.id === 'algoglyph.euclid-gcd');
  const node = await nodeDescriptor(cap, contract);
  const descriptors = { [node.type]: node };
  const invoke = async (capability: string, input: unknown) => {
    expect(capability).toBe('algoglyph.euclid-gcd');
    const e = await evaluate(lab, contract, source, input);
    expect(e.status).toBe('ok');
    expect(e.verdict!.ok).toBe(true);
    return e.output as Record<string, unknown>;
  };

  it('is derived from the capability and the contract, with the verification it really has', () => {
    expect(node).toMatchObject({ type: 'algorithm.euclid-gcd', capability: 'algoglyph.euclid-gcd', determinism: 'deterministic' });
    expect(node.inputs.map((i: { port: string; type: string; min: number; max: number }) => [i.port, i.type, i.min, i.max])).toEqual([['a', 'integer', 1, 1e12], ['b', 'integer', 1, 1e12]]);
    expect(node.outputs.map((o: { port: string }) => o.port)).toEqual(['divisions', 'gcd', 'steps']);
    expect(node.verification).toMatchObject({ oracle: 'euclid-gcd-reference', relation_to_rhai: 'model-only', lean_level: 'output-correspondence' });
  });
  it('round-trips through its canonical text, and refuses a doctored one', async () => {
    const t = serialize(node);
    expect(await parse(t)).toEqual(node);
    expect(serialize(await parse(t))).toBe(t);
    await expect(parse(t.replace('"model-only"', '"bridged"'))).rejects.toThrow(/digest/);
  });
  it('type-checks composition: integer ports fit, a table does not, a double binding does not', async () => {
    const nodes = [{ id: 'n1', type: node.type, params: { a: 1071, b: 462 } }, { id: 'n2', type: node.type, params: { b: 15 } }];
    expect(checkGraph(await graph(nodes, [{ from: { node: 'n1', port: 'gcd' }, to: { node: 'n2', port: 'a' } }]), descriptors)).toEqual([]);
    expect(checkGraph(await graph(nodes, [{ from: { node: 'n1', port: 'steps' }, to: { node: 'n2', port: 'a' } }]), descriptors).join()).toMatch(/does not fit/);
    expect(checkGraph(await graph([{ id: 'n1', type: node.type, params: { a: 0, b: 1 } }], []), descriptors).join()).toMatch(/outside 1\.\.1000000000000/);
    expect(checkGraph(await graph([{ id: 'n2', type: node.type, params: { b: 15 } }], []), descriptors).join()).toMatch(/n2\.a has no value/);
    expect(checkGraph(await graph(nodes, [{ from: { node: 'n1', port: 'gcd' }, to: { node: 'n2', port: 'a' } }, { from: { node: 'n1', port: 'divisions' }, to: { node: 'n2', port: 'a' } }]), descriptors).join()).toMatch(/bound twice/);
  });
  it('digests and codes are byte-identical to Node\'s crypto and Buffer (the browser uses Web Crypto and TextEncoder)', async () => {
    const { createHash } = await import('node:crypto');
    const text = serialize({ b: [1, 2], a: 'é—✓' });
    expect(await sha(text)).toBe(`sha256:${createHash('sha256').update(text).digest('hex')}`);
    const g = await graph([{ id: 'n1', type: node.type, params: { a: 1, b: 2 } }], []);
    expect(encodeGraph(g)).toBe(Buffer.from(serialize(g), 'utf8').toString('base64url'));
  });
  it('executes upstream and downstream nodes on the real runtime, from a code that restores the graph', async () => {
    const g = await graph([{ id: 'n1', type: node.type, params: { a: 1071, b: 462 } }, { id: 'n2', type: node.type, params: { b: 15 } }],
      [{ from: { node: 'n1', port: 'gcd' }, to: { node: 'n2', port: 'a' } }]);
    const restored = await decodeGraph(encodeGraph(g));
    expect(restored).toEqual(g);
    const out = await runGraph(restored, descriptors, invoke);
    expect(out.n1.gcd).toBe(21);
    expect(out.n2.gcd).toBe(3);
    expect(out.n2.steps[0]).toMatchObject({ a: 21, b: 15, q: 1, r: 6 });
    await expect(decodeGraph(encodeGraph(g).slice(0, -2))).rejects.toThrow();
  });
});
