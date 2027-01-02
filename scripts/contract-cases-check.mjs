#!/usr/bin/env node
// Every contracted algorithm's reference cases in the IDE, in a real browser (ADR 0031): for each
// catalogue entry with a contract block, #/ide/<id> runs its cases on the edited-source runtime
// and the panel shows, per case, whether the oracle certifies the case itself (caseError) and
// whether the run matches it (src/contract/cases-view.ts). One code path for every package:
//   - each case row is certified, its wrong-expectation control refused, its run matched, and
//     their count is the cases.json count; each row carries a Use button, kept out of its text;
//   - each request cases.json lists as refused is shown refused by its declared validator;
//   - a planted wrong case (the reference-graph cost of dijkstra raised by one, served in place of
//     the site's own cases chunk) is shown as refused by the oracle and as a failing run;
//   - a planted admitted request (geofence-margin's point-out-of-range named as refused by the
//     shape precondition, which its input passes) is shown as let through and fails the summary;
//   - axe (WCAG 2.2 AA) finds nothing in the panel with its cases shown.
// A page that stops is a failure that says what it went through (scripts/lib/page-witness.mjs), at once,
// and the next package is checked; MAX_STOPPED of them are a broken site, and the rest is not waited for.
// A page whose script never arrives is planted, and its report has to name that request.
//
//   node scripts/contract-cases-check.mjs [--dist dist]    exit 0 ok, 1 a failure, 2 no build
// AUDIT_COVERAGE=<dir> records the V8 coverage of its pages for scripts/coverage.mjs.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { contractedIds } from './lib/contract.mjs';
import { witness } from './lib/page-witness.mjs';
import { cover } from './lib/v8-coverage.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const DIST = resolve(opt('--dist', 'dist'));
const failures = [];
const check = (ok, what) => { if (!ok) failures.push(what); };
const log = (m) => console.log(`contract-cases-check: ${m}`);
if (!existsSync(join(DIST, 'index.html'))) { console.error(`contract-cases-check: ${DIST}/index.html missing; run npx vite build`); process.exit(2); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  let file = join(DIST, path);
  if (file.startsWith(DIST) && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(DIST) || !existsSync(file)) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const AXE = readFileSync(resolve('node_modules/axe-core/axe.min.js'), 'utf8');
const ids = contractedIds(process.cwd());

/** What the IDE of a plate has come to, read in the page. */
const ideState = () => {
  const ide = document.querySelector('[data-ide]'), contract = document.querySelector('[data-ide-contract]');
  const text = (s) => document.querySelector(s)?.textContent ?? '';
  return {
    at: location.href, document: document.readyState, plate: ide?.dataset.idePlate ?? 'no IDE', record: ide?.dataset.ideReady ?? 'not read', file: ide?.dataset.ideLoaded ?? 'none open',
    contract: contract ? (contract.dataset.contractReady ?? 'mounted, its example not computed') : 'not mounted',
    says: [text('[data-ide-error-notice]:not(.hidden)'), text('[data-ide-away]:not(.hidden)')].filter(Boolean), worker: navigator.serviceWorker?.controller?.state ?? 'none',
  };
};
const MAX_STOPPED = 5;
let stopped = 0;
/** One page of `context` for `judge`; one that stops is a failure with its report, and the run goes on. */
const onPage = async (context, name, judge) => {
  const p = await context.newPage();
  const seen = witness(p);
  await cover(p);
  p.setDefaultTimeout(90_000);
  try {
    await judge(p, seen);
  } catch (e) {
    stopped++;
    failures.push(`${name}: stopped: ${e.message.split('\n')[0]}`);
    // at once: a job that is ended before the last line still says why
    for (const line of [e.message.split('\n')[0], ...await seen.says(ideState)]) console.error(`contract-cases-check: ${name}: ${line}`);
  } finally {
    await p.close();
  }
};
const open = async (p, id, timeout = 90_000) => {
  await p.goto(`${base}#/ide/${encodeURIComponent(id)}?file=${encodeURIComponent(`algorithms/${id}/algorithm.rhai`)}`, { waitUntil: 'load' });
  await p.waitForSelector(`[data-ide-plate="${id}"] [data-ide-contract][data-contract-ready="true"]`, { timeout });
  await p.evaluate(() => localStorage.clear());
};
const runCases = async (p) => {
  await p.click('[data-contract-cases]');
  await p.waitForSelector('[data-contract-cases-summary]', { timeout: 90_000 });
  return p.evaluate(() => ({
    summary: document.querySelector('[data-contract-cases-summary]')?.dataset.contractCasesSummary,
    summaryText: document.querySelector('[data-contract-cases-summary]')?.textContent ?? '',
    rows: [...document.querySelectorAll('[data-contract-case]')].map((r) => ({
      id: r.dataset.contractCase, state: r.dataset.state, certified: r.dataset.caseCertified,
      text: [...r.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join(''),
      use: r.querySelector('[data-contract-use-case]')?.getAttribute('data-contract-use-case') ?? null,
    })),
    refusals: [...document.querySelectorAll('[data-contract-refusal]')].map((r) => ({ id: r.dataset.contractRefusal, state: r.dataset.state, text: r.textContent })),
  }));
};

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  for (const id of ids) {
    if (stopped >= MAX_STOPPED) { failures.push(`${stopped} pages stopped: ${id} and those after it were not checked`); break; }
    await onPage(context, id, async (p, { errors }) => {
      await open(p, id);
      const file = JSON.parse(readFileSync(`algorithms/${id}/cases.json`, 'utf8'));
      const want = file.cases.map((c) => c.id);
      const wantRefused = (file.refused ?? []).map((r) => r.id);
      const got = await runCases(p);
      log(`${id}: ${got.summaryText}`);
      check(got.summary === 'ok', `${id}: the cases summary is ${got.summary} (${got.summaryText})`);
      check(got.rows.map((r) => r.id).join() === want.join(), `${id}: the rows are ${got.rows.map((r) => r.id).join()}, cases.json has ${want.join()}`);
      for (const r of got.rows) {
        check(r.state === 'ok' && r.certified === 'ok' && /case certified by the oracle; a wrong expectation refused; the run matches$/.test(r.text), `${id} case ${r.id}: ${r.text}`);
        check(r.use === r.id, `${id} case ${r.id}: its Use button names ${r.use}`);
      }
      check(got.refusals.map((r) => r.id).join() === wantRefused.join(), `${id}: the refused requests shown are ${got.refusals.map((r) => r.id).join()}, cases.json has ${wantRefused.join()}`);
      for (const r of got.refusals) check(r.state === 'ok' && /^ok .*: refused by /.test(r.text), `${id} refused request ${r.id}: ${r.text}`);
      await p.addScriptTag({ content: AXE });
      const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map((x) => `${x.id}: ${x.nodes[0]?.target.join(' ')}`));
      for (const x of v) failures.push(`${id}: axe ${x}`);
      check(errors.length === 0, `${id}: page errors ${errors.join(' | ')}`);
    });
  }

  // A correct answer with a malformed equal band: the package's own check and the replay refuse it,
  // no other property does, and the preview must not draw an impossible partition.
  if (ids.includes('partial-quicksort')) {
    await onPage(context, 'the malformed partition', async (p) => {
      await open(p, 'partial-quicksort');
      const source = readFileSync('algorithms/partial-quicksort/algorithm.rhai', 'utf8');
      const broken = source.replace('lt: lt, gt: gt', 'lt: hi + 1, gt: gt');
      check(broken !== source, 'the malformed partition was not planted');
      await p.locator('[data-ide-editor] .cm-content').click();
      await p.keyboard.press('ControlOrMeta+A');
      await p.keyboard.insertText(broken);
      await p.click('[data-contract-run]');
      await p.waitForSelector('[data-contract-verdict="violated"]', { timeout: 90_000 });
      const error = await p.locator('[data-contract-trace-error]').textContent();
      check(error?.includes('Invalid partition'), 'an impossible equal band reached the preview');
      check(await p.locator('[data-contract-own-check="failed"]').count() === 1,
        'the package\'s own check accepted an impossible equal band');
      check(await p.locator('[data-violation]').count() === 1,
        'the malformed partition changed the result: more than its replay is refused');
      check(await p.locator('[data-violation="partial-quicksort-replay"]').count() === 1,
        'replay accepted an impossible equal band');
      log(`planted partition: ${error}`);
    });
  }

  // a planted wrong case: the site's dijkstra cases chunk served with the reference cost raised
  if (ids.includes('dijkstra')) {
    // the service worker would serve the chunk from its precache, past the route: block it here
    const planting = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    await onPage(planting, 'the planted wrong case', async (p) => {
      let planted = false;
      await p.route(/\/assets\/cases-[^/]+\.js$/, async (route) => {
        const res = await route.fetch();
        let body = await res.text();
        if (body.includes('id:`dijkstra`') || body.includes('"id":"dijkstra"')) {
          const next = body.replace(/(id:`reference-graph`[\s\S]*?expect:\{status:`found`,cost:)10\b/, '$111');
          planted = next !== body;
          body = next;
        }
        await route.fulfill({ response: res, body, headers: { ...res.headers(), 'content-type': 'text/javascript' } });
      });
      await open(p, 'dijkstra');
      const got = await runCases(p);
      const row = got.rows.find((r) => r.id === 'reference-graph');
      log(`planted: ${row?.text}`);
      check(planted, 'the planted wrong case could not be written into the served cases chunk');
      check(got.summary === 'fail' && /the oracle refuses 1 as written/.test(got.summaryText), `planted: the summary says ${got.summaryText}`);
      check(row?.state === 'fail' && row?.certified === 'refused' && /case refused by the oracle: .*lower bound/.test(row.text) && /the run: cost 10, expected 11/.test(row.text), `planted: ${row?.text}`);
    });
    await planting.close();
  }

  // a planted admitted request: geofence-margin's point-out-of-range served as refused by the
  // shape precondition, which its in-domain ring passes, so the panel must show it let through
  if (ids.includes('geofence-margin')) {
    const planting = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    await onPage(planting, 'the planted admitted request', async (p) => {
      let planted = false;
      await p.route(/\/assets\/cases-[^/]+\.js$/, async (route) => {
        const res = await route.fetch();
        const body = await res.text();
        const next = body.replace(/((?:id:`|"id":")point-out-of-range[`"][\s\S]*?validator(?::`|":"))geofence-request-in-range/, '$1geofence-shape-in-domain');
        planted ||= next !== body;
        await route.fulfill({ response: res, body: next, headers: { ...res.headers(), 'content-type': 'text/javascript' } });
      });
      await open(p, 'geofence-margin');
      const got = await runCases(p);
      const r = got.refusals.find((x) => x.id === 'point-out-of-range');
      log(`planted refusal: ${r?.text}`);
      check(planted, 'the planted admitted request could not be written into the served cases chunk');
      check(r?.state === 'fail' && r.text === 'FAIL point-out-of-range: geofence-shape-in-domain lets the request through', `planted refusal: ${r?.text}`);
      check(got.summary === 'fail', `planted refusal: the summary says ${got.summary}`);
    });
    await planting.close();
  }

  // a planted page that never gets ready: its script gets no answer, and the report says so
  {
    const planting = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    const p = await planting.newPage(), seen = witness(p);
    await cover(p);
    await p.route('**/sources/files/**/algorithm.rhai', () => {});
    const late = await open(p, ids[0], 5000).then(() => null, (e) => e);
    const said = late ? (await seen.says(ideState)).join('\n') : 'it got ready';
    log(`planted silence: ${said.replaceAll('\n', '; ')}`);
    check(/^requests without an answer: \S+\/algorithm\.rhai \(\d+ ms\)$/m.test(said) && said.includes('"contract":"not mounted"'), `a page without its script is not explained: ${said}`);
    await p.unrouteAll({ behavior: 'ignoreErrors' });
    await planting.close();
  }
  await context.close();
} finally {
  await browser.close();
  server.close();
}
for (const f of failures) console.error(`contract-cases-check: FAIL ${f}`);
log(failures.length ? `${failures.length} failure(s)` : `${ids.length} contracted algorithm(s): every case certified, controlled and matched, every listed request refused in the browser; the planted wrong case refused, the planted admitted request let through`);
process.exit(failures.length ? 1 : 0);
