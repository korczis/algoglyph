// The repository's own documents as pages (korczis/algoglyph#55): which file has a page and where, what the
// page holds, and that a name and a link lead to it from every surface that renders a document.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nameIndex, REPO, resolveDocLink } from '../src/ide/links';
import { recordHref } from '../src/ide/records';
import { docNames } from '../scripts/lib/audit-docs.mjs';
// @ts-expect-error a build script
import { fromApp, namesIn, pageNames, recordsOf } from '../scripts/lib/page-names.mjs';
// @ts-expect-error a build script
import { markdown } from '../scripts/lib/papers-html.mjs';
// @ts-expect-error a build script
import { recordFiles, recordPage, records, recordsIndex, SAID } from '../scripts/lib/records.mjs';

interface Rec { file: string; kind: 'adr' | 'rule' | 'doc'; title: string; text: string; path: string; id: string; description: string }
const all = records(process.cwd()) as Rec[];
const sources = recordsOf(process.cwd());
const entries = [{ id: 'heapsort', title: 'Heapsort', status: 'live' }];
const site = { names: pageNames({ en: namesIn('en', [{ entries }], sources), cs: namesIn('cs', [{ entries }], sources) }), diagrams: 'assets/d.js' };
const made = (r: Partial<Rec>, lang = 'en') => recordPage({ kind: 'doc', file: 'docs/x/y.md', path: 'docs/x/y/', title: 'T', id: '', description: 'D', text: '', ...r }, 'a.css', lang, site) as { html: string; images: string[] };
const hrefs = (html: string) => [...html.slice(html.indexOf('data-record-text')).matchAll(/<a [^>]*?href="([^"]*)"/g)].map((m) => m[1]);

describe('which file has a page', () => {
  it('an ADR, a project rule and a document of docs/, and no other', () => {
    expect(['.ai/repo/adrs/0019-x-y.md', '.ai/repo/rules/project/no-python.v1.md', 'docs/ARCHITECTURE.md', 'docs/design/flow/README.md', 'docs/rfc/0001-a.md'].map(recordHref))
      .toEqual(['./docs/adr/0019/', './docs/rules/no-python/', './docs/architecture/', './docs/design/flow/', './docs/rfc/0001-a/']);
    expect(['.ai/repo/adrs/README.md', '.ai/repo/rules/project/README.md', 'README.md', 'docs/x.svg', 'algorithms/quicksort/README.md'].map(recordHref)).toEqual([null, null, null, null, null]);
  });

  it('every one found has a title, a description and an address of its own', () => {
    expect(new Set(all.map((r) => r.path)).size).toBe(all.length);
    expect(all.filter((r) => !r.title || !r.description || r.description.length > 300)).toEqual([]);
    for (const kind of ['adr', 'rule']) expect(all.filter((r) => r.kind === kind).length).toBe(sources[`${kind}s`].length);
    expect(all.some((r) => r.kind === 'doc')).toBe(true);
  });
});

describe('a document\'s page', () => {
  it('has the head of a page, its facts, and its contents as links to its headings', () => {
    const adr = all.find((r) => r.id === 'ADR 0019')!;
    const { html } = recordPage(adr, 'a.css', 'en', site) as { html: string };
    expect(html).toContain('<link rel="canonical" href="https://korczis.github.io/algoglyph/docs/adr/0019/">');
    expect(html).toContain('hreflang="cs" href="https://korczis.github.io/algoglyph/cs/docs/adr/0019/"');
    for (const s of ['>ADR 0019</span>', '>accepted</span>', '>2026-12-09</span>', 'href="#context">Context</a>', '<h2 id="context"', `href="${REPO}${adr.file}"`]) expect(html).toContain(s);
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it('in Czech the frame is Czech and the text is marked as English', () => {
    const { html } = recordPage(all.find((r) => r.id === 'project.no-python')!, 'a.css', 'cs', site) as { html: string };
    for (const s of ['<html lang="cs"', SAID.cs.english, '>závazné</span>', '>verze 1</span>', 'data-record-text lang="en"']) expect(html).toContain(s);
    expect(Object.keys(SAID.cs)).toEqual(Object.keys(SAID.en));
    expect(Object.keys(SAID.cs.is)).toEqual(Object.keys(SAID.en.is));
    expect(made({ text: '```rhai\nlet x = 1;\n```' }, 'cs').html).toContain('title="Zkopírovat kód"');
  });

  it('a rule\'s sections stand below the title of its page, and what it asks for opens it', () => {
    const { html } = recordPage(all.find((r) => r.id === 'project.no-python')!, 'a.css', 'en', site) as { html: string };
    expect(html).toContain('<h2 id="rationale"');
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.indexOf('Write new tooling as')).toBeGreaterThan(0);
  });

  it('names and links lead to pages of the site from where the page lies, and never to itself', () => {
    const text = 'Heapsort, ADR 0019 and `project.no-python`; [a](ARCHITECTURE.md#offline), [b](../src/main.ts), [c](https://korczis.github.io/algoglyph/#/p/heapsort), [d](#e).';
    const at = { file: 'docs/y.md', path: 'docs/y/', text };
    expect(hrefs(made(at).html).slice(0, 7)).toEqual(['../../#/p/heapsort', '../../docs/adr/0019/', '../../docs/rules/no-python/', '../../docs/architecture/#offline', `${REPO}src/main.ts`, '../../#/p/heapsort', '#e']);
    expect(hrefs(made(at, 'cs').html).slice(0, 4)).toEqual(['../../../cs/#/p/heapsort', '../../../cs/docs/adr/0019/', '../../../cs/docs/rules/no-python/', '../../../cs/docs/architecture/#offline']);
    expect(made({ text: 'As ADR 0019 says.', path: 'docs/adr/0019/' }).html).not.toContain('data-name-link');
  });

  it('a diagram is drawn, a formula is set, and a picture of the repository comes along', () => {
    const r = made({ text: '```mermaid\nflowchart LR\n  a --> b\n```\n\n```math\n1 < 2\n```\n\nOne is less.\n\n![m](../p.svg) ![n](https://x.y/z.png)' });
    expect(r.html).toContain('data-mermaid="pending"');
    expect(r.html).toContain('<script type="module" src="../../../assets/d.js">');
    expect(r.html).toContain('<math');
    expect(r.images).toEqual(['docs/p.svg']);
    expect(r.html).toContain('src="../../../docs/p.svg" alt="m"');
    expect(r.html).toContain('src="https://x.y/z.png"');
  });
});

describe('the whole of it', () => {
  it('every document has a page in both languages, listed by the index of its language', () => {
    const { files, images } = recordFiles(all, 'a.css', ['en', 'cs'], site) as { files: Record<string, string>; images: string[] };
    expect(Object.keys(files)).toHaveLength(2 * (all.length + 1));
    for (const r of all) {
      expect(files['docs/index.html']).toContain(`href="../${r.path}"`);
      expect(files['cs/docs/index.html']).toContain(`href="../../cs/${r.path}"`);
      expect(files[`cs/${r.path}index.html`]).toBeTruthy();
    }
    expect(images.every((i) => existsSync(i))).toBe(true);
    expect(recordsIndex(all, 'a.css', 'cs')).toContain(SAID.cs.lead);
  });

  it('the app, the papers and the judge name the same page', () => {
    const own = nameIndex({ ...sources, entries: [], tools: [] });
    const judged = docNames({ ...sources, entries: [], tools: [] }) as { text: string; href: string }[];
    expect(own.map((n) => [n.text, n.href])).toEqual(judged.map((n) => [n.text, n.href]));
    expect(own.every((n) => n.href.startsWith('./docs/'))).toBe(true);
    // a record without a page keeps the file
    expect(nameIndex({ entries: [], tools: [], adrs: [{ n: '1', title: 't', path: 'x/1.md' }], rules: [{ id: 'r', title: 't', path: 'x/r.md' }] }).map((n) => n.href)).toEqual([`${REPO}x/1.md`, `${REPO}x/r.md`]);
    expect(resolveDocLink('../../.ai/repo/adrs/0041-a.md', 'content/blog/p.md')).toEqual({ href: './docs/adr/0041/', external: false });
    expect(markdown('[a](../../docs/ARCHITECTURE.md#offline)', { up: '../../', from: 'content/blog/p.md', app: '../../cs/' })).toContain('href="../../cs/docs/architecture/#offline"');
    expect([fromApp('../', '#/p/heapsort'), fromApp('../', './docs/'), fromApp('../', 'https://e.org')]).toEqual(['../#/p/heapsort', '../docs/', 'https://e.org']);
  });
});
