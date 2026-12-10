// Registry discovery and the view dispatch (ADR 0032): per-algorithm modules are merged, a clash is
// loud, and the contract panel's picture is chosen by the trace adapter id.
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mergeRegistries, ADAPTERS } from '../src/contract/registry.mjs';
import { MODULES } from '../src/contract/modules.generated.mjs';
import { genericView, VIEWS, viewFor } from '../src/contract/views';
// @ts-expect-error -- plain ESM shared with the node tooling
import { modulesSource, registryModules } from '../scripts/lib/contract.mjs';

const ROOT = resolve(__dirname, '..');

describe('registry discovery', () => {
  it('imports every src/contract/<id>.mjs and nothing else', () => {
    expect(Object.keys(MODULES)).toEqual(registryModules(ROOT));
    expect(modulesSource(ROOT)).toContain("'binary-search.mjs'");
  });
  it('refuses one id defined by two modules', () => {
    const a = { VALIDATORS: { x: {} } };
    expect(() => mergeRegistries({ 'a.mjs': a, 'b.mjs': a })).toThrow(/validator id "x" is defined by b\.mjs/);
  });
  it('merges disjoint modules', () => {
    const m = mergeRegistries({ 'a.mjs': { ORACLES: { o1: {} } }, 'b.mjs': { ORACLES: { o2: {} }, ADAPTERS: { ad: {} } } });
    expect(Object.keys(m.oracle)).toEqual(['o1', 'o2']);
    expect(Object.keys(m.adapter)).toEqual(['ad']);
  });
});

describe('views by adapter', () => {
  it('every adapter with a view file is found, keyed by its id', () => {
    const files = readdirSync(resolve(ROOT, 'src/contract/views')).filter((f) => f.endsWith('.ts'));
    expect(Object.keys(VIEWS).length).toBe(files.length);
    expect(Object.keys(VIEWS)).toContain('probe-interval');
    for (const id of Object.keys(VIEWS)) expect(Object.keys(ADAPTERS)).toContain(id);
  });
  it('an adapter without a view gets the generic trace table, never a wrong picture', () => {
    expect(viewFor('no-such-adapter')).toBe(genericView);
    const html = genericView.svg({}, [{ a: 1, b: '<x>' }], 1);
    expect(html).toContain('data-contract-generic-trace');
    expect(html).not.toContain('<x>');
    expect(genericView.svg({}, [], 0)).toContain('No steps yet');
  });
});
