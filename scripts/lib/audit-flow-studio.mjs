// The browser gate's studio checks (docs/design/flow/README.md), called from the `flow` section
// of scripts/audit-ui.mjs in both themes at 390 and 1440 px. The studio is full viewport with the
// site's shell out of sight; its panes are columns on a desktop and drawers on a phone, with no
// sideways overflow either way; the library is the node registry the command line lists; a
// node's fields are its parameter schema; a parameter edited on the page computes what the
// command line's runtime computes for the page's own link; the log says the runtime's events;
// the Run tab lays the run out in the runtime's order; Run, Stop, Undo, Redo, zoom, fit, the minimap, add by click and by drag, Delete, the
// inspector's tabs, the share menu, the keys and Escape do what their labels say; files, the
// export, full screen and the pan are scripts/lib/audit-flow-files.mjs; Types & Components
// (ref-06) is scripts/lib/audit-flow-types.mjs.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { auditFlowFiles } from './audit-flow-files.mjs';
import { auditFlowTypes } from './audit-flow-types.mjs';
import { auditFlowFunction } from './audit-flow-function.mjs';
import { linkText } from './audit-flowlink.mjs';

/** The flow's command line (scripts/flow.mjs): the registry and the runtime, without a browser. */
const cli = (args, input) => {
  const r = spawnSync(process.execPath, ['scripts/flow.mjs', ...args], { encoding: 'utf8', input, maxBuffer: 64 << 20 });
  try { return JSON.parse(r.stdout); } catch { return null; }
};
const decode = (url) => cli(['link', 'decode', url]) ?? { ok: false, errors: ['the command line did not answer'] };
let NODES = null;
const registry = () => (NODES ??= cli(['nodes']) ?? []);

const settled = (p) => p.waitForFunction(() => {
  const b = [...document.querySelectorAll('[data-flow] [data-flow-badge]')];
  return b.length > 0 && b.every((x) => x.dataset.status && x.dataset.status !== 'idle');
}, null, { timeout: 30000 }).then(() => true, () => false);
const shown = (p, sel) => p.evaluate((s) => Boolean(document.querySelector(s)?.checkVisibility({ checkVisibilityCSS: true })), sel);
const rect = (p, sel) => p.evaluate((s) => {
  const r = document.querySelector(s)?.getBoundingClientRect();
  return r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height } : null;
}, sel);
const r2 = (p) => p.evaluate(() => [...document.querySelectorAll('[data-flow-readout] tr')]
  .find((tr) => tr.querySelector('th')?.textContent === 'R²')?.querySelector('td')?.dataset.value ?? '');
const logLines = (p) => p.evaluate(() => [...document.querySelectorAll('[data-flow-log-events] li')]
  .map((li) => ({ level: li.dataset.level, node: li.dataset.nodeRef ?? '', text: li.querySelector('span.flex-1')?.textContent ?? '' })));
const nodeCount = (p) => p.evaluate(() => document.querySelectorAll('[data-flow] [data-node]').length);
/** The page's graph as its own link decodes it, through the command line's decoder. */
const pageDoc = async (p) => { const t = await linkText(p); return t ? JSON.parse(t) : null; };

/** A drawer at rest: its slide (a CSS transition) has ended inside the screen. */
const inside = (p, sel) => p.waitForFunction((s) => {
  const r = document.querySelector(s)?.getBoundingClientRect();
  return r && r.left >= -1 && r.right <= window.innerWidth + 1;
}, sel, { timeout: 3000 }).then(() => true, () => false);
const says = (p, re) => p.waitForFunction((src) => new RegExp(src).test(document.querySelector('[data-flow-status]')?.textContent ?? ''), re.source, { timeout: 5000 })
  .then(() => true, () => false);

/** Sideways overflow inside the studio: fixed boxes do not count toward the document's width. */
const studioOverflow = (p) => p.evaluate(() => {
  const out = [];
  const W = window.innerWidth;
  for (const sel of ['[data-flow]', '[data-flow-topbar]', '[data-flow-center]', '[data-flow-dock]', '[data-flow] > footer', '#flow-library', '#flow-inspector']) {
    const e = document.querySelector(sel);
    if (!e?.checkVisibility({ checkVisibilityCSS: true })) continue;
    if (e.scrollWidth - e.clientWidth > 1) out.push(`${sel} scrolls sideways by ${e.scrollWidth - e.clientWidth}px`);
    const r = e.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) out.push(`${sel} spans ${Math.round(r.left)}..${Math.round(r.right)} of ${W}px`);
  }
  for (const c of document.querySelectorAll('[data-flow-topbar] :is(button, select, a, label)')) {
    if (!c.checkVisibility({ checkVisibilityCSS: true })) continue;
    const r = c.getBoundingClientRect();
    if (r.width && (r.right > W + 1 || r.left < -1)) out.push(`the top bar's ${c.getAttribute('aria-label') || c.textContent.trim() || c.tagName} at ${Math.round(r.left)}..${Math.round(r.right)} of ${W}px`);
  }
  return out;
});

export async function auditFlowStudio({ p, base, where, fail, desktop, theme, w, h, shots, axe, titleOf, newPage }) {
  const noOverflow = async (state) => { for (const o of await studioOverflow(p)) fail(where, `${state}: ${o}`); };
  const closeAll = async () => { for (let i = 0; i < 3 && (await p.evaluate(() => document.querySelector('[data-flow-backdrop]')?.checkVisibility())); i++) await p.keyboard.press('Escape'); };
  const select = async (id) => { if (!desktop) await closeAll(); await p.click(`[data-node="${id}"]`); };
  const openLibrary = async () => {
    if ((await p.getAttribute('#flow-library', 'data-open')) !== 'true') await p.click('[data-flow-pane-toggle="library"]');
  };

  await p.goto(`${base}#/flow?preset=fit`, { waitUntil: 'load' });
  await p.reload({ waitUntil: 'load' });
  if (!(await settled(p))) { fail(where, 'the fit example did not run'); return; }

  // ---- the shell: full viewport, the site's top bar and sidebar out of sight -------------------
  const shell = await rect(p, '[data-flow]');
  if (!shell || Math.abs(shell.left) > 1 || Math.abs(shell.top) > 1 || Math.abs(shell.width - w) > 1 || Math.abs(shell.height - h) > 1) {
    fail(where, `the studio is not full viewport: ${JSON.stringify(shell)} in ${w}x${h}`);
  }
  if (!(await p.evaluate(() => document.body.classList.contains('studio-open')))) fail(where, 'the body is not marked studio-open');
  for (const s of ["nav[aria-label='Top']", '#sidebar']) if (await shown(p, s)) fail(where, `${s} shows over the studio`);
  for (const s of ['[data-flow-topbar]', '[data-flow-canvas]', '[data-flow-dock]', '[data-flow-status]', '#flow-title']) if (!(await shown(p, s))) fail(where, `${s} is not shown`);
  const canvas = await rect(p, '[data-flow-canvas]');
  if (!canvas || canvas.height < 200) fail(where, `the canvas is ${canvas?.height}px tall`);
  const lib = await rect(p, '#flow-library');
  const insp = await rect(p, '#flow-inspector');
  if (desktop) {
    if (!(await shown(p, '#flow-library')) || !(await shown(p, '#flow-inspector'))) fail(where, 'the library and the inspector are not columns beside the canvas');
    else if (lib.right > canvas.left + 1 || insp.left < canvas.right - 1 || Math.abs(insp.right - w) > 1) fail(where, `the columns overlap the canvas: ${lib.right} | ${canvas.left}..${canvas.right} | ${insp.left}`);
    const dock = await rect(p, '[data-flow-dock]');
    if (dock.top < canvas.bottom - 1) fail(where, 'the dock is not below the canvas');
    if (!(await shown(p, "nav[aria-label='Studio screens']"))) fail(where, 'the icon rail is not shown');
  } else {
    if (await shown(p, '#flow-library') || await shown(p, '#flow-inspector')) fail(where, 'a pane shows over the canvas before it is opened');
    if (canvas.left < -1 || canvas.right > w + 1) fail(where, `the canvas spans ${canvas.left}..${canvas.right} of ${w}px`);
  }
  await noOverflow('closed');

  // ---- panes: drawers on a phone, one at a time, closed by Escape or the backdrop; columns on a desktop
  if (!desktop) {
    await p.click('[data-flow-pane-toggle="library"]');
    await inside(p, '#flow-library');
    const d = await rect(p, '#flow-library');
    if (!(await shown(p, '#flow-library')) || d.left < -1 || d.right > w + 1) fail(where, `the library drawer did not open inside the screen: ${JSON.stringify(d)}`);
    if ((await p.getAttribute('[data-flow-pane-toggle="library"]', 'aria-expanded')) !== 'true') fail(where, 'the library toggle does not say it is expanded');
    if (!(await shown(p, '[data-flow-backdrop]'))) fail(where, 'no backdrop behind the drawer');
    await noOverflow('library drawer');
    await axe(p, `${where} library drawer`);
    await p.click('[data-flow-pane-toggle="inspector"]');
    if (!(await inside(p, '#flow-inspector')) || !(await shown(p, '#flow-inspector')) || await shown(p, '#flow-library')) fail(where, 'opening the inspector did not close the library');
    await noOverflow('inspector drawer');
    await p.keyboard.press('Escape');
    if (await shown(p, '#flow-inspector') || await shown(p, '[data-flow-backdrop]')) fail(where, 'Escape did not close the drawer');
    await p.click('[data-flow-pane-toggle="library"]');
    await p.mouse.click(w - 12, Math.round(canvas.top + canvas.height / 2));
    if (await shown(p, '#flow-library')) fail(where, 'the backdrop did not close the drawer');
  } else {
    await p.click('[data-flow-pane-toggle="library"]');
    const wider = await rect(p, '[data-flow-canvas]');
    if (await shown(p, '#flow-library') || wider.width <= canvas.width) fail(where, 'hiding the library did not give its room to the canvas');
    await p.click('[data-flow-pane-toggle="library"]');
    if (!(await shown(p, '#flow-library'))) fail(where, 'the library did not come back');
  }

  // ---- the library is the registry, group by group, in its order ------------------------------
  const nodes = registry();
  if (!nodes.length) fail(where, 'the command line listed no node');
  const want = {};
  for (const n of nodes) (want[n.category] ??= []).push(n.type);
  const groups = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-flow-group]')]
    .map((g) => [g.dataset.flowGroup, [...g.querySelectorAll('[data-flow-add]')].map((b) => b.dataset.flowAdd)])));
  const order = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
  if (order(groups) !== order(want)) fail(where, `the library ${order(groups)} is not the registry ${order(want)}`);
  const said = await p.textContent('[data-flow-library-count]');
  if (said !== `${nodes.length} blocks`) fail(where, `the library counts "${said}", the registry ${nodes.length}`);
  for (const n of nodes.filter((x) => x.level === 'derived')) {
    const k = await p.getAttribute(`[data-flow-add="${n.type}"] [data-flow-derived]`, 'data-flow-derived');
    if (Number(k) !== n.entries) fail(where, `${n.type} says ${k} derived kernels, the registry ${n.entries}`);
  }
  // search: a node by its title, a derived node by a kernel's title, nothing by nonsense
  await openLibrary();
  const fit = nodes.find((n) => n.type === 'fit');
  await p.fill('#flow-search', fit.title.toUpperCase());
  const found = await p.evaluate(() => [...document.querySelectorAll('[data-flow-add]')].map((b) => b.dataset.flowAdd));
  if (!found.includes('fit') || found.length >= nodes.length) fail(where, `searching "${fit.title}" shows ${found.join(', ')}`);
  if ((await p.textContent('[data-flow-library-count]')) !== `${found.length} of ${nodes.length}`) fail(where, 'the search does not count what it shows');
  const family = nodes.find((n) => n.level === 'derived');
  const kernel = family?.params[0]?.options?.map((id) => titleOf(id) ?? id)
    .find((t) => !t.toLowerCase().split(/\s+/).every((word) => `${family.title} ${family.type}`.toLowerCase().includes(word)));
  if (kernel) {
    await p.fill('#flow-search', kernel);
    const line = await p.textContent(`[data-flow-add="${family.type}"] [data-flow-match]`).catch(() => '');
    if (line !== `Runs ${kernel}`) fail(where, `searching the kernel "${kernel}" did not find ${family.type} by it: ${line}`);
  }
  await p.fill('#flow-search', 'qqq no such block');
  if (await p.evaluate(() => document.querySelectorAll('[data-flow-add]').length)) fail(where, 'nonsense found a block');
  await p.fill('#flow-search', '');
  // a starred block is listed first, survives a reload (this browser's list), and unstars
  const favs = () => p.evaluate(() => [...document.querySelectorAll('[data-flow-favorites] [data-flow-add-favorite]')].map((b) => b.dataset.flowAddFavorite));
  await p.click('[data-flow-fav="fit"]');
  if (JSON.stringify(await favs()) !== '["fit"]' || (await p.getAttribute('[data-flow-fav="fit"]', 'aria-pressed')) !== 'true') fail(where, `starring fit listed ${JSON.stringify(await favs())}`);
  await p.reload({ waitUntil: 'load' });
  await settled(p);
  if (JSON.stringify(await favs()) !== '["fit"]') fail(where, `after a reload the favourites are ${JSON.stringify(await favs())}`);
  await openLibrary();
  await p.click('[data-flow-fav="fit"]');
  if ((await favs()).length || (await p.evaluate(() => localStorage.getItem('algoglyph.flow.favorites'))) !== '[]') fail(where, 'unstarring fit left it a favourite');
  if (!desktop) await closeAll();

  // ---- every node's fields are its parameter schema; its values are the page's own document -----
  const doc0 = await pageDoc(p) ?? cli(['preset', 'fit']);
  for (const n of doc0.nodes) {
    await select(n.id);
    const def = nodes.find((x) => x.type === n.type);
    const got = await p.evaluate((id) => [...document.querySelectorAll(`[data-flow-fields="${id}"] [data-flow-param]`)].map((f) => {
      const input = f.querySelector('input, select');
      return {
        key: f.dataset.flowParam, kind: f.dataset.kind, min: f.dataset.min, max: f.dataset.max,
        value: input?.type === 'checkbox' ? input.checked : input?.value, options: input?.tagName === 'SELECT' ? input.options.length : undefined,
      };
    }), n.id);
    const expect = def.params.map((q) => ({
      key: q.key, kind: q.kind === 'range' ? 'number' : q.kind,
      ...(q.kind === 'range' ? { min: String(q.min), max: String(q.max) } : {}),
      value: q.kind === 'toggle' ? (n.params[q.key] ?? q.value) : String(n.params[q.key] ?? q.value),
      ...(q.kind === 'select' ? { options: q.options.length } : {}),
    }));
    const clean = (list) => JSON.stringify(list.map((x) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined))));
    if (clean(got) !== clean(expect)) fail(where, `${n.id}'s fields ${clean(got)} are not its schema ${clean(expect)}`);
    const title = await p.textContent('#flow-inspector-title');
    if (title !== def.title) fail(where, `selecting ${n.id} titled the inspector "${title}", not "${def.title}"`);
    const card = await p.evaluate((id) => { const c = document.querySelector(`[data-node="${id}"]`); return [c?.dataset.selected, c?.className.includes('ring-violet-500')]; }, n.id);
    if (card[0] !== 'true' || !card[1]) fail(where, `the selected ${n.id} is not marked in violet`);
  }

  // ---- the inspector's tabs: I/O are the ports, Info the block; arrow keys move between tabs -----
  await select('fit');
  await p.click('#flow-insp-io-tab');
  const io = await p.evaluate(() => [...document.querySelectorAll('#flow-insp-io [data-flow-io]')].map((x) => x.dataset.flowIo));
  const ioWant = [...fit.inputs.map((x) => `in:${x.id}`), ...fit.outputs.map((x) => `out:${x.id}`)];
  if (JSON.stringify(io) !== JSON.stringify(ioWant) || !(await shown(p, '#flow-insp-io'))) fail(where, `the I/O tab lists ${io.join(', ')}, the registry ${ioWant.join(', ')}`);
  await p.click('#flow-insp-info-tab');
  if ((await p.textContent('[data-flow-info] code')) !== 'fit') fail(where, 'the Info tab does not name the node type');
  await p.focus('#flow-insp-info-tab');
  await p.keyboard.press('ArrowRight');
  if (!(await p.evaluate(() => document.activeElement?.id === 'flow-insp-params-tab')) || !(await shown(p, '#flow-insp-params'))) fail(where, 'ArrowRight on the last tab did not wrap to Parameters');
  // a connection undone from the I/O tab's menu is one change, and Undo brings it back
  await p.click('#flow-insp-io-tab');
  const edges0 = await p.evaluate(() => document.querySelectorAll('[data-flow] [data-edge]').length);
  await p.selectOption('[data-flow-input="fit.in"]', '');
  if ((await p.evaluate(() => document.querySelectorAll('[data-flow] [data-edge]').length)) !== edges0 - 1) fail(where, 'disconnecting from the I/O tab did not remove the cable');
  await p.click('[data-flow-undo]');
  await p.click('#flow-insp-params-tab').catch(() => {});

  // ---- a parameter edit re-runs the graph, and the page computes what the command line computes ----
  if (!desktop) await closeAll();
  await settled(p);
  const before = await r2(p);
  const doc1 = await pageDoc(p);
  const degree = Number(doc1?.nodes.find((n) => n.id === 'fit')?.params.degree ?? 2);
  const range = fit.params.find((q) => q.key === 'degree');
  const next = degree < range.max ? degree + 1 : degree - 1;
  await select('fit');
  await p.fill('#flow-p-fit-degree', String(next));
  await p.locator('#flow-p-fit-degree').blur();
  const moved = await p.waitForFunction((b) => {
    const v = [...document.querySelectorAll('[data-flow-readout] tr')].find((tr) => tr.querySelector('th')?.textContent === 'R²')?.querySelector('td')?.dataset.value;
    return v && v !== b;
  }, before, { timeout: 15000 }).then(() => true, () => false);
  if (!moved) fail(where, `degree ${degree} → ${next} did not change R² (${before})`);
  let doc2 = null;
  for (let i = 0; i < 10 && Number(doc2?.nodes.find((n) => n.id === 'fit')?.params.degree) !== next; i++) { await p.waitForTimeout(200); doc2 = await pageDoc(p); }
  if (Number(doc2?.nodes.find((n) => n.id === 'fit')?.params.degree) !== next) fail(where, `the link does not carry degree ${next}`);
  else {
    const run = cli(['run', '-'], JSON.stringify(doc2));
    const want2 = run?.nodes.find((n) => n.id === 'fit')?.outputs.fit.rows.find((r) => r.label === 'R²')?.value;
    const page2 = await r2(p);
    if (want2 === undefined || String(want2) !== page2) fail(where, `the page's R² ${page2} for degree ${next} is not the runtime's ${want2}`);
    // the log: the change, the revision in the runtime's order, the edited node and what reads it ran, the rest reused
    if (!desktop) await closeAll();
    await p.click('#flow-dock-log-tab');
    const lines = await logLines(p);
    const rev = lines.map((l) => /^Revision (\d+): \d+ node\(s\) in order (.*)$/.exec(l.text)).filter(Boolean).at(-1);
    if (!rev) fail(where, 'the log has no revision line');
    else {
      if (rev[2] !== run.order.join(' → ')) fail(where, `the log's order ${rev[2]} is not the runtime's ${run.order.join(' → ')}`);
      if (!lines.some((l) => l.text === `Change #${rev[1]}: param.set from the control`)) fail(where, `the log does not say change #${rev[1]}`);
      const down = new Set(['fit']);
      for (let grew = true; grew;) { grew = false; for (const e of doc2.edges) if (down.has(e.from.node) && !down.has(e.to.node)) { down.add(e.to.node); grew = true; } }
      const block = lines.slice(lines.findLastIndex((l) => l.text.startsWith(`Revision ${rev[1]}:`)));
      for (const id of run.order) {
        const l = block.find((x) => x.node === id);
        const ok = down.has(id) ? new RegExp(`^${id} ran in \\d+\\.\\d+ ms`).test(l?.text ?? '') : l?.text === `${id} reused: nothing it reads changed`;
        if (!ok) fail(where, `the log says "${l?.text}" for ${id}, which ${down.has(id) ? 'reads the edit' : 'does not'}`);
      }
      const ran = run.order.filter((id) => down.has(id)).length;
      if (!block.some((l) => new RegExp(`^Run of revision ${rev[1]}: ${ran} ran, ${run.order.length - ran} reused in `).test(l.text))) fail(where, 'the log has no summary of the run');
      // the Run tab (ref-07): the same run on one axis, in the runtime's order and statuses, each node
      // starting when the ones before it ended, the nodes the edit did not reach reused
      await p.click('#flow-dock-run-tab');
      const rows = await p.evaluate(() => [...document.querySelectorAll('[data-flow-timeline-row]')].map((r) => ({
        id: r.dataset.flowTimelineRow, status: r.dataset.status, start: Number(r.dataset.start), ms: Number(r.dataset.ms), reused: r.dataset.reused === 'true',
      })));
      if (JSON.stringify(rows.map((r) => [r.id, r.status])) !== JSON.stringify(run.nodes.map((n) => [n.id, n.status]))) fail(where, `the Run tab lists ${JSON.stringify(rows.map((r) => [r.id, r.status]))}, the runtime ${JSON.stringify(run.nodes.map((n) => [n.id, n.status]))}`);
      let at = 0;
      for (const r of rows) {
        if (Math.abs(r.start - at) > 0.002) fail(where, `${r.id} starts at ${r.start} ms on the Run tab, after ${at} ms of the nodes before it`);
        if (r.reused !== !down.has(r.id)) fail(where, `the Run tab says ${r.id} ${r.reused ? 'was reused' : 'ran'}, the edit ${down.has(r.id) ? 'reaches' : 'does not reach'} it`);
        at += r.ms;
      }
      const lastRow = rows.at(-1);
      if (lastRow) {
        await p.click(`[data-flow-timeline-row="${lastRow.id}"] button`);
        if ((await p.getAttribute(`[data-node="${lastRow.id}"]`, 'data-selected')) !== 'true') fail(where, `a click on ${lastRow.id}'s row did not select it`);
        if (!desktop) await closeAll();
      }
      await p.click('#flow-dock-log-tab');
    }
    if (shots) await p.screenshot({ path: join(shots, `flow-studio-log-${theme}-${w}.png`) });
    await p.click('#flow-dock-results-tab');
  }
  // Undo and Redo, by button and by key
  await p.click('[data-flow-undo]');
  const undone = await p.waitForFunction((b) => [...document.querySelectorAll('[data-flow-readout] tr')]
    .find((tr) => tr.querySelector('th')?.textContent === 'R²')?.querySelector('td')?.dataset.value === b, before, { timeout: 10000 }).then(() => true, () => false);
  if (!undone) fail(where, 'Undo did not restore R²');
  await select('fit');
  await p.focus('[data-flow-canvas]');
  await p.keyboard.press('Control+Shift+z');
  if ((await p.inputValue('#flow-p-fit-degree')) !== String(next)) fail(where, `Shift+Ctrl+Z did not redo degree ${next}`);
  await p.keyboard.press('Control+z');
  if ((await p.inputValue('#flow-p-fit-degree')) !== String(degree)) fail(where, `Ctrl+Z did not undo to degree ${degree}`);
  await settled(p);
  if (!desktop) await closeAll();

  // ---- Run executes every node again; Stop cancels the run in flight ---------------------------
  await p.click('#flow-dock-log-tab');
  await p.click('[data-flow-run-all]');
  const all = await p.waitForFunction(() => {
    const t = [...document.querySelectorAll('[data-flow-log-events] li')].map((li) => li.textContent);
    const i = t.findLastIndex((x) => x.includes('Run requested: every node of revision'));
    return i >= 0 && t.slice(i).some((x) => / \d+ ran, 0 reused in /.test(x));
  }, null, { timeout: 15000 }).then(() => true, () => false);
  if (!all) fail(where, 'Run did not execute every node again');
  await p.evaluate(() => { document.querySelector('[data-flow-run-all]').click(); document.querySelector('[data-flow-stop]').click(); });
  const stopped = (await logLines(p)).some((l) => l.text.startsWith('Stopped: the run in flight was cancelled'));
  if (!stopped || !(await p.evaluate(() => document.querySelector('[data-flow-stop]').disabled))) fail(where, 'Stop did not cancel the run in flight');
  await p.click('[data-flow-run-all]');
  await settled(p);
  await p.click('#flow-dock-results-tab');

  // ---- the dock folds away and comes back -----------------------------------------------------
  await p.click('[data-flow-dock-toggle]');
  if (await shown(p, '#flow-dock-body') || (await p.getAttribute('[data-flow-dock-toggle]', 'aria-expanded')) !== 'false') fail(where, 'the dock did not fold');
  await p.click('[data-flow-dock-toggle]');
  if (!(await shown(p, '#flow-dock-body'))) fail(where, 'the dock did not come back');

  // ---- zoom, fit, the minimap, panning the canvas ---------------------------------------------
  const zoom = async () => Number((await p.textContent('[data-flow-zoom]')).replace('%', ''));
  const z0 = await zoom();
  await p.click('[data-flow-zoom-in]');
  if (Math.abs((await zoom()) - Math.min(160, Math.round(z0 * 1.25))) > 1) fail(where, `zoom in went from ${z0}% to ${await zoom()}%`);
  await p.click('[data-flow-zoom-in]');
  if (desktop) {
    if (!(await shown(p, '[data-flow-minimap]'))) fail(where, 'no minimap');
    const mini = await p.evaluate(() => [document.querySelectorAll('[data-mini-node]').length, document.querySelectorAll('[data-mini-view]').length]);
    if (mini[0] !== (await nodeCount(p)) || mini[1] !== 1) fail(where, `the minimap draws ${mini[0]} nodes and ${mini[1]} frames`);
    const m = await rect(p, '[data-flow-minimap]');
    const s0 = await p.evaluate(() => { const c = document.querySelector('[data-flow-canvas]'); return c.scrollLeft + c.scrollTop; });
    await p.mouse.click(m.right - 6, m.bottom - 6);
    const s1 = await p.waitForFunction((s) => { const c = document.querySelector('[data-flow-canvas]'); return c.scrollLeft + c.scrollTop > s; }, s0, { timeout: 3000 }).then(() => true, () => false);
    if (!s1) fail(where, 'a click on the minimap did not move the view');
    // panning: dragging the canvas's background scrolls it
    const c = await rect(p, '[data-flow-canvas]');
    const before2 = await p.evaluate(() => document.querySelector('[data-flow-canvas]').scrollLeft);
    const bg = await p.evaluate(() => {
      const cv = document.querySelector('[data-flow-canvas]').getBoundingClientRect();
      for (let y = cv.top + 8; y < cv.bottom - 8; y += 16) for (let x = cv.left + 8; x < cv.right - 200; x += 16) {
        const e = document.elementFromPoint(x, y);
        if (e && !e.closest('[data-node]') && !e.closest('[data-flow-minimap]')) return [x, y];
      }
      return null;
    });
    if (bg) {
      await p.mouse.move(bg[0], bg[1]);
      await p.mouse.down();
      await p.mouse.move(bg[0] + 120, bg[1], { steps: 4 });
      await p.mouse.up();
      if ((await p.evaluate(() => document.querySelector('[data-flow-canvas]').scrollLeft)) >= before2 && before2 > 0) fail(where, 'dragging the canvas did not pan it');
    } else fail(where, `no background to pan on the canvas ${JSON.stringify(c)}`);
  }
  await p.click('[data-flow-fit]');
  const zf = await zoom();
  if (zf > 100) fail(where, `Fit left the zoom at ${zf}%`);
  await p.click('[data-flow-zoom-out]');
  if ((await zoom()) >= zf && zf > 40) fail(where, `zoom out went from ${zf}% to ${await zoom()}%`);
  await p.click('[data-flow-layout]');
  await p.click('[data-flow-fit]');

  // ---- add by click, by drag; Delete removes; the points owner adds and removes a point --------
  const present = new Set((doc2 ?? doc0).nodes.map((n) => n.type));
  const [one, two] = nodes.filter((n) => !present.has(n.type) && n.category === 'processor').map((n) => n);
  const count0 = await nodeCount(p);
  await openLibrary();
  await p.click(`[data-flow-add="${one.type}"]`);
  if ((await nodeCount(p)) !== count0 + 1 || !(await p.$(`[data-node="${one.type}"][data-selected="true"]`))) fail(where, `clicking ${one.type} in the library did not add and select it`);
  if ((await p.textContent('[data-flow-status]')) !== `${one.title} added as ${one.type}.`) fail(where, `adding said: ${await p.textContent('[data-flow-status]')}`);
  if ((await p.textContent('#flow-inspector-title')) !== one.title) fail(where, 'the added node is not in the inspector');
  if (desktop && two) {
    await p.dragAndDrop(`[data-flow-add="${two.type}"]`, '[data-flow-canvas]', { targetPosition: { x: 60, y: 60 } });
    if ((await nodeCount(p)) !== count0 + 2 || !(await p.$(`[data-node="${two.type}"]`))) fail(where, `dragging ${two.type} onto the canvas did not add it`);
    await p.focus('[data-flow-canvas]');
    await p.keyboard.press('Delete');
    if (await p.$(`[data-node="${two.type}"]`)) fail(where, 'Delete did not remove the selected node');
  }
  if (!desktop) await closeAll();
  await select(one.type);
  await p.click('[data-flow-remove]');
  if ((await nodeCount(p)) !== count0) fail(where, `Remove node left ${await nodeCount(p)} nodes, not ${count0}`);
  if (!desktop) await closeAll();
  await select('points');
  const pts = async () => (await pageDoc(p))?.nodes.find((n) => n.id === 'points')?.state?.pts?.length ?? -1;
  // the link is written 300 ms after each change, later on a loaded machine: wait for the count
  const ptsBecome = async (want) => {
    let v = await pts();
    for (let i = 0; i < 40 && v !== want; i++) { await p.waitForTimeout(150); v = await pts(); }
    return v;
  };
  const n0 = await pts();
  await p.click('text=Add a point');
  await says(p, /^Point added at the origin\.$/);
  const n1 = await ptsBecome(n0 + 1);
  await p.click('text=Remove the last point');
  await says(p, /^Last point removed\.$/);
  const n2 = await ptsBecome(n0);
  if (n1 !== n0 + 1 || n2 !== n0) fail(where, `adding and removing a point went ${n0} → ${n1} → ${n2}`);

  // ---- the share menu, the keys --------------------------------------------------------------
  if (!desktop) await closeAll();
  await p.click('[data-flow-share]');
  if (!(await shown(p, '#flow-share-menu'))) fail(where, 'Share did not open its menu');
  const url = await p.inputValue('#flow-share-url');
  if (!url.startsWith(base) || !url.includes('#/flow?g=ag2.')) fail(where, `the share menu holds ${url.slice(0, 60)}`);
  await noOverflow('share menu');
  await axe(p, `${where} share menu`);
  await p.keyboard.press('Escape');
  if (await shown(p, '#flow-share-menu')) fail(where, 'Escape did not close the share menu');
  // Restore (ref-08): the link copied above, pasted once another example is open, is previewed with
  // what the link's own decoder reads, and opens only on request; a refused link opens nothing
  await p.selectOption('#flow-preset', 'spectrum');
  await settled(p);
  const restored = decode(url);
  await p.click('[data-flow-share]');
  await p.fill('#flow-restore-url', url);
  await p.click('[data-flow-restore-load]');
  if (!restored.ok) fail(where, `the command line refused the page's own link: ${restored.errors?.[0]}`);
  else {
    const defs = restored.document.nodes.map((n) => nodes.find((x) => x.type === n.type));
    const expected = {
      nodes: restored.document.nodes.length, edges: restored.document.edges.length,
      ports: defs.reduce((a, d) => a + d.inputs.length + d.outputs.length, 0), params: defs.reduce((a, d) => a + d.params.length, 0),
    };
    const preview = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-flow-restore-count]')].map((x) => [x.dataset.flowRestoreCount, Number(x.textContent)])));
    if (JSON.stringify(preview) !== JSON.stringify(expected)) fail(where, `the restore preview counts ${JSON.stringify(preview)}, the decoder ${JSON.stringify(expected)}`);
    await noOverflow('restore preview');
    await axe(p, `${where} restore preview`);
    const shownBefore = await p.evaluate(() => [...document.querySelectorAll('[data-flow] [data-node]')].map((n) => n.dataset.node).sort().join());
    await p.click('[data-flow-restore-open]');
    const ids = await p.evaluate(() => [...document.querySelectorAll('[data-flow] [data-node]')].map((n) => n.dataset.node).sort().join());
    if (ids !== restored.document.nodes.map((n) => n.id).sort().join() || ids === shownBefore) fail(where, `Open workflow drew ${ids}, the link holds ${restored.document.nodes.map((n) => n.id).join()}`);
    if (await shown(p, '#flow-share-menu')) fail(where, 'Open workflow left the share menu open');
  }
  const bad = `${base}#/flow?g=ag3.j.e30&seed=1`;
  await p.click('[data-flow-share]');
  await p.fill('#flow-restore-url', bad);
  await p.click('[data-flow-restore-load]');
  const why = decode(bad).errors?.[0] ?? '';
  const refusedText = await p.textContent('[data-flow-restore-refused]').catch(() => '');
  if (!why || !refusedText.includes(why) || await p.$('[data-flow-restore-open]')) fail(where, `a refused link previewed: ${refusedText} (the decoder: ${why})`);
  await p.keyboard.press('Escape');
  await settled(p);
  await p.locator('[data-flow-canvas]').focus();
  await p.keyboard.press('Control+k');
  if (!(await p.evaluate(() => document.activeElement?.id === 'flow-search')) || !(await shown(p, '#flow-library'))) fail(where, 'Ctrl+K did not find a block');
  await p.keyboard.press('Escape');
  await p.locator('[data-flow-canvas]').focus();
  await p.keyboard.press('/');
  if (!(await p.evaluate(() => document.activeElement?.id === 'flow-search'))) fail(where, '/ did not find a block');
  await p.keyboard.press('Escape');
  // an import the parser refuses is said, and nothing changes
  await p.setInputFiles('#flow-import', { name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{"version": 99}') });
  if (!(await says(p, /^Refused: /))) fail(where, `a broken import said: ${await p.textContent('[data-flow-status]')}`);
  // a refusal is about the act refused: once a run or an edit moves on, the status bar describes
  // the graph as it is now, never a refusal left over (a refused link and a refused import above)
  const statusText = async () => (await p.textContent('[data-flow-status]')) ?? '';
  if (!desktop) await closeAll();
  await p.click('[data-flow-run-all]');
  await settled(p);
  if ((await statusText()).includes('Refused')) fail(where, `after a refusal and a run, the status bar still says: ${await statusText()}`);
  await p.setInputFiles('#flow-import', { name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{"version": 99}') });
  if (!(await says(p, /^Refused: /))) fail(where, `a second broken import said: ${await statusText()}`);
  await select('fit');
  const degreeWas = await p.inputValue('#flow-p-fit-degree');
  await p.fill('#flow-p-fit-degree', String(Number(degreeWas) === 2 ? 3 : 2));
  await p.locator('#flow-p-fit-degree').blur();
  await settled(p);
  if ((await statusText()).includes('Refused')) fail(where, `after a refusal and an edit, the status bar still says: ${await statusText()}`);
  await p.fill('#flow-p-fit-degree', degreeWas);
  await p.locator('#flow-p-fit-degree').blur();
  await settled(p);
  // a refused import and a refused link, then a link that restores: the bar says the restore
  if (restored.ok) {
    await p.setInputFiles('#flow-import', { name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{"version": 99}') });
    if (!(await says(p, /^Refused: /))) fail(where, `a third broken import said: ${await statusText()}`);
    if (!desktop) await closeAll();
    await p.click('[data-flow-share]');
    await p.fill('#flow-restore-url', bad);
    await p.click('[data-flow-restore-load]');
    await p.fill('#flow-restore-url', url);
    await p.click('[data-flow-restore-load]');
    await p.click('[data-flow-restore-open]');
    await settled(p);
    const said = await statusText();
    if (said.includes('Refused') || !said.startsWith('Restored a link')) fail(where, `after a refusal and a restored link, the status bar says: ${said}`);
  }
  if (!desktop) await closeAll();
  if (desktop) {
    await p.click('[data-flow-theme]');
    const flipped = await p.evaluate(() => document.documentElement.classList.contains('dark'));
    if (flipped === (theme === 'dark')) fail(where, 'the theme button did not switch the theme');
    await p.click('[data-flow-theme]');
  }

  // ---- screenshots, then Escape and Leave give the site back, and Back returns ------------------
  if (desktop) await select('fit');
  if (shots) await p.screenshot({ path: join(shots, `flow-studio-${theme}-${w}.png`) });
  // ---- a CSV file, its export, refused files, full screen, a canvas that cannot scroll -----------
  await auditFlowFiles({ p, base, where, fail, desktop, axe, cli, settled, says, pageDoc, select, closeAll, shown, rect, nodeCount });
  // ---- Types & Components (ref-06): the kinds, their blocks, port marks, type schemas, refusals ------
  await auditFlowTypes({ p, base, where: `${where} types`, fail, desktop, axe, cli, registry, settled, says, pageDoc, select, closeAll, shown });
  // ---- a function block (ADR 0045): written, broken, retyped, undone, sent to a reader who has not allowed it ------
  await auditFlowFunction({ p, base, where: `${where} function`, fail, desktop, axe, cli, settled, pageDoc, select, closeAll, shown, theme, w, h, shots, newPage });
  await p.goto(`${base}#/flow?preset=fit`, { waitUntil: 'load' });
  await p.reload({ waitUntil: 'load' });
  await settled(p);
  await p.evaluate(() => document.activeElement?.blur());
  await p.keyboard.press('Escape');
  const left = await p.waitForFunction(() => !document.body.classList.contains('studio-open') && location.hash === '#/', null, { timeout: 5000 }).then(() => true, () => false);
  if (!left || !(await shown(p, "nav[aria-label='Top']"))) fail(where, 'Escape did not leave the studio for the site');
  await p.goBack();
  if (!(await p.waitForFunction(() => document.body.classList.contains('studio-open'), null, { timeout: 5000 }).then(() => true, () => false)) || !(await settled(p))) fail(where, 'Back did not return to the studio');
  if (!desktop) await closeAll();
  await p.click('[data-flow-leave]');
  if (!(await p.waitForFunction(() => location.hash === '#/', null, { timeout: 5000 }).then(() => true, () => false))) fail(where, 'Leave did not return to the collection');
}
