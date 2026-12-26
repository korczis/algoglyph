// The hooks of the contract panel (ADR 0041, rule project.modules-take-hooks): a small editor for
// Rhai that runs on the algorithm's own events (src/paper/hooks.ts), with the hook files the
// repository ships as starting points. It runs the script and the request the panel holds now, and
// shows the report beside the oracle's verdict on the answer the hooks could not touch.
import { hookFiles, kindsOf, runHooked } from '../paper/hooks';
import type { Contract } from '../contract/run';
import type { LabClient } from '../livebook/client';
import { EditorView } from '@codemirror/view';
import { cellEditor } from '../livebook/editor';
import { mountJsonView, type JsonView } from '../ui/json-view';
import { codeBlock } from '../ui/shell';
import { formatEditor, rhaiAssist } from './rhai-assist';
import { BTN, BTN_PRIMARY, h, MUTED } from './ui';

export interface HooksHost {
  contract: Contract;
  source(): string;
  input(): unknown;
  lab(): LabClient;
  /** The hook file named in the URL; '' when the section is closed. */
  chosen: string;
  onChosen(name: string): void;
}

export interface HooksPanel { el: HTMLElement; destroy(): void; run(): Promise<void>; choose(name: string): Promise<void> }

const REFERENCE: [string, string][] = [
  ['before(input)', 'returns the request the algorithm gets'],
  ['start()', 'returns the map the other hooks share as this'],
  ['on_event(event)', 'every row of the trace, in order'],
  ['on_<kind>(event)', 'only the rows whose event is that kind'],
  ['after(input, output)', 'returns the report'],
];

export function mountHooks(host: HooksHost): HooksPanel {
  const files = hookFiles(host.contract.id);
  let seq = 0;
  let chosen = '';
  /** What the last run's events are called and hold: what the next hook can name. */
  let kinds: string[] = [];
  let fields: string[] = [];
  const editor = cellEditor({
    doc: '', lang: 'rhai', label: 'Hooks in Rhai', placeholder: '// fn on_event(event) { … }',
    names: () => [
      ...[...REFERENCE.filter(([f]) => !f.includes('<')), ...kinds.map((k) => [`on_${k}(event)`, `each ${k} event`] as [string, string])]
        .map(([f, says]) => ({ label: f.split('(')[0], detail: says, apply: `fn ${f} {\n    \n}` })),
      ...fields.map((f) => ({ label: `event.${f}`, detail: 'a field of this run\'s events' })),
    ],
    onRun: () => void run(),
    extensions: [
      EditorView.contentAttributes.of({ 'data-hooks-editor': '' }),
      rhaiAssist({ ask: (r) => host.lab().ask(r), known: () => REFERENCE.map(([f, doc]) => ({ name: f.split('(')[0], params: f.slice(f.indexOf('(') + 1, -1).split(', ').filter(Boolean), line: 0, doc })) }),
    ],
  });
  const text = () => editor.view.state.doc.toString();
  const result = h('div', { class: 'min-w-0 space-y-1 text-xs text-gray-700 dark:text-gray-300', 'data-hooks-result': 'none', 'aria-live': 'polite' });
  const buttons = files.map((f) => h('button', { type: 'button', class: `${BTN} aria-pressed:bg-primary-700 aria-pressed:text-white`, 'aria-pressed': 'false', 'data-hooks-file': f.name, title: f.path, onclick: () => void choose(f.name).then(run) }, f.title));
  const el = h('details', { class: 'text-xs text-gray-700 dark:text-gray-300', 'data-hooks': host.contract.id },
    h('summary', { class: 'cursor-pointer select-none font-medium' }, 'Hook into it with Rhai'),
    h('p', { class: 'mt-1' }, 'Your functions are called on this run: before it, on each event and after it. Every one is optional, nothing is compiled or uploaded, and the oracle still judges the answer.'),
    h('div', { class: 'flex flex-wrap items-center gap-1.5 my-2' }, h('span', { class: MUTED }, 'Start from: '), ...buttons, h('button', { type: 'button', class: BTN_PRIMARY, 'data-hooks-run': '', title: 'Run with these hooks (Ctrl/Cmd-Enter)', onclick: () => void run() }, '▶ Run hooks'),
      h('button', { type: 'button', class: BTN, 'data-hooks-format': '', title: 'Format (Shift-Alt-F)', onclick: () => void formatEditor(editor.view, (r) => host.lab().ask(r)) }, 'Format')),
    h('div', { class: 'grid gap-3 lg:grid-cols-2' }, h('div', { class: 'min-w-0' }, editor.el), result),
    h('details', { class: 'mt-2' },
      h('summary', { class: 'cursor-pointer select-none' }, 'The hooks you can write'),
      h('dl', { class: 'mt-1 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3' }, ...REFERENCE.flatMap(([f, says]) => [h('dt', {}, h('code', {}, f)), h('dd', {}, says)])))) as HTMLDetailsElement;
  el.addEventListener('toggle', () => {
    if (!el.open) { chosen = ''; host.onChosen(''); } else if (!chosen && files.length) void choose(files[0].name);
  });

  async function choose(name: string): Promise<void> {
    const file = files.find((f) => f.name === name);
    if (!file || name === chosen) return;
    chosen = name;
    const source = await file.source();
    if (chosen !== name) return;
    editor.set(source);
    el.open = true;
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.hooksFile === name));
    host.onChosen(name);
  }

  let view: JsonView | null = null;
  async function run(): Promise<void> {
    const mine = ++seq;
    result.dataset.hooksResult = 'running';
    result.replaceChildren('Running…');
    const r = await runHooked(host.lab(), host.contract, host.source(), text(), host.input());
    if (mine !== seq) return;
    result.dataset.hooksResult = r.ok ? (r.verdict?.ok ? 'ok' : 'violated') : 'error';
    if (!r.ok) {
      result.replaceChildren(h('p', { class: 'text-red-700 dark:text-red-400', role: 'alert' }, r.message));
      return;
    }
    const rows = r.output?.[host.contract.declarations.contract.trace.path];
    kinds = kindsOf(rows);
    const first = Array.isArray(rows) ? rows[0] : null;
    fields = first && typeof first === 'object' && !Array.isArray(first) ? Object.keys(first) : [];
    const report = h('div', {});
    view?.destroy();
    view = mountJsonView(report, { value: r.report ?? null, title: 'Report', maxHeight: '15rem', attrs: { 'data-hooks-report': '' } });
    result.replaceChildren(
      h('p', { class: r.verdict!.ok ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400' }, r.verdict!.ok
        ? 'Oracle: every property of the answer still holds.'
        : `Oracle: ${r.verdict!.violations.map((v) => `${v.property}: ${v.message}`).join('; ')}`),
      h('p', { class: MUTED }, `${r.frames.length} events; called: ${r.called.join(', ') || 'nothing'}.`),
      ...r.notes.map((n) => h('p', { class: 'text-yellow-800 dark:text-yellow-300', 'data-hooks-note': '' }, n)),
      report,
      ...(r.prints.length ? [codeBlock(r.prints.join('\n'), 'text', { label: 'Printed', attrs: { 'data-hooks-prints': '' } })] : []));
  }
  return { el, run, choose, destroy: () => { seq++; view?.destroy(); editor.destroy(); } };
}
