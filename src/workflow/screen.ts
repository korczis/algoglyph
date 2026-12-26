// The workflow screen (#/workflow): intent → derived plan → run → result, in Flowbite cards.
// Every visible thing comes from somewhere it can be checked against: the examples, inputs,
// labels, units and renderers from the catalogue (algoglyph.workflow.search); the normalised
// intent from the interpreter; the nodes, bindings and reasons from the validated plan; node
// states and values from the run; the export from the same plan, input and run. The kernel runs
// in a Web Worker (src/workflow/client.ts); a reader's CSV never leaves this tab. Text a reader
// supplies is only ever set as textContent or a value, never parsed as markup. Nothing here
// names an algorithm: a node is drawn from the plan, a result by its type's renderer.
import type { Envelope } from '../core/capability';
import { toolOf, type Catalogue, type InputSource, type Interpretation, type Mode, type Plan, type Requests, type RunResult, type SearchResult } from './api';
import { createClient, type Client } from './client';
import { copyText, installCard, siteBase } from '../mcp/card';
import { toolFile } from '../mcp-routes/routes';
import { JsonView } from '../ui/json-view';
import { parseJson } from '../ui/json-model';
import { SchemaField } from '../ui/schema-field';
import { codeBlock, setCode } from '../ui/shell';
import {
  activeExample, bindingKey, exportDoc, formInput, graphModel, inspect, linkQuery, readQuery, REQUEST_INPUT, requestOf, resultView,
  Tickets, typeLabel, type ResultView, type RunMeta,
} from './model';

type Attrs = Record<string, string | number | boolean | undefined | ((e: Event) => void)>;

/** Create an element; strings become text nodes, never markup. */
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') el.addEventListener(k.replace(/^on/, ''), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

const SVG = 'http://www.w3.org/2000/svg';
const BTN = 'inline-flex items-center px-3 py-2 text-sm font-medium text-gray-900 bg-white border border-gray-200 rounded-lg hover:bg-gray-100 hover:text-primary-700 focus:z-10 focus:ring-4 focus:ring-gray-100 disabled:opacity-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:text-white dark:hover:bg-gray-700 dark:focus:ring-gray-700';
const BTN_PRIMARY = 'inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-center text-white rounded-lg bg-primary-700 hover:bg-primary-800 focus:ring-4 focus:ring-primary-300 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-primary-700 dark:hover:bg-primary-800 dark:focus:ring-primary-800';
const INPUT = 'bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:focus:ring-primary-500 dark:focus:border-primary-500';
const LABEL = 'block mb-2 text-sm font-medium text-gray-900 dark:text-white';
const CARD = 'p-4 bg-white border border-gray-200 rounded-lg shadow-sm sm:p-6 dark:bg-gray-800 dark:border-gray-700';
const H2 = 'mb-3 text-lg font-semibold text-gray-900 dark:text-white';
const MUTED = 'text-sm text-gray-600 dark:text-gray-400';
const BADGE = 'inline-flex items-center text-xs font-medium px-2.5 py-0.5 rounded-sm';
const STATE: Record<string, string> = {
  planned: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
  running: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
  done: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  refused: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
  'not run': 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
};
const FACT = 'bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300';
/** The most bytes of a reader's CSV read, checked before reading (the kernel caps a request at 1 MiB). */
export const CSV_BYTES = 512 * 1024;
/** Where the how-to for Claude Code over MCP lives. */
export const MCP_DOC = 'https://github.com/korczis/algoglyph/blob/main/docs/ARCHITECTURE.md#install-channel';

export interface ScreenOptions {
  query: string;
  writeLink(query: string): void;
}

export interface Screen { unmount(): void }

/** A value in the inspector: the JSON view, whole however large (the tree renders it lazily). */
const jsonOf = (v: unknown, key: string, label: string) => new JsonView({ value: v, title: label, maxHeight: '18rem', attrs: { 'data-wf-inspect': key, 'aria-label': label } }).root;

export function mountScreen(host: HTMLElement, opt: ScreenOptions): Screen {
  const client: Client = createClient();
  const tickets = new Tickets();
  let cat: Catalogue | null = null;
  let search: SearchResult | null = null;
  let interp: Interpretation | null = null;
  let plan: Plan | null = null;
  let source: InputSource | null = null;
  let run: RunResult | null = null;
  let meta: RunMeta | null = null;
  let examples: { id: string; intent: Interpretation['intent'] }[] = [];
  let mode: Mode = 'auto';
  let endpoints: 'text' | 'fields' = 'text';
  // the planner's request as the reader edited it: null while the form writes it, 'unread' while
  // what is typed is not a JSON object
  let own: Requests['plan'] | 'unread' | null = null;
  let request: SchemaField | null = null;
  // the input the form has no field for, kept while the form is edited beside it
  let written: InputSource | null = null;
  let selected = '';
  let timer = 0;
  let disposed = false;
  let resize: ResizeObserver | null = null;

  // ---- the input column ------------------------------------------------------------------
  const status = h('p', { role: 'status', 'aria-live': 'polite', class: `${MUTED} min-h-5`, 'data-wf-status': true });
  const errorBox = h('div', { class: 'hidden p-4 mb-4 text-sm text-red-800 rounded-lg bg-red-50 dark:bg-gray-800 dark:text-red-400', role: 'alert', 'data-wf-error': true });
  const text = h('textarea', { id: 'wf-intent', rows: 3, class: INPUT, 'aria-describedby': 'wf-intent-help', oninput: () => { endpoints = 'text'; schedule(); } });
  const chips = h('div', { class: 'flex flex-wrap gap-2 mt-3', role: 'group', 'aria-label': 'Examples' });
  const modes = h('div', { class: 'inline-flex rounded-md shadow-xs', role: 'group', 'aria-label': 'Mode' });
  const understood = h('div', { class: 'mt-4 p-4 rounded-lg bg-gray-50 dark:bg-gray-900', 'data-wf-understood': true, 'aria-labelledby': 'wf-understood-title' });
  const inputSel = h('select', { id: 'wf-input', class: INPUT, onchange: () => { showCsv(); schedule(0); } });
  const csv = h('textarea', { id: 'wf-csv', rows: 6, class: `${INPUT} font-mono`, spellcheck: 'false', placeholder: 'from,to,cost\nA,B,4\n', oninput: () => schedule() });
  const file = h('input', { id: 'wf-file', type: 'file', accept: '.csv,text/csv,text/plain', class: 'block w-full text-sm text-gray-900 border border-gray-300 rounded-lg cursor-pointer bg-gray-50 dark:text-gray-300 focus:outline-none dark:bg-gray-700 dark:border-gray-600', onchange: () => void readUpload() });
  const csvBox = h('div', { class: 'hidden mt-3 space-y-3', 'data-wf-csv': true },
    h('label', { for: 'wf-csv', class: LABEL }, 'Your CSV (from,to,cost)'), csv,
    h('label', { for: 'wf-file', class: LABEL }, 'Or upload a file'), file,
    h('p', { class: MUTED }, 'Your CSV stays in this tab: it is read here and never sent anywhere. A copied link never carries it.'));
  // every code surface is the terminal shell's block (src/ui/shell.ts, ADR 0024)
  const sample = codeBlock('', 'text', { label: 'sample.csv', attrs: { 'data-wf-sample': '', 'aria-label': 'The sample data' } });
  const sampleBox = h('details', { class: 'mt-3' }, h('summary', { class: 'text-sm font-medium cursor-pointer text-primary-700 dark:text-primary-400' }, 'Show the sample data'), sample);
  const start = h('input', { id: 'wf-start', class: INPUT, autocomplete: 'off', oninput: () => { endpoints = 'fields'; schedule(); } });
  const target = h('input', { id: 'wf-target', class: INPUT, autocomplete: 'off', oninput: () => { endpoints = 'fields'; schedule(); } });
  const facts = h('div', { class: 'flex flex-wrap gap-1.5 mt-3', role: 'group', 'data-wf-facts': true, 'aria-label': 'Facts read from the data' });
  const requestHost = h('div', { class: 'mt-2 min-w-0', 'data-wf-request-host': true });
  const requestBox = h('details', { class: 'mt-4 min-w-0', 'data-wf-request': true, ontoggle: () => void openRequest() },
    h('summary', { class: 'py-2 text-sm font-medium cursor-pointer text-primary-700 dark:text-primary-400' }, 'Edit the request as JSON'),
    h('p', { class: `${MUTED} mt-1` }, 'What the form above asks the planner, as the MCP tool ', h('code', { class: 'font-mono text-xs break-all' }, toolOf('plan')),
      ' takes it. An edit here is planned as it stands, and fills the form where the form can say it; Ctrl/Cmd-Enter runs it. The page\'s link carries the form\'s fields, never this JSON.'),
    requestHost);
  const runBtn = h('button', { id: 'wf-run', type: 'button', class: `${BTN_PRIMARY} w-full mt-4`, disabled: true, onclick: () => void runPlan().catch(crashed) }, 'Run workflow');

  const left = h('section', { class: CARD, 'aria-labelledby': 'wf-intent-title' },
    h('h2', { id: 'wf-intent-title', class: H2 }, 'Intent'),
    h('label', { for: 'wf-intent', class: LABEL }, 'What should be computed?'),
    text,
    h('p', { id: 'wf-intent-help', class: `${MUTED} mt-2` }, 'Czech or English: "Najdi nejlevnější cestu z A do B", "Compare Dijkstra and A* from A to B". Read by fixed rules, no model.'),
    chips,
    h('div', { class: 'mt-4' }, h('span', { class: LABEL, id: 'wf-mode-label' }, 'Mode'), modes),
    understood,
    h('div', { class: 'mt-6' },
      h('label', { for: 'wf-input', class: LABEL }, 'Input'), inputSel,
      h('p', { class: `${MUTED} mt-2`, 'data-wf-directed': true }, 'Every CSV row is one directed edge: from → to, with its cost. A → B does not give B → A.'),
      sampleBox, csvBox, facts),
    h('div', { class: 'grid grid-cols-2 gap-4 mt-4' },
      h('div', {}, h('label', { for: 'wf-start', class: LABEL }, 'Start'), start),
      h('div', {}, h('label', { for: 'wf-target', class: LABEL }, 'Target'), target)),
    requestBox,
    runBtn,
    h('div', { class: 'mt-3' }, status));

  // ---- the plan and result column ----------------------------------------------------------
  const identity = h('p', { class: `${MUTED} font-mono break-all`, 'data-wf-identity': true });
  const dag = h('div', { class: 'relative', 'data-wf-dag': true });
  const steps = h('ol', { class: 'space-y-2 text-sm text-gray-700 list-decimal list-inside dark:text-gray-300', 'data-wf-steps': true });
  const decisions = h('ul', { class: 'space-y-1 text-sm text-gray-700 list-disc list-inside dark:text-gray-300', 'data-wf-decisions': true });
  const inspector = h('div', { class: 'hidden mt-4 p-4 rounded-lg border border-gray-200 dark:border-gray-700', 'data-wf-inspector': true, tabindex: -1, 'aria-live': 'polite' });
  const planCard = h('section', { class: CARD, 'aria-labelledby': 'wf-plan-title', 'data-wf-plan': true },
    h('h2', { id: 'wf-plan-title', class: H2 }, 'Derived plan'),
    identity, h('div', { class: 'mt-4' }, dag), inspector,
    h('details', { class: 'mt-4', open: true }, h('summary', { class: 'text-sm font-medium cursor-pointer text-gray-900 dark:text-white' }, 'Steps and bindings (text)'), h('div', { class: 'mt-2' }, steps)),
    h('details', { class: 'mt-3', open: true }, h('summary', { class: 'text-sm font-medium cursor-pointer text-gray-900 dark:text-white' }, 'Why this plan'), h('div', { class: 'mt-2' }, decisions)));
  const result = h('div', { 'data-wf-result': true });
  const metric = h('p', { class: `${MUTED} mt-3`, 'data-wf-metric': true });
  const embed = h('input', { id: 'wf-embed', type: 'checkbox', class: 'w-4 h-4 text-primary-600 bg-gray-100 border-gray-300 rounded-sm focus:ring-primary-500 dark:focus:ring-primary-600 dark:bg-gray-700 dark:border-gray-600' });
  const embedBox = h('div', { class: 'hidden items-center', 'data-wf-embed': true }, embed, h('label', { for: 'wf-embed', class: 'ms-2 text-sm text-gray-900 dark:text-gray-300' }, 'Embed my data in the export (else only its SHA-256)'));
  const exportBtn = h('button', { id: 'wf-export', type: 'button', class: BTN, disabled: true, onclick: () => download() }, 'Export JSON');
  const where = h('p', { class: MUTED, 'data-wf-where': true });
  // the install channel's line (src/mcp/card.ts), copied with one click
  const install = installCard();
  const mcpInput = h('input', { id: 'wf-install-line', type: 'text', readonly: true, value: install.line, 'aria-label': 'Install line', class: `${INPUT} font-mono pe-24`, 'data-wf-install': true });
  const mcpCopy = h('button', { type: 'button', class: `${BTN} absolute end-1.5 top-1/2 -translate-y-1/2 py-1`, 'data-wf-install-copy': true,
    onclick: async () => {
      const ok = await copyText(install.line);
      if (!ok) mcpInput.select();
      mcpCopy.textContent = ok ? 'Copied' : 'Select and copy';
    } }, 'Copy');
  const mcpLine = h('div', { class: 'relative mt-2' }, mcpInput, mcpCopy);
  const resultCard = h('section', { class: CARD, 'aria-labelledby': 'wf-result-title' },
    h('h2', { id: 'wf-result-title', class: H2 }, 'Result'),
    result, metric,
    h('div', { class: 'flex flex-wrap items-center gap-4 mt-4' }, exportBtn, embedBox),
    h('div', { class: 'mt-3' }, where),
    h('p', { class: `${MUTED} mt-2` }, 'The same plan and run over MCP, from Claude Code: paste this line into a terminal, restart Claude Code, and the tools are there (',
      h('a', { href: MCP_DOC, class: 'font-medium underline text-primary-700 hover:no-underline dark:text-primary-400', 'data-wf-mcp': true }, 'how it works'), ').'),
    mcpLine);

  const root = h('div', { 'data-workflow': true, 'data-wf-phase': 'loading', class: 'grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' },
    h('div', {}, errorBox, left),
    h('div', { class: 'space-y-4 min-w-0' }, planCard, resultCard));
  host.replaceChildren(root);

  const phase = (p: string) => { root.dataset.wfPhase = p; };
  const say = (m: string) => { status.textContent = m; };
  const fail = (m: string | null) => {
    errorBox.classList.toggle('hidden', !m);
    errorBox.replaceChildren(...(m ? [h('span', { class: 'font-medium' }, 'Error: '), m] : []));
  };
  // a kernel that failed (the client rejects the request): said, the inputs kept, Run enabled
  function crashed(e: unknown): void {
    fail(e instanceof Error ? e.message : String(e));
    phase('error');
    runBtn.disabled = !plan;
  }
  const envError = (e: Envelope<unknown>): string => (e.ok ? '' : `${e.error.message}${e.error.field ? ` (${e.error.field})` : ''}`);

  // ---- the catalogue, once -------------------------------------------------------------------
  async function load(): Promise<void> {
    const env = await client.call('search', {});
    if (disposed) return;
    if (!env.ok) { fail(envError(env)); phase('error'); return; }
    search = env.result;
    cat = env.result.catalogue;
    for (const f of cat.fixtures) inputSel.append(h('option', { value: f.id }, f.label));
    inputSel.append(h('option', { value: 'csv' }, 'Your CSV (paste or upload)'));
    inputSel.append(h('option', { value: REQUEST_INPUT, disabled: true }, 'Written in the request (JSON)'));
    metric.textContent = cat.metrics.map((m) => `${m.label} (${m.unit}): ${m.definition}`).join(' ');
    for (const m of [{ id: 'auto', label: 'From the text' }, ...cat.goals.map((g) => ({ id: g.id === 'compare_expansions' ? 'compare_expansions' : 'shortest_path', label: g.label }))]) {
      modes.append(h('button', { type: 'button', class: `${BTN} rounded-none first:rounded-s-lg last:rounded-e-lg`, 'data-wf-mode': m.id, 'aria-pressed': 'false', onclick: () => { mode = m.id as Mode; schedule(0); } }, m.label));
    }
    const f0 = cat.fixtures[0];
    examples = await Promise.all(cat.examples.map(async (x) => {
      const fx = cat?.fixtures.find((f) => f.id === x.fixture) ?? f0;
      const r = await client.call('interpret', { text: x.text, start: fx.start, target: fx.target });
      return { id: x.id, intent: r.ok ? r.result.intent : null };
    }));
    for (const x of cat.examples) {
      chips.append(h('button', {
        type: 'button', lang: x.lang, 'data-wf-example': x.id, 'aria-pressed': 'false',
        class: 'px-3 py-1.5 text-sm font-medium rounded-full border focus:outline-none focus:ring-4 focus:ring-primary-300 dark:focus:ring-primary-800',
        onclick: () => chooseExample(x.id),
      }, x.label));
    }
    const q = readQuery(opt.query);
    const ex = cat.examples.find((x) => x.id === q.example) ?? cat.examples[0];
    const fx = cat.fixtures.find((f) => f.id === (q.input ?? ex.fixture)) ?? f0;
    text.value = q.text ?? ex.text;
    inputSel.value = q.input === 'csv' ? 'csv' : fx.id;
    start.value = q.start ?? fx.start;
    target.value = q.target ?? fx.target;
    if (q.start || q.target) endpoints = 'fields';
    mode = (['auto', 'shortest_path', 'compare_expansions'].includes(q.mode ?? '') ? q.mode : 'auto') as Mode;
    showCsv();
    await refresh();
  }

  function chooseExample(id: string): void {
    const x = cat?.examples.find((e) => e.id === id);
    const fx = x && cat?.fixtures.find((f) => f.id === x.fixture);
    if (!x || !fx) return;
    text.value = x.text;
    mode = 'auto';
    // an example sets its intent and its fixture; a reader's CSV stays attached in its box
    inputSel.value = fx.id;
    start.value = fx.start;
    target.value = fx.target;
    endpoints = 'text';
    showCsv();
    schedule(0);
  }

  function showCsv(): void {
    const fixture = search?.fixtures.find((f) => f.id === inputSel.value);
    csvBox.classList.toggle('hidden', inputSel.value !== 'csv');
    sampleBox.classList.toggle('hidden', !fixture);
    embedBox.classList.toggle('hidden', Boolean(fixture));
    embedBox.classList.toggle('flex', !fixture);
    setCode(sample, fixture?.csv ?? '');
  }

  async function readUpload(): Promise<void> {
    const f = file.files?.[0];
    if (!f) return;
    if (f.size > CSV_BYTES) { fail(`${f.name}: ${f.size} bytes; at most ${CSV_BYTES} are read`); return; }
    csv.value = await f.text();
    schedule(0);
  }

  /** Plan again soon. A change of the form takes the request back from the JSON the reader edited. */
  function schedule(ms = 200, edited: typeof own = null): void {
    own = edited;
    clearTimeout(timer);
    tickets.change();
    staleRun();
    timer = window.setTimeout(() => void refresh().catch(crashed), ms);
  }

  /** The previous run no longer answers the inputs shown: hide its result and node states. */
  function staleRun(): void {
    if (run) say('The inputs changed: the last result was cleared. Run the workflow again.');
    run = null;
    meta = null;
    exportBtn.disabled = true;
    result.replaceChildren(h('p', { class: MUTED }, 'Run the workflow to see the result.'));
    root.querySelectorAll<HTMLElement>('[data-wf-node]').forEach((n) => setState(n.dataset.wfNode as string, 'planned'));
  }

  function currentSource(): InputSource {
    if (inputSel.value === REQUEST_INPUT && written) return written;
    return inputSel.value === 'csv' ? { kind: 'csv', text: csv.value } : { kind: 'fixture', id: inputSel.value };
  }

  // ---- the request as JSON -------------------------------------------------------------------
  /** The field, made when the reader first opens it, held to the plan tool's own input schema. */
  async function openRequest(): Promise<void> {
    if (request || !requestBox.open) return;
    const field = new SchemaField(requestHost, { title: 'Request', text: '{}', contentAttrs: { 'data-wf-request-json': '' }, onEdit: edited, onRun: () => void runNow().catch(crashed) });
    request = field;
    writeRequest();
    const file = await fetch(`${siteBase()}${toolFile(toolOf('plan'))}`).then((r) => r.json()).catch(() => null) as { tool?: { inputSchema?: unknown } } | null;
    if (!disposed) field.setSchema(file?.tool?.inputSchema, toolOf('plan'));
  }

  /** The request the form makes, shown in the editor; without an intent it says what is missing. */
  function writeRequest(): void {
    if (own) return;
    request?.set({ ...(interp?.intent ? { intent: interp.intent } : {}), input: currentSource() });
  }

  /** The reader's edit, planned as written: the planner judges it, not the schema's marks. */
  function edited(): void {
    const p = parseJson(request?.text() ?? '');
    schedule(200, (p.ok && requestOf(p.value)) || 'unread');
  }

  /** The form follows a request the planner took: its intent as the planner read it, and its input. */
  function follow(intent: Plan['intent'], input: InputSource): void {
    mode = intent.compare_expansions ? 'compare_expansions' : 'shortest_path';
    endpoints = 'fields';
    start.value = intent.start;
    target.value = intent.target;
    inputSel.value = formInput(input, cat as Catalogue);
    if (input.kind === 'csv') csv.value = input.text;
    written = input;
    showCsv();
  }

  /** Ctrl/Cmd-Enter in the request: plan what is written now, then run it. */
  async function runNow(): Promise<void> {
    clearTimeout(timer);
    await refresh();
    if (!disposed) await runPlan();
  }

  // ---- interpret and plan, whenever an input changes -----------------------------------------
  async function refresh(): Promise<void> {
    if (!cat) return;
    const gen = tickets.generation;
    fail(null);
    const mine = own;
    const refused = (message: string) => {
      interp = { status: 'incomplete', intent: null, matched: [], missing: [], options: [], message };
      showUnderstood({ ok: true, result: interp });
      plan = null;
      source = null;
      runBtn.disabled = true;
      phase('error');
      drawPlan();
      say(`No plan. ${message}`);
    };
    if (mine === 'unread') { refused('The request is not a JSON object yet, so the planner was not asked.'); return; }
    const taken = mine && await client.call('plan', mine);
    if (disposed || !tickets.current(gen)) return;
    if (mine && taken && !taken.ok) {
      fail(envError(taken));
      refused(`The planner refuses the request (JSON): ${envError(taken)}`);
      return;
    }
    if (mine && taken?.ok) follow(taken.result.intent, mine.input);
    const ir: Envelope<Interpretation> = taken?.ok
      ? { ok: true, result: { status: 'understood', intent: taken.result.intent, matched: [], missing: [], options: [], message: 'Taken from the request (JSON) as you edited it.' } }
      : await client.call('interpret', { text: text.value, mode, start: start.value, target: target.value });
    if (disposed || !tickets.current(gen)) return;
    interp = ir.ok ? ir.result : null;
    if (!mine && interp?.intent && endpoints === 'fields') interp.intent = { ...interp.intent, start: start.value.trim(), target: target.value.trim() };
    if (interp?.intent && endpoints === 'text') { start.value = interp.intent.start; target.value = interp.intent.target; }
    showUnderstood(ir);
    writeRequest();
    const active = activeExample(interp?.intent ?? null, examples);
    chips.querySelectorAll<HTMLElement>('[data-wf-example]').forEach((c) => {
      const on = c.dataset.wfExample === active && inputSel.value === cat?.examples.find((x) => x.id === active)?.fixture;
      c.setAttribute('aria-pressed', String(on));
      c.className = `px-3 py-1.5 text-sm font-medium rounded-full border focus:outline-none focus:ring-4 focus:ring-primary-300 dark:focus:ring-primary-800 ${on ? 'text-white bg-primary-700 border-primary-700 dark:bg-primary-700 dark:border-primary-700' : 'text-gray-900 bg-white border-gray-300 hover:bg-gray-100 dark:bg-gray-800 dark:text-white dark:border-gray-600 dark:hover:bg-gray-700'}`;
    });
    modes.querySelectorAll<HTMLElement>('[data-wf-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wfMode === mode)));
    opt.writeLink(linkQuery({ text: text.value, mode, start: start.value, target: target.value, input: inputSel.value }));
    plan = null;
    source = null;
    runBtn.disabled = true;
    if (!interp?.intent) {
      phase('intent');
      drawPlan();
      say(interp ? interp.message : envError(ir));
      return;
    }
    const src = mine ? mine.input : currentSource();
    const pr = taken ?? await client.call('plan', { intent: interp.intent, input: src });
    if (disposed || !tickets.current(gen)) return;
    if (!pr.ok) {
      phase('error');
      fail(envError(pr));
      drawPlan();
      say('No plan: fix the intent or the input; what you entered is kept.');
      return;
    }
    plan = pr.result;
    source = src;
    phase('planned');
    drawPlan();
    runBtn.disabled = false;
    say(`Plan ready: ${plan.nodes.length} step(s). Run it.`);
  }

  function showUnderstood(ir: Envelope<Interpretation>): void {
    const rows: [string, string, string][] = [];
    const i = interp?.intent;
    if (i) {
      const goal = cat?.goals.find((g) => g.id === (i.compare_expansions ? 'compare_expansions' : i.goal))?.label ?? i.goal;
      rows.push(['goal', 'Goal', goal], ['start', 'Start', i.start], ['target', 'Target', i.target],
        ['compare', 'Compare expansions', i.compare_expansions ? 'yes' : 'no'], ['heuristic', 'Heuristic asked', i.heuristic]);
    }
    const options = (interp?.options ?? []).map((o) => h('button', {
      type: 'button', class: `${BTN} mr-2 mt-2`, 'data-wf-option': o.mode, onclick: () => { mode = o.mode; schedule(0); },
    }, o.label));
    understood.replaceChildren(
      h('h3', { id: 'wf-understood-title', class: 'mb-2 text-sm font-semibold text-gray-900 dark:text-white' }, 'How the intent was read'),
      h('p', { class: 'text-sm text-gray-700 dark:text-gray-300', 'data-wf-interpret-status': interp?.status ?? 'error' }, interp?.message ?? envError(ir)),
      ...(rows.length ? [h('dl', { class: 'grid grid-cols-2 gap-x-4 gap-y-1 mt-2 text-sm' },
        ...rows.flatMap(([k, l, v]) => [h('dt', { class: 'text-gray-600 dark:text-gray-400' }, l), h('dd', { class: 'font-medium text-gray-900 dark:text-white', 'data-wf-intent-field': k }, v)]))] : []),
      ...((interp?.matched.length ?? 0) ? [h('p', { class: `${MUTED} mt-2` }, 'Read from: ', ...(interp?.matched ?? []).flatMap((m, k) => [k ? '; ' : '', h('q', {}, m.text), ` → ${m.means}`]))] : []),
      ...(options.length ? [h('div', {}, ...options)] : []));
  }

  // ---- the plan --------------------------------------------------------------------------------
  function setState(id: string, s: string): void {
    const n = root.querySelector<HTMLElement>(`[data-wf-node="${CSS.escape(id)}"]`);
    if (!n) return;
    n.dataset.wfState = s;
    const b = n.querySelector<HTMLElement>('[data-wf-badge]');
    if (b) { b.textContent = s; b.className = `${BADGE} ${STATE[s] ?? STATE.planned}`; }
  }

  function drawPlan(): void {
    resize?.disconnect();
    inspector.classList.add('hidden');
    selected = '';
    if (!plan || !cat) {
      identity.textContent = 'No plan yet.';
      dag.replaceChildren();
      steps.replaceChildren();
      decisions.replaceChildren();
      facts.replaceChildren();
      return;
    }
    const p = plan;
    const g = graphModel(p, cat);
    identity.textContent = `Plan ${p.identity.slice(0, 16)} · rules v${p.rules_version} · catalogue ${p.catalogue_revision.slice(0, 12)} · ${g.steps} step(s), ${g.edges.length} binding(s)`;
    identity.title = p.identity;
    facts.replaceChildren(h('span', { class: `${MUTED} mr-1` }, 'Facts:'), ...p.input.facts.map((f) => h('span', { class: `${BADGE} ${FACT}`, 'data-wf-fact': f }, f)));
    const cols = g.layers.map((layer, i) => h('div', { class: 'flex flex-col gap-3 sm:flex-1 min-w-0', 'data-wf-layer': i },
      ...layer.map((n) => {
        const notes = p.decisions.filter((d) => d.node === n.id && d.node !== null);
        return h('div', { class: 'min-w-0' },
          h('button', {
            type: 'button', 'data-wf-node': n.id, 'data-wf-state': n.step ? 'planned' : 'input',
            class: 'relative z-10 w-full p-3 text-left bg-white border border-gray-200 rounded-lg shadow-sm hover:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-300 dark:bg-gray-800 dark:border-gray-600 dark:focus:ring-primary-800',
            onclick: () => showInspector(n.id),
          },
          h('span', { class: 'block text-sm font-semibold text-gray-900 dark:text-white', 'data-wf-label': true }, n.label),
          h('span', { class: 'block text-xs text-gray-600 dark:text-gray-400 truncate' }, n.step ? `${n.step.id} v${n.step.version}` : typeLabel(cat as Catalogue, p.input.type)),
          n.step ? h('span', { class: `${BADGE} mt-1 ${STATE.planned}`, 'data-wf-badge': true }, 'planned') : null,
          h('span', { class: 'sr-only' }, ' (inspect)')),
          ...notes.map((d) => h('p', { class: 'relative z-10 mt-1 text-xs text-gray-600 bg-white dark:bg-gray-800 dark:text-gray-400', 'data-wf-node-note': d.code }, d.text)));
      })));
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'absolute inset-0 w-full h-full pointer-events-none text-gray-400 dark:text-gray-500');
    const grid = h('div', { class: 'relative flex flex-col gap-6 sm:flex-row sm:gap-8' }, ...cols);
    dag.replaceChildren(svg, grid);
    const draw = () => {
      const box = dag.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
      svg.replaceChildren(...g.edges.map((e) => {
        const a = dag.querySelector(`[data-wf-node="${CSS.escape(e.from)}"]`)?.getBoundingClientRect();
        const b = dag.querySelector(`[data-wf-node="${CSS.escape(e.to)}"]`)?.getBoundingClientRect();
        const path = document.createElementNS(SVG, 'path');
        path.setAttribute('data-wf-edge', e.key);
        if (a && b) {
          const across = b.left >= a.right - 1;
          const [x1, y1] = across ? [a.right - box.left, a.top + a.height / 2 - box.top] : [a.left + a.width / 2 - box.left, a.bottom - box.top];
          const [x2, y2] = across ? [b.left - box.left, b.top + b.height / 2 - box.top] : [b.left + b.width / 2 - box.left, b.top - box.top];
          const d = across ? `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}` : `M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}`;
          path.setAttribute('d', d);
        }
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', 'currentColor');
        path.setAttribute('stroke-width', '2');
        return path;
      }));
    };
    requestAnimationFrame(draw);
    resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => draw());
    resize?.observe(dag);
    steps.replaceChildren(...p.order.map((id) => {
      const n = p.nodes.find((x) => x.id === id) as Plan['nodes'][number];
      const reads = p.edges.filter((e) => e.to.node === id);
      return h('li', { 'data-wf-step': id },
        h('span', { class: 'font-medium' }, n.label), ` (${n.step} v${n.version})`,
        Object.keys(n.params).length ? ` with ${Object.entries(n.params).map(([k, v]) => `${k} = ${v}`).join(', ')}` : '',
        h('ul', { class: 'ps-5 mt-1 space-y-0.5 list-disc' },
          ...reads.map((e) => h('li', { 'data-wf-binding': bindingKey(e) }, `${e.to.port} ← ${e.from.node}.${e.from.port} (${e.type})`))));
    }));
    decisions.replaceChildren(...p.decisions.map((d) => h('li', { 'data-wf-decision': d.code },
      h('span', { class: 'font-mono text-xs' }, d.code), `: ${d.text}`)));
  }

  function showInspector(id: string): void {
    if (!plan || !cat) return;
    selected = id;
    const kids: (Node | string)[] = [];
    if (id === 'input') {
      kids.push(h('h3', { class: 'text-base font-semibold text-gray-900 dark:text-white' }, 'Input'),
        jsonOf(plan.input, 'input', 'Input'));
    } else {
      const x = inspect(plan, run, id);
      const step = cat.steps.find((s) => s.id === x.node?.step);
      kids.push(
        h('h3', { class: 'text-base font-semibold text-gray-900 dark:text-white' }, x.node?.label ?? id),
        h('p', { class: MUTED }, `${step?.id} v${step?.version}: ${step?.summary}`),
        ...(step?.plate ? [h('a', { href: `#/p/${step.plate}`, class: 'text-sm font-medium underline text-primary-700 hover:no-underline dark:text-primary-400', 'data-wf-plate': step.plate }, 'See it drawn on its plate')] : []),
        h('p', { class: 'mt-2 text-sm text-gray-700 dark:text-gray-300' }, `Preconditions: ${step?.preconditions.join(', ') || 'none'}. Guarantees: ${step?.guarantees.join(', ')}.`),
        h('h4', { class: 'mt-3 text-sm font-semibold text-gray-900 dark:text-white' }, 'Parameters'),
        jsonOf(x.params, 'params', 'Parameters'),
        h('h4', { class: 'mt-3 text-sm font-semibold text-gray-900 dark:text-white' }, 'Inputs'),
        jsonOf(x.inputs, 'inputs', 'Inputs'),
        h('h4', { class: 'mt-3 text-sm font-semibold text-gray-900 dark:text-white' }, 'Outputs'),
        x.outputs ? jsonOf(x.outputs, 'outputs', 'Outputs') : h('p', { class: MUTED, 'data-wf-inspect': 'outputs' }, 'Not run yet.'),
        h('h4', { class: 'mt-3 text-sm font-semibold text-gray-900 dark:text-white' }, 'Why'),
        h('ul', { class: 'text-sm list-disc list-inside text-gray-700 dark:text-gray-300' }, ...x.reasons.map((r) => h('li', {}, r.text))));
    }
    kids.push(h('button', { type: 'button', class: `${BTN} mt-3`, onclick: () => { inspector.classList.add('hidden'); selected = ''; } }, 'Close'));
    inspector.replaceChildren(...kids);
    inspector.classList.remove('hidden');
    inspector.focus();
  }

  // ---- the run -------------------------------------------------------------------------------
  async function runPlan(): Promise<void> {
    if (!plan || !source) return;
    const p = plan;
    const src = source;
    const ticket = tickets.startRun(p.identity);
    const t0 = performance.now();
    const startedAt = new Date().toISOString();
    runBtn.disabled = true;
    phase('running');
    fail(null);
    say('Running in your browser…');
    for (const id of p.order) setState(id, 'running');
    const env = await client.call('run', { plan: p, input: src });
    if (disposed || !tickets.acceptRun(ticket, p.identity)) return;
    runBtn.disabled = false;
    if (!env.ok) {
      phase('error');
      fail(envError(env));
      const at = /^nodes\.([^.]+)/.exec(env.error.field ?? '')?.[1];
      for (const id of p.order) setState(id, id === at ? 'refused' : 'not run');
      say('The run was refused; nothing after the refused step ran.');
      return;
    }
    run = env.result;
    meta = { run_id: `${p.identity.slice(0, 12)}-${ticket}`, started_at: startedAt, duration_ms: Math.round((performance.now() - t0) * 10) / 10, where: client.where };
    for (const n of run.nodes) setState(n.id, n.status);
    phase('done');
    drawResult();
    exportBtn.disabled = false;
    where.textContent = `Computed in your browser (${client.where}), run ${meta.run_id}, ${meta.duration_ms} ms. Nothing was sent anywhere.`;
    say(`Done: ${run.nodes.length} step(s) ran.`);
    if (selected) showInspector(selected);
  }

  const RENDERERS: Record<ResultView['renderer'], (v: never) => HTMLElement> = {
    path: (v: Extract<ResultView, { renderer: 'path' }>) => h('div', {},
      h('div', { class: 'flex flex-wrap items-center gap-2' },
        h('span', { class: 'inline-flex items-center px-3 py-1 text-base font-semibold rounded-full bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300', 'data-wf-path': v.path.join('>') },
          v.path.length ? v.path.join(' → ') : 'No path')),
      h('dl', { class: 'grid grid-cols-2 gap-2 mt-3 text-sm sm:grid-cols-3' }, ...v.fields.flatMap((f) => [
        h('div', {}, h('dt', { class: 'text-gray-600 dark:text-gray-400' }, f.label + (f.unit ? ` (${f.unit})` : '')),
          h('dd', { class: 'text-lg font-semibold text-gray-900 dark:text-white', 'data-wf-field': f.key }, f.value))]))),
    comparison: (v: Extract<ResultView, { renderer: 'comparison' }>) => h('div', {},
      h('span', { class: 'inline-flex items-center px-3 py-1 text-base font-semibold rounded-full bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300', 'data-wf-path': v.path.join('>') },
        v.path.length ? v.path.join(' → ') : 'No path'),
      h('div', { class: 'relative mt-3 overflow-x-auto', tabindex: 0, role: 'region', 'aria-label': `${v.label}: table` },
        h('table', { class: 'w-full text-sm text-left text-gray-600 dark:text-gray-400', 'data-wf-table': true },
          h('thead', { class: 'text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-300' },
            h('tr', {}, ...v.columns.map((c) => h('th', { scope: 'col', class: 'px-4 py-3' }, c.label + (c.unit ? ` (${c.unit})` : ''))),
              h('th', { scope: 'col', class: 'px-4 py-3' }, 'Path valid'))),
          h('tbody', {}, ...v.rows.map((r) => h('tr', { class: 'bg-white border-b dark:bg-gray-800 dark:border-gray-700', 'data-wf-row': r.node },
            ...r.cells.map((c, i) => h(i ? 'td' : 'th', { class: `px-4 py-3 ${i ? '' : 'font-medium text-gray-900 dark:text-white'}`, 'data-wf-cell': v.columns[i].key, ...(i ? {} : { scope: 'row' }) },
              c, v.columns[i].key === 'expansions' && r.fewest ? h('span', { class: `${BADGE} ms-2 ${STATE.done}` }, 'fewest') : null)),
            h('td', { class: 'px-4 py-3' }, r.valid ? 'yes' : 'no')))))),
      h('p', { class: `${MUTED} mt-2`, 'data-wf-summary': true }, v.summary)),
    generic: (v: Extract<ResultView, { renderer: 'generic' }>) => h('dl', { class: 'grid grid-cols-2 gap-2 text-sm' },
      ...v.fields.flatMap((f) => [h('dt', { class: 'text-gray-600 dark:text-gray-400' }, f.label), h('dd', { class: 'font-medium text-gray-900 dark:text-white', 'data-wf-field': f.key }, f.value)])),
  } as never;

  function drawResult(): void {
    if (!run || !cat) return;
    const v = resultView(cat, run.result_type, run.result);
    result.dataset.wfRenderer = v.renderer;
    result.replaceChildren(h('p', { class: `${MUTED} mb-2` }, v.label), (RENDERERS as Record<string, (x: ResultView) => HTMLElement>)[v.renderer](v));
  }

  function download(): void {
    if (!plan || !run || !meta || !source) return;
    const doc = exportDoc(plan, source, run, meta, embed.checked);
    const blob = new Blob([`${JSON.stringify(doc, null, 2)}\n`], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `algoglyph-workflow-${plan.identity.slice(0, 12)}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  void load().catch(crashed);

  return {
    unmount() {
      disposed = true;
      clearTimeout(timer);
      request?.destroy();
      resize?.disconnect();
      client.close();
      host.replaceChildren();
    },
  };
}
