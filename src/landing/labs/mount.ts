// The certified labs on the home page (ADR 0027, rule project.certified-labs-on-landing): one
// component, driven by config/certified-labs.yaml through the build (model.ts), for every certified
// tool. A lab calls the page's own wasm MCP (the service worker's POST mcp when it controls the page,
// else the in-page worker), shows the JSON-RPC wire in the terminal shell (ADR 0024), judges the
// answer by its certificate (CERTIFIED, ADR 0026) and lets a Lie toggle forge an answer the
// certificate visibly refuses. State lives in the link (#/?cert=…). Text is only ever set as text.
import { disposeChart, renderChart, renderGraph } from '../../core/charts';
import { h } from '../../core/dom';
import { entry } from '../../core/catalogue';
import type { Theme } from '../../core/plate';
import { siteBase } from '../../mcp/card';
import { controlled, post, ranLocally } from '../../mcp-routes/client';
import { toolFile } from '../../mcp-routes/routes';
import { JsonView } from '../../ui/json-view';
import { mountShell, type Shell } from '../../ui/shell';
import { workerHost } from '../../webmcp/index';
import { RESTS_ON, SEEDS, toolEvidence } from '../../../scripts/lib/certified-labs.mjs';
import {
  certView, evaluate, evidenceChart, parseState, stateQuery,
  type Call, type Evaluation, type LabState, type LabsData,
} from './model';

const REPO = 'https://github.com/korczis/algoglyph';
const CARD = 'min-w-0 p-4 bg-white border border-gray-200 rounded-lg shadow-sm sm:p-6 dark:bg-gray-800 dark:border-gray-700';
const INPUT = 'bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white';
const BTN = 'inline-flex items-center px-3 py-2 text-sm font-medium text-gray-900 bg-white border border-gray-200 rounded-lg hover:bg-gray-100 hover:text-primary-700 focus:z-10 focus:ring-4 focus:ring-gray-100 disabled:opacity-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:text-white dark:hover:bg-gray-700 dark:focus:ring-gray-700';
const BTN_PRIMARY = 'inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-center text-white rounded-lg bg-primary-700 hover:bg-primary-800 focus:ring-4 focus:ring-primary-300 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-primary-700 dark:hover:bg-primary-800 dark:focus:ring-primary-800';
const LINK = 'font-medium underline text-primary-700 hover:no-underline dark:text-primary-400';
const MUTED = 'text-sm text-gray-600 dark:text-gray-300';
const BADGE = 'inline-flex items-center text-xs font-medium px-2.5 py-0.5 rounded-sm';
const OK = 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
const BAD = 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
const PLAIN = 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
const ROW = { ok: '', tight: 'bg-green-50 dark:bg-green-950', bad: 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-300' } as const;

const theme = (): Theme => (document.documentElement.classList.contains('dark') ? 'dark' : 'light');

/** How long the page waits for the service worker before it answers with its own worker. */
const SW_WAIT_MS = 1500;
const PLAY_MS = 450;

export interface LabsOptions { data: LabsData; query: string; writeLink(query: string): void }
export interface LabsPage { apply(query: string): void; unmount(): void }

/** A caller of the page's wasm MCP: the service worker's route when it controls this page. */
async function makeCall(base: string, record: (x: { request: string; response: string; via: string; ms: number }) => void): Promise<Call> {
  const sw = (await controlled(navigator.serviceWorker, SW_WAIT_MS)) === 'controlled';
  const host = sw ? null : workerHost();
  let id = 1;
  return async (tool, args) => {
    const message = { jsonrpc: '2.0', id: id++, method: 'tools/call', params: { name: tool, arguments: args } };
    if (sw) {
      const x = await post(base, message);
      const r = JSON.parse(x.response).result;
      record({ request: x.request, response: x.response, via: ranLocally(x) ? 'service worker' : 'network', ms: x.ms });
      return { text: r.content[0].text, isError: r.isError };
    }
    const t0 = performance.now();
    const r = await host!.call(tool, args);
    const response = JSON.stringify({ jsonrpc: '2.0', id: message.id, result: { content: [{ type: 'text', text: r.text }], structuredContent: r.structuredContent, isError: r.isError } });
    record({ request: JSON.stringify(message), response, via: 'in-page worker', ms: performance.now() - t0 });
    return { text: r.text, isError: r.isError };
  };
}

const sha256 = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
  .map((b) => b.toString(16).padStart(2, '0')).join('');

export function mountLabs(host: HTMLElement, opts: LabsOptions): LabsPage {
  const { labs, evidence } = opts.data;
  const base = siteBase();
  const alive = new AbortController();
  let state: LabState = parseState(opts.query, labs) ?? { lab: labs[0].id, preset: labs[0].presets[0].id, seed: null, lie: false, step: -1, max: false };
  let call: Call | null = null;
  let last: { request: string; response: string; via: string; ms: number } | null = null;
  let current: Evaluation | null = null;
  let play: number | null = null;
  let token = 0;
  let shell: Shell | null = null;
  let shellLab = '';

  const root = h('div', { class: 'ag-labs', 'data-labs-root': '' });
  host.replaceChildren(root);
  const lab = () => labs.find((l) => l.id === state.lab)!;

  // ---- derived summary: every number comes from the evidence file the build embedded ----
  const totals = evidence ? Object.values(evidence.tools) : [];
  const sum = (f: (t: (typeof totals)[number]) => number) => totals.reduce((a, t) => a + f(t), 0);

  const tabs = h('div', { role: 'tablist', 'aria-label': 'Certified labs', class: 'grid gap-4 mb-6 sm:grid-cols-3', 'data-labs-tabs': '' });
  const tabBtns = new Map<string, HTMLButtonElement>();
  for (const l of labs) {
    const t = evidence?.tools[l.id];
    const b = h('button', {
      type: 'button', role: 'tab', id: `lab-tab-${l.id}`, 'aria-controls': 'lab-panel', 'data-lab-tab': l.id,
      class: 'relative flex flex-col items-start min-w-0 p-4 text-left border border-gray-200 rounded-lg hover:shadow-lg focus:ring-4 focus:ring-primary-300 dark:border-gray-700 dark:focus:ring-primary-800',
      onclick: () => set({ lab: l.id, preset: l.presets[0].id, seed: null, lie: false, step: -1 }),
    },
      h('span', { class: 'text-lg font-bold text-gray-900 dark:text-white' }, l.title),
      h('span', { class: 'font-mono text-xs text-primary-700 dark:text-primary-400' }, l.tool),
      t ? h('span', { class: 'mt-2 font-mono text-sm text-gray-900 dark:text-white', 'data-lab-evidence': l.id },
        `${t.certified}/${t.answered} certified · ${t.mutants.refused}/${t.mutants.tried} lies refused`) : null,
      h('span', { class: 'mt-1 text-xs text-gray-600 dark:text-gray-300' }, `seeds 1..${t?.seeds ?? SEEDS}, one SHA-256 per tool`));
    tabBtns.set(l.id, b);
    tabs.append(b);
  }

  // ---- controls ----
  const presetSel = h('select', { id: 'lab-preset', class: INPUT, 'data-lab-preset': '', onchange: () => set({ preset: presetSel.value, seed: null, step: -1 }) });
  const seedIn = h('input', { id: 'lab-seed', type: 'number', min: 1, max: 1e9, step: 1, class: INPUT, 'data-lab-seed': '',
    onchange: () => set({ seed: Math.max(1, Math.floor(Number(seedIn.value) || 1)), step: -1 }) });
  const nextSeed = h('button', { type: 'button', class: BTN, 'data-lab-next-seed': '', onclick: () => set({ seed: (Number(seedIn.value) || 1) + 1, step: -1 }) }, 'Next seed');
  const lie = h('input', { id: 'lab-lie', type: 'checkbox', class: 'sr-only peer', 'data-lab-lie': '', onchange: () => set({ lie: lie.checked }) });
  const lieLabel = h('label', { for: 'lab-lie', class: 'relative inline-flex items-center cursor-pointer', 'data-lab-lie-label': '' }, lie,
    h('div', { class: "relative w-11 h-6 bg-gray-200 rounded-full peer peer-focus:ring-4 peer-focus:ring-primary-300 dark:peer-focus:ring-primary-800 dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-red-600" }),
    h('span', { class: 'text-sm font-medium text-gray-900 ms-3 dark:text-gray-300' }, 'Lie'));
  const maxBtn = h('button', { type: 'button', class: BTN, 'data-lab-max': '', 'aria-pressed': 'false', onclick: () => set({ max: !state.max }) }, 'Maximize');
  const copyBtn = h('button', { type: 'button', class: BTN, 'data-lab-copy': '', onclick: () => { void navigator.clipboard?.writeText(location.href); copyBtn.textContent = 'Link copied'; setTimeout(() => { copyBtn.textContent = 'Copy link'; }, 1500); } }, 'Copy link');
  const field = (label: string, id: string, el: HTMLElement) => h('div', { class: 'min-w-0' }, h('label', { for: id, class: 'block mb-2 text-sm font-medium text-gray-900 dark:text-white' }, label), el);
  const seedField = h('div', { class: 'flex items-end gap-2', 'data-lab-seed-field': '' }, field('Seed', 'lab-seed', seedIn), nextSeed);
  const controls = h('div', { class: 'grid items-end gap-4 mb-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_auto_auto_auto]' },
    field('Input', 'lab-preset', presetSel), seedField, lieLabel, maxBtn, copyBtn);

  // the trace stepper (Dijkstra's events)
  const stepRange = h('input', { id: 'lab-step', type: 'range', min: 0, max: 0, value: 0, class: 'w-full', 'data-lab-step': '', 'aria-label': 'Trace step',
    oninput: () => set({ step: Number(stepRange.value) }) });
  const playBtn = h('button', { type: 'button', class: BTN, 'data-lab-play': '', 'aria-pressed': 'false', onclick: () => togglePlay() }, 'Play');
  const stepBack = h('button', { type: 'button', class: BTN, 'data-lab-step-back': '', onclick: () => set({ step: Math.max(0, stepNow() - 1) }) }, 'Back');
  const stepFwd = h('button', { type: 'button', class: BTN, 'data-lab-step-next': '', onclick: () => set({ step: Math.min(Number(stepRange.max), stepNow() + 1) }) }, 'Step');
  const eventText = h('p', { class: 'font-mono text-xs text-gray-600 dark:text-gray-300', 'data-lab-event': '', 'aria-live': 'polite' });
  const stepper = h('div', { class: 'flex flex-wrap items-center gap-2 mb-3', 'data-lab-stepper': '' }, stepBack, playBtn, stepFwd, h('div', { class: 'flex-1 min-w-32' }, stepRange), eventText);
  const stepNow = () => (state.step >= 0 ? state.step : Number(stepRange.max));
  // Play starts only on a click and each frame is scheduled by the previous one (no repeating timer,
  // project.nothing-moves-unprompted); with reduced motion it shows the whole trace at once.
  const togglePlay = () => {
    if (play !== null) { clearTimeout(play); play = null; paint(); return; }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { set({ step: -1 }); return; }
    let k = 0; set({ step: 0 });
    const tick = () => {
      k++;
      if (k > Number(stepRange.max)) { play = null; set({ step: -1 }); return; }
      set({ step: k });
      play = window.setTimeout(tick, PLAY_MS);
    };
    play = window.setTimeout(tick, PLAY_MS);
  };

  // ---- the answer ----
  const verdict = h('div', { role: 'status', 'aria-live': 'polite', class: 'flex flex-wrap items-center gap-3 p-4 mb-4 border rounded-lg', 'data-lab-verdict': '' });
  const claim = h('p', { class: 'mb-4 text-gray-600 dark:text-gray-300', 'data-lab-claim': '' });
  const graphEl = h('div', { class: 'w-full h-72 min-w-0', 'data-lab-graph': '', role: 'img', 'aria-label': 'The graph' });
  const facts = h('dl', { class: 'grid gap-2 mb-3 text-sm sm:grid-cols-2', 'data-lab-facts': '' });
  const tables = h('div', { class: 'min-w-0 space-y-4', 'data-lab-tables': '' });
  const wireHost = h('div', { class: 'min-w-0', 'data-lab-wire': '' });
  const chartEl = h('div', { class: 'w-full h-72 min-w-0', 'data-lab-chart': '', role: 'img', 'aria-label': 'Evidence chart' });
  const chartTitle = h('h3', { class: 'mb-2 text-lg font-semibold text-gray-900 dark:text-white' });
  const api = h('p', { class: `${MUTED} break-words`, 'data-lab-api': '' });
  const links = h('ul', { class: 'flex flex-wrap gap-x-4 gap-y-2 text-sm', 'data-lab-links': '' });

  // ---- the property test: seeds 1..N in this browser, one SHA-256 against the committed evidence ----
  const propBtn = h('button', { type: 'button', class: BTN_PRIMARY, 'data-lab-property': '', onclick: () => void property() }, `Run seeds 1..${evidence?.seeds ?? SEEDS} in this browser`);
  const propOut = h('div', { class: 'mt-3 space-y-1 font-mono text-xs text-gray-900 dark:text-gray-100', 'data-lab-property-out': '', 'aria-live': 'polite' });
  async function property(): Promise<void> {
    const l = lab(), want = evidence?.tools[l.id];
    if (!call || !want) return;
    propBtn.disabled = true;
    propOut.replaceChildren(h('p', {}, 'Running…'));
    const t0 = performance.now();
    const got = await toolEvidence(l, call, sha256, want.seeds, (s: number) => { if (s % 50 === 0) propOut.firstChild!.textContent = `Seed ${s} of ${want.seeds}…`; });
    const ms = performance.now() - t0;
    const same = got.sha256 === want.sha256 && got.certified === want.certified && got.mutants.refused === want.mutants.refused && got.bytes === want.bytes;
    propOut.replaceChildren(
      h('p', { class: same ? 'text-green-800 dark:text-green-300' : 'text-red-800 dark:text-red-300', 'data-lab-property-result': same ? 'equal' : 'different' },
        `${same ? 'EQUAL' : 'DIFFERENT'}: this browser's ${got.answered} answers have SHA-256 ${got.sha256.slice(0, 16)}…, the committed evidence has ${want.sha256.slice(0, 16)}…`),
      h('p', {}, `${got.certified}/${got.answered} certified, ${got.mutants.refused}/${got.mutants.tried} lies refused, ${got.bytes} bytes.`),
      h('p', { class: 'text-gray-600 dark:text-gray-300', 'data-lab-property-ms': '' }, `Measured here, now: ${ms.toFixed(0)} ms (depends on your device and load; never checked).`));
    propBtn.disabled = false;
  }

  const panel = h('div', { role: 'tabpanel', id: 'lab-panel', 'aria-labelledby': 'lab-tab-x', class: `${CARD} min-w-0`, 'data-lab-panel': '' },
    controls, claim, verdict, stepper,
    h('div', { class: 'grid gap-4 mb-4 lg:grid-cols-2' }, h('div', { class: 'min-w-0' }, graphEl), h('div', { class: 'min-w-0' }, facts, tables)),
    h('div', { class: 'grid gap-4 mb-4 lg:grid-cols-2' }, wireHost, h('div', { class: 'min-w-0' }, chartTitle, chartEl)),
    h('div', { class: 'p-4 mb-4 border border-gray-200 rounded-lg dark:border-gray-700' },
      h('h3', { class: 'mb-1 text-lg font-semibold text-gray-900 dark:text-white' }, 'Property test'),
      h('p', { class: MUTED }, 'The same seeded requests as the evidence run, through this page\'s own wasm: every answer judged by its certificate, every lie refused, and one SHA-256 over the answers compared with the committed evidence.'),
      h('div', { class: 'mt-3' }, propBtn), propOut),
    api, links);

  const summary = evidence ? h('p', { class: 'text-base text-gray-600 sm:text-lg dark:text-gray-300', 'data-labs-summary': '' },
    `${labs.length} tools, each over ${evidence.seeds} seeded requests: ${sum((t) => t.certified)} of ${sum((t) => t.answered)} answers pass their certificate and ${sum((t) => t.mutants.refused)} of ${sum((t) => t.mutants.tried)} forged answers are refused. The numbers are the committed evidence, regenerated and checked on every commit.`) : null;
  const head = h('div', { class: 'max-w-screen-md mb-6' },
    h('p', { class: 'mb-1 text-sm font-semibold text-primary-700 dark:text-primary-400' }, 'Certified answers'),
    h('h2', { id: 'labs-title', class: 'mb-2 text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl dark:text-white' }, 'Do not trust the answer, check it'),
    h('p', { class: 'mb-2 text-base font-medium text-gray-900 dark:text-white', 'data-labs-explain': '' },
      'Certified means a short checker, sound by a theorem, verifies the answer without trusting the kernel, the transport or this page; a forged answer is refused.'),
    summary,
    h('p', { class: 'mt-2 text-sm text-gray-600 dark:text-gray-300' }, 'Every figure is published as ',
      h('a', { href: `${base}certified.json`, class: LINK, 'data-labs-data': '' }, 'certified.json'),
      ', with the decision for every served tool.'));
  root.append(head, tabs, panel);

  // ---- state ----
  function set(patch: Partial<LabState>): void {
    const was = state;
    state = { ...state, ...patch };
    if (patch.lab && patch.lab !== was.lab) { state.max = was.max; }
    if (patch.max === undefined && play !== null && patch.step === undefined) { clearTimeout(play); play = null; }
    opts.writeLink(stateQuery(state, labs));
    void run();
  }
  function apply(query: string): void {
    const s = parseState(query, labs);
    if (s) { state = s; void run(); }
  }
  function paint(): void {
    root.classList.toggle('fixed', state.max);
    root.classList.toggle('inset-0', state.max);
    root.classList.toggle('z-50', state.max);
    root.classList.toggle('overflow-auto', state.max);
    root.classList.toggle('p-4', state.max);
    root.classList.toggle('bg-gray-50', state.max);
    root.classList.toggle('dark:bg-gray-900', state.max);
    root.dataset.max = String(state.max);
    maxBtn.setAttribute('aria-pressed', String(state.max));
    maxBtn.textContent = state.max ? 'Close (Esc)' : 'Maximize';
    document.body.classList.toggle('overflow-hidden', state.max);
    playBtn.setAttribute('aria-pressed', String(play !== null));
    playBtn.textContent = play !== null ? 'Pause' : 'Play';
    const l = lab();
    for (const [id, b] of tabBtns) {
      b.setAttribute('aria-selected', String(id === l.id));
      b.tabIndex = id === l.id ? 0 : -1;
      b.classList.toggle('ring-4', id === l.id);
      b.classList.toggle('ring-primary-300', id === l.id);
    }
    panel.setAttribute('aria-labelledby', `lab-tab-${l.id}`);
    panel.dataset.lab = l.id;
    claim.replaceChildren(h('strong', { class: 'font-semibold text-gray-900 dark:text-white' }, 'What the certificate proves: '), l.claim);
    chartTitle.textContent = l.chart.title;
    presetSel.replaceChildren(...l.presets.map((p) => h('option', { value: p.id, selected: p.id === state.preset }, p.label)));
    presetSel.value = state.preset;
    const seeded = l.presets.find((p) => p.id === state.preset)?.seed;
    seedField.hidden = seeded === undefined;
    seedIn.value = String(state.seed ?? seeded ?? 1);
    lie.checked = state.lie;
    lie.disabled = !!current?.refusal;
  }

  function showLinks(): void {
    const l = lab(), e = entry(l.plate);
    api.textContent = `Reuse it: POST ${base}mcp with {"method":"tools/call","params":{"name":"${l.tool}","arguments":…}} (answered by this page's service worker), or call the WebMCP tool ${l.tool} on document.modelContext, or install the same server in Claude Code from the home page.`;
    const a = (href: string, text: string, key: string) => h('li', {}, h('a', { href, class: LINK, 'data-lab-link': key }, text));
    links.replaceChildren(
      a(`#/p/${l.plate}`, `The ${e?.title ?? l.plate} plate`, 'plate'),
      a(`#/ide/${l.plate}`, 'Its code and docs', 'ide'),
      ...(e?.labs ?? []).map((id) => a(`#/lab/${id}`, `The ${id} comparison lab`, `lab-${id}`)),
      a(`${REPO}/blob/main/catalogue/entries/${l.plate}.md`, 'Its catalogue entry', 'entry'),
      ...(l.algorithm ? [a(`${REPO}/tree/main/algorithms/${l.algorithm}`, 'Its algorithm folder', 'algorithm')] : []),
      a(`${base}${toolFile(l.tool)}`, `The ${l.tool} tool`, 'tool'),
      a(`${REPO}/blob/main/${RESTS_ON.adr}`, 'ADR 0026: certified answers', 'adr-0026'),
      a(`${REPO}/blob/main/${RESTS_ON.labsAdr}`, 'ADR 0027: these labs', 'adr-0027'),
      a(`${REPO}/blob/main/${RESTS_ON.rule}`, 'Rule: answers are certified', 'rule'),
      a(`${REPO}/blob/main/${RESTS_ON.labsRule}`, 'Rule: labs on the landing', 'rule-labs'));
  }

  function wire(e: Evaluation): void {
    const l = lab();
    if (!shell || shellLab !== l.id) {
      shell?.destroy();
      shell = mountShell(wireHost, {
        id: 'cert-lab', title: 'POST /mcp · tools/call', tab: 'response', height: 'h-72',
        files: [
          { id: 'request', label: 'request.json', lang: 'json', text: '', attrs: { 'data-lab-request': '', 'aria-label': 'JSON-RPC request' } },
          { id: 'response', label: 'response.json', lang: 'json', text: '', attrs: { 'data-lab-response': '', 'aria-label': 'JSON-RPC response' } },
        ],
      });
      shellLab = l.id;
    }
    if (!last) return;
    let response = last.response;
    if (e.forged) {
      const r = JSON.parse(response);
      r.result.content = [{ type: 'text', text: e.shownText }];
      r.result.structuredContent = e.answer;
      response = JSON.stringify(r);
    }
    shell.setFile('request', last.request);
    shell.setFile('response', response);
  }

  function draw(e: Evaluation): void {
    const l = lab();
    const view = certView(e, state.step);
    // the verdict
    verdict.className = `flex flex-wrap items-center gap-3 p-4 mb-4 border rounded-lg ${e.refusal !== null ? 'border-yellow-300 bg-yellow-50 dark:bg-yellow-950 dark:border-yellow-800' : e.verdict!.ok ? 'border-green-300 bg-green-50 dark:bg-green-950 dark:border-green-800' : 'border-red-300 bg-red-50 dark:bg-red-950 dark:border-red-800'}`;
    const kind = e.refusal !== null ? 'input-refused' : e.verdict!.ok ? 'certified' : 'refused';
    verdict.dataset.labVerdict = kind;
    verdict.replaceChildren(
      h('span', { class: `${BADGE} ${e.refusal !== null ? PLAIN : e.verdict!.ok ? OK : BAD} text-base font-bold`, 'data-lab-verdict-word': '' },
        e.refusal !== null ? 'INPUT REFUSED' : e.verdict!.ok ? 'CERTIFIED' : 'REFUSED'),
      h('span', { class: 'text-sm text-gray-900 dark:text-white', 'data-lab-verdict-detail': '' },
        e.refusal !== null ? `the kernel refused the request before running: ${e.refusal}`
          : e.verdict!.ok ? `${l.tool}'s answer passes its certificate${e.forged ? '' : ', and the kernel\'s own strategy predicts it'}`
            : `the certificate refuses the forged answer (${e.forged?.name ?? 'an answer that is not the kernel\'s'}): ${e.verdict!.reasons.join('; ')}`));
    // the graph and the tables
    const fact = (k: string, v: Node | string, wide = false) => h('div', { class: `min-w-0 ${wide ? 'col-span-full' : ''}` },
      h('dt', { class: 'text-xs font-medium text-gray-500 dark:text-gray-400' }, k), h('dd', { class: 'font-mono text-sm break-all text-gray-900 dark:text-white', 'data-lab-fact': k }, v));
    // a refused input has no facts: the request itself, whole, in the JSON view
    facts.replaceChildren(...(view ? view.facts.map(([k, v]) => fact(k, v)) : [fact('request', new JsonView({ value: e.request, title: 'The refused request', maxHeight: '12rem' }).root, true)]));
    tables.replaceChildren(...(view?.tables ?? []).map((t) => h('div', { class: 'overflow-x-auto', 'data-lab-table': '' },
      h('table', { class: 'w-full text-sm text-left text-gray-700 dark:text-gray-300' },
        h('caption', { class: 'mb-1 text-left text-xs text-gray-600 dark:text-gray-300' }, t.caption),
        h('thead', { class: 'text-xs uppercase bg-gray-50 dark:bg-gray-700' }, h('tr', {}, ...t.head.map((c) => h('th', { scope: 'col', class: 'px-2 py-1' }, c)))),
        h('tbody', {}, ...t.rows.map((r) => h('tr', { class: `border-b dark:border-gray-700 ${ROW[r.state]}`, 'data-row': r.state }, ...r.cells.map((c) => h('td', { class: 'px-2 py-1 font-mono' }, c)))),
          t.more ? h('tr', {}, h('td', { class: 'px-2 py-1 text-xs', colspan: t.head.length }, `… and ${t.more} more`)) : null)))));
    // the stepper
    stepper.hidden = !view || view.events === 0;
    if (view && view.events) {
      stepRange.max = String(view.events - 1);
      stepRange.value = String(state.step >= 0 ? Math.min(state.step, view.events - 1) : view.events - 1);
      eventText.textContent = `event ${Number(stepRange.value) + 1} of ${view.events}: ${view.event}`;
    }
    graphEl.hidden = !view?.graph;
    graphEl.parentElement!.hidden = !view?.graph;
    if (view?.graph) renderGraph(graphEl, view.graph, theme());
    const c = evidenceChart(l, evidence, e);
    chartEl.parentElement!.hidden = !c;
    if (c) renderChart(chartEl, c, theme());
  }

  async function run(): Promise<void> {
    const mine = ++token;
    paint();
    if (!call) {
      call = await makeCall(base, (x) => { last = x; });
      if (mine !== token) return;
    }
    const e = await evaluate(lab(), state, call);
    // a reader who left while the call ran: nothing is drawn into the unmounted lab
    if (mine !== token || alive.signal.aborted) return;
    current = e;
    paint();
    wire(e);
    draw(e);
    showLinks();
    propOut.replaceChildren();
    propBtn.disabled = !evidence;
    root.dataset.labsReady = 'true';
    root.dataset.tool = lab().tool;
    root.dataset.via = last?.via ?? '';
    root.dataset.state = stateQuery(state, labs);
  }

  // Escape closes a maximized lab wherever the focus is; a key pressed inside the lab is never the
  // page's shortcut (R, D, T, the arrows), and the shell and the tabs have handled it by now
  const escape = (ev: KeyboardEvent) => { if (ev.key === 'Escape' && state.max) { ev.preventDefault(); set({ max: false }); } };
  root.addEventListener('keydown', (ev) => { escape(ev); ev.stopPropagation(); });
  window.addEventListener('keydown', escape, { signal: alive.signal });
  const onTheme = new MutationObserver(() => { if (current) draw(current); });
  onTheme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  tabs.addEventListener('keydown', (ev) => {
    const i = labs.findIndex((l) => l.id === state.lab);
    const to = ev.key === 'ArrowRight' ? i + 1 : ev.key === 'ArrowLeft' ? i - 1 : null;
    if (to === null) return;
    ev.preventDefault();
    const l = labs[(to + labs.length) % labs.length];
    set({ lab: l.id, preset: l.presets[0].id, seed: null, lie: false, step: -1 });
    tabBtns.get(l.id)?.focus();
  });

  void run();
  return {
    apply,
    unmount() { alive.abort(); onTheme.disconnect(); disposeChart(graphEl); disposeChart(chartEl); if (play !== null) clearTimeout(play); shell?.destroy(); document.body.classList.remove('overflow-hidden'); root.replaceChildren(); },
  };
}
