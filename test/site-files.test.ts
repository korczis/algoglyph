// robots.txt, sitemap.xml, llms.txt and 404.html (issue #159, scripts/lib/site-files.mjs): derived
// from a build's files, its index.html and the catalogue; the gate's judgement and its negative
// controls; the 404 page's forward; and the plugin on a build of its own.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { CATALOGUE, liveCollections } from '../src/core/catalogue';
import { precacheList } from '../src/core/offline';
import { parseRoute } from '../src/core/route';
import { SITE } from '../src/core/site';
import {
  ABOUT, addresses, addressFile, controls, FORWARD, judge, LLMS, llms, mainRoutes, NOT_FOUND, notFound, pages,
  REPOSITORY, ROBOTS, routeHeads, routeResolves, sample, SITE_FILES, siteFiles, SITEMAP, type SiteModel,
} from '../scripts/lib/site-files.mjs';
import { siteFilesPlugin } from '../scripts/lib/vite-site-files.mjs';

const html = readFileSync('index.html', 'utf8');
const model = CATALOGUE as unknown as SiteModel;
const tmp = mkdtempSync(join(tmpdir(), 'ag-site-files-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('what the files say', () => {
  it('the sitemap lists the root and the other HTML pages, never a route, a source copy or the 404 page', () => {
    const files = ['index.html', 'mcp/index.html', 'about.html', NOT_FOUND, 'sources/files/index.html', 'catalogue.json'];
    expect(pages(files)).toEqual(['', 'about.html', 'mcp/']);
    expect(addresses(SITEMAP, siteFiles({ ...sample(), files: [...files, 'assets/index-x.css'] })[SITEMAP]))
      .toEqual([SITE, `${SITE}about.html`, `${SITE}mcp/`]);
  });

  it('robots.txt names the sitemap and says that crawlers read the host\'s own file', () => {
    const text = siteFiles(sample())[ROBOTS];
    expect(addresses(ROBOTS, text)).toEqual([`${SITE}${SITEMAP}`]);
    expect(text).toContain('https://korczis.github.io/robots.txt');
  });

  it('llms.txt links the outputs the build has, a new one by its name, and the repository', () => {
    const s = sample();
    const text = llms({ ...s, files: [...s.files.filter((f) => f !== 'graph.json'), 'new.json'] });
    expect(text).toContain(`- [new.json](${SITE}new.json)\n`);
    expect(text).toContain(`- [capabilities.json](${SITE}capabilities.json): ${ABOUT['capabilities.json']}`);
    expect(text).not.toContain('graph.json');
    expect(text).toContain(`- [MCP & routes](${SITE}#/mcp)`);
    expect(addresses(LLMS, text)).toContain(REPOSITORY);
    expect(() => llms({ ...s, html: '' })).toThrow('no description');
  });

  it('refuses a page without a sidebar, a link without a title and a build without a stylesheet', () => {
    expect(() => mainRoutes('<a href="#/">Home</a>')).toThrow('no sidebar');
    expect(() => mainRoutes('<aside id="sidebar"><a href="#/"><svg></svg></a></aside>')).toThrow('no sidebar');
    expect(() => notFound({ ...sample(), files: ['index.html'] })).toThrow('no assets/index-*.css');
  });
});

describe('the routes', () => {
  it('every sidebar link, facet, collection, wing and lab resolves here as it does in src/core/route.ts', () => {
    const routes = [...mainRoutes(html).map((r) => r.route), ...model.facets.map((f) => `#/${f.id}`), ...liveCollections().map((c) => `#/${c.id}`),
      ...model.roots.map((k) => `#/c/${k}`), ...model.labs.map((l) => `#/lab/${l.id}`)];
    const home = JSON.stringify(parseRoute('#/'));
    expect(routes[0]).toBe('#/');
    for (const r of routes) {
      expect(routeResolves(r, model), r).toBe(true);
      if (r !== '#/') expect(JSON.stringify(parseRoute(r)), r).not.toBe(home);
    }
  });

  it('a route is judged by what it names', () => {
    const m = sample().model;
    for (const r of ['', 'p/first-plate?seed=1', 'p/later', 'ide/first-plate', 'c/sorting', 'lab/race', '3d', 'figures', 'flow']) expect(routeResolves(`#/${r}`, m), r).toBe(true);
    for (const r of ['p/gone', 'p', 'ide/later', 'c/gone', 'lab/gone', 'gone', 'unreviewed', 'flow/more']) expect(routeResolves(`#/${r}`, m), r).toBe(false);
    expect(routeHeads(m)).toEqual(expect.arrayContaining(['p', '3d', 'figures']));
    expect(routeHeads(m)).not.toContain('unreviewed');
    for (const c of liveCollections()) expect(routeHeads(model)).toContain(c.id);
  });
});

describe('the 404 page', () => {
  const base = new URL(SITE).pathname;
  const go = (path: string, search = '', hash = '') => {
    let to: string | null = null;
    const location = { pathname: path, search, hash, replace: (url: string) => { to = url; } };
    new Function('location', `${FORWARD}(location, ${JSON.stringify(base)}, ${JSON.stringify(routeHeads(model))})`)(location);
    return to;
  };

  it('forwards a route typed as a path, and a route behind a wrong path', () => {
    expect(go(`${base}p/first-plate`, '?seed=7')).toBe(`${base}#/${'p/first-plate'}?seed=7`);
    expect(go(`${base}collection/`)).toBe(`${base}#/collection`);
    expect(go(`${base}cs/p/first-plate`, '?seed=7')).toBe(`${base}cs/#/${'p/first-plate'}?seed=7`);
    expect(go(`${base}old/page`, '?x=1', '#/collection')).toBe(`${base}#/collection`);
  });

  it('stays for anything else: the root (so never a loop), a file, another site, an unknown path', () => {
    for (const path of [base, `${base}${NOT_FOUND}`, `${base}sources/plates/gone.json`, '/elsewhere/p/first-plate', `${base}no/such/page`]) expect(go(path), path).toBeNull();
    expect(go(base, '', '#/collection')).toBeNull();
  });

  it('asks for no index and names only absolute addresses, since it is served at any depth', () => {
    const page = notFound(sample());
    expect(page).toContain('<meta name="robots" content="noindex">');
    for (const [, href] of page.matchAll(/\shref="([^"]*)"/g)) expect(href.startsWith(base), href).toBe(true);
  });
});

describe('the gate', () => {
  it('accepts a clean build and refuses every planted defect for its own reason', () => {
    expect(controls().filter((c) => !c.ok)).toEqual([]);
  });

  it('judges a deployed site by the addresses alone', () => {
    const { files, model: m, html: h } = sample();
    const texts = siteFiles({ files, model: m, html: h });
    const answered = SITE_FILES.flatMap((n) => addresses(n, texts[n])).filter((a) => a.startsWith(SITE)).map((a) => addressFile(a));
    expect(judge({ texts, files: answered, model: m, complete: false })).toEqual([]);
    expect(judge({ texts: {}, files: [], model: m, complete: false })).toHaveLength(SITE_FILES.length);
  });
});

describe('the plugin', () => {
  type Hooks = { configResolved(c: object): void; writeBundle: { handler(this: object): void } };
  const plugin = (root: string) => {
    const p = siteFilesPlugin({ later: ['revision.txt'] }) as unknown as Hooks;
    p.configResolved({ root, build: { outDir: join(tmp, 'dist') } });
    return p;
  };

  it('writes the files into the output, where the offline worker\'s list finds them', () => {
    mkdirSync(join(tmp, 'dist/assets'), { recursive: true });
    writeFileSync(join(tmp, 'dist/index.html'), html);
    writeFileSync(join(tmp, 'dist/assets/index-x.css'), '');
    plugin(process.cwd()).writeBundle.handler.call({});
    for (const n of SITE_FILES) expect(readFileSync(join(tmp, 'dist', n), 'utf8').length, n).toBeGreaterThan(0);
    expect(readFileSync(join(tmp, 'dist', LLMS), 'utf8')).toContain(`${SITE}revision.txt`);
    expect(precacheList(['index.html', ...SITE_FILES])).toEqual(expect.arrayContaining(SITE_FILES));
  });

  it('refuses a catalogue with an error', () => {
    const root = join(tmp, 'broken');
    mkdirSync(root);
    for (const d of ['catalogue', 'config', 'public', 'src', 'test', 'algorithms']) symlinkSync(resolve(d), join(root, d));
    rmSync(join(root, 'config'));
    const error = (m: string) => { throw new Error(m); };
    expect(() => plugin(root).writeBundle.handler.call({ error })).toThrow(/site-files: the catalogue has \d+ error/);
  });
});
