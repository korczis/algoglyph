#!/usr/bin/env node
// The gate of robots.txt, sitemap.xml, llms.txt and 404.html (issue #159, rule project.site-files).
//
//   node scripts/site-files-check.mjs [--dist dist]       the built site
//   node scripts/site-files-check.mjs --url <base url>    a deployed site (the Pages verify job)
//   node scripts/site-files-check.mjs --negative-control  plant every defect and require its refusal
//   ... [--static]                                        without the browser
//   ... [--shots <dir>]                                   screenshots of the 404 page
//
// It refuses a build that lacks one of the files, whose files are not what scripts/lib/site-files.mjs
// derives from that build, or that names an address which does not resolve. In a real browser it then
// opens wrong addresses at 390 and 1440 px in both themes: the site's own page answers with status 404,
// styled, without overflow or an axe WCAG 2.2 A/AA violation, and leads home; a route typed as a path is
// forwarded once. The built site is served as Pages serves it, under the project's path.
// Exit 1 on any finding, 2 on bad use. AUDIT_CHANNEL names a browser channel as for audit-ui.mjs.
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { SITE } from '../src/core/site.ts';
import { loadCatalogue } from './lib/catalogue.mjs';
import { addresses, addressFile, controls, judge, NOT_FOUND, SITE_FILES, siteFiles } from './lib/site-files.mjs';
import { distFiles } from './lib/vite-offline.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const URL_ARG = opt('--url', '');
const DIST = resolve(opt('--dist', 'dist'));
const SHOTS = opt('--shots', '');
const log = (msg) => console.log(`site-files-check: ${msg}`);

if (args.includes('--negative-control')) {
  const results = controls();
  for (const { what, ok } of results) log(`${what}: ${ok ? 'judged rightly' : 'JUDGED WRONGLY'}`);
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}

const { errors, model } = loadCatalogue(process.cwd());
if (errors.length) { console.error(`site-files-check: the catalogue has ${errors.length} error(s)`); process.exit(2); }
const failures = [];
const base = URL_ARG && (URL_ARG.endsWith('/') ? URL_ARG : `${URL_ARG}/`);

if (base) {
  const get = async (path) => { const r = await fetch(base + path); return r.ok ? r.text() : undefined; };
  const texts = Object.fromEntries(await Promise.all(SITE_FILES.map(async (n) => [n, await get(n)])));
  const named = new Set(SITE_FILES.flatMap((n) => addresses(n, texts[n] ?? '')).filter((a) => a.startsWith(SITE)).map((a) => addressFile(a)));
  const files = [];
  for (const f of named) if ((await fetch(base + f.replace(/(^|\/)index\.html$/, '$1'), { method: 'HEAD' })).ok) files.push(f);
  failures.push(...judge({ texts, files, model, complete: false }));
  log(`${named.size} files of ${base} asked for`);
} else {
  if (!existsSync(join(DIST, 'index.html'))) {
    console.error(`site-files-check: ${DIST}/index.html missing; run npx vite build first, or pass --url`);
    process.exit(2);
  }
  const files = distFiles(DIST);
  const read = (f) => (files.includes(f) ? readFileSync(join(DIST, f), 'utf8') : undefined);
  const texts = Object.fromEntries(SITE_FILES.map((n) => [n, read(n)]));
  failures.push(...judge({ texts, files, model }));
  const derived = siteFiles({ files, model, html: read('index.html') });
  for (const n of SITE_FILES) if (texts[n] !== undefined && texts[n] !== derived[n]) failures.push(`${n}: is not what this build derives`);
  log(`${SITE_FILES.map((n) => `${n} ${Buffer.byteLength(texts[n] ?? '')} B`).join(', ')}`);
}

/** dist/ as Pages serves it: under the project's path, a folder's index.html, else 404.html as a 404. */
async function serve() {
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
  const root = new URL(SITE).pathname;
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://host').pathname);
    let file = join(DIST, path.startsWith(root) ? path.slice(root.length) : NOT_FOUND);
    // Pages sends a folder asked for without its slash to the address with it, the query kept
    if (!path.endsWith('/') && path.startsWith(root) && existsSync(join(file, 'index.html'))) {
      res.writeHead(301, { location: `${path}/${new URL(req.url, 'http://host').search}` });
      res.end();
      return;
    }
    if (path.endsWith('/')) file = join(file, 'index.html');
    const ok = path.startsWith(root) && file.startsWith(DIST) && existsSync(file) && statSync(file).isFile();
    if (!ok) file = join(DIST, NOT_FOUND);
    res.writeHead(ok ? 200 : 404, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(existsSync(file) ? readFileSync(file) : '');
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  return { server, site: `http://127.0.0.1:${server.address().port}${root}` };
}

async function inBrowser() {
  const { chromium } = await import('playwright-core');
  const axe = readFileSync(resolve('node_modules/axe-core/axe.min.js'), 'utf8');
  const { server, site } = base ? { server: null, site: base } : await serve();
  const channel = process.env.AUDIT_CHANNEL ?? '';
  const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true });
  const live = model.entries.find((e) => e.status === 'live').id;
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  try {
    for (const width of [390, 1440]) for (const colorScheme of ['light', 'dark']) {
      const at = `404 page, ${width} px, ${colorScheme}`;
      const check = (ok, what) => { if (!ok) failures.push(`${at}: ${what}`); };
      const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme });
      const page = await context.newPage();
      const wrong = `${site}no/such/page`;
      page.on('response', (r) => check(r.status() < 400 || r.url() === wrong, `${r.url()} answered ${r.status()}`));
      page.on('pageerror', (e) => check(false, `threw ${e.message}`));
      const answer = await page.goto(wrong, { waitUntil: 'load' });
      check(answer.status() === 404, `answered ${answer.status()}`);
      check(page.url() === wrong, `forwarded a path that is no route to ${page.url()}`);
      const seen = await page.evaluate(() => ({
        title: document.title, over: document.documentElement.scrollWidth - innerWidth, dark: document.documentElement.classList.contains('dark'),
        low: [...document.querySelectorAll('main a')].filter((a) => a.getBoundingClientRect().height < 24).length,
        styled: getComputedStyle(document.querySelector('.btn-primary') ?? document.body).backgroundColor,
      }));
      check(seen.title.startsWith('Page not found'), `is titled ${seen.title}`);
      check(seen.over <= 0, `overflows by ${seen.over} px`);
      check(seen.dark === (colorScheme === 'dark'), 'does not follow the theme');
      check(seen.low === 0, `${seen.low} link(s) under 24 px`);
      check(seen.styled !== 'rgba(0, 0, 0, 0)', 'has no style');
      await page.evaluate(axe);
      const { violations } = await page.evaluate(() => globalThis.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }));
      for (const v of violations) check(false, `axe ${v.id}: ${v.nodes[0].target}`);
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `404-${width}-${colorScheme}.png`), fullPage: true });
      await page.click('.btn-primary');
      await page.waitForURL(`${site}#/`);
      check(await page.title() === 'algoglyph', `leads to a page titled ${await page.title()}`);
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `root-${width}-${colorScheme}.png`) });
      await context.close();
    }
    // the forwards, each in a context of its own: the documents loaded are the 404 page and the root
    for (const [typed, to] of [[`p/${live}/?seed=7`, `#/p/${live}?seed=7`], [`cs/p/${live}/?seed=7`, `cs/#/p/${live}?seed=7`], [`cs/collection/`, 'cs/#/collection'], [`p/${live}/`, null], ['nowhere/#/collection', '#/collection'], ['collection/', '#/collection'], [`p/${live}.html`, null], [NOT_FOUND, null]]) {
      const context = await browser.newContext();
      const page = await context.newPage();
      const documents = [];
      page.on('request', (r) => { if (r.isNavigationRequest()) documents.push(r.url()); });
      await page.goto(site + typed, { waitUntil: 'commit' }).catch(() => undefined); // replaced by the forward
      await page.waitForURL(site + (to ?? typed), { waitUntil: 'load' }).catch(() => undefined);
      await page.waitForTimeout(500);
      // the plate writes its own parameters into the address, after the route and seed it was given
      if (!page.url().startsWith(site + (to ?? typed))) failures.push(`404 page: ${typed} ended at ${page.url()}`);
      if (documents.length !== (to ? 2 : 1)) failures.push(`404 page: ${typed} loaded ${documents.length} documents: ${documents.join(' ')}`);
      await context.close();
    }
  } finally {
    await browser.close();
    server?.close();
    server?.closeAllConnections();
  }
}
if (!args.includes('--static')) await inBrowser();

for (const f of failures) console.error(`FAIL ${f}`);
log(`${failures.length} finding(s)`);
process.exit(failures.length ? 1 : 0);
