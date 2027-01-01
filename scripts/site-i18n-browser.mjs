#!/usr/bin/env node
// The bilingual site in a real browser (rule project.bilingual-site), at phone and desktop width:
//   node scripts/site-i18n-browser.mjs --dist dist        the build, served as Pages serves it
//   node scripts/site-i18n-browser.mjs --url <site>/      production
// The switch leads to the other language and keeps the open plate and its seed; the Czech app speaks
// Czech in its frame and its catalogue; a route's page reads without JavaScript, shows its card and
// opens the app; no page scrolls sideways, throws, or loads a file that is not there.
// SHOTS=<folder> keeps a screenshot of each step.
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { readUi } from './lib/site-i18n.mjs';

const args = process.argv.slice(2);
const value = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const DIST = resolve(value('--dist') ?? 'dist');
const SHOTS = process.env.SHOTS;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain' };
const failures = [];

async function serve() {
  const root = '/algoglyph/';
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://host');
    const path = decodeURIComponent(url.pathname);
    let file = join(DIST, path.startsWith(root) ? path.slice(root.length) : 'none');
    if (!path.endsWith('/') && existsSync(join(file, 'index.html'))) { res.writeHead(301, { location: `${path}/${url.search}` }).end(); return; }
    if (path.endsWith('/')) file = join(file, 'index.html');
    const ok = file.startsWith(DIST) && existsSync(file) && statSync(file).isFile();
    res.writeHead(ok ? 200 : 404, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(ok ? readFileSync(file) : '');
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  return { server, site: `http://127.0.0.1:${server.address().port}${root}` };
}

const { server, site } = value('--url') ? { site: value('--url') } : await serve();
const channel = process.env.AUDIT_CHANNEL ?? '';
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true });
const h1 = 'See how an algorithm works.';
const cs = readUi(process.cwd(), 'cs').texts;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

async function at(width) {
  const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  const check = (ok, what) => { if (!ok) failures.push(`${width} px: ${what}`); };
  page.on('pageerror', (e) => check(false, `${page.url()} threw ${e.message}`));
  page.on('response', (r) => check(r.status() < 400, `${r.url()} answered ${r.status()}`));
  const step = async (name) => {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(over <= 0, `${name} scrolls sideways by ${over} px`);
    if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}-${width}.png`) });
  };
  const head = async (want, lang) => {
    await page.locator('h1', { hasText: want.slice(0, 24) }).first().waitFor({ timeout: 60000 }).catch(() => check(false, `${page.url()} shows no heading "${want}"`));
    check(await page.evaluate(() => document.documentElement.lang) === lang, `${page.url()} is not in ${lang}`);
  };
  await page.goto(site); await head(h1, 'en'); await step('home-en');
  await page.locator('[data-lang-switch] [data-lang="cs"]').first().click();
  await page.waitForURL(`${site}cs/**`); await head(cs[h1], 'cs'); await step('home-cs');
  await page.goto(`${site}cs/#/p/quicksort?seed=7`);
  await page.getByText('Rozdělí pole podle klíče').first().waitFor({ timeout: 60000 }).catch(() => check(false, 'the Czech plate has no Czech summary'));
  await step('plate-cs');
  await page.locator('[data-lang-switch] [data-lang="en"]').first().click();
  await page.waitForURL(/\/algoglyph\/(?!cs\/).*#\/p\/quicksort\?.*seed=7/, { timeout: 60000, waitUntil: 'commit' }).catch(() => check(false, `the switch lost the plate or its seed: ${page.url()}`));
  for (const [dir, lang] of [['', 'en'], ['cs/', 'cs']]) {
    await page.goto(`${site}${dir}p/quicksort/`); await head('Quicksort', lang); await step(`page-${lang}`);
    const card = await page.evaluate(async (base) => {
      const image = new Image();
      image.src = base + new URL(document.querySelector('meta[property="og:image"]').content).pathname.replace(/^\/algoglyph\//, '');
      await image.decode().catch(() => undefined);
      return [image.naturalWidth, image.naturalHeight].join('x');
    }, site);
    check(card === '1200x630', `the ${lang} page's preview card is ${card}`);
    const low = await page.evaluate(() => [...document.querySelectorAll('[data-lang-switch] a, main a.btn-primary')].filter((a) => a.getBoundingClientRect().height < 44).length);
    check(low === 0, `${low} control(s) of the ${lang} page under 44 px`);
    await page.locator('[data-open-app]').click();
    await page.waitForURL(`${site}${dir}#/p/quicksort**`, { timeout: 60000, waitUntil: 'commit' }).catch(() => check(false, `the ${lang} page's button led to ${page.url()}`));
  }
  await page.goto(`${site}cs/p/quicksort/?seed=9`, { waitUntil: 'commit' }).catch(() => undefined);
  await page.waitForURL(/\/cs\/#\/p\/quicksort\?.*seed=9/, { timeout: 60000, waitUntil: 'commit' }).catch(() => check(false, `an address with a seed stayed at ${page.url()}`));
  await context.close();
}

try { await Promise.all([390, 1280].map(at)); } catch (e) { failures.push(String(e.message).split('\n')[0]); } finally { await browser.close(); server?.close(); server?.closeAllConnections(); }
for (const f of failures) console.error(`FAIL ${f}`);
console.log(`site-i18n-browser: ${failures.length} finding(s)`);
process.exit(failures.length ? 1 : 0);
