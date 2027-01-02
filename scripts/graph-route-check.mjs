#!/usr/bin/env node
// The algorithm graph route in a real browser (ADR 0032): a graph code of two euclid-gcd nodes
// (the second takes the first's gcd) is opened from a link, checked and run in the lab module, and
// its results are the real runtime's (gcd(gcd(1071, 462), 15) = 3 after 21). A code with a
// doctored digest and a graph whose binding does not fit its port are shown refused with the fault
// named, and axe (WCAG 2.2 AA) finds nothing on the page.
//
//   node scripts/graph-route-check.mjs [--dist dist]    exit 0 ok, 1 a failure, 2 no build
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { encodeGraph, graph } from '../src/contract/_node.mjs';
import { cover } from './lib/v8-coverage.mjs';

const args = process.argv.slice(2);
const DIST = resolve(args.includes('--dist') ? args[args.indexOf('--dist') + 1] : 'dist');
const failures = [];
const check = (ok, what) => { if (!ok) failures.push(what); };
const log = (m) => console.log(`graph-route-check: ${m}`);
if (!existsSync(join(DIST, 'index.html'))) { console.error(`graph-route-check: ${DIST}/index.html missing; run npx vite build`); process.exit(2); }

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

const nodes = [{ id: 'n1', type: 'algorithm.euclid-gcd', params: { a: 1071, b: 462 } }, { id: 'n2', type: 'algorithm.euclid-gcd', params: { b: 15 } }];
const good = await graph(nodes, [{ from: { node: 'n1', port: 'gcd' }, to: { node: 'n2', port: 'a' } }]);
const misfit = await graph(nodes, [{ from: { node: 'n1', port: 'steps' }, to: { node: 'n2', port: 'a' } }]);
const doctored = encodeGraph(good).slice(0, -6) + 'AAAAAA';

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const p = await context.newPage();
  await cover(p); // AUDIT_COVERAGE=<dir>: no other check opens a graph code, so its lines are counted here
  p.setDefaultTimeout(90_000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const state = () => p.evaluate(() => ({
    status: document.querySelector('[data-graph-status]')?.dataset.graphState,
    text: document.querySelector('[data-graph-status]')?.textContent ?? '',
    nodes: [...document.querySelectorAll('[data-graph-node]')].map((n) => n.dataset.graphNode),
    edges: [...document.querySelectorAll('[data-graph-edge]')].map((n) => n.textContent),
  }));

  // a link that carries a good code: opened, checked, run on the real runtime
  await p.goto(`${base}#/graph?g=${encodeURIComponent(encodeGraph(good))}`, { waitUntil: 'load' });
  await p.waitForSelector('[data-graph-status][data-graph-state]');
  let s = await state();
  check(s.status === 'ok' && /The graph holds: 2 node\(s\), 1 edge\(s\)/.test(s.text), `good code: ${s.status} ${s.text}`);
  check(s.nodes.join() === 'n1,n2' && s.edges.join() === 'n1.gcd → n2.a', `good code: nodes ${s.nodes}, edges ${s.edges}`);
  await p.click('[data-graph-run]');
  await p.waitForSelector('[data-graph-result="n2"]');
  const results = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-graph-result]')].map((r) => [r.dataset.graphResult, r.textContent])));
  check(/gcd = 21/.test(results.n1 ?? '') && /gcd = 3\b/.test(results.n2 ?? ''), `results ${JSON.stringify(results)}`);
  check((await p.evaluate(() => location.hash)).startsWith('#/graph?g='), 'the link does not keep the code');
  log(`ran: ${JSON.stringify(results)}`);
  await p.addScriptTag({ content: AXE });
  for (const x of await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`))) failures.push(`axe ${x}`);

  // a doctored code is refused before anything runs
  await p.goto(`${base}#/graph?g=${encodeURIComponent(doctored)}`, { waitUntil: 'load' });
  await p.reload({ waitUntil: 'load' });
  await p.waitForSelector('[data-graph-status][data-graph-state="refused"]');
  s = await state();
  check(/The code is refused/.test(s.text) && (await p.locator('[data-graph-run]').isDisabled()), `doctored: ${s.text}`);

  // a binding that does not fit its port is refused with the fault named, the nodes still shown
  await p.goto(`${base}#/graph?g=${encodeURIComponent(encodeGraph(misfit))}`, { waitUntil: 'load' });
  await p.reload({ waitUntil: 'load' });
  await p.waitForSelector('[data-graph-status][data-graph-state="refused"]');
  s = await state();
  check(/does not fit/.test(s.text) && s.nodes.join() === 'n1,n2' && (await p.locator('[data-graph-run]').isDisabled()), `misfit: ${s.text}`);
  check(errors.length === 0, `page errors ${errors.join(' | ')}`);
} finally { await browser.close(); server.close(); }
if (failures.length) { for (const f of failures) console.error(`graph-route-check: ${f}`); process.exit(1); }
log('a good code ran on the real runtime; a doctored code and a misfit binding were refused; axe clean');
