// The JSON view as an editor of a tool's arguments (issue #55): what the tool's own input schema
// names is offered while typing (Ctrl-Space or Suggest anywhere), and what the schema refuses is
// underlined at its place and listed below, each entry leading to it. Everything shown comes from
// the schema it is given (src/ui/schema-model.ts); no tool and no field is named here. It advises
// and never stops a call: the tool itself is the judge, and its own refusal is shown where the
// answer is. A schema that says nothing about the arguments leaves the editor plain, and it says so.
// Mounted by src/ui/schema-field.ts, the field of #/mcp and #/workflow, which loads this file when
// the reader comes to it.
import { autocompletion, completionStatus, startCompletion, type Completion, type CompletionContext } from '@codemirror/autocomplete';
import { RangeSetBuilder, StateEffect, StateField, type EditorState } from '@codemirror/state';
import { Decoration, EditorView } from '@codemirror/view';
import { BTN, h } from '../core/dom';
import { parseJson, sameValue } from './json-model';
import { JsonView, type JsonViewOptions } from './json-view';
import { caretAt, choices, edit, MAX_PROBLEMS, problems, rangeOf, readDoc, usable, type Choice, type Problem, type Schema } from './schema-model';

interface Judged { schema: Schema | null; found: (Problem & { from: number; to: number })[]; error: string | null }

const setSchema = StateEffect.define<Schema | null>();
function judge(state: EditorState, schema: Schema | null): Judged {
  const doc = state.doc.toString();
  const p = parseJson(doc);
  if (!p.ok || !schema) return { schema, found: [], error: p.ok ? null : p.error };
  const tree = readDoc(doc);
  return { schema, error: null, found: problems(schema, p.value).map((x) => ({ ...x, ...rangeOf(tree, x) })) };
}
const judged = StateField.define<Judged>({
  create: (state) => judge(state, null),
  update(was, tr) {
    const set = tr.effects.find((e) => e.is(setSchema));
    return set || tr.docChanged ? judge(tr.state, set ? set.value : was.schema) : was;
  },
  provide: (f) => EditorView.decorations.from(f, ({ found }) => {
    const b = new RangeSetBuilder<Decoration>();
    for (const x of [...found].sort((p, q) => p.from - q.from || p.to - q.to)) b.add(x.from, x.to, Decoration.mark({ class: 'ag-json-refused', attributes: { title: x.message } }));
    return b.finish();
  }),
});

/** Write the choice where the caret is now, then offer what comes next. */
function apply(view: EditorView, c: Completion & { choice?: Choice }): void {
  const doc = view.state.doc.toString();
  const at = caretAt(doc, view.state.selection.main.head)!;
  const e = edit(doc, at, c.choice!);
  view.dispatch({ changes: { from: e.from, to: e.to, insert: e.insert }, selection: { anchor: e.caret }, userEvent: 'input.complete', scrollIntoView: true });
  if (e.more) startCompletion(view);
}

function complete(ctx: CompletionContext) {
  const { schema } = ctx.state.field(judged);
  const doc = ctx.state.doc.toString();
  const at = schema && caretAt(doc, ctx.pos);
  // unasked, only inside a token: not on a space, nor after a value is finished
  if (!at || (!ctx.explicit && (at.from === ctx.pos || (at.to === ctx.pos && doc[ctx.pos - 1] === '"' && at.to - at.from > 1)))) return null;
  // asked for on a finished token, its alternatives are offered, not only what matches it
  const finished = at.from < at.to && parseJson(doc.slice(at.from, at.to)).ok;
  const quoted = at.kind === 'key' && doc[at.from] === '"' && at.from < ctx.pos;
  return {
    from: at.from + Number(quoted),
    options: choices(schema, doc, at).map((c, i) => ({ label: c.label, detail: c.detail, info: c.info, type: at.kind === 'key' ? 'property' : 'constant', boost: -i, choice: c, apply })),
    ...(finished ? { filter: false } : { validFor: /^"?[\w.+-]*$/ }),
  };
}

/** The open list of choices, given a place in the tab order once it is drawn. */
const REACH = {
  read: (view: EditorView) => view.dom.querySelector<HTMLElement>('.cm-tooltip-autocomplete > ul'),
  write: (list: HTMLElement | null) => { if (list) list.tabIndex = 0; },
};

export interface SchemaEditorOptions extends Pick<JsonViewOptions, 'title' | 'text' | 'contentAttrs' | 'maxHeight' | 'mode' | 'onRun'> {
  /** The reader changed the document's value (never the page's own set, nor the same value laid out in another mode). */
  onEdit?(): void;
}

let ids = 0;

export class SchemaEditor {
  readonly root: HTMLElement;
  readonly json: JsonView;
  private name = '';
  private writing = false;
  private shown = '';
  private readonly status = h('p', { id: `schema-status-${++ids}`, class: 'min-w-0 text-sm text-gray-600 dark:text-gray-400', role: 'status', 'data-schema-status': 'plain' });
  // Tab indents here, as in every code editor: a reader on the keyboard is told how to leave
  private readonly keys = h('p', { id: `schema-keys-${ids}`, class: 'sr-only' }, 'Ctrl-Space suggests names and values. Tab indents: press Escape, then Tab, to leave the editor.');
  private readonly list = h('ul', { class: 'mt-2 space-y-1', 'data-schema-problems': '' });
  private readonly suggest = h('button', { type: 'button', class: `${BTN} min-h-11 shrink-0`, 'data-schema-suggest': '', title: 'Ctrl-Space in the editor', onclick: () => this.offer() }, 'Suggest');

  constructor(o: SchemaEditorOptions) {
    this.json = new JsonView({
      ...o, editable: true,
      extensions: [
        judged, autocompletion({ override: [complete], icons: false }),
        EditorView.contentAttributes.of((v) => ({ 'aria-describedby': `${this.status.id} ${this.keys.id}`, 'aria-invalid': String(this.refused(v.state)) })),
        EditorView.updateListener.of((u) => {
          if (u.docChanged || u.transactions.some((t) => t.effects.some((e) => e.is(setSchema)))) this.say(u.state);
          // a list longer than its box scrolls, so the keyboard may reach it (as the JSON view's scroller)
          if (completionStatus(u.state) === 'active') u.view.requestMeasure(REACH);
        }),
      ],
      onChange: (text) => { const was = this.shown; this.shown = text; if (!this.writing && !sameValue(was, text)) o.onEdit?.(); },
    });
    this.shown = this.text();
    this.root = h('div', { class: 'min-w-0', 'data-schema-editor': '' }, this.json.root,
      h('div', { class: 'flex flex-wrap items-center gap-3 mt-2' }, this.suggest, this.status), this.list, this.keys);
    this.say(this.json.view.state);
  }

  /** The input schema the document is held to, and the tool it belongs to. */
  setSchema(schema: unknown, name: string): void {
    this.name = name;
    this.json.view.dispatch({ effects: setSchema.of(usable(schema)) });
  }
  /** Show a value the page gives; the reader's edits are told by onEdit, this is not one. */
  set(value: unknown): void {
    this.writing = true;
    try { this.json.set(value); } finally { this.writing = false; }
  }
  text(): string { return this.json.text(); }
  /** Take the focus with this selection of the document, as the textarea it replaces had them. */
  focusAt(from: number, to: number): void {
    const end = this.json.view.state.doc.length;
    this.json.view.dispatch({ selection: { anchor: Math.min(from, end), head: Math.min(to, end) } });
    this.json.view.focus();
  }
  destroy(): void { this.json.destroy(); }

  private refused(state: EditorState): boolean { const j = state.field(judged); return j.error !== null || j.found.length > 0; }
  /** The document as text, for the caret: the tree has none. */
  private write(): EditorView {
    if (this.json.mode === 'tree') this.json.setMode('pretty', true);
    this.json.view.focus();
    return this.json.view;
  }
  private offer(): void { startCompletion(this.write()); }
  private go(i: number): void {
    const view = this.write();
    const x = view.state.field(judged).found[i];
    view.dispatch({ selection: { anchor: x.from, head: x.to }, effects: EditorView.scrollIntoView(x.from, { y: 'center' }) });
  }
  private say(at: EditorState): void {
    const { schema, found, error } = at.field(judged);
    const state = !schema ? 'plain' : error !== null ? 'unread' : found.length ? 'refused' : 'accepted';
    this.status.dataset.schemaStatus = state;
    this.suggest.hidden = !schema;
    this.status.textContent = {
      plain: this.name ? `No usable input schema for ${this.name}: a plain JSON editor, nothing suggested or checked.` : '',
      unread: 'Not JSON yet: checked against the input schema once it parses.',
      refused: `The input schema of ${this.name} refuses ${found.length === 1 ? '1 value' : `${found.length}${found.length === MAX_PROBLEMS ? ' or more' : ''} values`}:`,
      accepted: `Fits the input schema of ${this.name}.`,
    }[state];
    this.list.replaceChildren(...found.map((x, i) => h('li', {}, h('button', {
      type: 'button', class: 'w-full min-h-11 px-3 py-2 text-sm text-left break-words text-red-800 rounded-lg bg-red-50 hover:underline focus:ring-2 focus:ring-red-400 dark:bg-gray-700 dark:text-red-300',
      'data-schema-problem': '', onclick: () => this.go(i),
    }, x.message))));
  }
}

/** Mount an editor into `host` (its children replaced). */
export function mountSchemaEditor(host: HTMLElement, o: SchemaEditorOptions): SchemaEditor {
  const e = new SchemaEditor(o);
  host.replaceChildren(e.root);
  return e;
}
