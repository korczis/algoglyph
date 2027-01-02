// The browser gate's checks of the schema-driven editor (src/ui/schema-editor.ts, issue #55),
// called by the json section on #/mcp (scripts/lib/audit-json.mjs) and by the workflow section on
// #/workflow (scripts/lib/audit-workflow.mjs), and by the book section on a livebook's cells. What an editor must offer and refuse is read from the
// tool's published file (mcp/tools/<name>.json), never typed here. `probe` drives one editor by
// keyboard, or by touch on a phone, and returns what it found wrong; `control` runs the same probe
// on a page whose schema, colours and keys were taken away, where every one of its checks must fail.
// The field around it (src/ui/schema-field.ts): its code comes only when the reader is near it, what
// was typed before stays, a finger and a phone's eye can use it (`sizes`), and where its code does
// not load a textarea does the same work and says so (`plain`).
import { globalJsonMode } from './audit-hands.mjs';
import { readFileSync } from 'node:fs';

/** The findings `probe` can return: the control must return each. */
export const FINDINGS = ['status', 'highlighted', 'offered', 'values', 'marked', 'listed', 'invalid', 'jump', 'accepted', 'ran'];

const text = (p, content) => p.evaluate((s) => [...document.querySelectorAll(`${s} .cm-line`)].map((l) => l.textContent).join('\n'), content);

/** The caret after the document's end, everything before it replaced by `doc`, typed as a reader would. */
async function type(p, content, doc) {
  await p.focus(content);
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.press('Backspace');
  await p.keyboard.type(doc);
}

/** The names or values offered at the end of `doc`: Suggest under a finger, Ctrl-Space on a keyboard. */
async function offers(p, { root, content, touch, doc, wait = 10000 }) {
  await type(p, content, doc);
  if (touch) await p.tap(`${root} [data-schema-suggest]`, { timeout: wait }).catch(() => {});
  else await p.keyboard.press('Control+Space');
  await p.waitForFunction(() => document.querySelector('.cm-tooltip-autocomplete [role=option]'), null, { timeout: wait }).catch(() => {});
  return options(p);
}
const options = (p) => p.evaluate(() => [...document.querySelectorAll('.cm-tooltip-autocomplete [role=option] .cm-completionLabel')].map((o) => o.textContent));

/**
 * Drive the editor inside `root`. `field` is a name of the tool's schema that has values; `doc`
 * gives a whole document with that field's value; `ran` waits for a run and says whether it came.
 * Returns the findings, by name, with what was seen.
 */
export async function probe(p, { root, content, tool, field, doc, bad, ran, touch, wait = 10000, open }) {
  const found = new Map();
  const wrong = (name, seen) => { if (!found.has(name)) found.set(name, seen); };
  const until = (fn, arg) => p.waitForFunction(fn, arg, { timeout: wait }).then(() => true, () => false);
  const status = (want) => until(({ r, w }) => document.querySelector(`${r} [data-schema-status]`)?.dataset.schemaStatus === w, { r: root, w: want });
  const said = () => p.textContent(`${root} [data-schema-status]`);

  if (!(await status('accepted'))) wrong('status', `an example is not said to fit: ${await said()}`);
  const colours = await p.evaluate((c) => ['propertyName', 'string'].map((t) => { const e = document.querySelector(`${c} .tok-${t}`); return e && getComputedStyle(e).color; }).concat(getComputedStyle(document.querySelector(c)).color), content);
  if (new Set(colours).size !== 3 || colours.includes(null)) wrong('highlighted', `a name, a text and the rest are coloured ${colours}`);

  // the names: exactly the schema's own, in an object typed from nothing
  const names = await offers(p, { root, content, touch, wait, doc: '{' });
  const want = Object.keys(tool.inputSchema.properties);
  if (JSON.stringify([...names].sort()) !== JSON.stringify([...want].sort())) wrong('offered', `offered ${names}, the schema has ${want}`);
  if (open && names.length) await open();
  await p.keyboard.press('Escape');

  // a name chosen brings its values; one chosen is written
  const values = await offers(p, { root, content, touch, wait, doc: field.typed });
  if (JSON.stringify([...values].sort()) !== JSON.stringify([...field.values].sort())) wrong('values', `offered ${values}, the schema names ${field.values}`);
  else {
    const last = p.locator('.cm-tooltip-autocomplete [role=option]').last();
    const chosen = await last.locator('.cm-completionLabel').textContent();
    if (touch) await last.tap({ timeout: wait }); else {
      // CodeMirror gives a list just opened no key for 75 ms, so a key meant for the text is not taken
      await p.waitForTimeout(150);
      await p.keyboard.press('ArrowUp');
      await p.keyboard.press('Enter');
    }
    if ((await text(p, content)) !== field.typed + chosen) wrong('values', `choosing ${chosen} wrote ${await text(p, content)}`);
  }
  await p.keyboard.press('Escape');

  // a value the schema refuses: marked where it stands, named in words, the entry leading to it
  await type(p, content, doc(bad));
  if (!(await until((r) => document.querySelector(`${r} .ag-json-refused`), root))) wrong('marked', 'nothing is marked');
  else {
    const marks = await p.locator(`${root} .ag-json-refused`).allTextContents();
    if (marks.join('') !== bad) wrong('marked', `the mark is on ${marks.join('')}, not on ${bad}`);
  }
  const lines = await p.locator(`${root} [data-schema-problem]`).allTextContents();
  if (lines.length !== 1 || !lines[0].includes(field.name) || !lines[0].includes(bad)) wrong('listed', `the problems are ${JSON.stringify(lines)}`);
  if ((await p.getAttribute(content, 'aria-invalid')) !== 'true') wrong('invalid', 'the editor does not say it is invalid');
  if (lines.length) {
    await p[touch ? 'tap' : 'click'](`${root} [data-schema-problem]`);
    const at = await p.evaluate(() => getSelection()?.toString());
    if (at !== bad) wrong('jump', `the problem leads to ${at}`);
  } else wrong('jump', 'no problem to follow');

  // a value it takes: nothing marked, and the key runs it
  await type(p, content, doc(field.good));
  if (!(await status('accepted')) || (await p.locator(`${root} .ag-json-refused`).count())) wrong('accepted', await said());
  if (!(await ran(async () => { await p.focus(content); await p.keyboard.press('ControlOrMeta+Enter'); }, wait))) wrong('ran', 'Ctrl/Cmd-Enter ran nothing');
  return found;
}

/** Take the schema, the colours and the run key away before the page's own scripts run. */
export const plant = (p) => p.addInitScript(() => {
  const real = window.fetch.bind(window);
  window.fetch = async (...a) => {
    const r = await real(...a);
    if (!/\/mcp(\/tools\/[^/]+\.json)?$/.test(new URL(r.url || String(a[0]), location.href).pathname)) return r;
    const body = (await r.text()).replaceAll('"inputSchema":', '"noSchema":');
    return new Response(r.status === 202 ? null : body, { status: r.status, headers: r.headers });
  };
  addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) e.stopImmediatePropagation(); }, true);
  addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend', '<style>.cm-content * { color: inherit !important }</style>'));
});

const isEditorCode = (url) => /\/schema-editor-[^/]*\.js$/.test(new URL(url).pathname);

/** On a phone: every control under `root` at least 44 px each way, the typed text and the choices at least 16 px. */
export const sizes = (p, root) => p.evaluate((r) => {
  const out = [];
  for (const b of document.querySelectorAll(`${r} button, ${r} input, ${r} .cm-tooltip-autocomplete [role=option]`)) {
    const { width, height } = b.getBoundingClientRect();
    if (width && height && (width < 43.5 || height < 43.5)) out.push(`${b.textContent || b.getAttribute('aria-label')} is ${Math.round(width)}x${Math.round(height)} px`);
  }
  for (const s of ['.cm-content', '.cm-tooltip-autocomplete [role=option]', 'textarea', '[data-json-search]', '[data-schema-status]', '[data-schema-problem]']) {
    const e = document.querySelector(`${r} ${s}`);
    if (e && parseFloat(getComputedStyle(e).fontSize) < 16) out.push(`${s} is ${getComputedStyle(e).fontSize}`);
  }
  return out;
}, root);

/** `sizes` finds nothing here, and finds both kinds once the phone's rules are undone (the control). */
async function phone(p, root, where, fail) {
  for (const x of await sizes(p, root)) fail(where, `on a phone ${x}`);
  const style = await p.addStyleTag({ content: `${root} button { min-height: 0 !important; height: 28px !important } ${root} .cm-editor .cm-content { font-size: 13px !important }` });
  const undone = await sizes(p, root);
  if (!undone.some((x) => /x28 px$/.test(x)) || !undone.some((x) => /is 13px$/.test(x))) fail(where, `the control: 28 px buttons and a 13 px text pass on a phone: ${undone}`);
  await style.evaluate((e) => e.remove());
}

/** A tab that already reloaded once for a lost chunk (src/core/offline.ts reloadOnStaleChunk): the next loss is the page's to handle. */
const reloaded = (p) => p.addInitScript(() => sessionStorage.setItem('algoglyph-stale-chunk-reload', String(Date.now())));

/** The field where its code did not load: a textarea under the same hook, which says so and names what does not parse. */
async function plain(p, { root, content, where, fail, axe, overflow, shot, name }) {
  await p.locator(root).scrollIntoViewIfNeeded();
  if (!(await p.locator(`${root} [data-schema-field="failed"]`).waitFor({ timeout: 30000 }).then(() => true, () => false))) { fail(where, 'the field does not say its editor did not load'); return false; }
  if ((await p.locator(content).evaluate((e) => e.tagName)) !== 'TEXTAREA') fail(where, 'without the editor\'s code there is no textarea');
  const note = () => p.textContent(`${root} [data-schema-field-note]`);
  if (!/did not load/.test(await note())) fail(where, `without the editor's code the field says ${await note()}`);
  await p.fill(content, '{"text": ');
  if (!/Not JSON yet/.test(await note()) || (await p.getAttribute(content, 'aria-invalid')) !== 'true') fail(where, `a text that does not parse: ${await note()}`);
  await axe(p, `${where} textarea`);
  await overflow(p, `${where} textarea`);
  await shot?.(p, name);
  return true;
}

/** What the probe did not refuse on the planted page: each is a check that proves nothing. */
export const missed = (found) => FINDINGS.filter((f) => !found.has(f));

/** The published file of a tool: its entry and its examples. */
export const published = async (base, tool) => (await fetch(`${base}mcp/tools/${encodeURIComponent(tool)}.json`)).json();

const INTERPRET = 'algoglyph_workflow_interpret';

/** The #/mcp argument editor, on a page the service worker already controls. */
export async function auditArguments({ p, plantedPage, base, where, fail, axe, overflow, touch, whole, shot }) {
  const { tool, examples } = await published(base, INTERPRET);
  const modes = tool.inputSchema.$defs.Mode.oneOf.map((m) => JSON.stringify(m.const));
  const root = '[data-mcp-args-view]', content = '[data-mcp-args]', req = '[data-mcp-request]', res = '[data-mcp-response]';
  const sample = examples[0].request.params.arguments;
  const task = (q, wait) => ({
    root, content, tool, touch, wait, bad: '"best"',
    field: { name: 'mode', typed: '{"mode": ', values: modes, good: modes[1] },
    doc: (v) => `{"text": ${JSON.stringify(sample.text)}, "mode": ${v}}`,
    ran: async (press, ms) => {
      const before = await q.getAttribute(req, 'data-json');
      await press();
      return q.waitForFunction(({ s, b, m }) => { const j = document.querySelector(s)?.getAttribute('data-json') ?? ''; return j !== b && j.includes(m); }, { s: req, b: before, m: `"mode":${modes[1]}` }, { timeout: ms }).then(() => true, () => false);
    },
  });
  const go = async (q) => {
    // away first, at its top: the route opened twice is the page as it stands, scrolled to its editor
    await q.goto(`${base}#/`, { waitUntil: 'load' });
    await q.evaluate(() => scrollTo(0, 0));
    await q.goto(`${base}#/mcp?tool=${INTERPRET}`, { waitUntil: 'load' });
    await q.waitForFunction((t) => document.querySelector('[data-mcp-tool]')?.value === t && document.querySelector('[data-mcp-example]'), INTERPRET, { timeout: 60000 });
  };
  await go(p);
  await globalJsonMode(p, 'pretty');
  // the editor comes when the reader does; what was typed into the textarea before is kept, caret and all
  await p.evaluate(() => scrollTo(0, 0));
  if ((await p.locator(content).evaluate((e) => e.tagName)) !== 'TEXTAREA') fail(where, 'the editor is built while the reader is far from it');
  await p.locator(content).evaluate((e) => { e.focus({ preventScroll: true }); e.setSelectionRange(1, 1); });
  await p.keyboard.type(' ');
  await p.locator(`${root} [data-schema-editor]`).waitFor({ timeout: 30000 });
  await p.keyboard.type(' ');
  if (!(await text(p, content)).startsWith('{  ')) fail(where, `typing across the editor's arrival wrote ${(await text(p, content)).slice(0, 20)}`);
  await p.click('[data-mcp-example]');
  await p.locator(root).scrollIntoViewIfNeeded();
  const found = await probe(p, {
    ...task(p),
    open: async () => { await axe(p, `${where} choices`); await overflow(p, `${where} choices`); if (touch) await phone(p, root, where, fail); await shot?.(p, 'mcp-choices'); },
  });
  for (const [k, v] of found) fail(where, `${k}: ${v}`);

  // the tool's own answer agrees: it refuses what is marked, and the call is never stopped here
  await type(p, content, `{"text": 1, "mode": "best", "more": true}`);
  await p.waitForFunction((r) => document.querySelectorAll(`${r} [data-schema-problem]`).length === 3, root, { timeout: 10000 }).catch(() => fail(where, 'three refused fields are not three problems'));
  await axe(p, `${where} problems`);
  await overflow(p, `${where} problems`);
  if (touch) await phone(p, root, `${where} problems`, fail);
  await shot?.(p, 'mcp-problems');
  const before = await p.getAttribute(res, 'data-json');
  await p[touch ? 'tap' : 'click']('[data-mcp-call]');
  await p.waitForFunction(({ s, b }) => document.querySelector(s)?.getAttribute('data-json') !== b, { s: res, b: before }, { timeout: 60000 });
  if (JSON.parse(await p.getAttribute(res, 'data-json')).result?.isError !== true) fail(where, 'the tool answered a request the editor marks');
  if (new URL(p.url()).hash !== `#/mcp?tool=${INTERPRET}`) fail(where, `editing changed the link to ${new URL(p.url()).hash}`);

  // from the tree, a problem and Suggest both lead back to the text
  await p.click(`${root} [data-json-mode-btn="tree"]`);
  await p.locator(`${root} [data-schema-problem]`).first().click();
  if ((await p.evaluate(() => getSelection()?.toString())) !== '1') fail(where, 'a problem followed from the tree does not lead to its value');
  // not JSON yet: said, and nothing judged
  await type(p, content, '{"text": ');
  if ((await p.getAttribute(`${root} [data-schema-status]`, 'data-schema-status')) !== 'unread') fail(where, 'a text that does not parse is judged');
  // another tool, another schema: what the first one offered is gone
  await p.selectOption('[data-mcp-tool]', 'algoglyph_euclid-gcd');
  await p.waitForFunction((r) => /algoglyph_euclid-gcd/.test(document.querySelector(`${r} [data-schema-status]`)?.textContent ?? '') && document.querySelector(`${r} [data-schema-status]`).dataset.schemaStatus === 'accepted', root, { timeout: 30000 })
    .catch(() => fail(where, 'the editor kept the schema of the tool chosen before'));

  // a union no constant tells apart is judged by the branch the value comes nearest to
  await p.selectOption('[data-mcp-tool]', 'algoglyph_dsp_fm-receive');
  await p.waitForFunction((r) => /fm-receive/.test(document.querySelector(`${r} [data-schema-status]`)?.textContent ?? '') && document.querySelectorAll('[data-mcp-example]').length === 2, root, { timeout: 30000 });
  await type(p, content, '{"rds": {"pi": 1}}');
  const rds = await p.locator(`${root} [data-schema-problem]`).allTextContents();
  if (JSON.stringify(rds) !== JSON.stringify(['$.rds lacks the field "ps"'])) fail(where, `a station without its name is refused as ${rds}`);

  // the views remembered as Tree, and the editor comes to a text that does not parse, the focus
  // elsewhere: it comes as a text, as typed, and the reader can finish it and then see its tree
  await globalJsonMode(p, 'tree');
  await go(p);
  const broken = '{"text": ';
  await p.locator(content).evaluate((e, s) => { e.value = s; e.dispatchEvent(new Event('input', { bubbles: true })); }, broken);
  await p.locator(root).scrollIntoViewIfNeeded();
  await p.locator(`${root} [data-schema-editor]`).waitFor({ timeout: 30000 });
  const view = `${root} [data-json-view]`;
  const came = await p.getAttribute(view, 'data-json-mode');
  if (came !== 'pretty') fail(where, `with Tree remembered, a text that does not parse opens as ${came}`);
  else {
    if ((await text(p, content)) !== broken) fail(where, `the text typed before the editor came became ${await text(p, content)}`);
    await p.focus(content);
    await p.keyboard.press('ControlOrMeta+End');
    await p.keyboard.type('1}');
    await p.click(`${root} [data-json-mode-btn="tree"]`);
    if ((await p.getAttribute(view, 'data-json-mode')) !== 'tree') fail(where, 'the text finished, its tree does not open');
  }
  await globalJsonMode(p, 'pretty');

  if (!whole) return;
  // the control: with no schema the editor is plain and says so, still calls by its button, and
  // every check above fails there
  const c = await plantedPage();
  await go(c);
  await c.locator(root).scrollIntoViewIfNeeded();
  const said = `${root} [data-schema-status]`;
  if ((await c.getAttribute(said, 'data-schema-status')) !== 'plain' || !/No usable input schema/.test(await c.textContent(said))) fail(where, `without a schema the editor says: ${await c.textContent(said)}`);
  if (await c.locator(`${root} [data-schema-suggest]`).isVisible()) fail(where, 'without a schema the editor still offers Suggest');
  await axe(c, `${where} plain`);
  const none = missed(await probe(c, task(c, 1500)));
  if (none.length) fail(where, `the control: ${none} passed on a page with no schema, no colours and no run key`);
  await c.click('[data-mcp-call]');
  await c.waitForFunction((s) => /"mode"/.test(document.querySelector(s)?.getAttribute('data-json') ?? ''), req, { timeout: 60000 }).catch(() => fail(where, 'without a schema the button calls nothing'));
  await c.close();

  // the editor's code gone (the worker's copy of it broken): the textarea edits and calls the same
  const swap = (q, broken) => q.evaluate(async (off) => {
    const kept = window.__kept ??= [];
    if (!off) { for (const [cache, req, res] of kept) await cache.put(req, res); return kept.length; }
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) {
        if (!/\/schema-editor-[^/]*\.js$/.test(new URL(req.url).pathname)) continue;
        kept.push([cache, req, await cache.match(req)]);
        await cache.put(req, new Response('throw new Error("planted")', { headers: { 'content-type': 'text/javascript' } }));
      }
    }
    return kept.length;
  }, broken);
  if (!(await swap(p, true))) fail(where, 'the worker holds no copy of the editor\'s code to break');
  const t = await plantedPage(false);
  await reloaded(t);
  await go(t);
  if (await plain(t, { root, content, where: `${where} without its code`, fail, axe, overflow, shot, name: 'mcp-plain' })) {
    await t.click('[data-mcp-call]');
    await t.locator('[data-mcp-error]').getByText('The arguments are not JSON').waitFor({ timeout: 10000 }).catch(() => fail(where, 'the textarea\'s broken JSON is not refused by name'));
    await t.click('[data-mcp-example]');
    await t.press(content, 'ControlOrMeta+Enter');
    await t.waitForFunction(({ s, w }) => document.querySelector(s)?.getAttribute('data-json')?.includes(w), { s: req, w: JSON.stringify(sample.text) }, { timeout: 60000 })
      .catch(() => fail(where, 'Ctrl/Cmd-Enter in the textarea calls nothing'));
  }
  await t.close();
  await swap(p, false);
}

const PLAN = 'algoglyph_workflow_plan';

/** The #/workflow request editor. `page()` opens a page of the pass's context. */
export async function auditRequest({ page, base, where, fail, axe, overflow, touch, whole, shot }) {
  const { tool, examples } = await published(base, PLAN);
  const heuristics = tool.inputSchema.$defs.HeuristicChoice.oneOf.map((m) => JSON.stringify(m.const));
  const root = '[data-wf-request-host]', content = '[data-wf-request-json]';
  const sample = examples.find((e) => e.name === 'path').request.params.arguments;
  const phase = (q, want, ms = 30000) => q.waitForFunction((w) => document.querySelector('[data-workflow]')?.dataset.wfPhase === w, want, { timeout: ms });
  const request = (q) => q.getAttribute(`${root} [data-json-view]`, 'data-json').then((s) => JSON.parse(s ?? 'null'));
  const task = (q, wait) => ({
    root, content, tool, touch, wait, bad: '"best"',
    field: { name: 'heuristic', typed: '{"intent": {"heuristic": ', values: heuristics, good: '"zero"' },
    doc: (v) => `{"intent": {"goal": "shortest_path", "start": "A", "target": "F", "heuristic": ${v}}, "input": {"kind": "fixture", "id": "${sample.input.id}"}}`,
    ran: async (press, ms) => { await press(); return phase(q, 'done', ms).then(() => true, () => false); },
  });
  const go = async (q) => {
    await q.goto(`${base}#/workflow`, { waitUntil: 'load' });
    await phase(q, 'planned');
  };
  const show = async (q) => {
    await q[touch ? 'tap' : 'click']('[data-wf-request] > summary');
    await q.locator(content).waitFor({ state: 'visible', timeout: 30000 });
    await q.waitForFunction((r) => document.querySelector(`${r} [data-schema-status]`)?.textContent, root, { timeout: 30000 });
  };

  const p = await page(where);
  const loaded = [];
  p.on('response', (r) => { if (/\.js$/.test(new URL(r.url()).pathname)) loaded.push(new URL(r.url()).pathname); });
  await go(p);
  const editorCode = () => loaded.some((f) => isEditorCode(`http://x${f}`));
  if (editorCode()) fail(where, 'the editor\'s code came with the page');
  if (await p.locator(root).evaluate((e) => e.childElementCount)) fail(where, 'the editor is built before it is opened');
  await show(p);
  if (!editorCode()) fail(where, `opening the editor did not load its code as a file of its own: ${loaded.slice(-3)}`);
  // it shows the request the form makes
  const native = { intent: { ...sample.intent }, input: sample.input };
  const sorted = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x));
  if (sorted(await request(p)) !== sorted(native)) fail(where, `the form's request is shown as ${JSON.stringify(await request(p))}`);
  const found = await probe(p, {
    ...task(p),
    open: async () => { await axe(p, `${where} choices`); await overflow(p, `${where} choices`); if (touch) await phone(p, root, where, fail); await shot?.(p, 'workflow-choices'); },
  });
  for (const [k, v] of found) fail(where, `${k}: ${v}`);
  // the edit is what ran, and the form followed it; the link carries the form's fields
  const form = async () => p.evaluate(() => ({ start: document.getElementById('wf-start').value, target: document.getElementById('wf-target').value, input: document.getElementById('wf-input').value, hash: location.hash, run: !document.getElementById('wf-run').disabled }));
  let f = await form();
  if (f.start !== 'A' || f.target !== 'F' || f.input !== sample.input.id) fail(where, `the form did not follow the request: ${JSON.stringify(f)}`);
  if (!/target=F/.test(f.hash) || /heuristic|intent|%7B/.test(f.hash)) fail(where, `the link is ${f.hash}`);
  const saved = async () => {
    const [x] = await Promise.all([p.waitForEvent('download'), p.click('#wf-export')]);
    return JSON.parse(readFileSync(await x.path(), 'utf8'));
  };
  const doc = await saved();
  if (doc.request.plan.intent.heuristic !== 'zero' || doc.request.plan.intent.target !== 'F') fail(where, `ran ${JSON.stringify(doc.request.plan.intent)}, not the request written`);

  // laid out anew in another mode, the request is the same: its result stays; a new value clears it
  const layouts = new Set();
  for (const m of ['compact', 'pretty']) {
    await p[touch ? 'tap' : 'click'](`${root} [data-json-mode-btn="${m}"]`);
    layouts.add(await text(p, content));
    if (!(await p.locator('[data-wf-path]').count()) || (await p.getAttribute('[data-workflow]', 'data-wf-phase')) !== 'done') fail(where, `showing the request as ${m} cleared its result`);
  }
  if (layouts.size !== 2) fail(where, 'Compact and Pretty lay the request out alike, so they prove nothing');
  await type(p, content, JSON.stringify({ ...native, intent: { ...native.intent, target: 'E' } }));
  await phase(p, 'planned').catch(() => fail(where, 'a changed request was not planned again'));
  if (await p.locator('[data-wf-path]').count()) fail(where, 'a changed request kept the result of the one before');

  // what is offered follows what is written: a name chosen brings its colon, its start and the next
  // choices; a union's constant leaves its own fields; a list's object, the fields still missing
  await offers(p, { root, content, touch, doc: '{' });
  const input = p.locator('.cm-tooltip-autocomplete [role=option]').filter({ hasText: /^input/ });
  if (touch) await input.tap(); else await input.click();
  if ((await text(p, content)) !== '{"input": {}') fail(where, `choosing input wrote ${await text(p, content)}`);
  await p.waitForFunction(() => /^kind/.test(document.querySelector('.cm-tooltip-autocomplete [role=option]')?.textContent ?? ''), null, { timeout: 10000 }).catch(() => fail(where, 'a name chosen did not bring the next choices'));
  for (const [at, want] of [
    ['{"input": {"kind": "graph", ', ['graph']],
    ['{"input": {"kind": "graph", "graph": {"edges": [{"from": "A"}, {"from": "B", ', ['cost', 'to']],
    ['{"input": {} ', ['intent', 'contract_version']],
    ['{"input": {"kind": "graph", "graph": {"coordinates": {"A": [1, ', []],
    ['{"input": {"kind": "graph", "graph": {"coordinates": {"A": [1', []],
  ]) {
    const got = await offers(p, { root, content, touch, doc: at, wait: want.length ? 10000 : 500 });
    if (JSON.stringify(got) !== JSON.stringify(want)) fail(where, `after ${at} it offers ${got}, not ${want}`);
    await p.keyboard.press('Escape');
  }

  // a mark is advice: a request the schema refuses and the planner takes (its intent as a list,
  // which the kernel reads in order) is marked, planned and run
  await type(p, content, JSON.stringify({ intent: ['shortest_path', 'A', 'F', false, 'auto'], input: sample.input }));
  await phase(p, 'planned').catch(() => fail(where, 'a request the planner takes is stopped by the schema\'s mark'));
  if (!(await p.locator(`${root} [data-schema-problem]`).count())) fail(where, 'an intent that is a list is not marked');
  await p.click('#wf-run');
  await phase(p, 'done').catch(() => fail(where, 'a marked request the planner took does not run'));

  // refused by the planner, in its own words: no plan, Run waits
  await type(p, content, '{"intent": {"goal": "shortest_path", "start": 1, "way": 2}, "input": {"kind": "file"}}');
  await phase(p, 'error');
  f = await form();
  if (f.run) fail(where, 'Run is enabled on a refused request');
  if (!/unknown variant `file`/.test(await p.textContent('[data-wf-error]')) || !/unknown variant `file`/.test(await p.textContent('[data-wf-status]'))) fail(where, `the planner's refusal is shown as ${await p.textContent('[data-wf-error]')}`);
  if (touch) await phone(p, root, `${where} problems`, fail);
  await axe(p, `${where} problems`);
  await overflow(p, `${where} problems`);
  await shot?.(p, 'workflow-problems');

  // a CSV written as JSON fills the box; a graph, which the form has no field for, stays the input
  // while the form's endpoints change; neither puts a vertex into the link
  await type(p, content, '{"intent": {"goal": "shortest_path", "start": "Here", "target": "There"}, "input": {"kind": "csv", "text": "from,to,cost\\nHere,There,3\\n"}}');
  await phase(p, 'planned');
  if (!(await p.inputValue('#wf-csv')).includes('Here,There,3')) fail(where, 'the CSV of the request is not in the CSV box');
  if (/Here|There/.test((await form()).hash)) fail(where, `the link names the reader's vertices: ${(await form()).hash}`);
  await p.focus(content);
  await p.keyboard.press('ControlOrMeta+Enter');
  await phase(p, 'done');
  const own = await saved();
  if (own.request.input.kind !== 'reference' || !own.request.input.note.startsWith('the CSV is not embedded')) fail(where, `the export carries the CSV unasked: ${JSON.stringify(own.request.input)}`);
  await type(p, content, '{"intent": {"goal": "shortest_path", "start": "Here", "target": "There", "compare_expansions": true}, "input": {"kind": "graph", "graph": {"edges": [{"from": "Here", "to": "There", "cost": 3}, {"from": "There", "to": "Else", "cost": 1}]}}}');
  await p.waitForFunction(() => document.getElementById('wf-input').value === 'request' && document.querySelector('[data-workflow]').dataset.wfPhase === 'planned', null, { timeout: 30000 }).catch(() => fail(where, 'a graph in the request was not planned'));
  await p.fill('#wf-target', 'Else');
  await p.waitForFunction((r) => JSON.parse(document.querySelector(`${r} [data-json-view]`)?.dataset.json ?? '{}').intent?.target === 'Else', root, { timeout: 30000 }).catch(() => fail(where, 'the form did not write the request back'));
  await phase(p, 'planned');
  if ((await request(p)).input.kind !== 'graph') fail(where, 'a change of the form lost the graph');
  await p[touch ? 'tap' : 'click']('#wf-run');
  await phase(p, 'done');
  if ((await p.getAttribute('[data-wf-path]', 'data-wf-path')) !== 'Here>There>Else') fail(where, `the graph's path is ${await p.getAttribute('[data-wf-path]', 'data-wf-path')}`);
  // the export leaves the reader's graph out until it is asked for
  const without = await saved();
  if (without.request.input.kind !== 'reference' || !/"kind":"graph"/.test(without.reproduce)) fail(where, `the export carries the graph unasked: ${JSON.stringify(without.request.input)}`);
  await p.check('#wf-embed');
  if ((await saved()).request.input.kind !== 'graph') fail(where, 'the export asked to embed the graph leaves it out');
  if (/Here|There|Else/.test((await form()).hash)) fail(where, `the link names the graph's vertices: ${(await form()).hash}`);
  // the link, opened again, is the form it carried
  await p.click('[data-wf-example="compare"]');
  await phase(p, 'planned');
  if ((await request(p)).intent.compare_expansions !== true || (await request(p)).input.kind !== 'fixture') fail(where, 'an example did not take the request back');
  const link = p.url();
  await p.reload({ waitUntil: 'load' });
  await phase(p, 'planned');
  if (p.url() !== link) fail(where, `the link changed on opening: ${p.url()}`);
  await p.close();

  if (!whole) return;
  const c = await page(`${where} control`);
  await plant(c);
  await go(c);
  await show(c);
  if (!/No usable input schema/.test(await c.textContent(`${root} [data-schema-status]`))) fail(where, 'without a schema the editor does not say so');
  const none = missed(await probe(c, task(c, 1500)));
  if (none.length) fail(where, `the control: ${none} passed on a page with no schema, no colours and no run key`);
  // a plain editor still asks: what is no request is not planned, what is one is
  await type(c, content, '{"intent": 1}');
  await phase(c, 'error');
  await type(c, content, JSON.stringify(sample));
  await phase(c, 'planned');
  // JSON that is no object asks nobody
  await type(c, content, '[1]');
  await phase(c, 'error');
  if (!/not a JSON object yet/.test(await c.textContent('[data-wf-understood]'))) fail(where, `a list as the request says ${await c.textContent('[data-wf-understood]')}`);
  await c.close();

  // the editor's code gone: the textarea plans and runs the same
  const t = await page(`${where} without its code`);
  await reloaded(t);
  await t.route((url) => isEditorCode(url.href), (r) => r.fulfill({ contentType: 'text/javascript', body: 'throw new Error("planted")' }));
  await go(t);
  await t.click('[data-wf-request] > summary');
  if (await plain(t, { root, content, where: `${where} without its code`, fail, axe, overflow, shot, name: 'workflow-plain' })) {
    await phase(t, 'error');
    await t.fill(content, JSON.stringify(sample));
    await t.press(content, 'ControlOrMeta+Enter');
    await phase(t, 'done').catch(() => fail(where, 'Ctrl/Cmd-Enter in the textarea runs nothing'));
  }
  await t.close();
}

/** The manifest a planted livebook reads names no field of any capability. */
const plantCards = (p) => p.addInitScript(() => {
  const real = JSON.parse;
  JSON.parse = (...a) => {
    const v = real(...a);
    if (Array.isArray(v?.capabilities)) for (const c of v.capabilities) if (c.input_schema) c.input_schema = {};
    return v;
  };
});

const COMPARE = 'algoglyph_pathfinding_compare';

/**
 * The cells of a livebook: a Smart Cell's request is held to its capability's schema, and a Rhai cell
 * offers the capabilities it may call and the names of their arguments. `page()` opens a page.
 */
export async function auditCells({ page, base, where, fail, axe, overflow, touch, whole, shot }) {
  const { tool } = await published(base, COMPARE);
  const named = JSON.stringify(tool.inputSchema.properties.heuristic).match(/#\/\$defs\/(\w+)/)?.[1];
  const values = tool.inputSchema.$defs[named].oneOf.map((m) => JSON.stringify(m.const));
  const cell = '[data-cell="blind"]', root = `${cell} [data-schema-editor]`, content = `${root} .cm-content`;
  const go = async (q) => {
    await q.goto(`${base}#/book/pathfinding-laboratory`, { waitUntil: 'load' });
    await q.locator(`${cell} summary`).first().waitFor({ timeout: 120000 });
    await globalJsonMode(q, 'pretty');
    await q[touch ? 'tap' : 'click'](`${cell} details:has([data-cell-source]) > summary`);
    await q.locator(root).waitFor({ state: 'visible', timeout: 30000 });
  };
  const task = (q, wait) => ({
    root, content, tool, touch, wait, bad: '"best"',
    field: { name: 'heuristic', typed: '{"heuristic": ', values, good: values[0] },
    doc: (v) => `{"heuristic": ${v}}`,
    ran: async (press, ms) => { await press(); return q.waitForFunction((c) => document.querySelector(c)?.dataset.status === 'evaluated', cell, { timeout: Math.max(ms, 60000) * (wait ? 0.05 : 1) }).then(() => true, () => false); },
  });
  const p = await page(where);
  await go(p);
  const found = await probe(p, {
    ...task(p),
    open: async () => { await axe(p, `${where} choices`); await overflow(p, `${where} choices`); if (touch) await phone(p, root, where, fail); await shot?.(p, 'cell-choices'); },
  });
  for (const [k, v] of found) fail(where, `${k}: ${v}`);
  // what another cell supplies is not asked for, and the form above and the request stay one value
  await type(p, content, '{}');
  const asked = await p.locator(`${root} [data-schema-problem]`).allTextContents();
  if (asked.length) fail(where, `an empty request, its map bound to a cell, is asked for ${asked}`);
  const other = values.at(-1);
  await p.selectOption(`${cell} select[data-param="heuristic"]`, other);
  if (!(await text(p, content)).includes(`"heuristic": ${other}`)) fail(where, `the form's choice is not in the request: ${await text(p, content)}`);

  // one value for both: what was typed in the request moves the controls, and a control changes that
  // request and no older one; while it does not parse a control leaves it alone, says so and is taken in after
  const param = (name) => `${cell} select[data-param="${name}"]`;
  const typed = { heuristic: JSON.parse(values[0]), trace: false, max_trace_events: 7 };
  await type(p, content, JSON.stringify(typed));
  if (await p.inputValue(param('heuristic')) !== values[0]) fail(where, `the form shows ${await p.inputValue(param('heuristic'))} for the typed ${values[0]}`);
  const detail = await p.locator(`${param('detail')} option`).evaluateAll((o) => o.map((x) => x.value));
  await p.selectOption(param('detail'), detail.at(-1));
  const kept = await text(p, content);
  const want = { ...typed, detail: JSON.parse(detail.at(-1)) };
  const sorted = (x) => JSON.stringify(Object.entries(x).sort());
  if (!kept.startsWith('{') || sorted(JSON.parse(kept)) !== sorted(want)) fail(where, `a control changed the typed ${JSON.stringify(typed)} into ${kept}`);
  const unfinished = '{"heuristic": "zero", oops';
  await type(p, content, unfinished);
  const before = await text(p, content);
  const stood = await p.inputValue(param('detail'));
  const chosen = detail.find((d) => d !== stood);
  await p.selectOption(param('detail'), chosen);
  if (await text(p, content) !== before) fail(where, `a control wrote over unfinished JSON: ${await text(p, content)}`);
  if (await p.inputValue(param('detail')) !== chosen || !await p.locator(`${cell} [data-control-note="detail"]`).isVisible()) fail(where, 'a choice made beside unfinished JSON is dropped, or not marked as waiting');
  if (!(await p.locator(`${cell} [data-form-unread]`).isVisible())) fail(where, 'nothing says why the controls wait');
  await axe(p, `${where} unfinished`);
  await type(p, content, JSON.stringify(want));
  if (await p.locator(`${cell} [data-form-unread]`).isVisible()) fail(where, 'the form still waits after the JSON parses');
  await p.waitForFunction(([c, d]) => new RegExp(`"detail":\\s*${d}`).test(document.querySelector(c).innerText), [content, chosen], { timeout: 5000 }).catch(async () => fail(where, `the choice made beside unfinished JSON is not taken in: ${await text(p, content)}`));

  await auditForm({ page, base, where, fail, axe, overflow, touch });

  // the other kinds of control follow the request too: a tick, and a point's two numbers
  for (const [id, name, to, shows] of [['butterworth-filter', 'highpass', true, (e) => e.checked], ['breadth-first-search', 'goal', [1, 2], (e) => [...e.querySelectorAll('input')].map((x) => Number(x.value))]]) {
    const q = await page(`${where} ${id}`);
    await q.goto(`${base}#/book/cell/algoglyph.${id}`, { waitUntil: 'load' });
    await q.locator('details:has([data-cell-source]) > summary').first().click({ timeout: 120000 });
    const source = '[data-cell-source] .cm-content';
    await globalJsonMode(q, 'pretty');
    const now = JSON.parse(await text(q, source));
    const box = q.locator('[data-smart-form] [id^="p-"]').and(q.locator(`[id$="-${name}"]`)).first();
    for (const value of [Array.isArray(to) ? [0, 0] : false, to]) {
      await q.locator(source).fill(JSON.stringify({ ...now, [name]: value }));
      const seen = await box.evaluate(shows);
      if (JSON.stringify(seen) !== JSON.stringify(value)) fail(where, `${id}: the control of ${name} shows ${JSON.stringify(seen)} for the typed ${JSON.stringify(value)}`);
    }
    await q.close();
  }

  // a Rhai cell: a capability by its name, then its arguments, then their values, and the call runs
  const script = '[data-cell="metrics"] .cm-content';
  const rhai = async (q, doc, wait = 10000) => {
    await type(q, script, doc);
    await q.keyboard.press('Control+Space');
    await q.waitForFunction(() => document.querySelector('.cm-tooltip-autocomplete [role=option]'), null, { timeout: wait }).catch(() => {});
    return options(q);
  };
  const gcd = (await published(base, 'algoglyph_euclid-gcd')).tool.inputSchema;
  await p.locator(script).scrollIntoViewIfNeeded();
  if ((await rhai(p, 'euclid_g'))[0] !== 'euclid_gcd') fail(where, `after euclid_g a Rhai cell offers ${(await options(p)).slice(0, 4)}`);
  await p.waitForTimeout(150);
  await p.keyboard.press('Enter');
  await p.keyboard.press('Control+Space');
  const names = JSON.stringify(Object.keys(gcd.properties).sort());
  await p.waitForFunction((n) => JSON.stringify([...document.querySelectorAll('.cm-tooltip-autocomplete [role=option] .cm-completionLabel')].map((o) => o.textContent).sort()) === n, names, { timeout: 10000 })
    .catch(async () => fail(where, `inside ${await text(p, script)} it offers ${await options(p)}, not ${names}`));
  await axe(p, `${where} call`);
  await overflow(p, `${where} call`);
  await shot?.(p, 'cell-call');
  await p.keyboard.press('Escape');
  // a comment and a quoted name are read past; inside a comment, or in a map no call takes, no value is offered
  for (const quiet of ['pathfinding_compare(#{ heuristic: // ', 'let r = #{ heuristic: ']) {
    const given = (await rhai(p, quiet, 1500)).filter((o) => values.includes(o));
    if (given.length) fail(where, `after ${quiet} a Rhai cell offers ${given}`);
    await p.keyboard.press('Escape');
  }
  // in a comment or a text Enter is a new line: nothing is offered there unasked
  for (const words of ['// uses dijkstra', '// then heapsort', 'let s = "heapsort']) {
    await type(p, script, words.slice(0, -1));
    await p.keyboard.type(words.slice(-1));
    await p.waitForTimeout(500);
    await p.keyboard.press('Enter');
    const then = await text(p, script);
    if (then.includes('(') || !then.startsWith(words)) fail(where, `Enter after ${words} writes ${then}`);
  }
  // inside an argument's text its schema's values, in place of the whole of it
  const inText = await rhai(p, 'pathfinding_compare(#{ heuristic: "ze');
  if (!inText.length || inText.some((o) => !values.includes(o))) fail(where, `inside "ze of heuristic it offers ${inText}`);
  await p.waitForTimeout(150);
  await p.keyboard.press('Enter');
  if (!/heuristic: "zero"(?!")/.test(await text(p, script))) fail(where, `the value chosen inside a text gives ${await text(p, script)}`);
  // a field that stands after the caret is there already
  await type(p, script, 'euclid_gcd(#{ , a: 1 })');
  for (let i = 0; i < ', a: 1 })'.length; i++) await p.keyboard.press('ArrowLeft');
  await p.keyboard.press('Control+Space');
  await p.waitForFunction(() => document.querySelector('.cm-tooltip-autocomplete [role=option]'), null, { timeout: 10000 }).catch(() => {});
  if (String(await options(p)) !== 'b') fail(where, `before "a: 1" it offers ${await options(p)}, not b`);
  await p.keyboard.press('Escape');
  const own = await rhai(p, 'pathfinding_compare(#{ /* the guess */ "heuristic": ');
  if (JSON.stringify([...own].sort()) !== JSON.stringify([...values].sort())) fail(where, `a Rhai call's heuristic is offered as ${own}`);
  await p.keyboard.press('Escape');
  await type(p, script, 'euclid_gcd(#{ a: 12, b: 18 })');
  await p.keyboard.press('ControlOrMeta+Enter');
  await p.waitForFunction(() => document.querySelector('[data-cell="metrics"]')?.dataset.status === 'evaluated', null, { timeout: 60000 }).catch(() => fail(where, 'the call written from the choices does not run'));
  await p.click('[data-revert]');
  await p.close();
  if (!whole) return;
  // the control: a manifest that names no field, no colours and no run key fail every check
  const c = await page(`${where} control`);
  await plant(c);
  await plantCards(c);
  await go(c);
  const none = missed(await probe(c, task(c, 1500)));
  if (none.length) fail(where, `the control: ${none} passed on a page with no schema, no colours and no run key`);
  if ((await rhai(c, 'euclid_gcd(#{ ', 1500)).includes('a')) fail(where, 'the control: an argument is offered where no schema names it');
  await c.close();
}

/**
 * The form of a Smart Cell and its request, driven as a reader does: text in a control is the reader's
 * until it is taken in or changed, a control changes its own value and nothing else of the request, and
 * one undo takes back one step.
 */
export async function auditForm({ page, base, where, fail, axe, overflow, touch }) {
  const source = '[data-cell-source] .cm-content';
  const box = (name) => `[data-smart-form] [data-param="${name}"]`;
  const open = async (id, at) => {
    const q = await page(`${where} ${at}`);
    await q.goto(`${base}#/book/cell/algoglyph.${id}`, { waitUntil: 'load' });
    await q.locator('details:has([data-cell-source]) > summary').first().click({ timeout: 120000 });
    await globalJsonMode(q, 'pretty');
    return q;
  };
  // what a control holds, its own note, and the request
  const held = (q, name) => q.locator(box(name)).evaluate((e) => (e.matches('input') ? e.value : e.textContent));
  const noted = (q, name) => q.locator(`[data-control-note="${name}"]`).isVisible();
  const request = (q) => text(q, source);
  const put = async (q, name, value) => { await q.locator(box(name)).fill(value); await q.locator(box(name)).blur(); };
  // the view may lay the same value out anew (Compact, Pretty), which is a step of its own
  const sameJson = (a, b) => { try { return JSON.stringify(JSON.parse(a)) === JSON.stringify(JSON.parse(b)); } catch { return false; } };
  const START = '{"samples": [1, 2], "delay": 2, "gain": 0.5}';
  const q = await open('allpass-filter', 'form');

  // an undo before any edit takes back nothing, in the request and in a control that holds JSON
  const first = await request(q);
  await q.locator(source).focus();
  await q.keyboard.press('ControlOrMeta+z');
  if (!sameJson(await request(q), first)) fail(where, `an undo without an edit turns the request ${first} into ${JSON.stringify(await request(q))}`);
  const list = await held(q, 'samples');
  await q.locator(box('samples')).focus();
  await q.keyboard.press('ControlOrMeta+z');
  if (!sameJson(await held(q, 'samples'), list)) fail(where, `an undo without an edit turns the list ${list} into ${JSON.stringify(await held(q, 'samples'))}`);

  // one undo takes back the one change a control made
  await q.locator(source).fill(START);
  const before = await request(q);
  await put(q, 'gain', '0.25');
  const changed = await request(q);
  if (!/"gain": 0\.25/.test(changed)) fail(where, `the control's 0.25 is not in the request ${changed}`);
  await q.locator(source).focus();
  await q.keyboard.press('ControlOrMeta+z');
  if (await request(q) !== before) fail(where, `one undo after a control's change gives ${JSON.stringify(await request(q))}, not ${before}`);

  // a control that was entered and left changes nothing, not the layout either
  const laid = '{"samples":[1,   2],"delay":2,  "gain":0.5}';
  await q.locator(source).fill(laid);
  const entered = await request(q);
  await q.locator(box('samples')).focus();
  await q.locator(box('gain')).focus();
  if (await request(q) !== entered) fail(where, `entering and leaving a control turns ${entered} into ${await request(q)}`);
  // and a change of one value leaves the others as they are written, a number past 2^53 too
  const big = '{"samples": [9007199254740993, 2], "delay": 2, "gain": 0.5}';
  await q.locator(source).fill(big);
  const whole = await request(q);
  await put(q, 'delay', '3');
  if (await request(q) !== whole.replace('"delay": 2', '"delay": 3')) fail(where, `a change of delay turns ${whole} into ${await request(q)}`);

  // unfinished and refused text stays while another control commits, each with its note
  await q.locator(source).fill(START);
  await put(q, 'samples', '5, 6, 7');
  await put(q, 'delay', '9999');
  await put(q, 'gain', '0.125');
  if (await held(q, 'samples') !== '5, 6, 7') fail(where, `the unfinished list "5, 6, 7" became ${JSON.stringify(await held(q, 'samples'))} when another control changed`);
  if (await held(q, 'delay') !== '9999') fail(where, `the refused 9999 became ${JSON.stringify(await held(q, 'delay'))} when another control changed`);
  if (!/"delay": 2\b/.test(await request(q)) || !/"gain": 0\.125/.test(await request(q))) fail(where, `a refused value reached the request, or a good one did not: ${await request(q)}`);
  for (const name of ['samples', 'delay']) if (!await noted(q, name)) fail(where, `nothing says why ${name} is not in the request`);
  await axe(q, `${where} refused`);
  await overflow(q, `${where} refused`);
  await q.locator(source).fill(START.replace('"delay": 2', '"delay": 1'));
  if (await held(q, 'delay') !== '9999' || !await noted(q, 'delay')) fail(where, `an edit of the JSON left delay at ${await held(q, 'delay')}, ${await noted(q, 'delay') ? 'with' : 'without'} its note`);
  // the note goes with the text it is about, before the new one is committed
  await q.locator(box('delay')).focus();
  await q.keyboard.press('ControlOrMeta+a');
  await q.keyboard.type('4');
  if (await noted(q, 'delay')) fail(where, 'the note about 9999 stands beside 4');
  await q.locator(box('delay')).blur();
  await put(q, 'samples', '[5, 6, 7]');
  const now = JSON.parse(await request(q));
  if (now.delay !== 4 || String(now.samples) !== '5,6,7') fail(where, `the corrected values are not in the request ${JSON.stringify(now)}`);
  if (await noted(q, 'samples') || await noted(q, 'delay')) fail(where, 'a note stands beside a value that was taken in');

  // set while the JSON is unfinished: kept and marked, and taken in once it can be read
  await q.locator(source).fill('{"samples": [1, 2], "gain": 0.5,');
  await put(q, 'delay', '7');
  if (await held(q, 'delay') !== '7' || !await noted(q, 'delay')) fail(where, `a value set beside unfinished JSON is shown as ${JSON.stringify(await held(q, 'delay'))}, ${await noted(q, 'delay') ? 'with' : 'without'} a note`);
  await q.locator(source).fill('{"samples": [1, 2], "gain": 0.5}');
  await q.waitForFunction((s) => /"delay": 7/.test(document.querySelector(s)?.innerText ?? ''), source, { timeout: 5000 }).catch(async () => fail(where, `the 7 set beside unfinished JSON is not taken in: ${await request(q)}`));
  if (await noted(q, 'delay')) fail(where, 'the note stays after the value was taken in');
  await q.close();

  // a tick the request does not name shows what the tool does without it
  const m = await open('maze.generate', 'default');
  await m.locator(source).fill('{}');
  if (!await m.locator(box('solution')).isChecked()) fail(where, 'a tick whose default is true shows as off while the request does not name it');
  // the whole label is the target, a finger's height on a phone; the note about the value is no part of it
  const label = m.locator('[data-smart-form] label:has([data-param="solution"])');
  if (await label.count() !== 1) fail(where, 'a tick does not stand in its label');
  else {
    const size = await label.boundingBox();
    if (touch && size.height < 44) fail(where, `the label of a tick is ${size.height} px high, not 44`);
    await label[touch ? 'tap' : 'click']({ position: { x: size.width - 2, y: size.height - 2 } });
    const after = await request(m);
    if (await m.locator(box('solution')).isChecked() || !/"solution":\s*false/.test(after)) fail(where, `pressing the far corner of a tick's label gives ${after}`);
    if (await label.locator('[data-control-note]').count()) fail(where, 'the note of a tick stands inside its label');
  }
  await m.close();
}
