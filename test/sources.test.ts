// Source inventories and the Sources view (ADR 0028): the inventory is read and refused when a
// row names no entry, the citations an entry shows are derived from the rows, the view's counts
// and links are derived from the catalogue, and every link the view shows resolves.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { citationRef, loadInventories } from '../scripts/lib/source-inventory.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { API_FILE, RUNTIME_FILE, SOURCES_SCHEMA, sourcesApi, sourcesJson } from '../scripts/lib/sources-api.mjs';
import { CATALOGUE, entry, lab } from '../src/core/catalogue';
import { parseRoute } from '../src/core/route';
import { citationChapter, citationHref, sourceView, sourceViews, sourcesHref, toolName, viewHrefs } from '../src/core/sources';
import { filterQuery, parseFilter } from '../src/sources/page';

const sources = new Map([['book', { id: 'book' }]]);
const fixture = (yaml: string, file = 'book.yaml') => {
  const root = mkdtempSync(join(tmpdir(), 'inventory-'));
  mkdirSync(join(root, 'catalogue/sources'), { recursive: true });
  writeFileSync(join(root, 'catalogue/sources', file), yaml);
  return root;
};
const run = (yaml: string, file?: string) => {
  const entries = [{ id: 'alpha', sources: [] as { id: string; ref?: string }[] }, { id: 'beta', sources: [] }];
  const errors: string[] = [];
  const out = loadInventories(fixture(yaml, file), entries, sources, errors);
  return { entries, errors, out };
};
const DOC = (rows: string, head = 'source: book') => `version: 1\n${head}\nchapters:\n  - n: 2\n    title: Two\n    algorithms:\n${rows}`;

describe('loadInventories', () => {
  it('derives each entry\'s citation from its rows, once, however often it is read', () => {
    const { entries, errors, out } = run(DOC("      - { section: '2.1', name: First thing, entry: alpha }\n      - { section: '2.3', name: Third thing, entry: alpha }\n"));
    expect(errors).toEqual([]);
    expect(entries[0].sources).toEqual([
      { id: 'book', ref: 'Ch. 2, §2.1 First thing', purpose: 'algorithm-reference' },
      { id: 'book', ref: 'Ch. 2, §2.3 Third thing', purpose: 'algorithm-reference' },
    ]);
    expect(entries[1].sources).toEqual([]);
    expect(out).toEqual([{ source: 'book', chapters: [{ n: 2, title: 'Two', algorithms: [
      { section: '2.1', name: 'First thing', entry: 'alpha' }, { section: '2.3', name: 'Third thing', entry: 'alpha' }] }] }]);
    expect(citationRef(2, { section: '2.1', name: 'First thing' })).toBe(entries[0].sources[0].ref);
  });

  it('refuses a row mapped to an entry that does not exist', () => {
    const { errors } = run(DOC("      - { section: '2.1', name: First thing, entry: ghost }\n"));
    expect(errors).toEqual(['catalogue/sources/book.yaml: chapter 2 §2.1: maps to ghost, which is not an entry of the catalogue']);
  });

  it('refuses a section outside its chapter, a nameless row, a repeated row and a repeated chapter', () => {
    const { errors } = run(`version: 1\nsource: book\nchapters:\n  - n: 2\n    title: Two\n    algorithms:\n      - { section: '3.1', name: Elsewhere, entry: alpha }\n      - { section: '2.2', name: '', entry: alpha }\n      - { section: '2.4', name: Same, entry: alpha }\n      - { section: '2.4', name: Same, entry: alpha }\n  - n: 2\n    title: Again\n    algorithms: []\n`);
    expect(errors).toEqual([
      'catalogue/sources/book.yaml: chapter 2 §3.1: section must be a dotted number inside chapter 2',
      'catalogue/sources/book.yaml: chapter 2 §2.2: name is missing',
      'catalogue/sources/book.yaml: chapter 2 §2.4: alpha is mapped twice at the same place',
      'catalogue/sources/book.yaml: duplicate chapter 2',
    ]);
  });

  it('refuses an inventory of an undeclared work, one whose file and source disagree, and bad YAML', () => {
    expect(run(DOC('', 'source: nope'), 'nope.yaml').errors).toContain('catalogue/sources/nope.yaml: nope is not declared in sources.yaml');
    expect(run(DOC('', 'source: other')).errors).toContain('catalogue/sources/book.yaml: source is other, the file name says book');
    expect(run('a: [').errors[0]).toMatch(/^catalogue\/sources\/book\.yaml: /);
    expect(run(DOC('', 'source: book').replace('n: 2', 'n: zero')).errors).toContain('catalogue/sources/book.yaml: chapter n zero must be a positive integer');
  });

  it('reads nothing without a catalogue/sources folder', () => {
    const errors: string[] = [];
    expect(loadInventories(mkdtempSync(join(tmpdir(), 'inventory-')), [], sources, errors)).toEqual([]);
    expect(errors).toEqual([]);
  });
});

describe('the Murphy inventory of the catalogue', () => {
  const inv = (CATALOGUE.inventories ?? []).find((i) => i.source === 'murphy-mlapp');
  it('covers chapters 1 to 28, each with algorithms', () => {
    expect(inv?.chapters.map((c) => c.n)).toEqual(Array.from({ length: 28 }, (_, i) => i + 1));
    for (const c of inv?.chapters ?? []) expect(c.algorithms.length, `chapter ${c.n}`).toBeGreaterThan(0);
  });
  it('maps every row to an entry that cites the work at that section', () => {
    for (const c of inv?.chapters ?? []) {
      for (const r of c.algorithms) {
        const e = entry(r.entry);
        expect(e, `${r.entry} (chapter ${c.n} §${r.section})`).toBeDefined();
        expect(e?.sources.some((s) => s.id === 'murphy-mlapp' && s.ref === citationRef(c.n, r))).toBe(true);
      }
    }
  });
  it('is one entry per algorithm: entries never share a title', () => {
    const titles = new Map<string, string>();
    for (const e of CATALOGUE.entries) {
      const t = e.title.toLowerCase();
      expect(titles.get(t), `${e.id} repeats ${titles.get(t)}`).toBeUndefined();
      titles.set(t, e.id);
    }
  });
});

describe('the Sources view', () => {
  it('lists the works with citations, most cited first, and counts what the entries say', () => {
    const views = sourceViews();
    expect(views.length).toBeGreaterThan(1);
    expect(views.map((v) => v.cited)).toEqual([...views.map((v) => v.cited)].sort((a, b) => b - a));
    for (const v of views) {
      const cited = CATALOGUE.entries.filter((e) => e.sources.some((s) => s.id === v.source.id));
      expect(v.cited).toBe(cited.length);
      expect(v.live + v.planned).toBe(v.cited);
    }
  });

  it('shows an inventoried work chapter by chapter, with coverage and the labs that hold its entries', () => {
    const v = sourceView('murphy-mlapp');
    expect(v?.inventoried).toBe(true);
    expect(v?.chapters).toHaveLength(28);
    for (const ch of v?.chapters ?? []) {
      expect(ch.live + ch.planned).toBe(ch.total);
      expect(ch.total).toBe(new Set(ch.algorithms.map((a) => a.entry.id)).size);
      for (const l of ch.labs) expect(lab(l.lab.id)).toBeDefined();
    }
    const withLabs = (v?.chapters ?? []).filter((c) => c.labs.length);
    expect(withLabs.length).toBeGreaterThan(0);
    for (const c of withLabs) {
      for (const l of c.labs) expect(c.algorithms.some((a) => a.entry.labs.includes(l.lab.id))).toBe(true);
    }
  });

  it('groups a work without an inventory by the part its entries cite', () => {
    const plain = sourceViews().find((v) => !v.inventoried);
    expect(plain).toBeDefined();
    const v = sourceView((plain as { source: { id: string } }).source.id);
    expect(v?.chapters.length).toBeGreaterThan(0);
    expect(v?.chapters.reduce((n, c) => n + c.algorithms.length, 0)).toBeGreaterThanOrEqual(v?.cited ?? 0);
  });

  it('knows no work that is not declared', () => {
    expect(sourceView('nope')).toBeUndefined();
  });

  it('resolves every link of every work: an entry, a lab, an MCP tool or a work', () => {
    const tools = new Set(CATALOGUE.capabilities.map((c) => toolName(c.id)));
    const works = new Set(CATALOGUE.sources.map((s) => s.id));
    for (const v of sourceViews()) {
      for (const h of viewHrefs(v)) {
        const [path, query = ''] = h.slice(2).split('?');
        const [kind, id] = path.split('/');
        if (kind === 'p') expect(entry(id), h).toBeDefined();
        else if (kind === 'lab') expect(lab(id), h).toBeDefined();
        else if (kind === 'mcp') expect(tools.has(new URLSearchParams(query).get('tool') ?? ''), h).toBe(true);
        else if (kind === 'sources') expect(works.has(decodeURIComponent(id)), h).toBe(true);
        else throw new Error(`unexpected link ${h}`);
      }
    }
  });

  it('links a live algorithm to its MCP tool when a capability backs it', () => {
    const e = CATALOGUE.entries.find((x) => x.capability && CATALOGUE.capabilities.some((c) => c.id === x.capability));
    if (!e) return;
    const cite = e.sources[0];
    if (!cite) return;
    const v = sourceView(cite.id);
    const a = v?.chapters.flatMap((c) => c.algorithms).find((x) => x.entry.id === e.id);
    if (a) expect(a.links.tool?.href).toBe(`#/mcp?tool=${toolName(e.capability as string)}`);
  });
});

describe('citation links and the route', () => {
  it('reads the chapter of a derived citation and links to it', () => {
    expect(citationChapter('Ch. 11, §11.4.2 EM for GMMs')).toBe(11);
    expect(citationChapter('Part 3: Sorting')).toBeNull();
    expect(citationChapter(undefined)).toBeNull();
    expect(citationHref('murphy-mlapp', 'Ch. 11, §11.4.2 x')).toBe('#/sources/murphy-mlapp?chapter=11');
    expect(citationHref('sedgewick-aic', 'Part 3: Sorting')).toBe('#/sources/sedgewick-aic');
    expect(sourcesHref()).toBe('#/sources');
    expect(sourcesHref('a b', 'status=live')).toBe('#/sources/a%20b?status=live');
  });
  it('parses #/sources and #/sources/<id>, and anything else falls to the home page', () => {
    expect(parseRoute('#/sources')).toMatchObject({ view: 'sources', key: '' });
    expect(parseRoute('#/sources/murphy-mlapp?chapter=3')).toMatchObject({ view: 'sources', key: 'murphy-mlapp', query: 'chapter=3' });
    expect(parseRoute('#/sources/nope').view).toBe('browse');
    expect(parseRoute('#/sources/murphy-mlapp/extra').view).toBe('browse');
  });
  it('keeps the page state in the URL query', () => {
    expect(parseFilter('chapter=4&status=live')).toEqual({ chapter: 4, status: 'live' });
    expect(parseFilter('chapter=x&status=bad')).toEqual({ chapter: null, status: 'all' });
    expect(filterQuery({ chapter: 4, status: 'planned' })).toBe('chapter=4&status=planned');
    expect(filterQuery({ chapter: null, status: 'all' })).toBe('');
  });
});

describe('a row that cites the chapter only', () => {
  it('is accepted without a section and cites the chapter, never an invented section', () => {
    const { entries, errors, out } = run(DOC("      - { name: Some idea, entry: alpha }\n"));
    expect(errors).toEqual([]);
    expect(entries[0].sources[0].ref).toBe('Ch. 2, Some idea');
    expect(out[0].chapters[0].algorithms[0].section).toBe('');
    expect(citationChapter('Ch. 2, Some idea')).toBe(2);
  });
  it('still refuses a section that is given and is outside the chapter', () => {
    expect(run(DOC("      - { section: '9.1', name: Else, entry: alpha }\n")).errors).toHaveLength(1);
  });
});

describe('the Sources API', () => {
  const api = sourcesApi(CATALOGUE);
  it('is derived from the inventory: every chapter and row, with the entry\'s title and status', () => {
    expect(api.schema).toBe(SOURCES_SCHEMA);
    const murphy = api.sources.find((s: { id: string }) => s.id === 'murphy-mlapp');
    const inv = (CATALOGUE.inventories ?? []).find((i) => i.source === 'murphy-mlapp');
    expect(murphy.chapters.map((c: { n: number }) => c.n)).toEqual(inv?.chapters.map((c) => c.n));
    for (const [i, c] of (inv?.chapters ?? []).entries()) {
      const got = murphy.chapters[i];
      expect(got.algorithms.map((a: { entry: string }) => a.entry)).toEqual(c.algorithms.map((a) => a.entry));
      for (const a of got.algorithms) {
        expect(a.status).toBe(entry(a.entry)?.status);
        expect(a.title).toBe(entry(a.entry)?.title);
      }
      expect(got.live + got.planned).toBe(got.total);
    }
  });
  it('agrees with the page\'s derivation, work by work', () => {
    for (const v of sourceViews()) {
      const a = api.sources.find((s: { id: string }) => s.id === v.source.id);
      expect([a.cited, a.live, a.planned, a.chapters.length]).toEqual([v.cited, v.live, v.planned, v.inventoried ? v.chapters.length : 0]);
    }
  });
  it('is the file the runtime\'s MCP tools answer from, current in the repository', () => {
    expect(existsSync(RUNTIME_FILE)).toBe(true);
    expect(readFileSync(RUNTIME_FILE, 'utf8')).toBe(sourcesJson(CATALOGUE));
    expect(API_FILE).toBe('api/sources.json');
  });
  it('is announced to agents: both tools are in the capability manifest', () => {
    const ids = CATALOGUE.capabilities.map((c) => c.id);
    expect(ids).toContain('algoglyph.sources.list');
    expect(ids).toContain('algoglyph.sources.get');
  });
});
