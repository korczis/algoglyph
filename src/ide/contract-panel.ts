// The contract panel of the IDE (ADR 0031, rule project.algorithm-contract): what an algorithm
// promises, derived from its compiled contract (algorithms/<id>/contract.json), beside the Rhai the
// reader edits. Three modes over one engine:
//   Run   the edited script runs when asked (button, Ctrl/Cmd-Enter);
//   Live  it runs again, debounced, after every edit or input change;
//   Step  seek and replay the trace the script itself emitted (never synthetic steps).
// The Rhai is re-executed as an AST in the lab module's worker on each run: there is no JIT and no
// compilation step, and the panel says so. Every verdict is the independent oracle's
// (src/contract/registry.mjs), outside the editable script; the script's own check() is shown
// beside it, labelled untrusted. A result computed from other text than the editor holds now is
// marked stale. The draft (source and input) is kept in this browser's localStorage only
// (rule project.user-data-stays-local); nothing is sent anywhere. Flowbite Pro classes throughout.
import { caseLine, judgeCases, judgeRefusals, refusalLine, summarise, summaryLine } from '../contract/cases-view';
import { loadCases, type CasesFile } from '../contract/load';
import { viewFor } from '../contract/views';
import { epistemicStatus } from '../contract/registry.mjs';
import { evaluate, mutate, stamp, type Contract, type Evaluation } from '../contract/run';
import type { LabClient } from '../livebook/client';
import { paperHref } from './links';
import { mountHooks } from './hooks-panel';
import { BADGE } from '../ui/shell-model';
import { BTN, BTN_PRIMARY, h, MUTED, PANEL_H } from './ui';
import { fieldText, fieldValue, typedAsNumbers } from './input-field';

export type Mode = 'run' | 'live' | 'step';

export interface ContractState { mode: Mode; step: number; max: boolean; hooks: string }

export interface PanelHost {
  contract: Contract;
  /** The Rhai as the editor holds it now, and as the repository has it. */
  source(): string;
  original(): string;
  /** Replace the editor's text (a draft, a broken variant, a reset). */
  setSource(text: string): void;
  lab(): LabClient;
  state: ContractState;
  /** The exercise the page's link asks for; '' is none. */
  exercise: string;
  /** The reader opened an exercise: the page writes it into the URL. */
  onExercise(id: string): void;
  /** The panel changed its state (mode, step, maximised): the page writes the URL. */
  onState(s: ContractState): void;
  /** The edited source changed: the page calls the listener the panel registered. */
  onSource(listener: () => void): void;
}

export interface ContractPanel {
  el: HTMLElement;
  setState(s: ContractState): void;
  /** Set up an exercise a link names; a reader's own draft is never replaced by it. */
  openExercise(id: string): void;
  run(): Promise<void>;
  maximised(): boolean;
  restore(): void;
  destroy(): void;
}

const LIVE_DELAY_MS = 350;
const DRAFT_DELAY_MS = 500;
const draftKey = (c: Contract) => `algoglyph:draft:${c.id}:v${c.version}`;
const GOOD = 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
const BAD = 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
const WARN = 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
const NEUTRAL = 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
const INPUT = 'block w-full p-1.5 text-xs font-mono text-gray-900 bg-gray-50 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white';

/** A badge here can hold a sentence, so it wraps on a phone instead of running past the panel. */
const WRAPPING = BADGE.replace('whitespace-nowrap', 'max-w-full');
const badge = (cls: string, text: string, attrs: Record<string, string> = {}) => h('span', { class: `${WRAPPING} ${cls}`, ...attrs }, text);

/** Draft storage: this browser only; a failure (private mode, quota) is silent and the draft is lost, not sent. */
const store = {
  read(k: string): { source: string; input: string } | null {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; }
  },
  write(k: string, v: { source: string; input: string; savedAt: string }) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* the draft is not kept */ } },
  clear(k: string) { try { localStorage.removeItem(k); } catch { /* nothing to clear */ } },
};

export function mountContractPanel(host: PanelHost): ContractPanel {
  const { contract } = host;
  const decl = contract.declarations;
  const c = decl.contract;
  let state = { ...host.state };
  let input: Record<string, unknown> = {};
  let inputText = '{}';
  let current: Evaluation | null = null;
  let seq = 0;
  let started: Promise<void> = Promise.resolve();
  let liveTimer: number | undefined;
  let draftTimer: number | undefined;
  let playTimer: number | undefined;
  let cases: CasesFile | null = null;
  const key = draftKey(contract);

  // ---------- structure ----------
  const modeBtns = (['run', 'live', 'step'] as Mode[]).map((m) => h('button', {
    type: 'button', class: `px-3 py-1.5 text-xs font-medium border border-gray-200 first:rounded-s-lg last:rounded-e-lg aria-pressed:bg-primary-700 aria-pressed:text-white aria-pressed:border-primary-700 bg-white text-gray-900 hover:bg-gray-100 dark:bg-gray-800 dark:text-white dark:border-gray-600 dark:hover:bg-gray-700`,
    'data-contract-mode-button': m, 'aria-pressed': 'false', disabled: m === 'live' && c.runtime.mode !== 'live',
    onclick: () => setMode(m),
  }, m === 'run' ? 'Run' : m === 'live' ? 'Live' : 'Step'));
  const runBtn = h('button', { type: 'button', class: BTN_PRIMARY, 'data-contract-run': '', title: 'Run the edited Rhai (Ctrl/Cmd-Enter)', onclick: () => void run() }, '▶ Run');
  const maxBtn = h('button', { type: 'button', class: BTN, 'data-contract-max': '', 'aria-pressed': 'false', onclick: () => setMax(!state.max) }, 'Maximise');
  const freshBadge = h('span', { 'data-contract-fresh': 'none' });
  const epistemic = h('span', { 'data-epistemic': 'not-verified' });
  const controls = h('div', { class: 'grid grid-cols-2 gap-2', 'data-contract-controls': '' });
  const pre = h('ul', { class: 'space-y-0.5 text-xs', 'data-contract-preconditions': '' });
  const verdict = h('div', { class: 'space-y-1 text-xs', 'data-contract-verdict': 'none', 'aria-live': 'polite' });
  const own = h('p', { class: MUTED, 'data-contract-own-check': 'none' });
  const exercises = h('div', { class: 'flex flex-wrap gap-1.5', 'data-contract-exercises': '' });
  const task = h('p', { class: 'p-2 text-sm text-gray-900 rounded-lg bg-primary-50 dark:bg-gray-700 dark:text-white', role: 'status', 'data-contract-exercise-task': 'none', hidden: true });
  const cases$ = h('div', { class: 'space-y-0.5 text-xs', 'data-contract-cases-result': '' });
  const svgHost = h('div', { class: 'p-2 bg-white border border-gray-200 rounded-lg dark:bg-gray-800 dark:border-gray-700', 'data-contract-preview': '', 'data-contract-svg': '', 'data-fresh': 'false' });
  const slider = h('input', { type: 'range', min: '0', max: '0', value: '0', class: 'w-full', 'data-contract-step': '', 'aria-label': 'Probe to show' }) as HTMLInputElement;
  slider.addEventListener('input', () => { setStep(Number(slider.value)); });
  const stepBack = h('button', { type: 'button', class: BTN, 'data-contract-step-back': '', onclick: () => setStep(state.step - 1) }, '◀ Back');
  const stepNext = h('button', { type: 'button', class: BTN, 'data-contract-step-next': '', onclick: () => setStep(state.step + 1) }, 'Next ▶');
  const playBtn = h('button', { type: 'button', class: BTN, 'data-contract-play': '', onclick: () => togglePlay() }, 'Replay');
  const stepRow = h('div', { class: 'flex flex-wrap items-center gap-2', 'data-contract-step-row': '' }, stepBack, slider, stepNext, playBtn);
  const cap = h('p', { class: 'text-xs text-gray-700 dark:text-gray-300', 'data-contract-caption': '' });
  const draftNote = h('span', { class: MUTED, 'data-contract-draft': 'none' });
  const discardBtn = h('button', { type: 'button', class: BTN, 'data-contract-discard': '', onclick: () => discardDraft() }, 'Discard draft');
  const resetBtn = h('button', { type: 'button', class: BTN, 'data-contract-reset': '', onclick: () => { host.setSource(host.original()); } }, 'Reset to the repository');

  const lean = contract.evidence.lean;
  const evidence = h('details', { class: 'text-xs text-gray-700 dark:text-gray-300', 'data-contract-evidence': '' },
    h('summary', { class: 'cursor-pointer select-none' }, 'Evidence and honesty'),
    h('ul', { class: 'mt-1 space-y-1 list-disc ps-4' },
      h('li', { 'data-contract-lean': c.formal.relation_to_rhai }, lean
        ? `Lean (${lean.file.split('/').at(-1)}): a model proof, ${lean.sorry_free ? 'no sorry' : 'with a sorry'}, built by the pinned compiler in CI (not in your browser). ${contract.epistemics.statement}.`
        : `No Lean file. ${contract.epistemics.statement}.`),
      h('li', {}, c.formal.scope ?? 'The formal scope is not stated.'),
      h('li', { 'data-contract-runtime-note': '' }, `Runtime: the edited script is re-executed as an AST in the lab module (Rust compiled to WebAssembly, in a worker) on every run. It is hot re-execution, not a JIT and not compiled code. Mode: ${c.runtime.mode}.`),
      h('li', {}, 'The judge: ', h('code', {}, contract.registry.oracle), ' over ', h('code', {}, contract.registry.properties.join(', ')), ' and the trace adapter ', h('code', {}, contract.registry.adapter), '; all in src/contract/registry.mjs, outside this script.'),
      h('li', { 'data-contract-digest': contract.digest }, `Contract v${contract.version} ${contract.digest.slice(0, 19)}…, runtime crate ${contract.versions.runtime_crate ?? '?'}, entry schema ${contract.versions.entry_schema}.`),
      h('li', {}, 'Tests: ', contract.evidence.tests.join(', '), '; browser audit ', contract.evidence.e2e, '; gate ', contract.evidence.gate, '.'),
      h('li', {}, 'Your draft stays in this browser (localStorage); nothing is uploaded.')));
  const pedagogy = h('details', { class: 'text-xs text-gray-700 dark:text-gray-300', 'data-contract-pedagogy': '' },
    h('summary', { class: 'cursor-pointer select-none' }, 'What to learn and what goes wrong'),
    h('p', { class: 'mt-1 font-medium' }, 'Objectives'),
    h('ul', { class: 'list-disc ps-4' }, ...decl.pedagogy.objectives.map((o) => h('li', {}, o))),
    h('p', { class: 'mt-1 font-medium' }, 'Common misconceptions'),
    h('ul', { class: 'list-disc ps-4' }, ...decl.pedagogy.misconceptions.map((o) => h('li', {}, o))));

  const hooks = mountHooks({
    contract, source: () => host.source(), input: () => input, lab: () => host.lab(), chosen: state.hooks,
    onChosen: (name) => { if (name !== state.hooks) { state.hooks = name; emit(); render(); } },
  });
  const left = h('div', { class: 'min-w-0 space-y-2' },
    h('div', { class: 'flex flex-wrap items-center gap-2' },
      h('h2', { class: PANEL_H.replace('px-3 py-2', 'py-0') }, `Contract v${contract.version}`),
      h('div', { class: 'inline-flex rounded-lg shadow-sm', role: 'group', 'aria-label': 'Mode' }, ...modeBtns),
      runBtn, resetBtn, maxBtn, h('a', { href: paperHref(contract.id), class: BTN, 'data-contract-paper': '', title: 'Definitions, theorems, evaluation and references' }, 'Paper'), freshBadge, epistemic),
    task, controls, pre, verdict, own,
    h('div', { class: 'space-y-1' }, h('span', { class: MUTED }, 'Exercises: '), exercises),
    h('div', { class: 'flex flex-wrap items-center gap-2' },
      h('button', { type: 'button', class: BTN, 'data-contract-cases': '', onclick: () => void runCases() }, 'Run reference cases'), cases$),
    h('div', { class: 'flex flex-wrap items-center gap-2' }, draftNote, discardBtn),
    pedagogy, evidence);
  const right = h('div', { class: 'min-w-0 space-y-2' }, svgHost, stepRow, cap);
  const el = h('section', {
    class: 'ag-ide-contract min-h-0 max-h-72 overflow-y-auto bg-white border-t border-gray-200 dark:bg-gray-800 dark:border-gray-700',
    'aria-label': 'Algorithm contract', 'data-ide-contract': contract.id, 'data-contract-version': String(contract.version), 'data-contract-mode': state.mode,
  }, h('div', { class: 'grid gap-3 p-3 lg:grid-cols-2' }, left, right), h('div', { class: 'p-3 border-t border-gray-200 dark:border-gray-700' }, hooks.el));

  // ---------- input controls, derived from the package's own reference request ----------
  const fields: { name: string; read(): unknown; set(v: unknown): void }[] = [];
  function buildControls(example: Record<string, unknown>) {
    controls.replaceChildren();
    fields.length = 0;
    for (const [name, v] of Object.entries(example)) {
      const isList = typedAsNumbers(v);
      const id = `contract-in-${name}`;
      const field = h('input', {
        id, class: INPUT, 'data-contract-input': name, type: typeof v === 'number' ? 'number' : 'text',
        'aria-label': `${name}${isList ? ' (comma separated)' : ''}`,
      }) as HTMLInputElement;
      const read = (): unknown => fieldValue(v, field.value);
      const set = (x: unknown) => { field.value = fieldText(v, x); };
      set(v);
      field.addEventListener('input', () => { input = readInput(); onInputChanged(); });
      fields.push({ name, read, set });
      controls.append(h('label', { class: `${Array.isArray(v) ? 'col-span-2' : ''} text-xs text-gray-600 dark:text-gray-400`, for: id }, name, field));
    }
    input = readInput();
    inputText = JSON.stringify(input);
  }
  const readInput = () => Object.fromEntries(fields.map((f) => [f.name, f.read()]));
  function setInput(v: Record<string, unknown>) {
    for (const f of fields) if (f.name in v) f.set(v[f.name]);
    input = readInput();
    inputText = JSON.stringify(input);
  }
  function onInputChanged() {
    inputText = JSON.stringify(input);
    afterEdit();
  }

  // ---------- running ----------
  async function run(): Promise<void> {
    window.clearTimeout(liveTimer);
    const mine = ++seq;
    freshBadge.replaceChildren(badge(WARN, 'running…'));
    // a Run pressed before the reference request is here waits for it: run on nothing, it would be
    // refused, and the request arriving after it would leave the refusal stale for good
    await started;
    if (mine !== seq) return;
    const source = host.source();
    const text = inputText;
    freshBadge.replaceChildren(badge(WARN, 'running…'));
    const e = await evaluate(host.lab(), contract, source, input, text);
    if (mine !== seq) return;
    current = e;
    if (state.mode === 'step' || state.step > e.frames.length) state.step = Math.min(state.step, e.frames.length);
    render();
  }
  const fresh = () => current !== null && current.stamp === stamp(host.source(), inputText);

  function afterEdit() {
    scheduleDraft();
    if (state.mode === 'live') {
      window.clearTimeout(liveTimer);
      liveTimer = window.setTimeout(() => void run(), LIVE_DELAY_MS);
    }
    render();
  }

  async function runCases() {
    cases ??= await loadCases(contract.id);
    cases$.replaceChildren();
    if (!cases) { cases$.textContent = 'no reference cases'; return; }
    const file = cases;
    const verdicts = await judgeCases(contract, file, (input) => evaluate(host.lab(), contract, host.source(), input));
    verdicts.forEach((v, i) => {
      const line = caseLine(v);
      // a case's request becomes the panel's input, so its picture is one click away
      const use = h('button', { type: 'button', class: `${BTN} ms-2 !px-2 !py-0.5`, 'data-contract-use-case': v.id, 'aria-label': `Run ${v.id} in the panel`, onclick: () => void useCase(file.cases[i].input) }, 'Use');
      cases$.append(h('div', { 'data-contract-case': v.id, 'data-state': line.state, 'data-case-certified': line.certified, title: v.why, class: line.state === 'fail' ? 'text-red-700 dark:text-red-400' : 'text-green-700 dark:text-green-400' }, line.text, use));
    });
    const refusals = judgeRefusals(contract, file);
    if (refusals.length) {
      cases$.append(h('div', { class: 'mt-1 font-medium', 'data-contract-refusals': String(refusals.length) }, `${refusals.length} request(s) the preconditions must refuse`));
      for (const v of refusals) {
        const line = refusalLine(v);
        cases$.append(h('div', { 'data-contract-refusal': v.id, 'data-state': line.state, title: v.why, class: line.state === 'fail' ? 'text-red-700 dark:text-red-400' : 'text-green-700 dark:text-green-400' }, line.text));
      }
    }
    const sum = summarise(verdicts);
    const ok = sum.ok && refusals.every((v) => v.message !== null);
    cases$.dataset.summary = ok ? 'ok' : 'fail';
    cases$.prepend(h('div', { class: 'font-medium', 'data-contract-cases-summary': ok ? 'ok' : 'fail' }, summaryLine(sum)));
  }
  async function useCase(v: unknown) {
    setInput(v as Record<string, unknown>);
    onInputChanged();
    await run();
  }

  // ---------- state ----------
  const emit = () => host.onState({ ...state });
  function setMode(m: Mode) {
    if (m === 'live' && c.runtime.mode !== 'live') return;
    state.mode = m;
    stopPlay();
    emit();
    render();
    if (m === 'live') void run();
  }
  function setMax(on: boolean) { state.max = on; emit(); render(); }
  function setStep(n: number) {
    const last = current?.frames.length ?? 0;
    state.step = Math.max(0, Math.min(n, last));
    emit();
    render();
  }
  function togglePlay() {
    if (playTimer) { stopPlay(); return; }
    const last = current?.frames.length ?? 0;
    if (!last) return;
    if (state.step >= last) state.step = 0;
    playBtn.textContent = 'Pause';
    playTimer = window.setInterval(() => {
      if (state.step >= (current?.frames.length ?? 0)) { stopPlay(); return; }
      setStep(state.step + 1);
    }, 600);
  }
  function stopPlay() {
    if (playTimer) window.clearInterval(playTimer);
    playTimer = undefined;
    playBtn.textContent = 'Replay';
  }

  // ---------- the draft: this browser only ----------
  function scheduleDraft() {
    window.clearTimeout(draftTimer);
    draftTimer = window.setTimeout(saveDraft, DRAFT_DELAY_MS);
  }
  function cancelDraft(): boolean {
    const waiting = draftTimer !== undefined;
    window.clearTimeout(draftTimer);
    draftTimer = undefined;
    return waiting;
  }
  function saveDraft() {
    draftTimer = undefined;
    const source = host.source();
    const original = host.original();
    if (source === original && JSON.stringify(input) === JSON.stringify(exampleInput)) { store.clear(key); draftNote.dataset.contractDraft = 'none'; draftNote.textContent = 'No local draft: the script is the repository\'s.'; return; }
    store.write(key, { source, input: inputText, savedAt: new Date().toISOString() });
    draftNote.dataset.contractDraft = 'saved';
    draftNote.textContent = 'Draft saved in this browser only.';
  }
  function discardDraft() {
    store.clear(key);
    host.setSource(host.original());
    setInput(exampleInput);
    draftNote.dataset.contractDraft = 'none';
    draftNote.textContent = 'Draft discarded.';
    render();
  }
  let exampleInput: Record<string, unknown> = {};

  // ---------- rendering ----------
  const badgeFor = (cls: string, text: string, attrs: Record<string, string> = {}) => badge(cls, text, attrs);
  function render() {
    el.dataset.contractMode = state.mode;
    el.toggleAttribute('data-max', state.max);
    el.classList.toggle('!fixed', state.max);
    el.classList.toggle('inset-0', state.max);
    el.classList.toggle('z-[70]', state.max);
    // open hooks need room for the editor and its report side by side; the section gives way before
    // the algorithm's own source does, which keeps its least height
    el.classList.toggle('max-h-72', !state.max && !state.hooks);
    el.classList.toggle('max-h-[60vh]', !state.max && Boolean(state.hooks));
    el.classList.toggle('max-h-none', state.max);
    maxBtn.setAttribute('aria-pressed', String(state.max));
    maxBtn.textContent = state.max ? 'Restore (Esc)' : 'Maximise';
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.contractModeButton === state.mode)));
    stepRow.classList.toggle('hidden', state.mode !== 'step');
    const isFresh = fresh();
    el.dataset.contractFresh = String(isFresh);
    freshBadge.dataset.contractFresh = current ? String(isFresh) : 'none';
    freshBadge.replaceChildren(current
      ? (isFresh ? badgeFor(GOOD, 'fresh: computed from this text') : badgeFor(WARN, 'stale: edited since the last run', { 'data-stale': '' }))
      : badgeFor(NEUTRAL, 'not run yet'));

    // preconditions, judged on the current input whether or not it has run
    const failing = new Map((current?.failures ?? []).map((f) => [f.validator, f.message]));
    pre.replaceChildren(...c.preconditions.map((p) => {
      const bad = failing.get(p.id);
      return h('li', { 'data-precondition': p.id, 'data-state': bad ? 'fail' : 'ok', class: bad ? 'text-red-700 dark:text-red-400' : 'text-gray-700 dark:text-gray-300' },
        `${bad ? '✗' : '✓'} ${p.statement}${bad ? ` Refused: ${bad}.` : ''}`);
    }));

    // the verdict: the oracle's, never the script's
    const v = current?.verdict ?? null;
    verdict.dataset.contractVerdict = !current ? 'none' : current.status === 'ok' ? (v!.ok ? 'ok' : 'violated') : current.status;
    verdict.dataset.fresh = String(isFresh);
    verdict.replaceChildren();
    if (!current) verdict.append(h('p', { class: MUTED }, 'Run the script to be judged by the independent oracle.'));
    else if (current.status !== 'ok') verdict.append(h('p', { class: 'text-red-700 dark:text-red-400', role: 'alert', 'data-contract-error': current.status }, current.status === 'precondition' ? `Not run: ${current.message}` : `The script did not run: ${current.message}`));
    else if (v!.ok) verdict.append(badgeFor(GOOD, `Oracle: all ${c.properties.length} properties hold`), h('span', { class: MUTED }, ` ${isFresh ? '' : '(for the previous run)'}`));
    else {
      verdict.append(badgeFor(BAD, `Oracle: ${v!.violations.length} invariant${v!.violations.length === 1 ? '' : 's'} violated${isFresh ? '' : ' (previous run)'}`));
      for (const x of v!.violations) verdict.append(h('p', { 'data-violation': x.property, class: 'text-red-700 dark:text-red-400' }, h('strong', {}, x.property), `: ${x.message}`));
    }
    own.dataset.contractOwnCheck = current?.ownCheck === true ? 'passed' : current?.ownCheck === false ? 'failed' : 'none';
    own.textContent = current?.status === 'ok'
      ? `The script's own check(): ${current.ownCheck === true ? 'passed' : current.ownCheck === false ? 'failed' : 'absent'}. It is part of the editable script, so it is not trusted; the oracle above is.`
      : '';

    // what is established: the epistemic status, only for a fresh result
    const status = epistemicStatus({
      formal: lean ? { relation_to_rhai: c.formal.relation_to_rhai, proved: lean.sorry_free } : null,
      oracleOk: current?.status === 'ok' && isFresh ? v!.ok : null,
    });
    epistemic.dataset.epistemic = status.id;
    epistemic.replaceChildren(badgeFor(status.id === 'not-verified' ? NEUTRAL : GOOD, status.label));
    if (current?.status === 'ok' && !v!.ok && isFresh) epistemic.replaceChildren(badgeFor(BAD, 'Implementation violates the contract'));

    // the visualisation, from the script's own trace
    const frames = current?.frames ?? [];
    const upto = state.mode === 'step' ? state.step : frames.length;
    slider.max = String(frames.length);
    slider.value = String(state.step);
    stepBack.disabled = state.step <= 0;
    stepNext.disabled = state.step >= frames.length;
    svgHost.dataset.fresh = String(isFresh && current?.status === 'ok');
    svgHost.dataset.stamp = current?.stamp ?? '';
    svgHost.dataset.contractFrames = String(frames.length);
    svgHost.dataset.contractShown = String(Math.min(upto, frames.length));
    if (current?.status === 'ok' && current.frameError) {
      svgHost.innerHTML = '';
      svgHost.append(h('p', { class: 'text-xs text-red-700 dark:text-red-400', role: 'alert', 'data-contract-trace-error': '' }, `The trace cannot be drawn: ${current.frameError}`));
    } else if (current?.status === 'ok') {
      svgHost.innerHTML = viewFor(contract.registry.adapter).svg(input, frames, upto);
    } else {
      svgHost.replaceChildren(h('p', { class: MUTED, 'data-contract-empty': '' }, current ? 'Nothing to draw: the run was refused.' : 'Run the script: the picture is drawn from the trace it emits.'));
    }
    cap.textContent = current?.status === 'ok' && !current.frameError ? viewFor(contract.registry.adapter).caption(frames, state.step, state.mode, c.walk?.stepWord) : '';
  }

  // exercises are derived from the contract's pedagogy
  for (const ex of decl.pedagogy.exercises) {
    exercises.append(h('button', {
      type: 'button', class: BTN, 'data-contract-exercise': ex.id, title: ex.prompt,
      onclick: () => { setUp(ex); host.onExercise(ex.id); },
    }, ex.id));
  }
  /** The exercise as its author describes it: the changed script, the input and what to do. */
  function setUp(ex: (typeof decl.pedagogy.exercises)[number]) {
    host.setSource(mutate(host.original(), ex.mutations ?? []));
    if (ex.input && typeof ex.input === 'object') setInput(ex.input as Record<string, unknown>);
    say(ex.id, `${ex.prompt}${ex.mutations?.length ? ' The script is already changed; press Run.' : ''}`);
    render();
  }
  function say(state: string, text: string) {
    task.hidden = false;
    task.dataset.contractExerciseTask = state;
    task.textContent = text;
  }
  /** The editor holds the repository's script or an exercise's, so nothing of the reader's is lost. */
  const untouched = () => host.source() === host.original()
    || decl.pedagogy.exercises.some((x) => mutate(host.original(), x.mutations ?? []) === host.source());
  function openExercise(id: string) {
    const ex = decl.pedagogy.exercises.find((x) => x.id === id);
    if (!ex) say('unknown', `This algorithm has no exercise '${id}'. The ones it has are listed below.`);
    else if (!untouched()) say('kept-draft', `Your own changes are open, so the exercise '${id}' was not set up over them. Press it below to replace them.`);
    else setUp(ex);
  }

  // ---------- start: derive the controls, restore a draft, draw ----------
  async function start() {
    const env = await host.lab().ask({ op: 'eval', script: `${host.original()}\nexample()` });
    exampleInput = env.ok ? ((env.result as { value: Record<string, unknown> }).value ?? {}) : {};
    buildControls(exampleInput);
    const draft = store.read(key);
    if (draft && (draft.source !== host.original() || draft.input !== JSON.stringify(exampleInput))) {
      try { setInput(JSON.parse(draft.input)); } catch { /* the draft's input is unreadable: keep the example */ }
      if (draft.source !== host.source()) host.setSource(draft.source);
      // putting the draft back is not an edit: nothing to save, and the note stays
      cancelDraft();
      draftNote.dataset.contractDraft = 'restored';
      draftNote.textContent = 'Draft restored from this browser (never uploaded).';
    } else {
      draftNote.textContent = 'No local draft: the script is the repository\'s.';
    }
    // setSource dispatches editor changes synchronously. Listening during restoration
    // would overwrite the draft timestamp and turn the restored notice into a save.
    host.onSource(afterEdit);
    el.dataset.contractReady = 'true';
    render();
    if (host.exercise) openExercise(host.exercise);
    if (state.mode !== 'run') void run();
    // a link to a hook file opens it and runs it on the reference request
    if (state.hooks) { await hooks.choose(state.hooks); hooks.el.scrollIntoView({ block: 'start' }); await hooks.run(); }
  }
  started = start();

  return {
    el,
    setState(s) {
      const modeChanged = s.mode !== state.mode;
      state = { ...s };
      render();
      if (modeChanged && s.mode === 'live') void run();
    },
    openExercise(id) { void started.then(() => openExercise(id)); },
    run,
    maximised: () => state.max,
    restore: () => setMax(false),
    // an edit made just before the reader leaves is kept too
    destroy() { window.clearTimeout(liveTimer); if (cancelDraft()) saveDraft(); stopPlay(); seq++; hooks.destroy(); el.remove(); },
  };
}
