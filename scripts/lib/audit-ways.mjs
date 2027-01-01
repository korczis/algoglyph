// The browser gate's `ways` section, once per run in the dark desktop pass: ways through the site
// that no other section takes, each ending in what a reader sees.
//   auditShare     Copy link on a plate copies the address of the plate's own page, which a link
//                  preview can read, with the seed kept, and that address opens the plate
//   auditCharts    a chart is read as a table and drawn again, and a plate whose kernels count
//                  rounds draws them on a chart of their own
//   auditDiagrams  a diagram whose library did not arrive keeps its source and is drawn when it is
//                  asked for again; a picture in a document of the repository is shown
//   auditRetry     the code of a plate opens although the first request after the network came back
//                  fails: a browser says "online" a moment before a request gets through
//   auditOfflineCode (audit-offline-code.mjs) without a network, code and files never read here say so
//                  in the reader's language, ask for nothing and open by themselves once it is back
//   auditOfflineIde (audit-offline-ide.mjs) the same in the IDE: an unread plate and an unread file,
//                  shown again, closed and left while they wait, and the script beside them
//   auditLattice   a reader picks lines on a lattice instead of random ones: pairs of them now share a
//                  plane, which no pair of the random lines does
//   auditBlocks    a block with a choice and a number as input computes from another block's number;
//                  the editor offers the block's own names; a graph whose block declares an unknown
//                  control or a choice it does not offer, or that runs in a circle, is refused by name
import { spawnSync } from 'node:child_process';
import { auditOfflineCode } from './audit-offline-code.mjs';
import { auditOfflineIde } from './audit-offline-ide.mjs';

const WAIT = 60000;
const until = (p, fn, arg, timeout = WAIT) => p.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => true, () => false);

export async function auditShare({ p, base, id, where, fail }) {
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  await p.goto(`${base}#/p/${id}?seed=7`, { waitUntil: 'load' });
  const button = p.getByRole('button', { name: 'Copy link', exact: true });
  await button.first().waitFor({ timeout: WAIT });
  await p.evaluate(() => navigator.clipboard.writeText(''));
  await button.first().click();
  if (!(await until(p, () => navigator.clipboard.readText().then((t) => t !== '')))) { fail(where, 'Copy link copied nothing'); return; }
  const copied = await p.evaluate(() => navigator.clipboard.readText());
  if (!copied.startsWith(`${base}p/${id}/?`) || !/[?&]seed=7(&|$)/.test(copied)) { fail(where, `Copy link copied ${copied.slice(0, 160)}, not the plate's own page with its seed`); return; }
  await p.goto(copied, { waitUntil: 'load' });
  if (!(await until(p, (want) => location.hash.startsWith(want) && /[?&]seed=7(&|$)/.test(location.hash), `#/p/${id}`))) { fail(where, `the copied address opened ${p.url()}`); return; }
  // the address is written by the page's own redirect: the plate itself has to be there too
  if (!(await button.first().waitFor({ timeout: WAIT }).then(() => true, () => false))) fail(where, `the copied address ${p.url()} shows no plate`);
}

export async function auditCharts({ p, base, id, lab, where, fail }) {
  await p.goto(`${base}#/p/${id}`, { waitUntil: 'load' });
  if (!(await until(p, () => document.querySelector('#chart-rounds canvas, #chart-rounds svg')))) { fail(where, `${id} draws no chart of its rounds`); return; }
  const panel = p.locator('.chart-panel', { has: p.locator('#chart-rounds') });
  const table = panel.locator('table');
  await panel.getByRole('button', { name: 'Table', exact: true }).click();
  await table.waitFor({ state: 'visible', timeout: WAIT });
  if (!(await until(p, () => document.querySelector('#chart-rounds')?.closest('.chart-panel')?.querySelectorAll('tbody tr').length > 0))) fail(where, 'the table of a chart has no row');
  if (await p.locator('#chart-rounds').isVisible()) fail(where, 'the chart stays beside its table');
  await panel.getByRole('button', { name: 'Chart', exact: true }).click();
  await p.locator('#chart-rounds').waitFor({ state: 'visible', timeout: WAIT });
  if (await table.isVisible()) fail(where, 'the table stays beside its chart');
  if (!(await until(p, () => { const c = document.querySelector('#chart-rounds canvas, #chart-rounds svg'); return c && c.getBoundingClientRect().width > 100; }))) fail(where, 'the chart is not drawn again');
  // the lab that compares the kernel with others measures their rounds on a chart of its own too
  await p.goto(`${base}#/lab/${lab}?seed=4242`, { waitUntil: 'load' });
  await p.reload({ waitUntil: 'load' });
  // it opens on its first group of kernels, which may count none: the reader picks the networks
  const groups = p.locator('select', { has: p.locator('option', { hasText: 'All kernels' }) }).first();
  await groups.waitFor({ state: 'visible', timeout: WAIT });
  const networks = (await groups.locator('option').allTextContents()).find((o) => /network/i.test(o));
  if (!networks) { fail(where, `the lab ${lab} offers no group of sorting networks`); return; }
  await groups.selectOption({ label: networks });
  if (!(await until(p, () => document.querySelector('#chart-rounds canvas, #chart-rounds svg')))) fail(where, `the lab ${lab} draws no chart of its kernels' rounds`);
}

export async function auditDiagrams({ p, base, id, where, fail }) {
  // the build may keep it in a folder of its own (assets/diagrams/)
  const LIBRARY = /\/assets\/(?:[^/]+\/)*mermaid\.core[^/]*\.js/;
  let refused = 0;
  await p.route(LIBRARY, (r) => { refused++; return r.abort(); });
  // a figure is pending before it is first drawn as well: what it was in between tells the two apart
  await p.addInitScript((key) => {
    // a lost chunk reloads the page once (src/core/offline.ts; audit-update.mjs holds that): here one
    // document has to see the failure and the second asking, so the reload counts as just done
    sessionStorage.setItem(key, String(Date.now()));
    window.__tried = false;
    new MutationObserver((ms) => { for (const m of ms) if (m.target.dataset.mermaid === 'drawing') window.__tried = true; })
      .observe(document, { subtree: true, attributes: true, attributeFilter: ['data-mermaid'] });
  }, 'algoglyph-stale-chunk-reload');
  await p.goto(`${base}#/ide/${id}?file=algorithms/${id}/README.md`, { waitUntil: 'load' });
  const drawing = '[data-ide-preview] [data-mermaid]';
  if (!(await until(p, (s) => document.querySelector(s), drawing))) { fail(where, 'the document shows no diagram'); return; }
  if (!(await until(p, (s) => {
    const figs = [...document.querySelectorAll(s)];
    const words = (x) => (x ?? '').replace(/\s+/g, '');
    return window.__tried && figs.length > 0 && figs.every((f) => f.dataset.mermaid === 'pending' && words(f.dataset.mermaidSource) && words(f.querySelector('pre code')?.textContent) === words(f.dataset.mermaidSource));
  }, drawing)) || !refused) {
    fail(where, `without its library (${refused} request(s) refused) a diagram does not keep its source`);
  }
  await p.unroute(LIBRARY);
  await p.click('[data-ide-theme-toggle]');
  if (!(await until(p, (s) => { const figs = [...document.querySelectorAll(s)]; return figs.length > 0 && figs.every((f) => f.dataset.mermaid === 'drawn' && f.querySelector('svg')); }, drawing))) fail(where, 'a diagram is not drawn once its library arrives');
  // a document of the repository may show a picture; one from anyone may not (auditProse, audit-book.mjs)
  const file = `algorithms/${id}/i18n/README.en.md`;
  await p.route(`**/${file}`, async (r) => {
    const got = await r.fetch();
    return r.fulfill({ response: got, body: `${await got.text()}\n\n![a square](data:image/gif;base64,R0lGODlhAQABAAAAACw= "drawn")\n` });
  });
  await p.goto(`${base}#/ide/${id}?file=${file}`, { waitUntil: 'load' });
  await p.reload({ waitUntil: 'load' });
  if (!(await until(p, () => document.querySelector('[data-ide-preview] img[alt="a square"][title="drawn"]')))) fail(where, 'a document of the repository does not show its picture');
}

export async function auditRetry({ p, base, id, where, fail }) {
  // the browser's own word for the network, so that the page's other files still arrive
  await p.addInitScript(() => { window.__online = false; Object.defineProperty(Navigator.prototype, 'onLine', { get: () => window.__online }); });
  await p.goto(`${base}#/p/${id}`, { waitUntil: 'load' });
  if (!(await until(p, () => document.querySelector('[data-try-away]')))) { fail(where, `#/p/${id} does not say that its code waits for the network`); return; }
  let failed = 0;
  await p.route(`**/sources/plates/${id}.json`, (r) => (failed++ ? r.continue() : r.abort()));
  await p.evaluate(() => { window.__online = true; window.dispatchEvent(new Event('online')); });
  if (!(await until(p, () => document.querySelector('[data-try-shell] [data-shell]') && !document.querySelector('[data-try-away]')))) fail(where, 'the code does not open after a request that failed');
  if (failed < 2) fail(where, `the control: ${failed} request(s) were made, not a failed one and another`);
}

export async function auditLattice({ p, base, id, where, fail }) {
  const COPLANAR = '[data-readout="Coplanar pairs"]';
  // eight times the pace: on a loaded machine without a graphics card the run takes longer than a check waits
  const pairs = async (query) => {
    await p.goto(`${base}#/p/${id}?seed=4242&pace=8&${query}`, { waitUntil: 'load' });
    await p.reload({ waitUntil: 'load' });
    // the run is over when every pair has its side product: 20 · 19 / 2
    if (!(await until(p, () => /(^|\D)190(\D|$)/.test(document.querySelector('[data-readout="Side products"]')?.textContent ?? '')))) { fail(where, `${id}?${query} does not compare its 190 pairs`); return NaN; }
    return Number((await p.textContent(COPLANAR)).replace(/\D/g, ''));
  };
  const [random, lattice] = [await pairs('shape=skew-lines&n=20'), await pairs('shape=lattice-lines&n=20')];
  if (!(random === 0 && lattice > 0)) fail(where, `${random} pairs of random lines and ${lattice} pairs on the lattice share a plane`);
}

const LEVEL = `//! # Level
//!
//! Halves or keeps a number.

fn example() {
    #{ level: 2.0, mode: "half" }
}

fn meta() {
    #{
        params: #{ level: #{ port: true }, mode: #{ options: ["half", "whole"] } },
    }
}

fn run(input) {
    #{ kept: if input.mode == "half" { input.level / 2.0 } else { input.level } }
}
`;

export async function auditBlocks({ p, base, where, fail }) {
  const flow = (args, input) => {
    const r = spawnSync(process.execPath, ['scripts/flow.mjs', ...args], { encoding: 'utf8', input, maxBuffer: 1 << 26 });
    try { return JSON.parse(r.stdout); } catch { throw new Error(`flow ${args.join(' ')}: ${r.stderr || r.stdout}`); }
  };
  const preset = flow(['preset', 'function']);
  const number = preset.nodes.find((n) => n.id === 'function').state.contract.outputs.find((o) => o.kind === 'scalar').id;
  const made = flow(['function', '-'], LEVEL);
  const level = { ...(made.node ?? made), id: 'level' };
  const twin = { ...level, id: 'twin' };
  const edge = (a, b, c, d) => ({ from: { node: a, port: b }, to: { node: c, port: d } });
  const graph = { ...preset, nodes: [...preset.nodes, level], edges: [...preset.edges.filter((e) => e.to.node !== 'readout'), edge('function', number, 'level', 'level'), edge('level', 'readouts', 'readout', 'in')] };
  const load = async (doc) => {
    await p.setInputFiles('#flow-import', { name: 'graph.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) });
  };
  const refusedFor = async (doc, why, what) => {
    await load(doc);
    if (!(await until(p, (s) => new RegExp(s).test(document.querySelector('[data-flow-status]')?.textContent ?? ''), why.source, 10000))) fail(where, `${what} said: ${await p.textContent('[data-flow-status]')}`);
  };
  const status = (id) => `[data-node="${id}"] [data-flow-badge]`;

  await p.goto(`${base}#/flow?preset=function`, { waitUntil: 'load' });
  if (!(await until(p, (s) => document.querySelector(s)?.dataset.status === 'done', status('function')))) { fail(where, 'the function example did not run'); return; }

  const withParam = (change) => { const d = structuredClone(graph); const n = d.nodes.at(-1); change(n.state.contract.params.find((x) => x.key === 'mode')); return d; };
  await refusedFor(withParam((x) => { x.kind = 'dial'; }), /parameter mode is of no known kind/, 'a control of an unknown kind');
  await refusedFor(withParam((x) => { x.value = 'third'; }), /parameter mode is not a choice/, 'a choice that is not offered');
  await refusedFor({ ...preset, nodes: [...preset.nodes, level, twin], edges: [edge('level', 'kept', 'twin', 'level'), edge('twin', 'kept', 'level', 'level')] }, /a cycle Level → Level/, 'a graph that runs in a circle');

  await load(graph);
  if (!(await until(p, (s) => document.querySelector(s), '[data-node="level"]', 10000))) { fail(where, `the graph with a choice was not read: ${await p.textContent('[data-flow-status]')}`); return; }
  await p.click('[data-node="level"]');
  await p.click('[data-flow-code-allow]');
  if (!(await until(p, (s) => document.querySelector(s)?.dataset.status === 'done', status('level')))) fail(where, `a block fed by a number is ${await p.getAttribute(status('level'), 'data-status')}`);
  // half of what the first block sends, by the command line's run of the same graph
  const sent = flow(['run', '-', '--trust'], JSON.stringify(graph)).nodes.find((n) => n.id === 'function').outputs[number].value;
  const kept = Number(await p.getAttribute('[data-flow-readout] td', 'data-value'));
  if (!Number.isFinite(kept) || Math.abs(kept - sent / 2) > 1e-9) fail(where, `a block given ${sent} shows ${kept}, not its half`);

  // the editor offers what the block reads
  const editor = '[data-flow-code] .cm-content';
  await p.click('[data-flow-tab="code"]');
  await p.waitForSelector(editor, { timeout: WAIT });
  await p.click(editor);
  await p.keyboard.press('ControlOrMeta+End');
  await p.keyboard.type('input');
  await p.keyboard.press('Control+Space');
  if (!(await until(p, () => ['input.level', 'input.mode'].every((n) => [...document.querySelectorAll('.cm-tooltip-autocomplete li')].some((l) => l.textContent.includes(n))), null, 10000))) {
    fail(where, `the editor offers ${JSON.stringify(await p.$$eval('.cm-tooltip-autocomplete li', (ls) => ls.slice(0, 6).map((l) => l.textContent)))}, not the block's names`);
  }
}

/** Every way, each in a page of its own: one that stops is a finding, and the next one runs. */
export async function auditWays({ browser, base, label, fail, cover, log, plate, rounds, lab }) {
  const ways = [
    ['share', auditShare, { id: plate }], ['charts', auditCharts, { id: rounds, lab }], ['diagrams', auditDiagrams, { id: plate }],
    ['retry', auditRetry, { id: plate }], ['offline code', auditOfflineCode, { id: plate }], ['offline ide', auditOfflineIde, { id: plate, other: 'euclid-gcd' }], ['lattice', auditLattice, { id: 'plucker-coordinates' }],
    ['blocks', auditBlocks, {}],
  ];
  for (const [name, way, more] of ways) {
    const where = `${label} ways ${name}`;
    log(where);
    // no worker: it would answer the requests that a way refuses on purpose
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', serviceWorkers: 'block' });
    try {
      const p = await c.newPage();
      await cover(p);
      p.on('pageerror', (e) => fail(where, `uncaught: ${e.message}`));
      await way({ p, base, where, fail, ...more });
    } catch (e) {
      fail(where, `stopped: ${e.message.split('\n').slice(0, 2).join(' ')}`);
    } finally {
      await c.close();
    }
  }
}
