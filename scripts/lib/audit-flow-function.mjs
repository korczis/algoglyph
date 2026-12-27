// The browser gate's checks of a function block (ADR 0045), called from auditFlowStudio in both
// themes at 390 and 1440 px: the editor highlights the block's source; an edit changes the block's
// ports, its controls and what it computes, and the command line computes the same for the page's
// own link (`flow run --trust`); a text that does not hold is said to be so and the block keeps its
// last working version; a unit the next block refuses disconnects it by name, and one Undo gives
// the connection and the text back; a link opened where nothing was allowed shows the code, runs
// none of it, cannot be edited, and runs once it is allowed, still after a reload and in a notebook.
import { join } from 'node:path';

const GAIN = `//! # Gain
//!
//! Multiplies a signal.

fn example() {
    #{ x: [0.0, 1.0, -0.5], by: 2.0, half: false }
}

fn meta() {
    #{
        params: #{ x: #{ index: "s" }, by: #{ min: 0.0, max: 4.0, step: 0.5 } },
        outputs: #{ y: #{ index: "s" } },
    }
}

fn run(input) {
    let k = if input.half { input.by / 2.0 } else { input.by };
    let y = input.x.map(|v| v * k);
    let peak = 0.0;
    for v in y { peak = max(peak, abs(v)); }
    #{ y: y, peak: peak }
}
`;
const VOLTS = GAIN.replace('outputs: #{ y: #{ index', 'outputs: #{ y: #{ unit: "V", index');
const EDITOR = '[data-flow-code] .cm-content';

export async function auditFlowFunction({ p, base, where, fail, desktop, axe, cli, settled, pageDoc, select, closeAll, shown, theme, w, h, shots, newPage }) {
  const code = (q, kind, re) => q.waitForFunction(([k, src]) => {
    const e = document.querySelector('[data-flow-code-status]');
    return e?.dataset.flowCodeStatus === k && new RegExp(src).test(e.textContent ?? '');
  }, [kind, re.source], { timeout: 20000 }).then(() => true, () => false);
  const said = (q) => q.evaluate(() => { const e = document.querySelector('[data-flow-code-status]'); return `${e?.dataset.flowCodeStatus}: ${e?.textContent}`; });
  const status = (q) => q.evaluate(() => document.querySelector('[data-node="function"] [data-flow-badge]')?.dataset.status);
  const becomes = (q, s) => q.waitForFunction((x) => document.querySelector('[data-node="function"] [data-flow-badge]')?.dataset.status === x, s, { timeout: 20000 }).then(() => true, () => false);
  const ports = (q) => q.evaluate(() => [...document.querySelectorAll('[data-node="function"] [data-port]')].map((x) => `${x.dataset.port}/${x.dataset.dir}`).sort().join());
  const edges = (q) => q.evaluate(() => document.querySelectorAll('[data-flow] [data-edge]').length);
  const text = (q) => q.evaluate(() => [...document.querySelectorAll('[data-flow-code] .cm-line')].map((l) => l.textContent).join('\n'));
  const write = async (source) => {
    await p.click(EDITOR);
    await p.keyboard.press('ControlOrMeta+a');
    await p.keyboard.insertText(source);
  };
  /** The page's link once it holds what `ok` asks of it: it is written 300 ms after a change. */
  const linkWhen = async (ok) => {
    for (let i = 0; i < 40; i++) {
      const doc = await pageDoc(p);
      if (doc && ok(doc)) return doc;
      await p.waitForTimeout(150);
    }
    return null;
  };
  const block = (doc) => doc.nodes.find((n) => n.id === 'function');

  await p.goto(`${base}#/flow?preset=function`, { waitUntil: 'load' });
  await p.reload({ waitUntil: 'load' });
  if (!(await settled(p)) || !(await becomes(p, 'done'))) { fail(where, `the function example did not run: ${await status(p)}`); return; }

  // ---- the editor, with the source highlighted ---------------------------------------------------
  await select('function');
  if (!(await p.waitForSelector(EDITOR, { timeout: 15000 }).catch(() => null))) { fail(where, 'the Code tab opened no editor'); return; }
  if (!(await code(p, 'ok', /^1 input, 3 outputs, 1 control\.$/))) fail(where, `the example's contract was said as "${await said(p)}"`);
  const colours = await p.evaluate(() => new Set([...document.querySelectorAll('[data-flow-code] .cm-line span')].map((s) => getComputedStyle(s).color)).size);
  if (colours < 3) fail(where, `the source shows ${colours} colours, so it is not highlighted`);
  if (await p.evaluate(() => { const e = document.querySelector('#flow-inspector'); return e.scrollWidth - e.clientWidth > 1; })) fail(where, 'the editor makes the inspector scroll sideways');
  await axe(p, where);
  if (shots) await p.screenshot({ path: join(shots, `flow-function-${theme}-${w}.png`) });

  // ---- an edit is the block: ports, controls, result ----------------------------------------------
  await write(GAIN);
  if (!(await code(p, 'ok', /^1 input, 3 outputs, 2 controls\.$/))) fail(where, `the edited contract was said as "${await said(p)}"`);
  if (!(await becomes(p, 'done'))) fail(where, `the edited block is ${await status(p)}`);
  if ((await ports(p)) !== 'function.peak/out,function.readouts/out,function.x/in,function.y/out') fail(where, `the edited block has the ports ${await ports(p)}`);
  if (!(await p.evaluate(() => document.activeElement?.classList.contains('cm-content')))) fail(where, 'the edit took the focus out of the editor');
  if ((await edges(p)) !== 4) fail(where, `an edit that keeps the ports left ${await edges(p)} connections of 4`);
  await p.click('[data-flow-tab="params"]');
  if (!(await p.$('#flow-p-function-by')) || !(await p.$('#flow-p-function-half')) || await p.$('#flow-p-function-decay')) fail(where, 'the controls are not the edited source\'s');
  await p.fill('#flow-p-function-by', '3.5');
  await p.locator('#flow-p-function-by').blur();
  const doc = await linkWhen((d) => block(d)?.params.by === 3.5);
  if (!doc) { fail(where, 'the link does not carry the edited block'); return; }
  const wants = cli(['run', '-', '--trust'], JSON.stringify(doc))?.nodes?.find((n) => n.id === 'function');
  const peak = wants?.outputs?.peak?.value;
  const same = await p.waitForFunction((v) => document.querySelector('[data-flow-readout] td')?.dataset.value === String(v), peak, { timeout: 10000 }).then(() => true, () => false);
  if (wants?.status !== 'done' || !same) fail(where, `the command line's peak is ${peak} (${wants?.status}${wants?.reason ? `: ${wants.reason}` : ''}), the page shows ${await p.getAttribute('[data-flow-readout] td', 'data-value')}`);
  const waits = cli(['run', '-'], JSON.stringify(doc))?.nodes?.find((n) => n.id === 'function');
  if (waits?.status !== 'waiting') fail(where, `without --trust the command line's block is ${waits?.status}`);
  const shared = await p.evaluate(() => location.href);

  // ---- a text that does not hold: said, and the last working version stays ----------------------------
  await p.click('[data-flow-tab="code"]');
  await write(GAIN.replace('fn run(input) {', 'fn run(input) {{'));
  if (!(await code(p, 'error', /last working version/))) fail(where, `a broken source was said as "${await said(p)}"`);
  if ((await status(p)) !== 'done' || block(await pageDoc(p)).state.source !== GAIN) fail(where, 'a broken source replaced the working one');
  // the unfinished text outlives a change elsewhere in the graph and another selection
  const broken = await text(p);
  if (!desktop) await closeAll();
  await p.click('[data-flow-layout]');
  if ((await text(p)) !== broken) fail(where, 'a change elsewhere in the graph replaced an unfinished text');
  await select('signal');
  await select('function');
  await p.waitForSelector(EDITOR, { timeout: 15000 });
  if ((await text(p)) !== broken || !(await code(p, 'error', /last working version/))) fail(where, `an unfinished text was lost with the selection: ${await said(p)}`);

  // ---- a unit the next block refuses: disconnected by name; one Undo restores ----------------------------
  await write(VOLTS);
  if (!(await code(p, 'ok', /Disconnected.*function\.y>chart\.a|Disconnected.*signal\.signal>chart\.b/))) fail(where, `a changed unit was said as "${await said(p)}"`);
  if ((await edges(p)) !== 3) fail(where, `a changed unit left ${await edges(p)} connections, not 3`);
  if (!desktop) await closeAll();
  await p.click('[data-flow-undo]');
  await settled(p);
  if (!desktop) await select('function');
  const back = await p.waitForFunction((want) => [...document.querySelectorAll('[data-flow-code] .cm-line')].map((l) => l.textContent).join('\n').trimEnd() === want, GAIN.trimEnd(), { timeout: 15000 }).then(() => true, () => false);
  if ((await edges(p)) !== 4 || !back) fail(where, `one Undo left ${await edges(p)} connections and the text ${JSON.stringify(await text(p))}`);

  // ---- a reader who allowed nothing: shown, not run, not editable; allowed, it runs and is remembered ---------
  const clean = await p.context().browser().newContext({ viewport: { width: w, height: h }, colorScheme: theme, serviceWorkers: 'block' });
  try {
    const c = await newPage(clean, `${where} opened elsewhere`);
    await c.goto(shared, { waitUntil: 'load' });
    await settled(c);
    if ((await status(c)) !== 'waiting') fail(where, `foreign code is ${await status(c)}, not waiting`);
    await c.click('[data-node="function"]');
    await c.waitForSelector(EDITOR, { timeout: 15000 });
    if (!(await code(c, 'ask', /has not run/)) || (await text(c)).trimEnd() !== GAIN.trimEnd()) fail(where, `foreign code was shown as "${await said(c)}"`);
    await c.click(EDITOR);
    await c.keyboard.insertText('x');
    if ((await text(c)).trimEnd() !== GAIN.trimEnd()) fail(where, 'foreign code could be edited before it was allowed');
    if (!(await shown(c, '[data-flow-code-allow]'))) { fail(where, 'nothing offers to allow the code'); return; }
    await axe(c, `${where} asks`);
    if (shots) await c.screenshot({ path: join(shots, `flow-function-asks-${theme}-${w}.png`) });
    await c.click('[data-flow-code-allow]');
    if (!(await becomes(c, 'done'))) fail(where, `allowed code is ${await status(c)}`);
    if ((await c.getAttribute('[data-flow-readout] td', 'data-value')) !== String(peak)) fail(where, 'allowed code computed another peak than its author saw');
    await c.reload({ waitUntil: 'load' });
    if (!(await settled(c)) || !(await becomes(c, 'done'))) fail(where, `after a reload, allowed code is ${await status(c)}`);
    // a notebook opened afresh runs the block its reader allowed in the studio, to the same number
    await c.goto(`${base}#/book/new`, { waitUntil: 'load' });
    await c.reload({ waitUntil: 'load' });
    await c.click('[data-flow-toggle]', { timeout: 60000 });
    await c.fill('#flow-link', shared);
    await c.fill('#flow-name', 'gain');
    await c.click('[data-flow-linked] button[type="submit"]');
    await c.click('[data-evaluate="gain"]');
    const cell = await c.waitForFunction(() => {
      const e = document.querySelector('[data-cell="gain"]');
      return e && ['evaluated', 'failed', 'blocked', 'cancelled'].includes(e.dataset.status) ? { status: e.dataset.status, text: e.textContent } : null;
    }, null, { timeout: 60000 }).then((x) => x.jsonValue(), () => null);
    // a cell shows one hash over every output, bit for bit. Node's sines and Chromium's differ in
    // their last bits (src/flow/repro.ts), so the command line's own hash is not the page's: its run
    // link is given the cell's outputs, and the studio, in this same browser, must reproduce them
    const outputs = /outputssha256:([0-9a-f]{16})/.exec(cell?.text ?? '')?.[1];
    if (cell?.status !== 'evaluated' || !outputs) { fail(where, `a notebook answers the allowed block with ${cell?.status}: ${cell?.text.slice(-900)}`); return; }
    const recorded = cli(['link', 'encode', '-', '--run', '--trust'], JSON.stringify(doc));
    if (!/ref=[0-9a-f]{16}\.[0-9a-f]{16}\.[0-9a-f]{16}/.test(recorded?.query ?? '')) { fail(where, `the command line recorded no run of the allowed block: ${recorded?.errors?.join('; ')}`); return; }
    await c.goto('about:blank');
    await c.goto(`${base}#/flow?${recorded.query.replace(/(ref=[0-9a-f]{16}\.[0-9a-f]{16}\.)[0-9a-f]{16}/, `$1${outputs}`)}`, { waitUntil: 'load' });
    await c.waitForFunction(() => ['verified', 'differs'].includes(document.querySelector('[data-flow-status]')?.dataset.flowReplay), null, { timeout: 30000 }).catch(() => {});
    const [replay, saidReplay] = await c.evaluate(() => { const e = document.querySelector('[data-flow-status]'); return [e?.dataset.flowReplay ?? '', e?.textContent ?? '']; });
    if (replay !== 'verified') fail(where, `the studio does not reproduce the notebook's outputs ${outputs}: ${replay} ${saidReplay}`);
  } finally {
    await clean.close();
  }
  if (!desktop) await closeAll();
}
