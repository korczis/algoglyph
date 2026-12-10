// The browser gate's checks of the studio's files, export, full screen and pan
// (docs/design/flow/README.md), called from auditFlowStudio in both themes at 390 and 1440 px:
// a CSV attached from a file is read under the schema the reader approves and computes what the
// command line computes on the same file (`flow run --side csv=<file>`); the export saves the
// rows that run holds; a file over its limit is refused unread and changes nothing; Full screen
// fills the screen through the Fullscreen API or, where a browser has none, by maximising the
// result with its own exit, and Escape leaves either without leaving the studio; dragging a
// canvas that cannot scroll moves nothing, and the drag ends with the button.
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** A reader's table: seven rows, so the command line's summary (eight values) holds all of them. */
const TABLE = 'Load,Time\n3.5,0\n1.25,1\n7,2\n2,3\n9.75,4\n0.5,5\n4,6\n';
const UNITS = ['kN', 's'];

export async function auditFlowFiles({ p, base, where, fail, desktop, axe, cli, settled, says, pageDoc, select, closeAll, shown, rect, nodeCount }) {
  const scroll = () => p.evaluate(() => { const c = document.querySelector('[data-flow-canvas]'); return [c.scrollLeft, c.scrollTop]; });
  // the page's link at rest: written 300 ms after a change, so two reads 400 ms apart must agree
  // before a check compares a later read against it
  const restingDoc = async () => {
    let doc = JSON.stringify(await pageDoc(p));
    for (let i = 0; i < 20; i++) {
      await p.waitForTimeout(400);
      const again = JSON.stringify(await pageDoc(p));
      if (again === doc) return doc;
      doc = again;
    }
    return doc;
  };
  await p.goto(`${base}#/flow?preset=table`, { waitUntil: 'load' });
  await p.reload({ waitUntil: 'load' });
  if (!(await settled(p))) { fail(where, 'the table example did not settle'); return; }

  // ---- a CSV from a file: refused over its limit, else proposed, approved and run ---------------
  await select('csv');
  await p.setInputFiles('#flow-csv-file-csv', { name: 'huge.csv', mimeType: 'text/csv', buffer: Buffer.alloc(256 * 1024 + 1, 'a') });
  if (!(await says(p, /^Refused: the file is over 256 KB and was not read\.$/))) fail(where, `an oversized CSV said: ${await p.textContent('[data-flow-status]')}`);
  if (await p.$('[id^="flow-unit-csv-"]')) fail(where, 'an oversized CSV proposed a schema');
  await p.setInputFiles('#flow-csv-file-csv', { name: 'readings.csv', mimeType: 'text/csv', buffer: Buffer.from(TABLE) });
  if (!(await says(p, /^Attached readings\.csv\. Check the proposed units, then approve the schema\.$/))) {
    fail(where, `attaching a CSV file said: ${await p.textContent('[data-flow-status]')}`);
    return;
  }
  const keys = await p.$$eval('[id^="flow-unit-csv-"]', (xs) => xs.map((x) => x.dataset.key));
  const header = TABLE.split('\n')[0].toLowerCase().split(',');
  if (keys.join() !== header.join()) fail(where, `the CSV's header ${header.join()} was proposed as ${keys.join()}`);
  for (const [i, unit] of UNITS.entries()) await p.fill(`#flow-unit-csv-${i}`, unit);
  await p.click('[data-flow-inspector] button:text-is("Approve schema")');
  if (!(await says(p, /^Schema approved\.$/))) fail(where, `approving the schema said: ${await p.textContent('[data-flow-status]')}`);
  const doneAll = await p.waitForFunction(() => [...document.querySelectorAll('[data-flow] [data-flow-badge]')].every((b) => b.dataset.status === 'done'), null, { timeout: 15000 })
    .then(() => true, () => false);
  if (!doneAll) fail(where, 'the table example did not run through once its schema was approved');
  // the page's own link (written 300 ms after the change) with the same file, through the command line
  let doc = null;
  for (let i = 0; i < 20 && !doc?.nodes.find((n) => n.id === 'csv')?.state; i++) { await p.waitForTimeout(150); doc = await pageDoc(p); }
  const dir = mkdtempSync(join(tmpdir(), 'audit-flow-files-'));
  writeFileSync(join(dir, 'doc.json'), JSON.stringify(doc));
  writeFileSync(join(dir, 'readings.csv'), TABLE);
  const ran = cli(['run', join(dir, 'doc.json'), '--side', `csv=${join(dir, 'readings.csv')}`]);
  const sorted = ran?.nodes?.find((n) => n.id === 'sort')?.outputs?.sorted;
  if (!ran?.ok || !sorted) { fail(where, `the command line did not run the page's table graph: ${JSON.stringify(ran?.errors ?? ran)}`); return; }

  // ---- the export saves the rows the runtime holds ----------------------------------------------
  if (!desktop) await closeAll();
  const save = p.locator('[data-flow-preview="export"] button', { hasText: /^Save \d+ rows as CSV$/ });
  if ((await save.textContent()) !== `Save ${sorted.n} rows as CSV`) fail(where, `the export offers "${await save.textContent()}" for ${sorted.n} rows`);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), save.click()]);
  const saved = readFileSync(await download.path(), 'utf8');
  const expected = `${[`axis_${sorted.axis},value_${sorted.unit}`, ...sorted.head.map((v, i) => `${sorted.start + i * sorted.step},${v}`)].join('\n')}\n`;
  if (download.suggestedFilename() !== 'export.csv' || saved !== expected) fail(where, `the export saved ${download.suggestedFilename()}: ${JSON.stringify(saved)}, the runtime holds ${JSON.stringify(expected)}`);
  if (!(await says(p, new RegExp(`^Saved ${sorted.n} rows as export\\.csv on this device\\.$`)))) fail(where, `saving said: ${await p.textContent('[data-flow-status]')}`);

  // ---- a graph document over 64 KB is refused unread, and nothing changes --------------------------
  const before = await restingDoc();
  await p.setInputFiles('#flow-import', { name: 'huge.json', mimeType: 'application/json', buffer: Buffer.alloc(64 * 1024 + 1, ' ') });
  if (!(await says(p, /^Refused: the document is over 64 KB and was not read\.$/))) fail(where, `an oversized import said: ${await p.textContent('[data-flow-status]')}`);
  if (JSON.stringify(await pageDoc(p)) !== before) fail(where, 'an oversized import changed the graph');

  // ---- Full screen: the Fullscreen API, and the maximised fallback where a browser has none ----------
  const fsButton = '[data-flow-preview="chart"] [data-flow-fullscreen]';
  const studioOpen = () => p.evaluate(() => document.body.classList.contains('studio-open') && location.hash.startsWith('#/flow'));
  await p.click(fsButton);
  const full = await p.waitForFunction(() => document.fullscreenElement?.matches('[data-flow-preview="chart"] [data-flow-chart]'), null, { timeout: 5000 })
    .then(() => true, () => false);
  if (!full) fail(where, 'Full screen did not put the chart in full screen');
  await p.keyboard.press('Escape');
  const exited = await p.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 }).then(() => true, () => false);
  if (!exited || !(await studioOpen())) fail(where, `Escape in full screen ${exited ? 'left the studio' : 'did not leave full screen'}`);
  await p.evaluate(() => { window.__requestFullscreen = Element.prototype.requestFullscreen; delete Element.prototype.requestFullscreen; });
  await p.click(fsButton);
  const big = await rect(p, '[data-flow-chart][data-flow-maximized="true"]');
  const vp = p.viewportSize();
  if (!big || Math.abs(big.left) > 1 || Math.abs(big.top) > 1 || Math.abs(big.width - vp.width) > 1 || Math.abs(big.height - vp.height) > 1) {
    fail(where, `without the Fullscreen API the chart was not maximised: ${JSON.stringify(big)}`);
  }
  if (!(await shown(p, '[data-flow-unmaximize]')) || !(await p.evaluate(() => document.activeElement?.matches('[data-flow-unmaximize]')))) fail(where, 'the maximised chart has no focused exit');
  await axe(p, `${where} maximised chart`);
  await p.keyboard.press('Escape');
  if (await p.$('[data-flow-maximized]') || await p.$('[data-flow-unmaximize]') || !(await studioOpen())) fail(where, 'Escape did not restore the maximised chart, or left the studio');
  if (!(await p.evaluate((s) => document.activeElement === document.querySelector(s), fsButton))) fail(where, 'restoring the chart did not return focus to its Full screen button');
  await p.click(fsButton);
  await p.click('[data-flow-unmaximize]');
  if (await p.$('[data-flow-maximized]')) fail(where, 'Exit full screen did not restore the chart');
  await p.evaluate(() => { Element.prototype.requestFullscreen = window.__requestFullscreen; });

  // ---- a canvas that cannot scroll: a drag on its background moves nothing ----------------------
  const one = cli(['preset', 'table']);
  one.nodes = one.nodes.filter((n) => n.id === 'csv');
  one.edges = [];
  await p.setInputFiles('#flow-import', { name: 'one.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(one)) });
  if (!(await says(p, /^Imported one\.json\.$/)) || (await nodeCount(p)) !== 1 || (await p.textContent('[data-flow-doc]')) !== 'one.json') {
    fail(where, `importing a one-node graph said: ${await p.textContent('[data-flow-status]')}`);
  }
  if (!desktop) await closeAll();
  for (let i = 0; i < 6; i++) await p.click('[data-flow-zoom-out]');
  const fits = await p.evaluate(() => { const c = document.querySelector('[data-flow-canvas]'); return c.scrollWidth <= c.clientWidth && c.scrollHeight <= c.clientHeight; });
  if (!fits) { fail(where, `the one-node graph still scrolls at ${await p.textContent('[data-flow-zoom]')}`); return; }
  const bg = await p.evaluate(() => {
    const cv = document.querySelector('[data-flow-canvas]').getBoundingClientRect();
    for (let y = cv.bottom - 12; y > cv.top + 100; y -= 16) for (let x = cv.right - 12; x > cv.left + 140; x -= 16) {
      const e = document.elementFromPoint(x, y);
      if (e && !e.closest('[data-node]') && !e.closest('[data-flow-minimap]') && e.closest('[data-flow-canvas]')) return [x, y];
    }
    return null;
  });
  if (!bg) { fail(where, 'no background to drag on the one-node canvas'); return; }
  // the import's link is written 300 ms after it: compare against the one-node graph, not the one before
  let oneDoc = await pageDoc(p);
  for (let i = 0; i < 40 && oneDoc?.nodes.length !== 1; i++) { await p.waitForTimeout(150); oneDoc = await pageDoc(p); }
  if (oneDoc?.nodes.length !== 1) { fail(where, `the page's link never held the imported one-node graph: ${JSON.stringify(oneDoc?.nodes.map((n) => n.id))}`); return; }
  const docBefore = await restingDoc();
  if (JSON.parse(docBefore)?.nodes.length !== 1) { fail(where, 'the one-node graph did not stay one node'); return; }
  await p.mouse.move(bg[0], bg[1]);
  await p.mouse.down();
  await p.mouse.move(bg[0] - 100, bg[1] - 80, { steps: 4 });
  await p.mouse.up();
  if ((await scroll()).some((v) => v !== 0)) fail(where, `dragging a canvas that cannot scroll scrolled it to ${await scroll()}`);
  // the drag ended with the button: once the canvas can scroll, a plain move scrolls nothing
  for (let i = 0; i < 9; i++) await p.click('[data-flow-zoom-in]');
  await p.evaluate(() => document.querySelector('[data-flow-canvas]').scrollTo(0, 0));
  if (!(await p.evaluate(() => { const c = document.querySelector('[data-flow-canvas]'); return c.scrollWidth > c.clientWidth && c.scrollHeight > c.clientHeight; }))) {
    fail(where, `the one-node graph does not scroll at ${await p.textContent('[data-flow-zoom]')}, so a leaked pan cannot show`);
  }
  await p.mouse.move(bg[0] - 120, bg[1] - 90, { steps: 4 });
  if ((await scroll()).some((v) => v !== 0)) fail(where, `the pan outlived its drag: a plain move scrolled the canvas to ${await scroll()}`);
  await p.waitForTimeout(400);
  if (JSON.stringify(await pageDoc(p)) !== docBefore) fail(where, 'dragging the canvas background changed the graph');
}
