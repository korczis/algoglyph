// The papers and the blog (ADR 0041, rule project.pages-are-papers): the model read out of the real
// packages, a theorem's statement read out of Lean, the baseline that only shrinks, and the pages.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATALOGUE } from '../src/core/catalogue';
// @ts-expect-error -- plain ESM shared with the node tooling
import { facts, judgeTwin, parsePost, posts } from '../scripts/lib/blog.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { findings, judge, paper, proofsOf, readBaseline, SECTIONS, shrink, statement } from '../scripts/lib/papers.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { blockFor } from '../scripts/lib/highlight.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { blogIndex, markdown, paperPage, papersIndex, postPage, references } from '../scripts/lib/papers-html.mjs';

// @ts-expect-error -- plain ESM shared with the node tooling
import { czechCases, formsOf, namesIn, pageNames, recordsOf } from '../scripts/lib/page-names.mjs';
import { PLANTED_PAPERS } from '../scripts/lib/audit-docs.mjs';

const root = process.cwd();
const css = 'assets/index-x.css';
const model = CATALOGUE;
const heap = paper(root, 'heapsort', CATALOGUE);
// a package before its Lean file: made here, so the test holds when none is left
const bare = { ...paper(root, 'kepler-orbits', CATALOGUE), proofs: null };

describe('a paper', () => {
  it('is whole for a package with proofs, and names each gap of one without', () => {
    expect(judge(heap)).toEqual([]);
    expect(new Set(judge(bare).map((b: { section: string }) => b.section))).toEqual(new Set(['theorems', 'limitations']));
    expect(proofsOf(root, 'no-such-package')).toBeNull();
  });

  it('shows every section in order, each theorem with its statement, and says what is missing', () => {
    const html = paperPage(heap, [], css) as string;
    expect([...html.matchAll(/data-paper-section="([^"]+)"/g)].map((m) => m[1])).toEqual(SECTIONS.map((s: { id: string }) => s.id));
    for (const t of heap.proofs.main) expect(html).toContain(`data-theorem="${t.name}"`);
    expect(html).toContain('"@type":"ScholarlyArticle"');
    expect(html).toContain('<link rel="canonical" href="https://korczis.github.io/algoglyph/papers/heapsort/">');
    expect(html).toContain('<span class="tok-keyword">theorem</span>');
    for (const k of heap.hooks) expect(html).toContain(`#/ide/heapsort?hooks=${k.name}`);
    expect(heap.hooks.length).toBeGreaterThan(1);
    expect(html).not.toMatch(/undefined|\[object Object\]/);
    const gap = paperPage(bare, judge(bare), css) as string;
    expect(gap).toContain('no theorem yet');
    expect(gap.match(/Not here yet\./g)).toHaveLength(judge(bare).length);
  });

  it('labels an open goal as open', () => {
    // the repository holds none, so a proved theorem stands in for one
    const [first, ...rest] = heap.proofs.main;
    const p = { ...heap, proofs: { ...heap.proofs, main: [{ ...first, open: true }, ...rest] } };
    expect(paperPage(heap, [], css)).not.toContain('open goal');
    expect(paperPage(p, judge(p), css)).toContain('open goal');
  });

  it('is listed in the index', () => {
    const html = papersIndex([heap, bare], css) as string;
    expect(html).toContain('href="heapsort/"');
    expect(html).toContain('no theorem yet');
  });
});

describe('a theorem\'s statement', () => {
  it('ends where its proof begins, past defaults and brackets, and ignores comments', () => {
    const lean = '-- theorem a : False := by\ntheorem a (n : Nat := 3) {b : List (Nat × Nat)} :\n    n = n := by rfl\nprivate lemma b\' : True\n  | _ => trivial\ntheorem c : x';
    expect(statement(lean, 'a')).toBe('theorem a (n : Nat := 3) {b : List (Nat × Nat)} :\n    n = n');
    expect(statement(lean, "b'")).toBe("private lemma b' : True");
    expect(statement(lean, 'c')).toBeNull();
    expect(statement(lean, 'd')).toBeNull();
  });
});

describe('the Czech of a paper and a post', () => {
  const cs = paper(root, 'heapsort', model, 'cs');
  it('says the package\'s own Czech, keeps the theorems, and names its twin', () => {
    const html = paperPage(cs, [{ section: 'theorems', message: 'no theorem here' }], css, 'cs');
    expect(html).toContain('<html lang="cs"');
    expect(html).toContain('<link rel="alternate" hreflang="en" href="https://korczis.github.io/algoglyph/papers/heapsort/">');
    expect(html).toContain('href="../../../papers/heapsort/" hreflang="en"');
    expect(html).toContain('Věty a důkazy');
    expect(html).toContain('Zatím chybí.</strong> <span lang="en">no theorem here.</span>');
    expect(html).toContain('href="../../../cs/#/p/heapsort"');
    expect(cs.abstract).not.toBe(heap.abstract);
    expect(html).toContain(heap.proofs.main[0].name);
    expect(papersIndex([cs, { ...cs, proofs: null }], css, 'cs')).toContain('zatím bez věty');
    expect(paperPage({ ...cs, review: 'reviewed', evaluation: { ...cs.evaluation, refused: 2 } }, [], css, 'cs')).toContain('; zkontrolováno');
  });
  it('has the Czech of every post, with the same sections, code and works', () => {
    const known = facts([heap, bare], 2);
    const en = posts(root, known).posts;
    const to = posts(root, known, 'cs');
    expect(to.errors).toEqual([]);
    for (const p of en) expect(judgeTwin(p, to.posts.find((x: { slug: string }) => x.slug === p.slug))).toEqual([]);
    expect(judgeTwin(en[0], undefined)[0]).toContain('has no translation');
    expect(judgeTwin(en[0], { ...en[0], sections: en[0].sections.slice(1), references: [] })).toHaveLength(3 - (en[0].sections[0].md.includes('```') ? 0 : 1));
    const html = postPage(to.posts.find((p: { slug: string }) => p.slug === 'hook-into-any-algorithm'), css, 'cs');
    expect(html).toContain('id="introduction"');
    expect(html).toContain('href="../../../cs/#/ide/topological-sort?hooks=count-events"');
    expect(blogIndex(to.posts, css, 'cs')).toContain('Jak sbírka vzniká');
  });
});

describe('the baseline', () => {
  it('refuses an unlisted gap, an entry no longer true and one for no paper, and cannot grow', () => {
    expect(findings([heap], {})).toEqual([]);
    expect(findings([bare], {}).length).toBeGreaterThan(0);
    expect(findings([bare], { 'kepler-orbits': ['theorems', 'limitations'] })).toEqual([]);
    expect(findings([heap], { heapsort: ['theorems'], ghost: ['theorems'] })).toHaveLength(2);
    expect(shrink([heap, bare], { heapsort: ['theorems'], 'kepler-orbits': ['theorems'] })).toEqual({ 'kepler-orbits': ['theorems'] });
    const dir = mkdtempSync(join(tmpdir(), 'papers-'));
    mkdirSync(join(dir, 'config'));
    writeFileSync(join(dir, 'config/papers.yaml'), 'missing:\n  ghost:\n    - theorems\n');
    expect(readBaseline(dir)).toEqual({ ghost: ['theorems'] });
    rmSync(dir, { recursive: true });
    expect(readBaseline('/nowhere')).toEqual({});
  });
});

describe('the blog', () => {
  const known = facts([heap, bare], 2);
  it('publishes every post, with its counts filled from the papers', () => {
    const all = posts(root, known);
    expect(all.errors).toEqual([]);
    expect(all.posts.length).toBeGreaterThan(2);
    const html = all.posts.map((p: object) => postPage(p, css)).join('');
    expect(html).not.toMatch(/\{\{|undefined/);
    expect(html).toContain('"@type":"BlogPosting"');
    for (const p of all.posts) expect(blogIndex(all.posts, css)).toContain(`href="${p.slug}/"`);
    expect(posts('/nowhere', known)).toEqual({ posts: [], errors: [] });
  });

  it('refuses a post by what it lacks', () => {
    const bad = (text: string, file = 'content/blog/2026-01-01-x.md') => parsePost(file, text, known).errors.join('\n');
    expect(bad('no front matter')).toContain('front matter');
    expect(bad('---\ntitle: X\n---\nintro\n## Method\n\nx {{nope}} [3](#ref-3)')).toMatch(/is no fact[\s\S]*text before[\s\S]*no description[\s\S]*no tags[\s\S]*no abstract[\s\S]*abstract[\s\S]*no reference[\s\S]*cites \[3\]/);
    expect(bad('---\ntitle: X\nreferences: [{title: T}]\n---\n## Abstract\n\nx')).toMatch(/lacks its author[\s\S]*never cited/);
  });
});

describe('the names a page links (korczis/algoglyph#55)', () => {
  const records = recordsOf(root);
  const cs = { ...model, entries: model.entries.map((e) => ({ ...e, title: ({ heapsort: 'Řazení haldou', dijkstra: 'Dijkstrův algoritmus' } as Record<string, string>)[e.id] ?? e.title })) };
  const names = pageNames({ en: namesIn('en', [model], records), cs: namesIn('cs', [cs, model], records) });
  const say = (md: string, lang = 'en', self?: string) => markdown(md, { up: '../../', from: 'x.md', lang, link: names(lang, '../../', self) }) as string;
  const to = (html: string) => [...html.matchAll(/<a (?:class="link-alone" )?href="([^"]+)"[^>]*data-name-link/g)].map((m) => m[1]);

  it('links each name once in a block, and again in the next', () => {
    expect(to(say('Heapsort, then Heapsort.\n\nHeapsort and ADR\n0041.\n\n- Quicksort\n  - Quicksort\n\n| Heapsort |\n|---|\n| Heapsort |'))).toEqual([
      '../../#/p/heapsort', '../../#/p/heapsort', expect.stringContaining('/blob/main/.ai/repo/adrs/0041-'), '../../#/p/quicksort', '../../#/p/quicksort', '../../#/p/heapsort']);
  });

  it('links a tool or a rule alone in a code span, and nothing in a heading, a link, a block of code or its own page', () => {
    expect(to(say('`algoglyph_quicksort`, `project.pages-are-papers` and `quicksort`'))).toEqual(['../../#/mcp?tool=algoglyph_quicksort', expect.stringContaining('pages-are-papers.v1.md')]);
    expect(to(say('```math\n1 < 2\n```\n\nAs Heapsort knows.'))).toEqual(['../../#/p/heapsort']);
    expect(to(say('### Heapsort\n\n[Heapsort](#ref-1)\n\n```\nHeapsort\n```\n\nA \\* Heapsor'))).toEqual([]);
    expect(to(say('Heapsort or heapsort.', 'en', '#/p/heapsort'))).toEqual([]);
  });

  it('knows a name in a sentence by the forms that can mean nothing else', () => {
    expect(formsOf('Binary search tree', 'en')).toEqual(['Binary search trees', 'binary search tree', 'binary search trees']);
    expect(formsOf('Bridges', 'en')).toEqual([]);
    expect(formsOf('Mosty', 'cs')).toEqual([]);
    expect(formsOf('Quick-find', 'en')).toEqual(['quick-find']);
    expect(formsOf('Quicksort', 'cs')).toEqual(['Quicksortu', 'Quicksortem', 'quicksort', 'quicksortu', 'quicksortem']);
    for (const [title, form] of [['Floydův–Warshallův algoritmus', 'Floydova–Warshallova algoritmu'], ['Řazení haldou', 'řazením haldou'], ['Bublinkové řazení', 'bublinkovým řazením'],
      ['Gaussova eliminace', 'Gaussovou eliminací'], ['Kritická cesta', 'kritickou cestu'], ['Levenshteinova vzdálenost', 'Levenshteinovy vzdálenosti'], ['Binární vyhledávací strom', 'binárním vyhledávacím stromu']]) expect(czechCases(title).concat(formsOf(title, 'cs'))).toContain(form);
    expect(czechCases('CRC jako dělení')).toEqual([]);
    expect(czechCases('Huffman 2')).toEqual([]);
    const html = say('Podle Dijkstrova algoritmu, řazením haldou i quicksortem; binary search tree.', 'cs');
    expect(to(html)).toEqual(['../../#/p/dijkstra', '../../#/p/heapsort', '../../#/p/quicksort', '../../#/p/bst-search-insert']);
  });

  it('leaves out a form that several plates share', () => {
    const two = { entries: [{ id: 'heapsort', title: 'Heap tree', status: 'live' }, { id: 'quicksort', title: 'heap tree', status: 'live' }, { id: 'dijkstra', title: 'Red tree', status: 'planned' }] };
    const made = namesIn('en', [two], { tools: [], adrs: [], rules: [] }) as { text: string; href: string }[];
    // 'heap trees' could be either, and a planned plate is named only as it is written
    expect(made.map((n) => [n.text, n.href])).toEqual([['Heap tree', '#/p/heapsort'], ['heap tree', '#/p/quicksort'], ['Red tree', '#/p/dijkstra'], ['Heap trees', '#/p/heapsort']]);
  });

  it('links a paper, a post and a card, and asks for the diagrams\' script only where a diagram stands', () => {
    const site = { names, diagrams: 'assets/diagrams-page-x.js' };
    const page = paperPage({ ...heap, abstract: 'Unlike Quicksort, Heapsort needs no luck.' }, [], css, 'en', site) as string;
    expect(page).toContain('Unlike <a href="../../#/p/quicksort"');
    expect(page).not.toContain('data-name-link="plate">Heapsort</a>');
    expect(page).not.toContain('<script type="module"');
    const index = papersIndex([{ ...heap, abstract: 'Unlike Quicksort, Heapsort needs no luck.' }], css, 'en', site) as string;
    expect(index).toContain('<li class="flex flex-col card" data-names-self="../#/p/heapsort">');
    expect(index).toContain('Unlike <a class="underline" href="../#/p/quicksort"');
    for (const lang of ['', 'cs'] as const) {
      const post = posts(root, facts([heap, bare], 2), lang).posts.find((p: { slug: string }) => p.slug === 'a-judge-that-shares-no-code');
      const html = postPage(post, css, lang || 'en', site) as string;
      expect(html).toContain('data-mermaid="pending"');
      expect(html).toContain(lang ? 'title="Zkopírovat kód"' : 'title="Copy the code"');
      expect(html).toContain(`<script type="module" src="${lang ? '../' : ''}../../assets/diagrams-page-x.js"></script>`);
      expect(blogIndex([{ ...post, description: 'After Quicksort' }], css, lang || 'en', site)).toContain('#/p/quicksort"');
    }
  });

  it('has a planted page for each thing its judge refuses', () => {
    expect([...new Set(PLANTED_PAPERS.map((t) => t.check))].sort()).toEqual(['misplaced-link', 'unlinked-name']);
  });
});

describe('the Markdown of a page', () => {
  const at = { up: '../../', from: 'algorithms/x/README.md' };
  it('shows raw HTML as text and sends each link where it belongs', () => {
    expect(markdown('<b>x</b>', at)).not.toContain('<b>');
    expect(markdown('[a](#/p/heapsort)', at)).toContain('href="../../#/p/heapsort"');
    expect(markdown('[a](#ref-1)', at)).toContain('href="#ref-1"');
    expect(markdown('[a](../../papers/x/)', at)).toContain('href="../../papers/x/"');
    expect(markdown('[a](cases.json)', at)).toContain('/blob/main/algorithms/x/cases.json"');
    expect(markdown('[a](https://x.test/)', at)).toContain('href="https://x.test/"');
    expect(markdown('```rhai\na < b\n```', at)).toBe(blockFor('en')('a < b', 'rhai'));
    // the block's own words are the page's language's
    expect(markdown('```rhai\na\n```', { ...at, lang: 'cs' })).toContain('title="Zkopírovat kód">Kopírovat</button>');
    expect(markdown('```\n<b>\n```', at)).toContain('&lt;b&gt;');
  });
  it('writes a reference with what is known of it', () => {
    expect(references([{ title: 'T' }, { author: 'A', year: 2000, title: 'U', doi: '10.1/x' }])).toBe('<ol><li id="ref-1"><cite translate="no">T</cite>.</li><li id="ref-2">A (2000) <cite translate="no">U</cite>. <a href="https://doi.org/10.1/x">10.1/x</a></li></ol>');
  });
});
