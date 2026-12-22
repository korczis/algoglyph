// The browser gate's checks of the schema-driven editor (src/ui/schema-editor.ts, issue #55),
// called by the json section on #/mcp (scripts/lib/audit-json.mjs) and by the workflow section on
// #/workflow (scripts/lib/audit-workflow.mjs). What an editor must offer and refuse is read from the
// tool's published file (mcp/tools/<name>.json), never typed here. `probe` drives one editor by
// keyboard, or by touch on a phone, and returns what it found wrong; `control` runs the same probe
// on a page whose schema, colours and keys were taken away, where every one of its checks must fail.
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
    await q.goto(`${base}#/mcp?tool=${INTERPRET}`, { waitUntil: 'load' });
    await q.waitForFunction((t) => document.querySelector('[data-mcp-tool]')?.value === t && document.querySelector('[data-mcp-example]'), INTERPRET, { timeout: 60000 });
  };
  await go(p);
  await p.selectOption('#json-mode', 'pretty');
  await p.locator(root).scrollIntoViewIfNeeded();
  const found = await probe(p, {
    ...task(p),
    open: async () => { await axe(p, `${where} choices`); await overflow(p, `${where} choices`); await shot?.(p, 'mcp-choices'); },
  });
  for (const [k, v] of found) fail(where, `${k}: ${v}`);

  // the tool's own answer agrees: it refuses what is marked, and the call is never stopped here
  await type(p, content, `{"text": 1, "mode": "best", "more": true}`);
  await p.waitForFunction((r) => document.querySelectorAll(`${r} [data-schema-problem]`).length === 3, root, { timeout: 10000 }).catch(() => fail(where, 'three refused fields are not three problems'));
  await axe(p, `${where} problems`);
  await overflow(p, `${where} problems`);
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
  if (JSON.stringify(rds) !== JSON.stringify(['$.rds needs "ps"'])) fail(where, `a station without its name is refused as ${rds}`);

  if (!whole) return;
  // the control: with no schema the editor is plain and says so, still calls by its button, and
  // every check above fails there
  const c = await plantedPage();
  await go(c);
  const plain = `${root} [data-schema-status]`;
  if ((await c.getAttribute(plain, 'data-schema-status')) !== 'plain' || !/No usable input schema/.test(await c.textContent(plain))) fail(where, `without a schema the editor says: ${await c.textContent(plain)}`);
  if (await c.locator(`${root} [data-schema-suggest]`).isVisible()) fail(where, 'without a schema the editor still offers Suggest');
  await axe(c, `${where} plain`);
  const none = missed(await probe(c, task(c, 1500)));
  if (none.length) fail(where, `the control: ${none} passed on a page with no schema, no colours and no run key`);
  await c.click('[data-mcp-call]');
  await c.waitForFunction((s) => /"mode"/.test(document.querySelector(s)?.getAttribute('data-json') ?? ''), req, { timeout: 60000 }).catch(() => fail(where, 'without a schema the button calls nothing'));
  await c.close();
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
  const editorCode = () => loaded.some((f) => /\/schema-editor-[^/]*\.js$/.test(f));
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
    open: async () => { await axe(p, `${where} choices`); await overflow(p, `${where} choices`); await shot?.(p, 'workflow-choices'); },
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

  // refused: no plan, Run waits, and it is said
  await type(p, content, '{"intent": {"goal": "shortest_path", "start": 1, "way": 2}, "input": {"kind": "file"}}');
  await phase(p, 'error');
  f = await form();
  if (f.run) fail(where, 'Run is enabled on a refused request');
  if (!/the note under it says why/.test(await p.textContent('[data-wf-status]'))) fail(where, `a refused request says ${await p.textContent('[data-wf-status]')}`);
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
  await c.close();
}
