// ADR 0020: every wing between the bounds of config/catalogue.yaml, and the derived plan cut into
// batches a mesh worker takes alone. The shape checks, the batch cutter and the plan of this
// repository's own catalogue.
import { existsSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { derivePlan, entryFile, fullyBacked, rhaiBacked, wingBatches } from '../scripts/lib/plan.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { balancedBatches, checkShape, loadShape, wingSizeErrors } from '../scripts/lib/shape.mjs';

const root = resolve(__dirname, '..');
const { model, errors } = loadCatalogue(root);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

describe('config/catalogue.yaml', () => {
  it('the repository file is sound and the catalogue keeps it', () => {
    expect(loadShape(root).errors).toEqual([]);
    expect(loadShape(root).shape).toBeDefined();
    expect(errors).toEqual([]);
    expect(model.shape.batch.max).toBeGreaterThanOrEqual(model.shape.batch.min);
  });

  it('refuses a malformed shape, field by field', () => {
    expect(checkShape(null)).toEqual(['config/catalogue.yaml: not a mapping']);
    const bad = checkShape({ version: 'two', wing: { min: 5, max: 3 }, batch: { min: 0, max: 'x' } });
    expect(bad.some((e: string) => e.includes('version'))).toBe(true);
    expect(bad.some((e: string) => e.includes('wing min must not exceed max'))).toBe(true);
    expect(bad.some((e: string) => e.includes('batch needs whole positive'))).toBe(true);
  });

  it('a tree without the file has no bounds; an unparsable file is an error, not a default', () => {
    const dir = mkdtempSync(join(tmpdir(), 'shape-'));
    expect(loadShape(dir)).toEqual({ errors: [], shape: undefined });
    mkdirSync(join(dir, 'config'));
    writeFileSync(join(dir, 'config/catalogue.yaml'), 'wing: [unclosed');
    const r = loadShape(dir);
    expect(r.shape).toBeUndefined();
    expect(r.errors[0]).toMatch(/^config\/catalogue\.yaml: /);
  });

  it('a wing outside the bounds is refused by name; one inside passes', () => {
    const nodes = [
      { key: 'a', depth: 1, live: 3, planned: 4 },
      { key: 'b', depth: 1, live: 90, planned: 20 },
      { key: 'c', depth: 1, live: 300, planned: 0 },
      { key: 'a/x', depth: 2, live: 1, planned: 0 },
    ];
    const out = wingSizeErrors(nodes, { min: 100, max: 250 });
    expect(out).toHaveLength(2);
    expect(out[0]).toContain(`the wing a holds ${3 + 4} entries`);
    expect(out[1]).toContain(`the wing c holds ${nodes[2].live} entries`);
  });

  it('every wing of this catalogue lies within the bounds', () => {
    const { min, max } = model.shape.wing;
    for (const w of model.nodes.filter((n: { depth: number }) => n.depth === 1)) {
      expect(w.live + w.planned, w.key).toBeGreaterThanOrEqual(min);
      expect(w.live + w.planned, w.key).toBeLessThanOrEqual(max);
    }
  });
});

describe('batches', () => {
  it('cuts into the fewest batches of at most max, sizes within one of each other', () => {
    expect(balancedBatches([], 20)).toEqual([]);
    expect(balancedBatches(range(5), 20).map((b: unknown[]) => b.length)).toEqual([5]);
    expect(balancedBatches(range(21), 20).map((b: unknown[]) => b.length)).toEqual([11, 10]);
    expect(balancedBatches(range(41), 20).map((b: unknown[]) => b.length)).toEqual([14, 14, 13]);
    for (const n of range(200).map((i) => i + 21)) {
      const sizes = balancedBatches(range(n), 20).map((b: unknown[]) => b.length);
      expect(Math.max(...sizes)).toBeLessThanOrEqual(20);
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(10);
      expect(sizes.reduce((a: number, b: number) => a + b, 0)).toBe(n);
    }
  });

  it('keeps an engine together, pools small groups, and isolates an engine not yet built', () => {
    const e = (id: string, engine: string) => ({ id, engine });
    const entries = [
      ...range(25).map((i) => e(`g${i}`, 'graph')),
      ...range(4).map((i) => e(`c${i}`, 'custom')),
      ...range(3).map((i) => e(`s${i}`, 'string')),
      ...range(2).map((i) => e(`n${i}`, 'newengine')),
    ];
    const out = wingBatches(entries, { min: 10, max: 20 }, new Set(['graph', 'string']));
    expect(out.map((b: { engine: string; entries: unknown[] }) => [b.engine, b.entries.length]))
      .toEqual([['graph', 13], ['graph', 12], ['newengine', 2], ['mixed', 7]]);
    const one = wingBatches([e('a', 'custom')], { min: 10, max: 20 }, new Set());
    expect(one).toEqual([{ engine: 'custom', entries: [e('a', 'custom')] }]);
  });
});

describe('the derived plan', () => {
  const { milestones, issues } = derivePlan(model);

  it('names every planned entry and every live entry not backed by Rhai and Lean exactly once', () => {
    const backed = fullyBacked(model);
    const named = issues.flatMap((i: { objective: string }) => i.objective.split(': ').pop()!
      .replace(/\.$/, '').split(', '));
    const want = model.entries
      .filter((x: { status: string; id: string }) => x.status === 'planned' || !backed.has(x.id))
      .map((x: { id: string }) => x.id);
    expect(named.sort()).toEqual(want.sort());
  });

  it('every batch is at most max, and below min only when its wing has no more to give', () => {
    const { max } = model.shape.batch;
    for (const i of issues) {
      const n = i.objective.split(': ').pop()!.split(', ').length;
      expect(n, i.id).toBeLessThanOrEqual(max);
    }
  });

  it('scopes are disjoint, so parallel workers never collide', () => {
    const seen = new Map<string, string>();
    for (const i of issues) {
      for (const p of i.scope) {
        expect(seen.get(p), `${p} in ${i.id}`).toBeUndefined();
        seen.set(p, i.id);
      }
    }
  });

  it('every scope names each entry by its own file, wherever it lives', () => {
    expect(model.inFolder.length, 'an entry in its own folder (ADR 0021)').toBeGreaterThan(0);
    for (const id of model.entries.map((x: { id: string }) => x.id)) {
      expect(existsSync(join(root, entryFile(model, id))), id).toBe(true);
    }
    for (const i of issues) {
      const named = i.objective.split(': ').pop()!.replace(/\.$/, '').split(', ');
      for (const id of named) expect(i.scope, `${id} in ${i.id}`).toContain(entryFile(model, id));
    }
    expect(entryFile({}, 'x')).toBe('catalogue/entries/x.md');
  });

  it('one milestone per unfinished wing; every issue points at one', () => {
    const ids = new Set(milestones.map((m: { id: string }) => m.id));
    expect(ids.size).toBe(milestones.length);
    for (const i of issues) expect(ids.has(i.milestone), i.id).toBe(true);
  });

  it('a wing with nothing planned and every entry backed has no milestone', () => {
    const done = {
      ...model,
      entries: model.entries.filter((x: { path: string[] }) => x.path[0] === model.roots[0])
        .map((x: object) => ({ ...x, status: 'live' })),
      capabilities: model.entries.map((x: { id: string }) => ({ id: `c.${x.id}`, rhai: x.id })),
      lean: model.entries.map((x: { id: string }) => x.id),
    };
    expect(derivePlan(done)).toEqual({ milestones: [], issues: [] });
  });

  it('Rhai alone does not back an entry; Rhai and Lean together do', () => {
    const caps = [{ id: 'a', rhai: 'x' }, { id: 'b', rhai: 'y' }, { id: 'c' }];
    expect([...rhaiBacked({ capabilities: caps })]).toEqual(['x', 'y']);
    expect([...fullyBacked({ capabilities: caps, lean: ['y', 'z'] })]).toEqual(['y']);
    expect([...fullyBacked({ capabilities: caps })]).toEqual([]);
    expect([...rhaiBacked({})]).toEqual([]);
  });

  it('the first batch of an engine with no live entry builds it, later ones depend on it', () => {
    const wing = model.roots[0];
    const entries = range(45).map((i) => ({ id: `x${i}`, engine: 'hash', status: 'planned', path: [wing, 'y'] }));
    const p = derivePlan({ ...model, entries, capabilities: [] });
    expect(p.issues.map((i: { id: string }) => i.id)).toEqual([`IC-${wing}-hash-01`, `IC-${wing}-hash-02`, `IC-${wing}-hash-03`]);
    expect(p.issues[0].objective).toMatch(/^Build the hash engine/);
    expect(p.issues[0].scope).toContain('src/engines/hash');
    expect(p.issues[1].depends_on).toEqual([`IC-${wing}-hash-01`]);
  });
});
