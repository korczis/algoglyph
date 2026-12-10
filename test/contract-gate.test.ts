// The Algorithm Contract gate (scripts/lib/contract.mjs, rule project.algorithm-contract): the
// repository's contracts hold, and each planted defect is refused on a copy.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ADAPTERS, idsOf, ORACLES, PROPERTIES, resolveError, VALIDATORS } from '../src/contract/registry.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { applyMutations, canonical, CONTROLS, contractedIds, enforcementClaims, negativeControls, ruleErrors, sha, verify } from '../scripts/lib/contract.mjs';

const ROOT = resolve(__dirname, '..');

describe('the repository', () => {
  it('has contracts, and they all hold', () => {
    expect(contractedIds(ROOT)).toContain('binary-search');
    expect(verify(ROOT)).toEqual([]);
  });
  it('compiles an immutable, content-addressed contract.json', () => {
    const c = JSON.parse(readFileSync(resolve(ROOT, 'algorithms/binary-search/contract.json'), 'utf8'));
    const { digest, ...rest } = c;
    expect(digest).toBe(sha(canonical(rest)));
    expect(c.history.at(-1)).toEqual({ version: c.version, digest: c.declarations_digest });
    expect(c.epistemics.relation_to_rhai).toBe('model-only');
    expect(c.sources.rhai).toMatch(/^sha256:[0-9a-f]{64}$/);
  });
});

describe('negative controls, per contracted package', () => {
  const ids: string[] = contractedIds(ROOT);
  ids.forEach((id, i) => {
    const results = negativeControls(ROOT, id, { global: i === 0 });
    it(`${id}: the untouched copy is clean`, () => expect(results[0]).toMatchObject({ refused: true, errors: [] }));
    for (const c of CONTROLS as { name: string; global?: boolean }[]) {
      if (c.global && i !== 0) continue;
      const r = results.find((x: { name: string }) => x.name === `${id}: ${c.name}`);
      // a control that does not apply to a package (no Lean file, no bridge to plant) is absent, never failed
      if (!r) continue;
      it(`${id} refuses: ${c.name}`, () => expect(r.refused, `${c.name}: ${r.errors.join(' | ')}`).toBe(true));
    }
    it(`${id}: every unconditional control ran`, () => {
      const always = (CONTROLS as { applies?: unknown; global?: boolean }[]).filter((c) => !c.applies && (!c.global || i === 0)).length;
      expect(results.length - 1).toBeGreaterThanOrEqual(always);
    });
  });
});

describe('the registry', () => {
  it('resolves its own ids and refuses others', () => {
    for (const kind of ['validator', 'property', 'oracle', 'adapter']) for (const id of idsOf(kind)) expect(resolveError(kind, id)).toBeNull();
    expect(resolveError('adapter', 'nope')).toMatch(/unknown adapter id "nope"/);
    expect(resolveError('nothing', 'x')).toMatch(/unknown registry/);
    expect(resolveError('property', 'toString')).not.toBeNull();
  });
  it('every component has a title and a function', () => {
    for (const v of Object.values(VALIDATORS) as { title: string; check: unknown }[]) expect(typeof v.check).toBe('function');
    for (const p of Object.values(PROPERTIES) as { title: string }[]) expect(p.title.length).toBeGreaterThan(8);
    for (const a of Object.values(ADAPTERS) as { frames: unknown }[]) expect(typeof a.frames).toBe('function');
    for (const o of Object.values(ORACLES) as { judge: unknown }[]) expect(typeof o.judge).toBe('function');
  });
});

describe('helpers', () => {
  it('canonical JSON ignores key order', () => expect(canonical({ b: 1, a: [2, { d: 1, c: undefined }] })).toBe('{"a":[2,{"d":1}],"b":1}'));
  it('a mutation must apply exactly once', () => {
    expect(applyMutations('a b a', [{ find: 'b', replace: 'c' }])).toBe('a c a');
    expect(() => applyMutations('a b a', [{ find: 'a', replace: 'x' }])).toThrow(/2 times/);
    expect(() => applyMutations('a', [{ find: 'z', replace: 'x' }])).toThrow(/0 times/);
  });
  it('reads the files a rule claims to be enforced by', () => {
    expect(enforcementClaims('x ENFORCED by `scripts/a.mjs`, and ENFORCED by `b`')).toEqual(['scripts/a.mjs', 'b']);
    expect(ruleErrors(ROOT)).toEqual([]);
    expect(ruleErrors(ROOT, 'no/such/rule.md')[0]).toMatch(/is missing/);
    expect(ruleErrors(ROOT, 'README.md')[0]).toMatch(/names no validator/);
  });
});

describe('the contracts in the build', () => {
  it('emits every compiled contract unchanged beside an index', async () => {
    const { contractFiles, INDEX_SCHEMA } = await import('../scripts/lib/vite-contracts.mjs');
    const files = contractFiles(ROOT) as Record<string, string>;
    expect(files['contracts/binary-search.json']).toBe(readFileSync(resolve(ROOT, 'algorithms/binary-search/contract.json'), 'utf8'));
    const index = JSON.parse(files['contracts/index.json']);
    expect(index.schema).toBe(INDEX_SCHEMA);
    const bs = index.contracts.find((c: { id: string }) => c.id === 'binary-search');
    expect(bs).toMatchObject({ id: 'binary-search', epistemics: 'model-only', file: 'contracts/binary-search.json' });
    expect(index.contracts.map((c: { id: string }) => c.id)).toEqual(contractedIds(ROOT));
    expect(bs.digest).toBe(JSON.parse(files['contracts/binary-search.json']).digest);
    expect(Object.keys(contractFiles('/nonexistent'))).toEqual(['contracts/index.json']);
  });
});
