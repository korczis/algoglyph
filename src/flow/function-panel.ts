// The Code tab of a function block: the site's Rhai editor (highlighting, completion, the first
// error underlined, formatting) over the block's source. A pause in typing derives the contract in
// the lab, and a contract that holds becomes the block's: its ports, its controls and the run
// follow. While the text does not hold, the block keeps the last function that did. Code that came
// with a document is read-only until the reader allows it: deriving a contract runs the function's
// own example, so nothing of it runs before.
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { formatEditor, rhaiAssist } from '../ide/rhai-assist';
import { cellEditor, type CellEditor } from '../livebook/editor';
import type { LabRequest } from '../livebook/lab';
import { h } from '../core/dom';
import { BACKENDS, describe, isTrusted, trust, trustKey, type Contract, type FunctionState } from './function';
import { envelope } from './lab';

/** Milliseconds of quiet before a changed source becomes the block's. */
const QUIET = 300;

/** A text not yet the block's, and the source it was typed over. */
export interface Draft { of: string; text: string }

export interface FunctionPanelHost {
  state(): FunctionState;
  /** Hands the store the block's next state; what it answers is shown. */
  redefine(state: FunctionState, session: string): { ok: true; dropped?: string[] } | { ok: false; reason: string };
  /** The reader wrote or allowed this digest: keep it, in place of `instead` (the text before it). */
  allowed(key: string, instead?: string): void;
  run(): void;
  /** The text left unfinished in this node's editor, kept while the studio is open. */
  draft: { read(): Draft | undefined; write(d: Draft | undefined): void };
  classes: { button: string; primary: string; muted: string; /** What the panel stands on when it fills the screen. */ surface: string };
}

export interface FunctionPanel { el: HTMLElement; /** The store's source changed elsewhere (undo, an import). */ sync(): void; destroy(): void }

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const contractLine = (c: Contract): string =>
  `${many(c.inputs.length, 'input')}, ${many(c.outputs.length, 'output')}, ${many(c.params.length, 'control')}`;

export function mountFunctionPanel(host: FunctionPanelHost): FunctionPanel {
  let editor: CellEditor | null = null;
  let timer = 0;
  let job: AbortController | null = null;
  let session = 0;
  /** The digest this sitting kept last: each pause in typing replaces it, so a reader's list holds
   * what they wrote, not every version on the way. */
  let kept: string | undefined;
  /** The source the editor was opened on, or made: only another one replaces the reader's text. */
  let known = '';
  const says = h('p', { class: 'text-xs break-words text-gray-700 dark:text-gray-300', role: 'status', 'data-flow-code-status': 'idle' });
  const say = (kind: 'ok' | 'error' | 'busy' | 'ask', text: string) => { says.dataset.flowCodeStatus = kind; says.textContent = text; };
  const box = h('div', { class: 'min-w-0' });
  const bar = h('div', { class: 'flex flex-wrap items-center gap-2' });
  const el = h('div', { class: `space-y-2 overflow-auto ${host.classes.surface}`, 'data-flow-code': true }, bar, says, box);
  const send = (req: LabRequest) => envelope('functions', req);

  async function derive(source: string) {
    job?.abort();
    const mine = job = new AbortController();
    const { backend } = host.state();
    say('busy', 'Reading the function…');
    try {
      const contract = await describe(backend, source, mine.signal);
      if (mine.signal.aborted) return;
      const key = trustKey({ backend, source });
      if (!isTrusted({ backend, source })) {
        trust(key);
        host.allowed(key, kept);
        kept = key;
      }
      known = source;
      host.draft.write(undefined);
      const r = host.redefine({ backend, source, contract }, `code-${session}`);
      if (!r.ok) say('error', r.reason);
      else say('ok', `${contractLine(contract)}.${r.dropped ? ` Disconnected, the types no longer fit: ${r.dropped.join(', ')}. Undo restores it.` : ''}`);
    } catch (e) {
      if (!mine.signal.aborted) say('error', `${(e as Error).message}. The block still runs its last working version.`);
    }
  }

  function changed(text: string) {
    window.clearTimeout(timer);
    job?.abort();
    const { source } = host.state();
    host.draft.write(text === source ? undefined : { of: source, text });
    if (text === source) { say('ok', `${contractLine(host.state().contract)}.`); return; }
    timer = window.setTimeout(() => void derive(text), QUIET);
  }

  function open() {
    const state = host.state();
    const free = isTrusted(state);
    const left = host.draft.read();
    const text = free && left?.of === state.source ? left.text : state.source;
    known = state.source;
    editor?.destroy();
    editor = cellEditor({
      doc: text, lang: 'rhai', label: `Source of ${state.contract.title}`, placeholder: '// fn run(input) { … }',
      onChange: changed, onRun: host.run,
      names: () => [...host.state().contract.inputs, ...host.state().contract.params].map((p) => {
        const field = 'key' in p ? p.key : p.from ?? p.id;
        return { label: `input.${field}`, detail: p.kind };
      }),
      // readable, selectable and focusable, but not editable, until the reader allows it
      extensions: [...(free ? [] : [EditorState.readOnly.of(true)]), EditorView.contentAttributes.of({ 'data-flow-code-editor': '' }), rhaiAssist({ ask: send })],
    });
    box.replaceChildren(editor.el);
    session++;
    kept = undefined;
    const { button, primary, muted } = host.classes;
    bar.replaceChildren(h('span', { class: `flex-1 text-xs ${muted}` }, BACKENDS.get(state.backend)!.title), free
      ? h('button', { type: 'button', class: button, title: 'Format (Shift-Alt-F)', 'data-flow-code-format': true, onclick: () => void formatEditor(editor!.view, send) }, 'Format')
      : h('button', {
        type: 'button', class: primary, 'data-flow-code-allow': true,
        onclick: () => { const key = trustKey(host.state()); trust(key); host.allowed(key); open(); host.run(); },
      }, 'Allow this code to run'));
    if (text !== state.source) changed(text);
    else if (free) say('ok', `${contractLine(state.contract)}.`);
    else say('ask', 'This code came with the document and has not run. It has no network and no files; read it, then allow it.');
  }

  open();
  return {
    el,
    sync() {
      const state = host.state();
      if (state.source === known) return;
      window.clearTimeout(timer);
      job?.abort();
      open();
    },
    destroy() {
      window.clearTimeout(timer);
      job?.abort();
      editor?.destroy();
      editor = null;
    },
  };
}
