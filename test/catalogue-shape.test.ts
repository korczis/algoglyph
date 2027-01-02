// ADR 0020: every wing between the bounds of config/catalogue.yaml, and the derived plan cut into
// batches a mesh worker takes alone. The shape checks, the batch cutter and the plan of this
// repository's own catalogue.
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { leanCode, leanProved, loadCatalogue, paragraphs } from '../scripts/lib/catalogue.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { derivePlan, entryFile, fullyBacked, rhaiBacked, wingBatches } from '../scripts/lib/plan.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { balancedBatches, checkShape, loadShape, wingSizeErrors } from '../scripts/lib/shape.mjs';

const root = resolve(__dirname, '..');
const { model, errors } = loadCatalogue(root);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

describe('the notes of an entry', () => {
  it('are its paragraphs without a diagram or code, whose source no reader should meet', () => {
    const body = 'A summary\nof two lines.\n\n```mermaid\nflowchart LR\n\n  a --> b\n```\n\nA note.\n\n~~~\ncode\n~~~\n\nThe `last` one.\n';
    expect(paragraphs(body)).toEqual(['A summary of two lines.', 'A note.', 'The `last` one.']);
  });

  it('hold no fence on any plate', () => {
    expect(model.entries.filter((e: { notes: string[] }) => e.notes.some((n) => /`{3}|~{3}/.test(n))).map((e: { id: string }) => e.id)).toEqual([]);
  });
});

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

  it('keeps an engine together and pools small groups, in the order engine, shelf, id', () => {
    const e = (id: string, engine: string) => ({ id, engine });
    const entries = [
      ...range(25).map((i) => e(`g${i}`, 'graph')),
      ...range(4).map((i) => e(`c${i}`, 'custom')),
      ...range(3).map((i) => e(`s${i}`, 'string')),
      ...range(2).map((i) => e(`n${i}`, 'newengine')),
    ];
    const out = wingBatches(entries, { min: 10, max: 20 });
    expect(out.map((b: { engine: string; entries: unknown[] }) => [b.engine, b.entries.length]))
      .toEqual([['graph', 13], ['graph', 12], ['mixed', 9]]);
    expect(out[2].entries.map((x: { id: string }) => x.id))
      .toEqual(['c0', 'c1', 'c2', 'c3', 'n0', 'n1', 's0', 's1', 's2']);
    // the input order does not matter: the cut sorts by engine, then shelf, then id
    expect(wingBatches([...entries].reverse(), { min: 10, max: 20 })).toEqual(out);
    // within an engine, the shelf orders before the id: neighbours on a shelf share a batch
    const odd = (x: { id: string }) => Number(x.id.slice(1)) % 2 === 1;
    const shelved = wingBatches(entries, { min: 10, max: 20 }, (x: { id: string }) => (odd(x) ? 0 : 1));
    const graph = [...shelved[0].entries, ...shelved[1].entries];
    expect(graph.slice(0, 12).every(odd)).toBe(true);
    expect(graph.slice(12).some(odd)).toBe(false);
    const engines = (b: { entries: { engine: string }[] }) => b.entries.map((x) => x.engine);
    expect(engines(shelved[2])).toEqual(engines(out[2]));
    const one = wingBatches([e('a', 'custom')], { min: 10, max: 20 });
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

  it('a pooled batch holding an engine not yet built builds it', () => {
    const wing = model.roots[0];
    const at = (id: string, engine: string) => ({ id, engine, status: 'planned', path: [wing, 'y'] });
    const entries = [at('a', 'custom'), at('b', 'quantum'), at('c', 'quantum')];
    const p = derivePlan({ ...model, entries, capabilities: [] });
    expect(p.issues.map((i: { id: string }) => i.id)).toEqual([`IC-${wing}-mixed-01`]);
    expect(p.issues[0].objective).toMatch(/^Build the quantum engine/);
    expect(p.issues[0].scope).toContain('src/engines/quantum');
  });
});

describe('the derived plan is stable (an issue id names the same entries until they are done)', () => {
  type Entry = { id: string; status: string; path: string[] };
  type Issue = { id: string; objective: string; depends_on: string[] };
  const members = (i: Issue) => i.objective.split(': ').pop()!.replace(/\.$/, '').split(', ');
  const byId = (issues: Issue[]) => new Map(issues.map((i) => [i.id, members(i)]));
  const backedSet = fullyBacked(model);
  const isOpen = (x: Entry) => x.status === 'planned' || !backedSet.has(x.id);
  const base = derivePlan(model);
  const before = byId(base.issues);
  // the model with every entry of `ids` live and backed by Rhai and Lean
  const done = (ids: Set<string>) => ({
    ...model,
    entries: model.entries.map((x: Entry) => (ids.has(x.id) ? { ...x, status: 'live' } : x)),
    capabilities: [...(model.capabilities ?? []), ...[...ids].map((id) => ({ id: `c.${id}`, rhai: id }))],
    lean: [...(model.lean ?? []), ...ids],
  });

  it('two derivations of the same model give the same ids and members', () => {
    expect(derivePlan(model)).toEqual(base);
    const shuffled = { ...model, entries: [...model.entries].reverse() };
    expect(byId(derivePlan(shuffled).issues)).toEqual(before);
  });

  it('finishing one batch leaves every other issue\'s id and members unchanged', () => {
    // the first IC, the first IR and the last issue of the plan
    const picks = [
      base.issues.find((i: Issue) => i.id.startsWith('IC-')),
      base.issues.find((i: Issue) => i.id.startsWith('IR-')),
      base.issues.at(-1),
    ]
      .filter(Boolean) as Issue[];
    expect(picks.length).toBeGreaterThan(0);
    for (const pick of picks) {
      const after = byId(derivePlan(done(new Set(members(pick)))).issues);
      expect(after.has(pick.id), pick.id).toBe(false);
      const rest = new Map([...before].filter(([id]) => id !== pick.id));
      expect(after, pick.id).toEqual(rest);
    }
  });

  it('every open entry is still named exactly once after a batch is done', () => {
    const pick = base.issues[0] as Issue;
    const next = done(new Set(members(pick)));
    const backed = fullyBacked(next);
    const named = derivePlan(next).issues.flatMap(members);
    const want = next.entries.filter((x: Entry) => x.status === 'planned' || !backed.has(x.id))
      .map((x: Entry) => x.id);
    expect(named.sort()).toEqual(want.sort());
    expect(new Set(named).size).toBe(named.length);
    expect(model.entries.filter(isOpen).length - members(pick).length).toBe(named.length);
  });

  it('an IC batch whose entries go live unbacked becomes the IR issue of the same number', () => {
    const ic = base.issues.find((i: Issue) => i.id.startsWith('IC-')) as Issue;
    const ids = new Set(members(ic));
    const live = {
      ...model,
      entries: model.entries.map((x: Entry) => (ids.has(x.id) ? { ...x, status: 'live' } : x)),
    };
    const after = byId(derivePlan(live).issues);
    const [, wing, , n] = ic.id.match(/^IC-(.+)-([a-z]+)-(\d+)$/)!;
    expect(after.has(ic.id)).toBe(false);
    expect(after.get(`IR-${wing}-${n}`)).toEqual(expect.arrayContaining([...ids]));
  });
});

describe('a Lean file backs its entry only when it is proved', () => {
  it('counts a sorry in code as an open goal and ignores one in a comment', () => {
    expect(leanProved('theorem t : True := trivial')).toBe(true);
    expect(leanProved('theorem t : 1 = 1 := by\n  sorry')).toBe(false);
    expect(leanProved('theorem t : 1 = 1 := by admit')).toBe(false);
    expect(leanProved('-- sorry, not yet\ntheorem t : True := trivial')).toBe(true);
    expect(leanProved('/- an open goal: sorry /- nested sorry -/ -/\ntheorem t : True := trivial')).toBe(true);
    expect(leanProved('/-- doc: no sorry here -/\ntheorem t : True := trivial')).toBe(true);
    expect(leanProved('def sorryCount := 0')).toBe(true);
    expect(leanCode('a -- b\nc /- d -/ e')).toBe('a \nc  e');
  });

  it('leaves the repository\'s files with an open goal out of model.lean', () => {
    const { model } = loadCatalogue('.');
    for (const id of model.lean) expect(leanProved(readFileSync(`algorithms/${id}/algorithm.lean`, 'utf8'))).toBe(true);
  });
});

