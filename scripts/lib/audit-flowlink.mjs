// The browser gate's FlowLink checks (docs/rfc/0002-flowlink-v2.md), called from the `flow`
// section of scripts/audit-ui.mjs: the editor writes a version 2 link, a clean browser context
// opens it to the same workflow with the same parameters and the same measured counts, a link
// written before version 2 still opens, explicit overrides apply to both versions, nothing a
// link says is dropped silently, and a refused link is an alert that runs nothing, keeps the
// address bar and stays until it is dismissed.
import { readFileSync } from 'node:fs';

/** The text every part of the page's link carries (codec j: base64url of JSON), joined by newlines. */
export const linkText = (p) => p.evaluate(() => {
  const q = new URLSearchParams(location.hash.split('?')[1] ?? '');
  return ['g', 'p', 'ui'].map((k) => {
    const t = q.get(k) ?? '';
    try { return atob(t.slice(t.lastIndexOf('.') + 1).replace(/-/g, '+').replace(/_/g, '/')); } catch { return ''; }
  }).join('\n');
});

const counts = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-flow-readout="counts"] tr')]
  .map((tr) => [tr.querySelector('th')?.textContent ?? '', tr.querySelector('td')?.dataset.value ?? ''])));
const settled = (p) => p.waitForFunction(() => {
  const b = [...document.querySelectorAll('[data-flow] [data-flow-badge]')];
  return b.length > 0 && b.every((x) => x.dataset.status && x.dataset.status !== 'idle');
}, null, { timeout: 30000 }).then(() => true, () => false);
const countsReady = (p) => p.waitForFunction(() => document.querySelector('[data-flow-readout="counts"] td')?.dataset.value, null, { timeout: 15000 })
  .then(() => true, () => false);

export async function auditFlowLink({ p, browser, base, where, fail, viewport, colorScheme, newPage }) {
  const KERNEL = 'mergesort-top-down';
  await p.goto(`${base}#/flow?preset=sorting`, { waitUntil: 'load' });
  if (!(await settled(p)) || !(await countsReady(p))) { fail(where, 'the sorting example did not run'); return; }
  const quick = await counts(p);
  await p.click('[data-node="sort"]');
  await p.selectOption('#flow-p-sort-kernel', KERNEL);
  const changed = await p.waitForFunction((b) => {
    const v = document.querySelector('[data-flow-readout="counts"] td')?.dataset.value;
    return v && v !== b;
  }, Object.values(quick)[0], { timeout: 15000 }).then(() => true, () => false);
  if (!changed) fail(where, 'another kernel did not change the measured counts');
  // the address bar holds the version 2 link of what is on screen, written without navigating
  await p.waitForFunction(() => location.hash.includes('g=ag2.') && location.hash.includes('seed='), null, { timeout: 5000 }).catch(() => {});
  const hash = await p.evaluate(() => location.hash);
  if (!/^#\/flow\?g=ag2\.[a-z]\.[A-Za-z0-9_-]+&p=[a-z]\.[A-Za-z0-9_-]+&seed=\d+&ui=[a-z]\.[A-Za-z0-9_-]+$/.test(hash)) {
    fail(where, `the address bar does not hold a version 2 link: ${hash.slice(0, 80)}`);
    return;
  }
  if (!(await linkText(p)).includes(`"kernel":"${KERNEL}"`)) fail(where, 'the link does not carry the chosen kernel');
  const shared = await counts(p);
  // Copy link puts the same link on the clipboard and says so
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  await p.evaluate(() => navigator.clipboard.writeText(''));
  await p.click('text=Copy link');
  const said = await p.waitForFunction(() => /Link copied|clipboard is not available/.test(document.querySelector('[data-flow-status]')?.textContent ?? ''), null, { timeout: 5000 })
    .then(() => p.textContent('[data-flow-status]'), () => '');
  // the gate's browser has a clipboard and the permission: anything but the link on it is a failure
  if (!/Link copied/.test(said ?? '')) fail(where, `Copy link said: ${said}`);
  const copied = await p.evaluate(() => navigator.clipboard.readText()).catch((e) => `unreadable: ${e.message}`);
  if (copied !== `${base}${hash}`) fail(where, `the clipboard holds ${copied ? copied.slice(0, 80) : 'nothing'}, not the address bar's link`);

  // a clean context: no storage, no history, nothing but the link
  const clean = await browser.newContext({ viewport, colorScheme });
  try {
    const c = await newPage(clean, `${where} reopened`);
    await c.goto(`${base}${hash}`, { waitUntil: 'load' });
    if (!(await settled(c)) || !(await countsReady(c))) fail(where, 'the reopened link did not run');
    else {
      const again = await counts(c);
      if (JSON.stringify(again) !== JSON.stringify(shared)) fail(where, `the reopened link measured ${JSON.stringify(again)}, the shared one ${JSON.stringify(shared)}`);
      if (JSON.stringify(again) === JSON.stringify(quick)) fail(where, 'the reopened link ran the default kernel, not the shared one');
      await c.click('[data-node="sort"]');
      const kernel = await c.inputValue('#flow-p-sort-kernel');
      if (kernel !== KERNEL) fail(where, `the reopened link selects ${kernel}, not ${KERNEL}`);
      const edges = await c.evaluate(() => document.querySelectorAll('[data-flow] [data-edge]').length);
      const nodes = await c.evaluate(() => document.querySelectorAll('[data-flow] [data-node]').length);
      if (nodes !== 4 || edges !== 4) fail(where, `the reopened link drew ${nodes} nodes and ${edges} edges, not 4 and 4`);
      if (/refused/i.test(await c.textContent('[data-flow-status]') ?? '')) fail(where, 'the reopened link was refused');
    }
    // explicit overrides: the same link with another size and seed is another computation
    await c.goto('about:blank');
    await c.goto(`${base}${hash.replace(/seed=\d+/, 'seed=100')}&set.keys.n=256`, { waitUntil: 'load' });
    if (!(await settled(c)) || !(await countsReady(c))) fail(where, 'the overridden link did not run');
    else {
      await c.click('[data-node="keys"]');
      const n = await c.inputValue('#flow-p-keys-n');
      if (Number(n) !== 256) fail(where, `set.keys.n=256 opened with n = ${n}`);
      if (JSON.stringify(await counts(c)) === JSON.stringify(shared)) fail(where, 'the overridden link measured the same counts');
    }
    // a link written before version 2 existed (the frozen fixture) still opens and runs
    const v1 = JSON.parse(readFileSync('test/fixtures/flow/v1-links.json', 'utf8')).links.find((l) => l.preset === 'sorting');
    await c.goto('about:blank');
    await c.goto(`${base}#/flow?g=${v1.token}`, { waitUntil: 'load' });
    if (!(await settled(c)) || !(await countsReady(c))) fail(where, 'the version 1 link did not run');
    else if (JSON.stringify(await counts(c)) !== JSON.stringify(quick)) fail(where, 'the version 1 link did not measure what its preset measures');
    // a version 1 link takes explicit overrides too
    await c.goto('about:blank');
    await c.goto(`${base}#/flow?g=${v1.token}&set.keys.n=256`, { waitUntil: 'load' });
    if (!(await settled(c))) fail(where, 'the overridden version 1 link did not run');
    await c.click('[data-node="keys"]');
    const n1 = await c.inputValue('#flow-p-keys-n');
    if (Number(n1) !== 256) fail(where, `a version 1 link with set.keys.n=256 opened with n = ${n1}`);
    // a key this build does not read (a mistyped override) is named to the reader, not dropped
    await c.goto('about:blank');
    await c.goto(`${base}${hash}&sett.keys.n=256`, { waitUntil: 'load' });
    await settled(c);
    const unread = await c.textContent('[data-flow-status]') ?? '';
    if (!/does not read sett\.keys\.n of the link/.test(unread)) fail(where, `a key the build does not read was dropped silently: ${unread}`);
    // a refused link: an alert with the reason; nothing runs, the address bar keeps the link, and
    // the notice stays until it is dismissed
    const body = hash.slice(7);
    for (const [q, why] of [
      ['g=ag3.j.e30&seed=1', /FlowLink version 3/],
      [`${body}&set.keys.n=4096`, /n = 4096 is outside/],
      [`${body}&set.keys.n=63.6`, /set\.keys\.n=63\.6 is not a value of that control; the nearest is 64/],
      [body.replace(/&seed=\d+/, ''), /names no seed/],
      [`${body}&${'x=1&'.repeat(80000)}y=1`, /a link is at most \d+/],
    ]) {
      const label = `a refused link (${q.slice(0, 24)}…)`;
      await c.goto('about:blank');
      const t0 = Date.now();
      await c.goto(`${base}#/flow?${q}`, { waitUntil: 'load' });
      const shown = await c.waitForSelector('[data-flow-refused][role="alert"][data-refused="true"]', { timeout: 10000 }).then(() => true, () => false);
      if (!shown) { fail(where, `${label} raised no alert in ${Date.now() - t0} ms`); continue; }
      const text = await c.textContent('[data-flow-refused] p') ?? '';
      if (!/refused/.test(text) || !why.test(text)) fail(where, `${label} said: ${text.slice(0, 200)}`);
      await c.waitForTimeout(600);
      const state = () => c.evaluate(() => ({
        ran: [...document.querySelectorAll('[data-flow] [data-flow-badge]')].filter((x) => x.dataset.status && x.dataset.status !== 'idle').length,
        hash: location.hash,
        alert: Boolean(document.querySelector('[data-flow-refused]')),
      }));
      const idle = await state();
      if (idle.ran) fail(where, `${label} ran ${idle.ran} node(s) of the example before the reader acted`);
      if (idle.hash !== `#/flow?${q}`) fail(where, `${label} was replaced in the address bar`);
    }
    // the reader acts: running the example keeps the notice and the link; Dismiss removes the
    // notice; the first edit writes the edited graph's link
    await c.click('[data-flow-refused-run]');
    if (!(await settled(c))) fail(where, 'Run the first example did not run it');
    const ran = await c.evaluate(() => [Boolean(document.querySelector('[data-flow-refused]')), location.hash.length]);
    if (!ran[0]) fail(where, 'the refused notice left before it was dismissed');
    if (ran[1] < 80000) fail(where, 'running the example replaced the refused link in the address bar');
    await c.click('[data-flow-refused-dismiss]');
    if (await c.$('[data-flow-refused]')) fail(where, 'Dismiss did not remove the refused notice');
    await c.selectOption('#flow-preset', 'sorting');
    const rewritten = await c.waitForFunction(() => location.hash.startsWith('#/flow?g=ag2.') && location.hash.length < 4000, null, { timeout: 5000 }).then(() => true, () => false);
    if (!rewritten) fail(where, 'an edit after a refused link did not write the edited graph\'s link');
  } finally {
    await clean.close();
  }
}
