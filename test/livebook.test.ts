// The livebook core (ADR 0015) on the real lab module: the format round-trips, ids are stable,
// dependencies are inferred and checked, a change stales exactly what is downstream, a cached
// result is labelled, branches are isolated, pins block, imports run nothing until trusted, and the
// Pathfinding Laboratory computes what the native kernel computes (its committed fixture), checked
// by a third algorithm. Run with LIVEBOOK_WRITE=1 to rewrite the shipped documents' locks.
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { BOOKS, book } from '../src/livebook/books';
import { cells, FormatError, parse, serialize, type Doc } from '../src/livebook/format';
import { closure, downstream, fingerprints, graph, identifiers } from '../src/livebook/graph';
import { reportMarkdown, runRunbook } from '../src/livebook/runbook';
import { assertionsOf, lockOf, otherLab, Session, setAt, type Manifest } from '../src/livebook/session';
import { memoryCache } from '../src/livebook/store';
import { shippedBooks } from '../scripts/lib/audit-book.mjs';
import { LAB_DIGEST, manifest, testClient, type SpyClient } from './support/lab';

const M: Manifest = await manifest();
const LAB = book('pathfinding-laboratory')!;
const SUMMARY = JSON.parse(readFileSync('crates/algoglyph-kernels/fixtures/pathfinding/reference.summary.json', 'utf8')).result;

function session(doc: Doc, opts: Partial<ConstructorParameters<typeof Session>[1]> = {}, clients: SpyClient[] = []) {
  return new Session(doc, {
    lab: () => { const c = testClient(); clients.push(c); return c; },
    manifest: structuredClone(M), labDigest: LAB_DIGEST, trusted: true,
    books: (id) => book(id)?.text, ...opts,
  });
}

const edit = (doc: Doc, id: string, source: string): Doc => {
  const d = structuredClone(doc);
  for (const { cell } of cells(d)) if (cell.id === id) cell.source = source;
  return d;
};

describe('the format', () => {
  it('reads every shipped document, and each is written back byte for byte', () => {
    expect(BOOKS.map((b) => b.id).sort()).toEqual(['count-a-sort', 'pathfinding-laboratory', 'pathfinding-verification', 'what-waits-for-what']);
    for (const b of BOOKS) {
      expect(serialize(b.doc), `${b.file} is not canonical; run LIVEBOOK_WRITE=1`).toBe(b.text);
      expect(parse(serialize(b.doc))).toEqual(b.doc);
    }
  });

  it('keeps every cell id and section id through an edit of the prose', () => {
    const ids = cells(LAB.doc).map((x) => x.cell.id);
    expect(ids).toEqual(['map', 'search', 'metrics', 'bfs', 'correct', 'closed', 'closed_search', 'closed_correct', 'blind', 'blind_correct']);
    const d = structuredClone(LAB.doc);
    d.intro = `${d.intro}\n\nOne more paragraph.`;
    const again = parse(serialize(d));
    expect(cells(again).map((x) => x.cell.id)).toEqual(ids);
    expect(again.sections.map((s) => s.id)).toEqual(LAB.doc.sections.map((s) => s.id));
    expect(LAB.doc.sections.filter((s) => s.branch).map((s) => [s.id, s.branch])).toEqual([
      ['what-if-the-opening-closes', 'the-map'], ['without-the-guess-h-0', 'the-map']]);
  });

  it('keeps a fence inside a cell, any source a fence could close, and the lock', () => {
    const d = parse('<!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"t","kind":"livebook"} -->\n\n# T\n\n## S\n\n'
      + '<!-- algoglyph:{"cell":"a","kind":"rhai"} -->\n\n````rhai\nlet s = "```";\ns\n````\n\n'
      + '<!-- algoglyph:lock\n{"capabilities":{"x":{"version":1,"contract_digest":"sha256:00"}}}\n-->\n');
    expect(cells(d)[0].cell.source).toBe('let s = "```";\ns');
    expect(d.lock.capabilities.x.version).toBe(1);
    expect(parse(serialize(d))).toEqual(d);
  });

  it('refuses a malformed document with the line at fault', () => {
    const head = '<!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"t","kind":"livebook"} -->\n\n# T\n\n';
    const bad = (body: string) => { try { parse(head + body); return ''; } catch (e) { return (e as FormatError).message; } };
    expect(bad('<!-- algoglyph:{"cell":"a"} -->\n```rhai\n1\n```\n')).toMatch(/line 5: a cell sits in a section/);
    expect(bad('## S\n<!-- algoglyph:{"cell":"A"} -->\n```rhai\n1\n```\n')).toMatch(/lowercase identifier/);
    expect(bad('## S\n<!-- algoglyph:{"cell":"a","kind":"smart"} -->\n```json\n{}\n```\n')).toMatch(/names no capability/);
    expect(bad('## S\n<!-- algoglyph:{"cell":"a"} -->\n```rhai\n1\n')).toMatch(/never closes/);
    expect(bad('## S\n<!-- algoglyph:{"cell":"a"} -->\nno fence\n')).toMatch(/no fenced source/);
    expect(() => parse('<!-- algoglyph:{"schema":"algoglyph.livebook/v9"} -->\n# T\n')).toThrow(/is not algoglyph.livebook\/v1/);
  });

  it('opens an Elixir Livebook file read-only: its sections, branches and Elixir cells as foreign', () => {
    const text = '# Elixir notebook\n\n```elixir\nMix.install([])\n```\n\n## First\n\nSome prose.\n\n```elixir\n1 + 1\n```\n\n'
      + '<!-- livebook:{"branch_parent_index":0} -->\n\n## Side\n\n```elixir\n2\n```\n\n```text\nplain\n```\n';
    const d = parse(text);
    expect(d.foreign).toBe(true);
    expect(d.sections.map((s) => [s.id, s.branch])).toEqual([['setup', undefined], ['first', undefined], ['side', 'setup']]);
    expect(cells(d).map((x) => [x.cell.kind, x.cell.source])).toEqual([['foreign', 'Mix.install([])'], ['foreign', '1 + 1'], ['foreign', '2']]);
    const s = session(d);
    expect(s.blockedBecause('elixir_2')).toMatch(/runs in Elixir Livebook, not here/);
  });
});

describe('the graph', () => {
  const g = graph(LAB.doc);

  it('infers what each cell reads from its source and its bindings', () => {
    expect(g.diags).toEqual([]);
    const deps = Object.fromEntries(g.order.map((id) => [id, [...g.nodes.get(id)!.deps].sort()]));
    expect(deps).toEqual({
      map: [], search: ['map'], metrics: ['search'], bfs: ['map'], correct: ['bfs', 'map', 'search'],
      closed: ['map'], closed_search: ['closed'], closed_correct: ['closed_search'], blind: ['map'], blind_correct: ['blind'],
    });
    expect(g.nodes.get('closed')!.lane).toBe('what-if-the-opening-closes');
    expect(g.nodes.get('search')!.lane).toBe('');
    expect([...identifiers('let x = "map"; // map\n y.map + #{ map: 1 } + metrics')]).toEqual(['x', 'y', 'metrics']);
  });

  it('refuses a cell that reads a later cell, into a branch, or no cell, naming both', () => {
    const d = structuredClone(LAB.doc);
    const reader = cells(d).find((x) => x.cell.id === 'metrics')!.cell;
    reader.source = 'correct + closed + nothing_here';
    reader.uses = ['nothing_here'];
    const diags = graph(d).diags.map((x) => x.message);
    expect(diags).toContain("reads 'correct', which comes after it");
    expect(diags).toContain("reads 'nothing_here', which is no cell");
    const d2 = structuredClone(LAB.doc);
    const late = cells(d2).find((x) => x.cell.id === 'blind_correct')!.cell;
    late.source = 'closed_search';
    expect(graph(d2).diags.map((x) => x.message)).toContain("reads 'closed_search', which is inside the branch 'What if the opening closes?'");
    const d3 = structuredClone(LAB.doc);
    d3.sections[6].branch = 'what-if-the-opening-closes';
    expect(graph(d3).diags.map((x) => x.message).join()).toMatch(/itself a branch/);
  });

  it('changes the fingerprints of a changed cell and of what reads it, and of nothing else', () => {
    const before = fingerprints(g, () => 'p', 'lab');
    const after = fingerprints(graph(edit(LAB.doc, 'blind', '{"contract_version":1,"heuristic":"manhattan","detail":"summary"}')), () => 'p', 'lab');
    const changed = g.order.filter((id) => before.get(id) !== after.get(id));
    expect(changed).toEqual(['blind', 'blind_correct']);
    expect(downstream(g, 'search')).toEqual(['search', 'metrics', 'correct']);
    expect(closure(g, ['correct'])).toEqual(['map', 'search', 'bfs', 'correct']);
    // a new build of the lab is another environment: every cell's result is for another one
    const elsewhere = fingerprints(g, () => 'p', 'other-lab');
    expect(g.order.every((id) => before.get(id) !== elsewhere.get(id))).toBe(true);
  });
});

describe('Smart Cells derive from capability contracts', () => {
  it('gives every capability its parameters and views from its contract and reference run', () => {
    const compare = M.capabilities.find((c) => c.id === 'algoglyph.pathfinding.compare')!;
    const p = Object.fromEntries(compare.cell.params.map((x) => [x.path, x]));
    expect(p.heuristic).toMatchObject({ type: 'string', options: ['manhattan', 'zero'], default: 'manhattan' });
    expect(p.start.type).toBe('point');
    expect(p['grid.walls'].type).toBe('json');
    expect(compare.cell.views[0]).toEqual({ kind: 'compare', of: ['astar', 'dijkstra'], fields: ['algorithm', 'cost', 'processed', 'pushed', 'stale_skipped', 'status'] });
    expect(compare.cell.origin.kind).toBe('rust');
    const gcd = M.capabilities.find((c) => c.id === 'algoglyph.euclid-gcd')!;
    expect(gcd.cell.params.map((x) => [x.path, x.type, x.min, x.max])).toEqual([['a', 'integer', 1, 1e12], ['b', 'integer', 1, 1e12]]);
    expect(gcd.cell.origin).toMatchObject({ kind: 'rhai', entry: 'euclid-gcd', check: true });
    expect(gcd.cell.origin.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    for (const c of M.capabilities) expect(c.cell.params.length, c.id).toBeGreaterThan(0);
  });

  it('is the manifest the site publishes', () => {
    const published = JSON.parse(readFileSync('public/capabilities.json', 'utf8'));
    expect(published).toEqual(M);
  });
});

describe('a session on the Pathfinding Laboratory', () => {
  it('evaluates every cell on the real kernels, and they agree with the native build and BFS', async () => {
    const s = session(LAB.doc);
    await s.evaluateAll();
    const st = Object.fromEntries(s.g.order.map((id) => [id, s.states.get(id)!.status]));
    expect(Object.values(st).every((x) => x === 'evaluated'), JSON.stringify([...s.states].map(([k, v]) => [k, v.status, v.reason, v.error]))).toBe(true);
    const search = s.states.get('search')!.result!.value as typeof SUMMARY;
    // the browser's answer is the native build's, field for field (the committed fixture)
    for (const k of ['dijkstra', 'astar'] as const) {
      expect(search[k].cost).toBe(SUMMARY[k].cost);
      expect(search[k].processed).toBe(SUMMARY[k].processed);
      expect(search[k].path).toEqual(SUMMARY[k].path);
    }
    expect((s.states.get('bfs')!.result!.value as { cost: number }).cost).toBe(SUMMARY.dijkstra.cost);
    expect(s.states.get('bfs')!.result!.check).toBe(true);
    expect(s.states.get('correct')!.result!.assertions!.every((a) => a.ok)).toBe(true);
    expect(s.states.get('metrics')!.result!.value).toMatchObject({ cells_saved: SUMMARY.dijkstra.processed - SUMMARY.astar.processed });
    const ev = s.evidence();
    expect(ev.summary).toMatchObject({ cells: 10, evaluated: 10, computed: 10, cached: 0, failed: 0, assertions_passed: 9, assertions_failed: 0, checks_passed: 1 });
    const searchEv = ev.cells.find((c) => c.id === 'search')!;
    expect(searchEv).toMatchObject({ capability: 'algoglyph.pathfinding.compare', version: 1, origin: 'computed' });
    expect(searchEv.contract_digest).toBe(M.capabilities.find((c) => c.id === 'algoglyph.pathfinding.compare')!.cell.contract_digest);
    expect(searchEv.input_digest).toMatch(/^sha256:/);
    s.close();
  });

  it('marks exactly the cells downstream of a change stale, and re-evaluates only those', async () => {
    const log: Parameters<SpyClient['ask']>[0][] = [];
    const s = new Session(LAB.doc, { lab: () => testClient(log), manifest: structuredClone(M), labDigest: LAB_DIGEST, trusted: true });
    await s.evaluateAll();
    s.setDoc(edit(LAB.doc, 'blind', '{\n  "contract_version": 1,\n  "heuristic": "manhattan",\n  "detail": "summary"\n}'));
    const stale = s.g.order.filter((id) => s.states.get(id)!.status === 'stale');
    expect(stale).toEqual(['blind', 'blind_correct']);
    expect(s.states.get('blind')!.result).toBeDefined();
    log.length = 0;
    await s.evaluateStale();
    const ran = log.filter((r) => r.op === 'invoke' || r.op === 'eval').map((r) => (r.op === 'invoke' ? r.id : 'eval'));
    expect(ran).toEqual(['algoglyph.pathfinding.compare', 'eval']);
    // with the guess back on, A* processes fewer cells than Dijkstra: the assertion now fails
    expect(s.states.get('blind_correct')!.status).toBe('failed');
    expect(s.states.get('blind_correct')!.error!.message).toMatch(/same_cells_as_dijkstra/);
    expect(s.states.get('correct')!.status).toBe('evaluated');
    // the map changes: everything that reads it, in both branches, goes stale; nothing is lost
    const moved = structuredClone(LAB.doc);
    const map = cells(moved).find((x) => x.cell.id === 'map')!.cell;
    map.source = JSON.stringify(setAt(JSON.parse(map.source), 'goal', [18, 7]));
    s.setDoc(moved);
    expect(s.g.order.filter((id) => s.states.get(id)!.status === 'stale').length).toBe(10);
    await s.evaluateAll();
    expect((s.states.get('search')!.result!.value as { dijkstra: { path: number[][] } }).dijkstra.path.at(-1)).toEqual([18, 7]);
    s.close();
  });

  it('restores results this browser kept, labels them cached, and runs nothing for them', async () => {
    const cache = memoryCache();
    const a = session(LAB.doc, { cache });
    await a.evaluateAll();
    a.close();
    const log: Parameters<SpyClient['ask']>[0][] = [];
    const b = new Session(LAB.doc, { lab: () => testClient(log), manifest: structuredClone(M), labDigest: LAB_DIGEST, trusted: true, cache });
    expect(await b.restore()).toBe(10);
    expect(b.g.order.every((id) => b.states.get(id)!.origin === 'cache')).toBe(true);
    await b.evaluateAll();
    expect(log.filter((r) => r.op === 'invoke' || r.op === 'eval')).toEqual([]);
    expect(b.evidence().summary).toMatchObject({ evaluated: 10, cached: 10, computed: 0 });
    // Re-evaluate one cell: computed again, the rest still from the cache
    await b.evaluate(['metrics'], true);
    expect(b.states.get('metrics')!.origin).toBe('computed');
    expect(b.states.get('search')!.origin).toBe('cache');
    // another build of the lab: nothing kept is current
    const c = new Session(LAB.doc, { lab: () => testClient(), manifest: structuredClone(M), labDigest: 'sha256:another', trusted: true, cache });
    expect(await c.restore()).toBe(0);
    // an untrusted preview restores nothing until it is trusted
    const u = new Session(LAB.doc, { lab: () => testClient(), manifest: structuredClone(M), labDigest: LAB_DIGEST, trusted: false, cache });
    expect(await u.restore()).toBe(0);
    u.trust();
    expect(await u.restore()).toBe(10);
    u.close();
    b.close();
    c.close();
  });

  it('keeps a failed branch to itself, and runs each branch in its own worker', async () => {
    const broken = edit(LAB.doc, 'closed', 'throw "no map today"');
    const clients: SpyClient[] = [];
    const s = session(broken, {}, clients);
    await s.evaluateAll();
    expect(s.states.get('closed')!.status).toBe('failed');
    expect(s.states.get('closed')!.error!.reason).toBe('thrown');
    expect(s.states.get('closed_search')!.status).toBe('blocked');
    expect(s.states.get('closed_correct')!.status).toBe('blocked');
    for (const id of ['map', 'search', 'metrics', 'bfs', 'correct', 'blind', 'blind_correct']) expect(s.states.get(id)!.status, id).toBe('evaluated');
    expect(clients.length).toBe(3);
    s.close();
  });

  it('cancels a running cell, and the next evaluation starts a fresh worker', async () => {
    const d = edit(LAB.doc, 'metrics', 'let n = 0; loop { n += 1; }');
    const s = session(d);
    await s.evaluate(['map', 'search']);
    const run = s.evaluate(['metrics']);
    await new Promise((r) => setTimeout(r, 0));
    s.cancel();
    await run;
    expect(['cancelled', 'failed']).toContain(s.states.get('metrics')!.status);
    s.setDoc(LAB.doc);
    await s.evaluate(['metrics']);
    expect(s.states.get('metrics')!.status).toBe('evaluated');
    s.reset();
    expect(s.states.get('map')!.status).toBe('ready');
    s.close();
  });

  it('blocks a cell whose capability no longer matches its pin until the lock is updated', async () => {
    const d = structuredClone(LAB.doc);
    d.lock.capabilities['algoglyph.pathfinding.compare'] = { version: 1, contract_digest: 'sha256:0000000000000000' };
    const s = session(d);
    await s.evaluate(['search']);
    expect(s.states.get('search')!.status).toBe('blocked');
    expect(s.states.get('search')!.reason).toMatch(/pinned to contract 000000000000, this build has/);
    s.updateLock();
    await s.evaluate(['search']);
    expect(s.states.get('search')!.status).toBe('evaluated');
    s.close();
  });

  it('runs a document written against another lab, and names both builds until the lock is updated', async () => {
    const d = structuredClone(LAB.doc);
    expect(otherLab(d.lock, LAB_DIGEST)).toBeNull();
    d.lock.lab = 'sha256:another';
    const s = session(d);
    expect(otherLab(s.doc.lock, s.labDigest)).toEqual({ locked: 'sha256:another', build: LAB_DIGEST });
    await s.evaluate(['search']);
    expect(s.states.get('search')!.status).toBe('evaluated');
    s.updateLock();
    expect(otherLab(s.doc.lock, s.labDigest)).toBeNull();
    s.close();
  });

  it('runs nothing of an imported document until its reader trusts it', async () => {
    const log: Parameters<SpyClient['ask']>[0][] = [];
    const s = new Session(LAB.doc, { lab: () => testClient(log), manifest: structuredClone(M), labDigest: LAB_DIGEST, trusted: false });
    await s.evaluateAll();
    expect(s.g.order.every((id) => s.states.get(id)!.status === 'blocked')).toBe(true);
    expect(s.states.get('map')!.reason).toMatch(/preview only/);
    expect(log).toEqual([]);
    s.trust();
    await s.evaluate(['correct']);
    expect(s.states.get('correct')!.status).toBe('evaluated');
    s.close();
  });

  it('installs a package cell and gives it a Smart Cell, refused when the package is not sound', async () => {
    const pkg = '<!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"p","kind":"livebook"} -->\n\n# P\n\n## S\n\n'
      + '<!-- algoglyph:{"cell":"square","kind":"package"} -->\n\n```rhai\n//! # Square\n//!\n//! A number squared.\nfn example() { #{ x: 3 } }\nfn run(i) { #{ y: i.x * i.x } }\nfn check(i, o) { o.y == i.x * i.x }\n```\n\n'
      + '<!-- algoglyph:{"cell":"seven","kind":"smart","capability":"user.square","version":1} -->\n\n```json\n{"x": 7}\n```\n';
    const s = session(parse(pkg));
    expect(s.g.nodes.get('seven')!.deps).toEqual(['square']);
    await s.evaluateAll();
    expect(s.states.get('seven')!.result!.value).toEqual({ y: 49 });
    expect(s.states.get('seven')!.result!.check).toBe(true);
    expect(s.card('user.square')!.cell.params.map((p) => p.path)).toEqual(['x']);
    s.close();
    const bad = session(parse(pkg.replace('o.y == i.x * i.x', 'false')));
    await bad.evaluateAll();
    expect(bad.states.get('square')!.error!.reason).toBe('invalid_package');
    expect(bad.states.get('seven')!.status).toBe('blocked');
    bad.close();
  });
});

describe('the tutorial What waits for what', () => {
  const PLAN = book('what-waits-for-what')!.doc;
  const value = (s: Session, id: string) => s.states.get(id)!.result?.value as Record<string, never> | undefined;
  const plan = (change: (p: { tasks: string[]; waits: string[][] }) => void) => {
    const p = JSON.parse(cells(PLAN).find(({ cell }) => cell.id === 'plan')!.cell.source);
    change(p);
    return edit(PLAN, 'plan', JSON.stringify(p));
  };
  const run = async (doc: Doc) => { const s = session(doc); await s.evaluateAll(); return s; };

  it('computes what its text says: six rounds, then a knot of four that two packages agree on', async () => {
    const s = await run(PLAN);
    for (const { cell } of cells(PLAN)) expect(s.states.get(cell.id)!.status, cell.id).toBe('evaluated');
    expect(value(s, 'schedule')).toMatchObject({ helpers_that_make_a_difference: 2 });
    expect((value(s, 'schedule') as unknown as { rounds: { together: string[] }[] }).rounds.map((r) => r.together))
      .toEqual([['write'], ['review', 'test'], ['translate'], ['package'], ['publish'], ['announce']]);
    expect(value(s, 'to_untangle')).toEqual({ can_go_on: ['write', 'review', 'test'], waits_for_itself: [expect.any(Array)] });
    expect([...(value(s, 'to_untangle') as unknown as { waits_for_itself: string[][] }).waits_for_itself[0]].sort())
      .toEqual(['announce', 'package', 'publish', 'translate']);
    for (const id of ['schedule_holds', 'both_agree']) expect(Object.values(value(s, id)!), id).toEqual([true, true, true]);
    s.close();
  });

  it('answers its own exercises: a shorter wait, a free task, an empty first wave', async () => {
    const shorter = await run(plan((p) => { p.waits = p.waits.filter(([a]) => a !== 'translate'); }));
    expect((value(shorter, 'schedule') as unknown as { rounds: unknown[] }).rounds).toHaveLength(5);
    shorter.close();
    const free = await run(plan((p) => { p.tasks.push('rest'); }));
    expect((value(free, 'schedule') as unknown as { rounds: { together: string[] }[] }).rounds.map((r) => r.together.length)).toEqual([2, 2, 1, 1, 1, 1]);
    free.close();
    const stuck = await run(plan((p) => { p.waits.push(['write', 'announce']); }));
    expect(value(stuck, 'waves')).toMatchObject({ acyclic: false, count: 0, removed: 0 });
    expect(value(stuck, 'schedule_holds')).toMatchObject({ everything_is_scheduled: false });
    stuck.close();
  });

  it('stops at a name that is no task, with the name', async () => {
    const s = await run(plan((p) => { p.waits.push(['publish', 'lunch']); }));
    expect(s.states.get('graph')!.status).toBe('failed');
    expect(JSON.stringify(s.states.get('graph'))).toContain('lunch');
    expect(s.states.get('waves')!.status).toBe('blocked');
    s.close();
  });
});

describe('the browser gate', () => {
  it('walks every shipped document but the runbooks, found on disk', () => {
    expect(shippedBooks()).toEqual(BOOKS.filter((b) => b.doc.kind !== 'runbook').map((b) => b.doc.id).sort());
    expect(shippedBooks()).toContain('what-waits-for-what');
  });
});

describe('the verification runbook', () => {
  it('waits for approval, then runs the laboratory whole and reports every step', async () => {
    const s = session(book('pathfinding-verification')!.doc);
    const first = await runRunbook(s);
    expect(first.outcome).toBe('awaiting_approval');
    expect(first.steps.map((x) => x.status)).toEqual(['passed', 'awaiting_approval', 'not_run']);
    s.approve('run-the-experiment');
    const r = await runRunbook(s);
    expect(r.outcome).toBe('passed');
    expect(r.steps.map((x) => x.status)).toEqual(['passed', 'passed', 'passed']);
    const exp = s.states.get('experiment')!.result!;
    expect(exp.value).toMatchObject({ livebook: 'pathfinding-laboratory', cells: 10, evaluated: 10, failed: 0, assertions_passed: 9 });
    expect(exp.evidence!.cells.find((c) => c.id === 'search')!.capability).toBe('algoglyph.pathfinding.compare');
    expect(reportMarkdown(r)).toMatch(/Outcome: \*\*passed\*\*/);
    s.close();
  });

  it('cannot approve itself: an approval is never read from the document', () => {
    const d = structuredClone(book('pathfinding-verification')!.doc);
    expect(serialize(d)).not.toMatch(/approved/);
    const s = session(d);
    expect(s.blockedBecause('experiment')).toMatch(/waits for approval/);
    s.close();
  });
});

describe('assertions and locks', () => {
  it('reads an assert cell as booleans only', () => {
    expect(assertionsOf(true)).toEqual([{ name: 'holds', ok: true }]);
    expect(assertionsOf({ a: true, b: false })).toEqual([{ name: 'a', ok: true }, { name: 'b', ok: false }]);
    expect(assertionsOf({ a: 1 })).toMatch(/not a boolean/);
    expect(assertionsOf([])).toMatch(/boolean or a map/);
  });

  it('pins every shipped document to the contracts this build has', () => {
    for (const b of BOOKS) {
      const want = lockOf(b.doc, M);
      if (process.env.LIVEBOOK_WRITE) {
        writeFileSync(`livebooks/${b.file}`, serialize({ ...b.doc, lock: want }));
        continue;
      }
      expect(b.doc.lock, `${b.file}: its lock is stale; run \`just livebooks\``).toEqual(want);
    }
  });
});

// The independent review of #27: each finding is a test that failed before its fix.
describe('review findings', () => {
  const head = '<!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"r","kind":"livebook"} -->\n\n# R\n\n## S\n\n';
  const gcd = (src: string, bind = '') => parse(`${head}<!-- algoglyph:{"cell":"n","kind":"input"} -->\n\n\`\`\`json\n{"a": 12}\n\`\`\`\n\n`
    + `<!-- algoglyph:{"cell":"g","kind":"smart","capability":"algoglyph.euclid-gcd","version":1${bind}} -->\n\n\`\`\`json\n${src}\n\`\`\`\n`);

  it('never writes through a prototype, whatever an imported binding names', async () => {
    expect(() => setAt({}, '__proto__.polluted', 1)).toThrow(/not a path/);
    expect(() => setAt({}, 'constructor.prototype.polluted', 1)).toThrow(/not a path/);
    const d = gcd('{"b": 8}', ',"bind":{"__proto__.result":"n.a"}');
    const s = session(d);
    expect(s.g.diags.map((x) => x.message).join()).toMatch(/identifier paths only/);
    await s.evaluateAll();
    expect(({} as Record<string, unknown>).result).toBeUndefined();
    expect(s.states.get('g')!.status).toBe('blocked');
    // a binding to a field the capability does not take is refused before it runs
    const t = session(gcd('{"b": 8}', ',"bind":{"zz":"n.a"}'));
    expect(t.blockedBecause('g')).toMatch(/binds zz, which is no parameter/);
    s.close();
    t.close();
  });

  it('forgets a failure once the cell is changed: a failure of an earlier definition is not current', async () => {
    const s = session(gcd('{"a": 0, "b": 8}'));
    await s.evaluate(['g']);
    expect(s.states.get('g')!.status).toBe('failed');
    expect(s.evidence().summary.failed).toBe(1);
    s.setDoc(gcd('{"a": 12, "b": 8}'));
    expect(s.states.get('g')!.status).toBe('ready');
    expect(s.evidence().summary.failed).toBe(0);
    await s.evaluate(['g']);
    expect(s.states.get('g')!.result!.value).toMatchObject({ gcd: 4 });
    // undoing an edit makes the kept result current again
    s.setDoc(gcd('{"a": 12, "b": 9}'));
    expect(s.states.get('g')!.status).toBe('stale');
    s.setDoc(gcd('{"a": 12, "b": 8}'));
    expect(s.states.get('g')!.status).toBe('evaluated');
    s.close();
  });

  it('fingerprints a notebook cell with the text of the livebook it runs', () => {
    const rb = book('pathfinding-verification')!.doc;
    const a = session(rb);
    const b = session(rb, { books: (id) => `${book(id)?.text}\n` });
    expect(a.fps.get('experiment')).not.toBe(b.fps.get('experiment'));
    expect(a.fps.get('available')).toBe(b.fps.get('available'));
    a.close();
    b.close();
  });

  const pkg = (call: string) => parse(`${head}<!-- algoglyph:{"cell":"square","kind":"package"} -->\n\n\`\`\`rhai\n//! # Square\n//!\n//! A number squared.\nfn example() { #{ x: 3 } }\nfn run(i) { #{ y: i.x * i.x } }\nfn check(i, o) { if i.x > 50 { throw "too big to check" } o.y == i.x * i.x }\n\`\`\`\n\n`
    + `<!-- algoglyph:{"cell":"use","kind":"rhai"} -->\n\n\`\`\`rhai\n${call}\n\`\`\`\n\n<!-- algoglyph:{"cell":"other","kind":"input"} -->\n\n\`\`\`json\n1\n\`\`\`\n\n`
    + '<!-- algoglyph:{"cell":"big","kind":"smart","capability":"user.square","version":1} -->\n\n```json\n{"x": 7}\n```\n');

  it('makes a package a Rhai cell calls a dependency, and installs it into a fresh worker first', async () => {
    const s = session(pkg('user_square(#{ x: 5 }).y'));
    expect(s.g.nodes.get('use')!.deps).toEqual(['square']);
    await s.evaluate(['use']);
    expect(s.states.get('use')!.result!.value).toBe(25);
    // a new worker for the lane has nothing installed: the cell installs what it calls
    s.cancel();
    await s.evaluate(['use'], true);
    expect(s.states.get('use')!.status).toBe('evaluated');
    s.close();
  });

  it('keeps an installed package\'s Smart Cell current across an unrelated edit', async () => {
    const d = pkg('1');
    const s = session(d);
    await s.evaluate(['big']);
    expect(s.states.get('big')!.status).toBe('evaluated');
    const e = structuredClone(d);
    for (const { cell } of cells(e)) if (cell.id === 'other') cell.source = '2';
    s.setDoc(e);
    expect(s.states.get('big')!.status).toBe('evaluated');
    s.close();
  });

  it('reports a check that could not run as a failure, never as no check', async () => {
    const d = structuredClone(pkg('1'));
    for (const { cell } of cells(d)) if (cell.id === 'big') cell.source = '{"x": 70}';
    const s = session(d);
    await s.evaluate(['big']);
    expect(s.states.get('big')!.status).toBe('failed');
    expect(s.states.get('big')!.error).toMatchObject({ reason: 'check_error' });
    s.close();
  });

  /** A client whose lab starts when the test says so, and what it was asked. */
  const starting = () => {
    const c = testClient();
    let settle!: (env: Awaited<ReturnType<typeof c.ready>>) => void;
    c.ready = () => new Promise((r) => { settle = r; });
    return { client: c, up: () => settle({ ok: true, result: null }), down: (reason: string, code = 'unavailable') => settle({ ok: false, error: { code, reason, field: null, message: reason } }) };
  };
  const ONE = parse('<!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"t","kind":"livebook"} -->\n\n# T\n\n## S\n\n'
    + '<!-- algoglyph:{"cell":"a","kind":"rhai"} -->\n\n```rhai\n40 + 2\n```\n');

  it('asks nothing of a lab that is still starting, and counts no start in a cell\'s time', async () => {
    const lab = starting();
    const s = session(ONE, { lab: () => lab.client });
    // the clock is the test's own: it moves only while the lab starts
    let clock = 0;
    const read = vi.spyOn(performance, 'now').mockImplementation(() => clock);
    const run = s.evaluate(['a']);
    await new Promise((r) => setTimeout(r));
    clock = 5000;
    expect(s.states.get('a')!.status).toBe('running');
    expect(lab.client.log).toEqual([]);
    lab.up();
    await run;
    const st = s.states.get('a')!;
    expect(st).toMatchObject({ status: 'evaluated', result: { value: 42 } });
    expect(st.result!.ran.ms).toBe(0);
    read.mockRestore();
    s.close();
  });

  it('fails a cell with the reason its lab did not start, and evaluates it once a lab does', async () => {
    const lab = starting();
    const s = session(ONE, { lab: () => lab.client });
    const first = s.evaluate(['a']);
    await new Promise((r) => setTimeout(r));
    lab.down('lab_failed');
    await first;
    expect(s.states.get('a')).toMatchObject({ status: 'failed', error: { reason: 'lab_failed' } });
    expect(lab.client.log).toEqual([]);
    const again = s.evaluate(['a']);
    await new Promise((r) => setTimeout(r));
    lab.up();
    await again;
    expect(s.states.get('a')!.status).toBe('evaluated');
    s.close();
  });

  it('cancels a cell that waits for its lab to start', async () => {
    const lab = starting();
    const s = session(ONE, { lab: () => lab.client });
    const run = s.evaluate(['a']);
    await new Promise((r) => setTimeout(r));
    s.cancel();
    lab.down('cancelled', 'cancelled');
    await run;
    expect(s.states.get('a')!.status).toBe('cancelled');
    s.close();
  });

  it('cancels a cell that is really running, and ends a notebook cell\'s own session with it', async () => {
    const closed: number[] = [];
    let n = 0;
    // a lab that answers nothing until it is cancelled, as a worker on a long run
    const hanging = (): import('../src/livebook/client').LabClient => {
      const me = n++;
      const waiting: ((e: never) => void)[] = [];
      return {
        asked: 0,
        ready: async () => ({ ok: true, result: null }),
        ask: () => new Promise((r) => waiting.push(r as (e: never) => void)),
        cancel: () => { closed.push(me); for (const w of waiting.splice(0)) w({ ok: false, error: { code: 'cancelled', reason: 'cancelled', field: null, message: 'cancelled' } } as never); },
        close: () => { closed.push(me); },
      };
    };
    const s = new Session(book('pathfinding-verification')!.doc, { lab: hanging, manifest: structuredClone(M), labDigest: LAB_DIGEST, trusted: true, books: (id) => book(id)?.text });
    s.approve('run-the-experiment');
    const run = s.evaluate(['experiment']);
    await new Promise((r) => setTimeout(r, 20));
    expect(s.states.get('experiment')!.status).toBe('running');
    s.cancel();
    await run;
    expect(s.states.get('experiment')!.status).toBe('cancelled');
    // the main lane and the notebook's own session's lane both ended
    expect(new Set(closed).size).toBeGreaterThanOrEqual(2);
    s.close();
  });

  it('names a second cell with the same id instead of dropping it silently', () => {
    const d = parse(`${head}<!-- algoglyph:{"cell":"a","kind":"input"} -->\n\n\`\`\`json\n1\n\`\`\`\n\n<!-- algoglyph:{"cell":"a","kind":"input"} -->\n\n\`\`\`json\n2\n\`\`\`\n`);
    expect(graph(d).diags.map((x) => x.message)).toContain("a second cell is named 'a'; only the first one runs");
  });
});
