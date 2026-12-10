#!/usr/bin/env node
// Dijkstra's contract in the IDE, in a real browser (ADR 0031): the built site is served on
// 127.0.0.1 and #/ide/dijkstra is driven the way a reader drives it, by real clicks and real
// typing in the editor. It checks:
//   - the panel derives from the compiled contract: three modes, the graph-events view, Lean
//     labelled as a model proof that does not cover this Rhai, the runtime as AST re-execution;
//   - Run: the unedited script is judged clean by the independent oracle, conformance-tested, and
//     the graph is drawn from the events the script emitted (every operation, every vertex);
//   - an edit to the real Rhai (the stop at the target deleted) marks the old result stale until
//     it runs; then the picture follows the edit (more operations) and the oracle names
//     counters-match-strategy;
//   - the broken variant whose check() returns true passes its own check and is still refused,
//     with certified-by-potentials, settled-costs-are-final and graph-trace-replays named;
//   - Step: the slider seeks the trace; the caption says "Operation 2" and the URL holds the mode
//     and the step; axe (WCAG 2.2 AA) finds nothing and the page does not overflow at 390 or 1440 px;
//   - Maximise fills the viewport, Escape restores it in the IDE; no request leaves the site.
//
//   node scripts/ide-dijkstra-check.mjs [--dist dist] [--shots dir]   exit 0 ok, 1 a failure, 2 no build
// AUDIT_COVERAGE=<dir> records the V8 coverage of its pages for scripts/coverage.mjs, as the gate does.
// Superseded by the browser gate's generic contract walk once it reads walk data from the contract.
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { cover } from './lib/v8-coverage.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const DIST = resolve(opt('--dist', 'dist'));
const SHOTS = opt('--shots', '');
const ID = 'dijkstra';
const FILE = `algorithms/${ID}/algorithm.rhai`;
const EDIT = { find: '        if u == t {\n            break;\n        }\n', replace: '        // the stop at the target is removed\n' };
const LIE = ['certified-by-potentials', 'settled-costs-are-final', 'graph-trace-replays'];
const failures = [];
const check = (ok, what) => { if (!ok) failures.push(what); };
const log = (m) => console.log(`ide-dijkstra-check: ${m}`);
if (!existsSync(join(DIST, 'index.html'))) { console.error(`ide-dijkstra-check: ${DIST}/index.html missing; run npx vite build`); process.exit(2); }
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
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
const contract = JSON.parse(readFileSync(join(DIST, `contracts/${ID}.json`), 'utf8'));
const AXE = readFileSync(resolve('node_modules/axe-core/axe.min.js'), 'utf8');

const snap = (p) => p.evaluate(() => {
  const el = document.querySelector('[data-ide-contract]');
  const svg = el?.querySelector('[data-contract-svg]');
  return {
    fresh: el?.dataset.contractFresh,
    verdict: el?.querySelector('[data-contract-verdict]')?.dataset.contractVerdict,
    violations: [...(el?.querySelectorAll('[data-violation]') ?? [])].map((x) => x.dataset.violation),
    frames: svg ? Number(svg.dataset.contractFrames) : undefined,
    shown: svg ? Number(svg.dataset.contractShown) : undefined,
    vertices: svg ? svg.querySelectorAll('[data-vertex]').length : 0,
    settled: svg ? svg.querySelectorAll('[data-state="settled"]').length : 0,
    own: el?.querySelector('[data-contract-own-check]')?.dataset.contractOwnCheck,
    epistemic: el?.querySelector('[data-epistemic]')?.dataset.epistemic,
    stale: Boolean(el?.querySelector('[data-stale]')),
    caption: el?.querySelector('[data-contract-caption]')?.textContent ?? '',
  };
});
const waitFresh = (p, v = 'true') => p.waitForFunction((want) => document.querySelector('[data-ide-contract]')?.dataset.contractFresh === want
  && document.querySelector('[data-contract-verdict]')?.dataset.contractVerdict !== 'none', v, { timeout: 90_000 });
const open = async (p, theme = 'dark') => {
  await p.goto(`${base}#/ide/${ID}?file=${encodeURIComponent(FILE)}${theme === 'light' ? '&theme=light' : ''}`, { waitUntil: 'load' });
  await p.waitForSelector('[data-ide-contract][data-contract-ready="true"]', { timeout: 90_000 });
};
const axe = async (p, where) => {
  await p.addScriptTag({ content: AXE });
  const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map((x) => `${x.id}: ${x.nodes[0]?.target.join(' ')}`));
  for (const x of v) failures.push(`${where}: axe ${x}`);
};
const overflow = async (p, where) => check(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), `${where}: the page overflows horizontally`);
const replaceSource = async (p, text) => {
  await p.locator('[data-ide-editor] .cm-content').click();
  await p.keyboard.press('ControlOrMeta+A');
  await p.keyboard.insertText(text);
};

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const p = await context.newPage();
  await cover(p);
  p.setDefaultTimeout(90_000);
  const outside = [];
  p.on('request', (r) => { const u = r.url(); if (!u.startsWith(base) && !/^(blob|data):/.test(u)) outside.push(u); });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await open(p);
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'load' });
  await p.waitForSelector('[data-ide-contract][data-contract-ready="true"]');
  // the script the site serves for the IDE (CodeMirror's DOM drops the line breaks)
  const rec = await (await fetch(`${base}sources/plates/${ID}.json`)).json();
  const original = await (await fetch(new URL(rec.files[FILE].url, base).href)).text();
  check(original === readFileSync(FILE, 'utf8'), 'the site serves another algorithm.rhai than the repository');
  check((await p.locator('[data-ide-editor] .cm-content').textContent()).includes("Dijkstra's algorithm"), 'the editor does not hold the dijkstra package');

  // the panel, derived from the compiled contract
  const modes = await p.$$eval('[data-contract-mode-button]', (bs) => bs.map((b) => b.dataset.contractModeButton));
  check(modes.join() === 'run,live,step', `the modes are ${modes.join()}`);
  await p.locator('[data-contract-evidence] summary').click();
  const lean = await p.locator('[data-contract-lean]').textContent();
  check(/model proof/i.test(lean) && /not this Rhai/i.test(lean), `Lean is not labelled a model proof of not this Rhai: ${lean}`);
  check(/AST/.test(await p.locator('[data-contract-runtime-note]').textContent()), 'the runtime note does not say AST re-execution');
  check((await p.getAttribute('[data-contract-step]', 'aria-label')) === 'Operation to show', 'the step slider is not labelled by the graph view');
  const exercises = await p.$$eval('[data-contract-exercise]', (bs) => bs.map((b) => b.dataset.contractExercise));
  check(exercises.join() === contract.declarations.pedagogy.exercises.map((e) => e.id).join(), `exercises ${exercises.join()} are not the contract's`);

  // Run: the unedited script
  await p.click('[data-contract-run]');
  await waitFresh(p);
  const run = await snap(p);
  if (run.verdict !== 'ok') log(`the unedited run: ${await p.locator('[data-contract-verdict]').textContent()} | input ${await p.evaluate(() => JSON.stringify([...document.querySelectorAll('[data-contract-controls] input, [data-contract-controls] textarea')].map((x) => [x.getAttribute('data-contract-input') ?? x.name, x.value.slice(0, 80)])))}`);
  log(`run: ${run.frames} operations, ${run.vertices} vertices, ${run.settled} settled, verdict ${run.verdict}, ${run.epistemic}`);
  check(run.verdict === 'ok' && run.epistemic === 'conformance-tested', `the unedited run is ${run.verdict}, ${run.epistemic}`);
  check(run.frames > 0 && run.shown === run.frames, `the picture shows ${run.shown} of ${run.frames} operations`);
  check(run.vertices === 7 && run.settled === 5, `the graph has ${run.vertices} vertices and ${run.settled} settled; the reference graph has 7 and settles 5`);
  check(/operations in the trace the script emitted/.test(run.caption), `caption: ${run.caption}`);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/ide-dijkstra-run.png` });

  // the reference cases, run in the page on the edited-source runtime and matched by the oracle
  await p.click('[data-contract-cases]');
  await p.waitForSelector('[data-contract-cases-summary]');
  const casesOk = await p.getAttribute('[data-contract-cases-summary]', 'data-contract-cases-summary');
  const caseRows = await p.locator('[data-contract-case]').count();
  log(`reference cases: ${caseRows} run, ${casesOk}`);
  check(casesOk === 'ok' && caseRows === JSON.parse(readFileSync(`algorithms/${ID}/cases.json`, 'utf8')).cases.length, `the reference cases in the page: ${caseRows} rows, ${casesOk}`);

  // a request of the reader's own: a self-loop, a zero cost and parallel edges, typed as JSON
  const own = { edges: [{ from: 'S', to: 'S', cost: 0 }, { from: 'S', to: 'A', cost: 0 }, { from: 'A', to: 'B', cost: 0.25 }, { from: 'S', to: 'B', cost: 0.5 }, { from: 'S', to: 'B', cost: 0.25 }], start: 'S', target: 'B' };
  await p.fill('[data-contract-input="edges"]', JSON.stringify(own.edges));
  await p.fill('[data-contract-input="start"]', own.start);
  await p.fill('[data-contract-input="target"]', own.target);
  await p.click('[data-contract-run]');
  await waitFresh(p);
  const mine = await snap(p);
  check(mine.verdict === 'ok' && mine.vertices === 3, `the reader's own graph: ${mine.verdict}, ${mine.vertices} vertices`);
  check(await p.locator('circle[data-edge="0"]').count() === 1, 'the self-loop is not drawn as a loop');
  await p.click('[data-contract-discard]');
  await open(p);

  // edit the real Rhai: no stop at the target
  const edited = original.replace(EDIT.find, EDIT.replace);
  check(edited !== original, 'the editor text does not hold the stop at the target');
  await replaceSource(p, edited);
  await waitFresh(p, 'false');
  const stale = await snap(p);
  check(stale.stale && stale.fresh === 'false', 'after the edit the old result is not marked stale');
  await p.keyboard.press('ControlOrMeta+Enter');
  await waitFresh(p);
  const after = await snap(p);
  log(`edited run: ${after.frames} operations, violations ${after.violations.join(', ')}`);
  check(after.frames > run.frames, `the picture did not follow the edit: ${after.frames} operations, ${run.frames} before`);
  check(after.verdict === 'violated' && after.violations.includes('counters-match-strategy'), `the oracle did not name counters-match-strategy: ${after.violations.join()}`);
  check(after.epistemic === 'not-verified', `an edit that breaks the contract is labelled ${after.epistemic}`);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/ide-dijkstra-edited.png` });

  // the broken variant whose check() lies
  await p.click('[data-contract-exercise="check-lies"]');
  await p.click('[data-contract-run]');
  await waitFresh(p);
  const lie = await snap(p);
  log(`check-lies: own check ${lie.own}, violations ${lie.violations.join(', ')}`);
  check(lie.own === 'passed' && lie.verdict === 'violated', `the lying check() is ${lie.own}, the oracle says ${lie.verdict}`);
  for (const x of LIE) check(lie.violations.includes(x), `the oracle did not name ${x} for check-lies`);

  // Step through the real script's trace
  await p.click('[data-contract-reset]');
  await p.click('[data-contract-mode-button="step"]');
  await p.click('[data-contract-run]');
  await waitFresh(p);
  await p.locator('[data-contract-step]').fill('1');
  await p.waitForFunction(() => document.querySelector('[data-contract-svg]')?.dataset.contractShown === '1');
  check((await snap(p)).caption.includes('push A at 0 onto the frontier (') && (await snap(p)).caption.endsWith('entry).'), 'the first operation is not captioned as a push');
  // the stale drop of the reference run, found by stepping the trace, not by a typed index
  let staleAt = 0;
  for (let n = 2; n <= run.frames && !staleAt; n++) {
    await p.locator('[data-contract-step]').fill(String(n));
    await p.waitForFunction((k) => document.querySelector('[data-contract-svg]')?.dataset.contractShown === String(k), n);
    if ((await snap(p)).caption.includes('drop a stale entry of D')) staleAt = n;
  }
  check(staleAt > 0, 'no operation of the reference run is captioned as the stale drop of D');
  await p.locator('[data-contract-step]').fill('2');
  await p.waitForFunction(() => document.querySelector('[data-contract-svg]')?.dataset.contractShown === '2');
  const st = await snap(p);
  const hash = await p.evaluate(() => location.hash);
  log(`step 2: ${st.caption}`);
  check(st.caption.startsWith('Operation 2 of') && /settle A at cost 0/.test(st.caption), `step caption: ${st.caption}`);
  check(st.settled === 1, `after two operations ${st.settled} vertices are settled, not 1`);
  check(hash.includes('mode=step') && hash.includes('step=2'), `the URL does not hold the step: ${hash}`);
  await p.click('[data-contract-step-next]');
  await p.waitForFunction(() => document.querySelector('[data-contract-svg]')?.dataset.contractShown === '3');
  check(await p.locator('[data-relaxing="improved"]').count() === 1, 'the third operation does not draw the improving relaxation');
  await axe(p, 'dark 1440 step');
  await overflow(p, 'dark 1440 step');

  // Maximise, then Escape restores without leaving the IDE
  await p.click('[data-contract-max]');
  check(await p.evaluate(() => { const r = document.querySelector('[data-ide-contract]').getBoundingClientRect(); return r.width >= innerWidth - 2 && r.height >= innerHeight - 2; }), 'Maximise does not fill the viewport');
  await p.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
  await p.keyboard.press('Escape');
  check(await p.evaluate(() => !document.querySelector('[data-ide-contract]')?.hasAttribute('data-max') && !!document.querySelector('[data-ide]')), 'Escape did not restore the panel inside the IDE');
  await p.click('[data-contract-discard]');
  check(outside.length === 0, `requests left the site: ${outside.slice(0, 3).join(', ')}`);
  check(errors.length === 0, `page errors: ${errors.slice(0, 3).join(' | ')}`);
  await context.close();

  // light theme on a phone: the panel runs, passes axe and does not overflow
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light' });
  const q = await phone.newPage();
  await cover(q);
  q.setDefaultTimeout(90_000);
  await open(q, 'light');
  await q.click('[data-contract-run]');
  await waitFresh(q);
  check((await snap(q)).verdict === 'ok', 'the light 390 px run is not clean');
  await axe(q, 'light 390');
  await overflow(q, 'light 390');
  await phone.close();
} finally {
  await browser.close();
  server.close();
}
for (const f of failures) console.error(`ide-dijkstra-check: FAIL ${f}`);
log(failures.length ? `${failures.length} failure(s)` : 'the dijkstra contract holds in the browser');
process.exit(failures.length ? 1 : 0);
