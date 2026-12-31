import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { localeHref, rootBase, shareHref } from '../src/core/base';
import { applyOverlay } from '../src/core/overlay';
// @ts-expect-error a plain module of the scripts
import { mapHtml, prose, texts } from '../scripts/lib/html-i18n.mjs';
// @ts-expect-error a plain module of the scripts
import { DIR, fingerprint, localise, overlay, readLocale, readUi } from '../scripts/lib/site-i18n.mjs';
// @ts-expect-error a plain module of the scripts
import { brief, judgeHeads, pagesOf, routePage } from '../scripts/lib/site-pages.mjs';
// @ts-expect-error a plain module of the scripts
import { localePage, localesPlugin, overlayFile, overlayScript } from '../scripts/lib/vite-locales.mjs';

const tmp = mkdtempSync(join(tmpdir(), 'site-i18n-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const model = {
  entries: [
    { id: 'a', title: 'Sort', summary: 'Puts keys in order.', status: 'live', taxonomy: 'w/s', tags: ['x'], complexity: 'n lg n' },
    { id: 'b', title: 'Later', summary: 'Runs one day, when somebody writes it.', status: 'planned', taxonomy: 'w/s', tags: ['x'], complexity: '' }],
  nodes: [{ key: 'w', title: 'Wing', summary: 'All of it.' }, { key: 'w/s', title: 'Sort', summary: 'One shelf.' }],
  labs: [{ id: 'l', title: 'Lab', summary: 'Side by side.', entries: ['a'] }], facets: [{ id: 'f', title: 'Facet', summary: 'Across.' }], collections: [],
};

describe('the page in a second language', () => {
  it('reads text, attributes, prose literals and the head, and nothing that is code', () => {
    const html = '<meta name="description" content="A page"><p class="a b" title="Hint here">One &amp; two<code>npm run x</code></p>'
      + '<b x-text="n + \' live plates\' + (a === \'copied\' ? \'It\\\'s copied\' : \'\')" :class="\'text red\'"></b><script>var a = "no text";</script>';
    expect([...texts(html).keys()]).toEqual(['A page', 'Hint here', 'One & two', 'live plates', "It's copied"]);
    expect(mapHtml(html, () => undefined)).toBe(html);
    expect(mapHtml(html, (t: string) => (t === 'live plates' ? "d'Arc" : undefined))).toContain("n + ' d\\'Arc'");
    expect(prose('/path/x') || prose('data-x-y') || prose('copied')).toBe(false);
  });
  it('derives the Czech page of the real index.html, with its own head and the way to the root', () => {
    const html = readFileSync('index.html', 'utf8').replace('src="./src/main.ts"', 'src="./assets/index.js"');
    const cs = localePage(html, 'cs', readUi('.', 'cs'));
    expect(cs).toContain('<html lang="cs" data-root="../"');
    expect(cs).toContain('<link rel="canonical" href="https://korczis.github.io/algoglyph/cs/">');
    expect(cs).toContain('<meta property="og:locale" content="cs_CZ">');
    expect(cs.indexOf('assets/catalogue-cs.js')).toBeLessThan(cs.indexOf('<script type="module"'));
    expect(cs).toContain('src="../assets/index.js"');
    expect(() => localePage(html.replace('Skip to content', 'A new text'), 'cs', readUi('.', 'cs'))).toThrow(/A new text/);
    expect(() => localePage('<html lang="en"></html>', 'cs', { texts: {}, same: [] })).toThrow(/not once/);
  });
  it('answers for the Czech page and its texts in development too', async () => {
    type Use = (req: { url: string }, res: unknown, next: () => void) => void;
    let use: Use = () => undefined;
    const plugin = localesPlugin() as unknown as { configureServer(s: unknown): void };
    plugin.configureServer({ watcher: { on: (_: string, f: () => void) => f() }, middlewares: { use: (f: Use) => { use = f; } }, transformIndexHtml: async (_: string, html: string) => html });
    // [status, body], or what the server's own files answer
    const ask = (url: string) => new Promise<[number, string]>((end) => {
      use({ url }, { writeHead: (code: number) => ({ end: (body: string) => end([code, body]) }) }, () => end([0, 'passed on']));
    });
    expect((await ask('/cs/?seed=7'))[1]).toContain('<html lang="cs" data-root="../"');
    expect((await ask(`/${overlayFile('cs')}`))[1]).toContain('__ALGOGLYPH_TEXTS__');
    expect(Object.keys(JSON.parse((await ask('/cs/texts/sorting.json'))[1])).length).toBeGreaterThan(0);
    expect((await ask('/cs/texts/nowhere.json'))[0]).toBe(404);
    expect(await ask('/src/main.ts')).toEqual([0, 'passed on']);
  }, 120000);
  it('shares the page a preview can read, and leaves a route without one alone', () => {
    const has = (head: string, key: string) => `${head}/${key}` === 'p/a' || head === 'c';
    expect(shareHref(`https://h/s/cs/#/${'p/a'}?seed=1&n=2`, has)).toBe('https://h/s/cs/p/a/?seed=1&n=2');
    expect(shareHref(`https://h/s/#/${'c/w/s'}`, has)).toBe('https://h/s/c/w/s/');
    for (const same of [`https://h/s/#/${'p/figure'}`, 'https://h/s/#/collection', 'https://h/s/']) expect(shareHref(same, has)).toBe(same);
  });
  it('finds files from either page, and keeps the route in the switch', () => {
    expect([rootBase('./', '../'), rootBase('./', undefined), rootBase('/x/', '../')]).toEqual(['./../', './', '/x/']);
    expect([localeHref('cs', `#/${'p/a'}?seed=1`, 'en'), localeHref('en', `#/${'p/a'}`, 'cs'), localeHref('en', '', 'en')]).toEqual([`cs/#/${'p/a'}?seed=1`, `../#/${'p/a'}`, './']);
  });
});

describe('the catalogue in a second language', () => {
  const file = (name: string, text: string) => { mkdirSync(join(tmp, DIR, 'cs'), { recursive: true }); writeFileSync(join(tmp, DIR, 'cs', name), text); };
  const head = 'schema: algoglyph.site-i18n/v1\nlocale: cs\nprovenance: { authored_by: agent }\n';
  it('reads the units, and names a broken file and a unit written twice', () => {
    file('a.yaml', `${head}units:\n  a: { title: Řazení, summary: Seřadí klíče., of: ${JSON.stringify(fingerprint(model.entries[0]))} }\n`);
    file('b.yaml', `${head}units:\n  a: { title: X, summary: Y }\n`);
    file('c.yaml', 'locale: en\n');
    file('d.yaml', 'a: [\n');
    const out: { code: string }[] = [];
    const map = readLocale(tmp, 'cs', out);
    expect(map.get('a').title).toBe('Řazení');
    expect(out.map((e) => e.code)).toEqual(['duplicate', 'bad-file', 'bad-file']);
    expect(localise(model, map).entries.map((e: { title: string }) => e.title)).toEqual(['Řazení', 'Later']);
    const app = applyOverlay(structuredClone(model), { ...overlay(map), 'node:w': ['Křídlo', ''], 'lab:l': ['Laboratoř', 'Vedle sebe.'] });
    expect([app.entries[0].title, app.nodes[0].title, app.nodes[0].summary, app.labs[0].summary]).toEqual(['Řazení', 'Křídlo', 'All of it.', 'Vedle sebe.']);
    expect(applyOverlay(model, undefined)).toBe(model);
    expect(overlayScript(map)).toMatch(/^globalThis\.__ALGOGLYPH_OVERLAY__=\{"a":/);
    file('ui.yaml', 'schema: other\n');
    expect(() => readUi(tmp, 'cs')).toThrow(/algoglyph.ui-i18n/);
  });
});

describe('a page per route and language', () => {
  it('gives each its own head, tells twins of a name apart, and leads into the app', () => {
    const pages = ['en', 'cs'].flatMap((l) => pagesOf(model, l, { papers: new Set(['a']) }).map((p: { locale: string; path: string }) => [`${l === 'cs' ? 'cs/' : ''}${p.path}`, routePage(p, 'x.css')] as const));
    expect(pages).toHaveLength(12);
    expect(judgeHeads(new Map(pages))).toEqual([]);
    const at = (f: string) => new Map(pages).get(f) as string;
    expect(at('p/a/')).toContain('<title>Sort (plate) · algoglyph</title>');
    expect(at('cs/p/a/')).toContain(`href="../../../cs/#/${'p/a'}"`);
    expect(at('p/a/')).toContain('papers/a/');
    expect(at('p/b/')).toContain('not running yet');
    expect(at('p/a/')).toContain(`location.replace("../../"+"#/${'p/a'}"+location.search)`);
  });
  it('names every part a head lacks or shares', () => {
    const [p, q] = pagesOf(model, 'en').map((x: object) => routePage(x, 'x.css'));
    expect(judgeHeads(new Map([['p', p], ['q', p]])).filter((f: string) => f.includes("also p's"))).toHaveLength(3);
    expect(judgeHeads(new Map([['q', q.replace(/<title>.*<\/title>/, '')]]))).toEqual(['q: no title']);
  });
  it('cuts a description between words', () => {
    expect(brief('short')).toBe('short');
    expect(brief('one two, three', 10)).toBe('one two…');
  });
});
