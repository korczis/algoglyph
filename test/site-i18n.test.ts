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
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
// @ts-expect-error a plain module of the scripts
import { alikeOf, judgeTwins, pageTexts, sayModel, unquoted } from '../scripts/lib/site-twins.mjs';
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
    expect(prose('. Space runs it here') && !prose('./assets/x y')).toBe(true);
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
    expect(Object.keys(JSON.parse((await ask('/cs/texts/p/quicksort.json'))[1])).length).toBeGreaterThan(0);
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
    expect(applyOverlay(structuredClone(model), { a: ['Řazení'] }).entries[0].summary).toBe(''); // it comes later, and is not English till then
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

describe('the built pages beside their English twins', () => {
  const { model } = loadCatalogue('.', { code: false });
  const alike = alikeOf('.', 'cs', model);
  it('say what an algorithm costs and its tags by the tables the app uses, planned ones too', () => {
    const cs = sayModel('.', 'cs', model, readLocale('.', 'cs'));
    const of = (id: string) => cs.entries.find((e: { id: string }) => e.id === id);
    expect(of('heapsort').complexity).toBe('nejhůře 2 n lg n srovnání, na místě');
    expect(of('heapsort').tags).toEqual(['řazení', 'halda', 'prioritní fronta', 'na místě']);
    expect(sayModel('.', 'cs', { ...model, entries: [{ id: 'x' }] }, new Map()).entries).toEqual([{ id: 'x' }]);
    const pages = new Map<string, string>();
    for (const [l, m] of [['en', model], ['cs', cs]]) for (const p of pagesOf(m, l)) pages.set(`${l === 'cs' ? 'cs/' : ''}${p.path}index.html`, routePage(p, 'x.css'));
    // a plan says that it does not run yet and offers neither to run nor to be watched; a live one offers both where it has the room
    const offers = { en: ['Run it', 'Watch it run', 'not running yet'], cs: ['>Spustit<', 'Sledujte ho krok po kroku', 'zatím neběží'] };
    for (const e of model.entries) for (const l of ['en', 'cs'] as const) {
      const html = pages.get(`${l === 'cs' ? 'cs/' : ''}p/${e.id}/index.html`)!; const [run, watch, not] = offers[l].map((t) => html.includes(t));
      expect([e.id, l, run, not]).toEqual([e.id, l, e.status === 'live', e.status !== 'live']);
      if (e.status !== 'live') expect([e.id, l, watch]).toEqual([e.id, l, false]);
    }
    const { held, met } = judgeTwins(pages, 'cs/', alike);
    expect(held).toBeGreaterThan(2000);
    expect(met).toEqual([]);
  });
  it('are read with their head, their attributes and their JSON-LD, without a quotation, a list by its names', () => {
    const page = '<html lang="en"><head><meta name="description" content="What it costs"><script type="application/ld+json">{"@type":"X","name":"Heap","keywords":"heap, sorting","author":{"name":"Somebody"},"url":"https://x.y/z"}</script></head><body><p title="A hint">Cost</p><div lang="en"><div>Quoted</div> words</div><em lang="en">more</em><dd>heap, in-place</dd><code>raw words</code></body></html>';
    expect(pageTexts(page).map((x: { text: string }) => x.text).sort()).toEqual(['A hint', 'Cost', 'Heap', 'Somebody', 'What it costs', 'heap', 'in-place', 'sorting']);
    expect(unquoted('<div lang="en">never closed')).toBe('<br>');
  });
  it('are refused for one text left in English, once for all the pages that hold it', () => {
    const en = '<dd>2 n compares worst case</dd><dd>heap, priority queue</dd><p>Same here</p>';
    const pages = new Map([['p/a/index.html', en], ['cs/p/a/index.html', en.replace('Same here', 'Jinak')], ['p/b/index.html', en], ['cs/p/b/index.html', en.replace('heap, ', 'halda, ')], ['cs/p/c/index.html', en]]);
    const { held, met } = judgeTwins(pages, 'cs/', { same: [], names: new Map() });
    expect(held).toBe(2);
    expect(met.map((x: { text: string; pages: number }) => [x.text, x.pages])).toEqual([['2 n compares worst case', 2], ['heap', 1], ['priority queue', 2], ['Same here', 1]]);
  });
});
