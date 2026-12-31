// The browser gate's json section (scripts/audit-ui.mjs --only json, rule
// project.code-surfaces-use-the-shell): the one JSON view (src/ui/json-view.ts) on the site's JSON
// surfaces, the way a reader uses it. Every pass (both themes, 390 and 1440 px):
//   - the landing demo's call and answer mount a view when their panel opens, in the remembered
//     mode; a view's own switch wins over the navbar's global switch, which moves every other view
//     and survives a reload; the answer in Compact is the server's bytes;
//   - #/mcp (its own context, the service worker answering): the arguments are an editable view
//     (Compact is one line, Pretty breaks it, JSON that does not parse is named and the mode kept),
//     an example and Call fill the request and response views, the path of a value inside
//     result.content[0].text is shown through ⟨JSON⟩, the prompt's output is a view too; then the
//     arguments by the tool's own input schema (scripts/lib/audit-schema-editor.mjs, #55);
//   - axe and no horizontal overflow wherever a view is open.
// The dark desktop pass also walks the tree by keyboard (arrows, Home, End, Enter revealing the
// node in Pretty with its path and its value selected), search, depth, fold and unfold, Copy path
// and Copy JSON, Maximize with Escape (focus returned), the tree's pages past 100 children, and the
// views of the workflow inspector, a livebook's input cell, value and Smart Cell JSON parameter,
// and the IDE's JSON file (JSON view and Source) and Run input (Escape closing only the dialog).
import { globalJsonMode, jsonAct, jsonMore } from './audit-hands.mjs';
import { join } from 'node:path';
import { auditArguments, plant } from './audit-schema-editor.mjs';

const enc = encodeURIComponent;
const KEY = 'algoglyph-json-mode';
const fixture = JSON.parse((await import('node:fs')).readFileSync('crates/algoglyph-kernels/fixtures/pathfinding/reference.json', 'utf8'));

const mode = (p, sel) => p.getAttribute(sel, 'data-json-mode');
const path = (p, sel) => p.locator(`${sel} [data-json-path]`).first().textContent();
const lines = (p, sel) => p.locator(`${sel} .cm-line`).count();

export async function auditJson({ browser, context, base, label, page, fail, axe, overflow, log, theme, width, sample, shots }) {
  const whole = theme === 'dark' && width >= 1024;
  const where = `${label} json`;
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  const p = await page(context, where);
  try {
    await landing(p, { base, where, fail, axe, overflow, whole });
    if (whole) {
      await workflow(p, { base, where: `${where} workflow`, fail });
      await livebook(p, { base, where: `${where} livebook`, fail, axe, overflow });
      await ide(p, { base, where: `${where} ide`, fail, sample });
    }
  } catch (e) {
    fail(where, `stopped: ${e.message.split('\n')[0]}`);
  }
  await p.close();
  await mcp({ browser, base, page, where: `${where} mcp`, fail, axe, overflow, theme, width, whole, shots });
  log(`json ${label}: landing, #/mcp${whole ? ', tree keys, workflow, livebook and IDE' : ''}`);
}

async function landing(p, { base, where, fail, axe, overflow, whole }) {
  await p.goto(base, { waitUntil: 'load' });
  await p.evaluate((k) => localStorage.removeItem(k), KEY);
  await p.reload({ waitUntil: 'load' });
  if ((await p.inputValue('#json-mode')) !== 'pretty') fail(where, `the global switch starts at ${await p.inputValue('#json-mode')}, not pretty`);
  const call = '[data-landing-call-json]', res = '[data-landing-result-text]';
  await p.locator('[data-landing-call] summary').scrollIntoViewIfNeeded();
  await p.click('[data-landing-call] summary');
  await p.click('[data-landing-result] summary');
  await p.locator(call).waitFor({ state: 'visible', timeout: 30000 });
  await p.locator(res).waitFor({ state: 'visible', timeout: 30000 });
  if (JSON.stringify(JSON.parse(await p.getAttribute(call, 'data-json'))) !== JSON.stringify(fixture)) fail(where, 'the demo\'s call is not the fixture');
  if ((await mode(p, call)) !== 'pretty' || (await mode(p, res)) !== 'pretty') fail(where, 'the demo\'s views do not open in the default mode, Pretty');
  if ((await lines(p, call)) < 3) fail(where, 'Pretty shows the call on fewer than three lines');
  // a view's own switch wins; the global switch moves every other view
  await p.click(`${res} [data-json-mode-btn="compact"]`);
  if ((await lines(p, res)) !== 1) fail(where, 'Compact shows the answer on more than one line');
  await globalJsonMode(p, 'tree');
  if ((await mode(p, call)) !== 'tree') fail(where, `the global switch left the call in ${await mode(p, call)}`);
  if ((await mode(p, res)) !== 'compact') fail(where, 'the global switch overrode a view\'s own choice');
  if ((await p.getAttribute(`${call} [data-json-mode-btn="tree"]`, 'aria-pressed')) !== 'true') fail(where, 'the call\'s Tree button is not pressed');
  await axe(p, `${where} landing tree`);
  await overflow(p, `${where} landing tree`);
  // remembered across a reload
  await p.reload({ waitUntil: 'load' });
  if ((await p.inputValue('#json-mode')) !== 'tree') fail(where, 'the global switch was not remembered across a reload');
  await p.locator('[data-landing-call] summary').scrollIntoViewIfNeeded();
  await p.click('[data-landing-call] summary');
  await p.locator(call).waitFor({ state: 'visible', timeout: 30000 });
  if ((await mode(p, call)) !== 'tree') fail(where, `after a reload the call opens in ${await mode(p, call)}, not tree`);
  if (!(await p.locator(`${call} [role=tree] [role=treeitem]`).count())) fail(where, 'the tree has no item');
  if (whole) await keys(p, call, { where: `${where} keys`, fail });
  await globalJsonMode(p, 'pretty');
}

/** The tree by keyboard, search, depth, reveal, fold, copy and Maximize, on the demo's call. */
async function keys(p, call, { where, fail }) {
  const rows = () => p.locator(`${call} [role=treeitem]`).count();
  const sel = () => p.getAttribute(`${call} [role=treeitem][aria-selected=true]`, 'data-k');
  await p.locator(`${call} [role=treeitem]`).first().focus();
  const steps = [
    ['ArrowDown', '$.contract_version'], ['ArrowDown', '$.grid'], ['ArrowLeft', '$.grid'], ['ArrowRight', '$.grid'], ['ArrowRight', '$.grid.width'],
    ['ArrowLeft', '$.grid'], ['End', '$.detail'], ['ArrowUp', '$.heuristic'], ['Home', '$'],
  ];
  for (const [k, want] of steps) {
    await p.keyboard.press(k);
    const got = await path(p, call);
    if (got !== want) fail(where, `${k} shows the path ${got}, not ${want}`);
  }
  // ArrowLeft closed $.grid on the way: one fewer open node, then ArrowRight opened it again
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown');
  const open = await rows();
  await p.keyboard.press('ArrowLeft');
  if ((await p.getAttribute(`${call} [data-k='["grid"]']`, 'aria-expanded')) !== 'false' || (await rows()) >= open) fail(where, 'ArrowLeft did not close $.grid');
  await p.keyboard.press('ArrowRight');
  if ((await p.getAttribute(`${call} [data-k='["grid"]']`, 'aria-expanded')) !== 'true') fail(where, 'ArrowRight did not open $.grid');
  if ((await sel()) !== '["grid"]') fail(where, `the selection moved to ${await sel()} while opening`);
  // the page's keys never see the tree's: T would toggle the theme, not here (the key is used)
  // Enter: Pretty, the path, the value selected
  await p.keyboard.press('Enter');
  if ((await mode(p, call)) !== 'pretty') fail(where, `Enter left the view in ${await mode(p, call)}`);
  if ((await path(p, call)) !== '$.grid') fail(where, `after Enter the path is ${await path(p, call)}`);
  const picked = await p.evaluate(() => getSelection()?.toString() ?? '');
  try { if (JSON.stringify(JSON.parse(picked)) !== JSON.stringify(fixture.grid)) fail(where, 'Enter selected another value than $.grid'); } catch { fail(where, `Enter selected ${picked.slice(0, 60)}, not $.grid's JSON`); }
  // the cursor's path in Pretty follows the caret
  await p.locator(`${call} .cm-content`).click();
  await p.keyboard.press('ControlOrMeta+Home');
  for (let i = 0; i < 2; i++) await p.keyboard.press('ArrowDown');
  await p.keyboard.press('End');
  if (!(await path(p, call)).startsWith('$.')) fail(where, `the caret's path is ${await path(p, call)}`);
  // fold and unfold
  await p.click(`${call} [data-json-act="fold"]`);
  if (!(await p.locator(`${call} .cm-foldPlaceholder`).count())) fail(where, 'Fold all folded nothing');
  await p.click(`${call} [data-json-act="unfold"]`);
  if (await p.locator(`${call} .cm-foldPlaceholder`).count()) fail(where, 'Unfold all left a fold');
  // copy the path and the JSON of the selected node
  await p.click(`${call} [data-json-mode-btn="tree"]`);
  await p.click(`${call} [data-k='["grid"]'] > .jv-row`);
  await p.click(`${call} [data-json-act="copypath"]`);
  const copiedPath = await p.evaluate(() => navigator.clipboard.readText());
  if (copiedPath !== '$.grid') fail(where, `Copy path copied ${copiedPath}`);
  await p.click(`${call} [data-json-act="copyjson"]`);
  const copied = await p.evaluate(() => navigator.clipboard.readText());
  try { if (JSON.stringify(JSON.parse(copied)) !== JSON.stringify(fixture.grid)) fail(where, 'Copy JSON copied another value'); } catch { fail(where, 'Copy JSON copied no JSON'); }
  // search: the match is shown, its ancestors opened, its count named
  await p.fill(`${call} [data-json-search]`, 'manhattan');
  if (!(await p.locator(`${call} .jv-hit`).count())) fail(where, 'search marked no match');
  if (!/^1 matches/.test(await p.textContent(`${call} [data-json-note]`))) fail(where, `search says ${await p.textContent(`${call} [data-json-note]`)}`);
  await p.fill(`${call} [data-json-search]`, '');
  // depth: every level opens the walls, one level closes the grid; a caret click toggles
  await p.click(`${call} [data-depth="0"]`);
  if (!(await p.locator(`${call} [data-k='["grid","walls",0]']`).count())) fail(where, 'depth "all" did not open the walls');
  await p.click(`${call} [data-depth="1"]`);
  if ((await p.getAttribute(`${call} [data-k='["grid"]']`, 'aria-expanded')) !== 'false') fail(where, 'depth 1 left $.grid open');
  await p.click(`${call} [data-k='["grid"]'] .jv-caret`);
  if ((await p.getAttribute(`${call} [data-k='["grid"]']`, 'aria-expanded')) !== 'true') fail(where, 'the caret did not open $.grid');
  await p.dblclick(`${call} [data-k='["grid"]'] > .jv-row`);
  // an array element: Enter shows it in Pretty by its index, its value selected
  await p.click(`${call} [data-json-mode-btn="tree"]`);
  await p.click(`${call} [data-depth="0"]`);
  await p.click(`${call} [data-k='["grid","walls",0]'] > .jv-row`);
  await p.keyboard.press('Enter');
  if ((await path(p, call)) !== '$.grid.walls[0]') fail(where, `Enter on an array element shows ${await path(p, call)}`);
  const wall = await p.evaluate(() => getSelection()?.toString() ?? '');
  try { if (JSON.stringify(JSON.parse(wall)) !== JSON.stringify(fixture.grid.walls[0])) fail(where, 'Enter selected another value than $.grid.walls[0]'); } catch { fail(where, `Enter selected ${wall.slice(0, 60)}, not $.grid.walls[0]'s JSON`); }
  // Maximize: the whole viewport, Escape closes it, the focus returns
  await p.click(`${call} [data-json-act="max"]`);
  const box = await p.locator('[data-json-dialog][open] [role=tree]').boundingBox();
  const vp = p.viewportSize();
  if (!box || box.height < vp.height * 0.6 || box.width < vp.width * 0.8) fail(where, `the maximized view is ${box?.width}x${box?.height}, not the viewport`);
  if (!(await p.locator('[data-json-dialog][open] [role=treeitem][aria-selected=true]').count())) fail(where, 'the maximized tree selects nothing');
  await p.keyboard.press('Escape');
  if (await p.locator('[data-json-dialog][open]').count()) fail(where, 'Escape did not close the maximized view');
  if ((await p.evaluate(() => document.activeElement?.getAttribute('data-json-act'))) !== 'max') fail(where, 'the focus did not return to Maximize');
  // a second Maximize reuses the dialog; Close closes it
  await p.click(`${call} [data-json-act="max"]`);
  await p.click('[data-json-dialog] [data-json-close]');
  if (await p.locator('[data-json-dialog][open]').count()) fail(where, 'Close did not close the maximized view');
}

async function workflow(p, { base, where, fail }) {
  await p.goto(`${base}#/workflow`, { waitUntil: 'load' });
  await p.click('[data-wf-example="compare"]');
  await p.waitForFunction(() => document.querySelector('[data-workflow]')?.dataset.wfPhase === 'planned', null, { timeout: 30000 });
  const step = await p.evaluate(() => [...document.querySelectorAll('[data-wf-node]')].map((n) => n.dataset.wfNode).find((id) => id !== 'input'));
  await p.click(`[data-wf-node="${step}"]`);
  const params = '[data-wf-inspect="params"]';
  await p.locator(params).waitFor({ state: 'visible' });
  if ((await p.textContent('[data-wf-inspect="outputs"]')) !== 'Not run yet.') fail(where, 'a step not run claims an output');
  await p.click('[data-wf-node="input"]');
  const input = '[data-wf-inspect="input"]';
  await p.locator(input).waitFor({ state: 'visible' });
  if (!(await p.getAttribute(input, 'data-json'))) fail(where, 'the inspector\'s input carries no value');
  // the step's views left the page; the global switch moves the input's and frees theirs
  await globalJsonMode(p, 'compact');
  if ((await mode(p, input)) !== 'compact' || (await lines(p, input)) !== 1) fail(where, 'the global switch did not make the inspector\'s input Compact');
  await globalJsonMode(p, 'pretty');
}

async function livebook(p, { base, where, fail, axe, overflow }) {
  const until = (fn, arg, timeout = 60000) => p.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
  await p.goto(`${base}#/book/new`, { waitUntil: 'load' });
  await until(() => document.querySelector('[data-source-toggle]'));
  await p.click('[data-source-toggle]');
  const data = [{ name: 'first', payload: '{"x": [1, 2], "note": "json in a string"}' }, ...Array.from({ length: 150 }, (_, i) => i)];
  await p.fill('[data-source] textarea', [
    '<!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"new","kind":"livebook"} -->', '', '# JSON views', '', '## Data', '',
    '<!-- algoglyph:{"cell":"data","kind":"input"} -->', '', '```json', JSON.stringify(data), '```', '',
  ].join('\n'));
  await p.click('[data-source] button:has-text("Apply")');
  const cell = '[data-cell-source="data"]';
  await p.locator(cell).waitFor({ state: 'visible' });
  await p.click(`${cell} [data-json-mode-btn="compact"]`);
  if ((await lines(p, cell)) !== 1) fail(where, 'the input cell in Compact is not one line');
  await p.click(`${cell} [data-json-mode-btn="pretty"]`);
  if ((await lines(p, cell)) < 3) fail(where, 'the input cell in Pretty is not broken into lines');
  await p.click('[data-evaluate-all]');
  const value = '[data-view="value"]';
  if (!(await until((s) => document.querySelector(s), value))) { fail(where, 'the input cell showed no value view'); return; }
  await p.click(`${value} [data-json-mode-btn="tree"]`);
  const rows = () => p.locator(`${value} [role=treeitem]`).count();
  const before = await rows();
  const more = p.locator(`${value} [data-json-more]`);
  if (!(await more.count())) fail(where, 'a node of 151 children offers no next page');
  else {
    await more.click();
    if ((await rows()) <= before) fail(where, 'the next page added no row');
    if (await p.locator(`${value} [data-json-more]`).count()) fail(where, 'the second page still offers more');
  }
  // the JSON inside a string is a subtree; its path goes through ⟨JSON⟩
  await p.click(`${value} [data-depth="0"]`);
  const inner = `${value} [data-k='[0,"payload","⟨JSON⟩","x"]'] > .jv-row`;
  if (!(await p.locator(inner).count())) fail(where, 'the JSON inside a string did not open as a subtree');
  else {
    await p.click(inner);
    if ((await path(p, value)) !== '$[0].payload⟨JSON⟩.x') fail(where, `the path through the string is ${await path(p, value)}`);
  }
  await axe(p, `${where} value`);
  await overflow(p, `${where} value`);
  // a Smart Cell with a JSON parameter: an editable view, written when the focus leaves it
  await p.goto(`${base}#/book`, { waitUntil: 'load' });
  await until(() => document.querySelectorAll('[data-capability]').length >= 6);
  await p.click('[data-open-cell="algoglyph.bayes-update"]');
  const param = '[data-param-json]';
  if (!(await until((s) => document.querySelector(s), param, 30000))) { fail(where, 'the Bayes Smart Cell has no JSON parameter view'); return; }
  const was = await p.locator(`${param} .cm-content`).textContent();
  await p.locator(`${param} .cm-content`).fill('{ not json');
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  if (!(await until(() => [...document.querySelectorAll('[data-smart-form] [role=alert]')].some((e) => !e.classList.contains('hidden') && /valid JSON/.test(e.textContent ?? '')), null, 10000))) fail(where, 'JSON that does not parse in a parameter was not named');
  await p.locator(`${param} .cm-content`).fill(was);
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  if (!(await until(() => [...document.querySelectorAll('[data-smart-form] [role=alert]')].every((e) => e.classList.contains('hidden')), null, 10000))) fail(where, 'a valid parameter did not clear the error');
}

async function ide(p, { base, where, fail, sample }) {
  let id = null, rec = null;
  for (const s of sample) {
    const r = await (await fetch(`${base}sources/plates/${s}.json`)).json();
    if (r.plate.rhai) { id = s; rec = r; break; }
  }
  if (!id) { fail(where, 'no plate of the sample has a Rhai package'); return; }
  const rt = `runtime/${id}.plate.json`;
  await p.goto(`${base}#/ide/${enc(id)}?file=${enc(rt)}`, { waitUntil: 'load' });
  const pane = '[data-ide-json] [data-json-view]';
  await p.locator(pane).waitFor({ state: 'visible', timeout: 30000 });
  if (!(await p.getAttribute(pane, 'data-json'))) fail(where, `${rt} is not shown as a JSON value`);
  await p.click('[data-ide-view="source"]');
  if (!(await p.locator('[data-ide-editor]').isVisible()) || (await p.locator('[data-ide-json]').isVisible())) fail(where, 'Source did not show the editor over the bytes');
  await p.click('[data-ide-view="preview"]');
  await p.locator(pane).waitFor({ state: 'visible' });
  // the Run input: an editable view an example fills
  await p.goto(`${base}#/ide/${enc(id)}?file=${enc(rec.plate.rhai)}`, { waitUntil: 'load' });
  const input = '[data-ide-input] [data-json-view]';
  await p.locator(input).waitFor({ state: 'visible', timeout: 60000 });
  await p.locator('[data-ide-example]').first().waitFor({ state: 'visible', timeout: 60000 });
  await p.click('[data-ide-example] >> nth=0');
  if (!(await p.getAttribute(input, 'data-json'))) fail(where, 'the example did not fill the Run input');
  await p.click(`${input} [data-json-mode-btn="compact"]`);
  if ((await lines(p, input)) !== 1) fail(where, 'the Run input in Compact is not one line');
  // Escape closes the maximized input, not the IDE
  await p.click(`${input} [data-json-act="max"]`);
  await p.keyboard.press('Escape');
  if (await p.locator('[data-json-dialog][open]').count()) fail(where, 'Escape did not close the maximized input');
  if (!(await p.locator('[data-ide]').count())) fail(where, 'Escape on the maximized input left the IDE');
  // the next Escape is the IDE's: back to the plate, every view freed
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.querySelector('[data-ide]'), null, { timeout: 10000 }).catch(() => fail(where, 'the second Escape did not leave the IDE'));
}

async function mcp({ browser, base, page, where, fail, axe, overflow, theme, width, whole, shots }) {
  const c = await browser.newContext({ viewport: { width, height: width < 1024 ? 844 : 900 }, colorScheme: theme, serviceWorkers: 'allow', hasTouch: width < 1024 });
  await c.addInitScript((t) => localStorage.setItem('color-theme', t), theme);
  const tool = 'algoglyph_euclid-gcd';
  try {
    const p = await page(c, where);
    await p.goto(base, { waitUntil: 'load' });
    await p.waitForFunction(() => navigator.serviceWorker?.ready.then(() => true), null, { timeout: 60000 });
    await globalJsonMode(p, 'tree');
    await p.goto(`${base}#/mcp?tool=${enc(tool)}`, { waitUntil: 'load' });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction((t) => document.querySelector('[data-mcp-tool]')?.value === t && document.querySelector('[data-mcp-status]')?.dataset.mcpStatus === 'ready', tool, { timeout: 60000 });
    const args = '[data-mcp-args-view] [data-json-view]', req = '[data-mcp-request]', res = '[data-mcp-response]';
    await p.locator('[data-mcp-args-view]').scrollIntoViewIfNeeded(); // the editor comes with the reader
    if ((await mode(p, args)) !== 'tree') fail(where, 'the arguments do not follow the global switch');
    // an example, then Call: the request carries it, the response is a view in the global mode
    const ex = p.locator('[data-mcp-example]').first();
    await ex.click();
    const sent = await p.getAttribute(args, 'data-json');
    const before = await p.getAttribute(req, 'data-json');
    await p.click('[data-mcp-call]');
    await p.waitForFunction(({ s, b }) => document.querySelector(s)?.getAttribute('data-json') !== b, { s: req, b: before }, { timeout: 60000 });
    const request = JSON.parse(await p.getAttribute(req, 'data-json'));
    if (JSON.stringify(request.params?.arguments) !== sent) fail(where, 'the request does not carry the example\'s arguments');
    const response = JSON.parse(await p.getAttribute(res, 'data-json'));
    const text = response.result?.content?.[0]?.text;
    let inner = null;
    try { inner = JSON.parse(text); } catch { /* not JSON: the check below says so */ }
    if (!inner || typeof inner !== 'object') fail(where, 'the response carries no JSON inside result.content[0].text');
    else {
      // the response tab, as a tree: the value inside the string has its path through ⟨JSON⟩
      await p.click('[data-shell="mcp"] [data-shell-tab="response"]');
      if ((await mode(p, res)) !== 'tree') fail(where, `the response is ${await mode(p, res)}, not the global tree`);
      const k = Object.keys(inner)[0];
      await jsonMore(p, res);
      await p.fill(`${res} [data-json-search]`, k);
      const row = `${res} [data-k='${JSON.stringify(['result', 'content', 0, 'text', '⟨JSON⟩', k])}'] > .jv-row`;
      await p.click(row);
      const want = `$.result.content[0].text⟨JSON⟩${/^[A-Za-z_$][\w$]*$/.test(k) ? `.${k}` : `[${JSON.stringify(k)}]`}`;
      if ((await path(p, res)) !== want) fail(where, `the path inside the string is ${await path(p, res)}, not ${want}`);
      if (!(await p.locator(`${res} [data-json-embedded]`).count())) fail(where, 'the string holding JSON is not marked as JSON in a string');
    }
    await axe(p, `${where} tree`);
    await overflow(p, `${where} tree`);
    // the arguments as an input: Pretty and Compact reformat it; JSON that does not parse is named, the mode kept
    await p.click(`${args} [data-json-mode-btn="pretty"]`);
    if ((await lines(p, args)) < 2 && sent.length > 60) fail(where, 'Pretty did not break the arguments');
    await p.click(`${args} [data-json-mode-btn="compact"]`);
    if ((await lines(p, args)) !== 1) fail(where, 'Compact did not make the arguments one line');
    await p.locator('[data-mcp-args]').fill('{ not json');
    await p.click(`${args} [data-json-mode-btn="pretty"]`);
    if ((await mode(p, args)) !== 'compact') fail(where, `a refused reformat changed the mode to ${await mode(p, args)}`);
    if (!/not JSON/.test(await p.textContent(`${args} [data-json-note]`))) fail(where, 'the arguments\' note does not name the parse error');
    await p.click('[data-mcp-call]');
    await p.locator('[data-mcp-error]').getByText('The arguments are not JSON').waitFor();
    // Ctrl/Cmd-Enter in the arguments calls the tool
    await p.locator('[data-mcp-args]').fill(sent);
    const again = await p.getAttribute(req, 'data-json');
    await p.locator('[data-mcp-args]').press('ControlOrMeta+Enter');
    await p.waitForFunction(({ s, b }) => document.querySelector(s)?.getAttribute('data-json') !== b, { s: req, b: again }, { timeout: 60000 })
      .catch(() => fail(where, 'Ctrl/Cmd-Enter in the arguments did not call the tool'));
    // the prompt's output is a view as well
    await p.fill('[data-shell="mcp"] [data-shell-input]', 'example');
    await p.press('[data-shell="mcp"] [data-shell-input]', 'Enter');
    await p.locator('[data-shell="mcp"] [data-shell-output] [data-json-view]').last().waitFor({ state: 'visible', timeout: 60000 });
    if ((await mode(p, '[data-shell="mcp"] [data-shell-output] [data-json-view] >> nth=-1')) !== 'tree') fail(where, 'the prompt\'s output is not in the global mode');
    await overflow(p, `${where} output`);
    // in a maximized shell, Escape closes a maximized JSON view first, then restores the shell
    const shell = '[data-shell="mcp"]';
    await p.click(`${shell} [data-shell-tab="response"]`);
    await p.click(`${shell} [data-shell-max]`);
    await jsonAct(p, res, 'max');
    await p.keyboard.press('Escape');
    if (await p.locator('[data-json-dialog][open]').count()) fail(where, 'Escape did not close the maximized response');
    if (!(await p.locator(`${shell}[data-max]`).count())) fail(where, 'Escape on the maximized response also restored the shell');
    await p.keyboard.press('Escape');
    if (await p.locator(`${shell}[data-max]`).count()) fail(where, 'the second Escape did not restore the shell');
    // the arguments completed and checked by the chosen tool's own input schema (#55)
    await auditArguments({
      p, base, where: `${where} arguments`, fail, axe, overflow, touch: width < 1024, whole,
      plantedPage: async (planted = true) => { const q = await page(c, `${where} control`); if (planted) await plant(q); return q; },
      shot: shots ? (q, name) => q.screenshot({ path: join(shots, `${name}-${theme}-${width}.png`) }) : null,
    });
    await p.goto(`${base}#/`, { waitUntil: 'load' });
  } catch (e) {
    fail(where, `stopped: ${e.message.split('\n')[0]}`);
  } finally {
    await c.close();
  }
}
