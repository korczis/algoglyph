// The field a reader edits a tool's arguments in (issue #55), on #/mcp and #/workflow: a plain
// textarea from the first moment, replaced by the schema editor (src/ui/schema-editor.ts) when the
// reader comes near it, so a page opened for something else never loads the editor's code. What is
// typed, the focus and the caret carry over. If the code cannot load the textarea stays and says
// so: it is edited, read and run the same, without suggestions or marks.
import { h, INPUT } from '../core/dom';
import { EMPTY, parseJson, prettyJson, storedMode } from './json-model';
import type { SchemaEditor, SchemaEditorOptions } from './schema-editor';

/** How far below or above the viewport the field starts to load its editor. */
const NEAR = '200px 0px';
/** The textarea's status: `loading` waits for the reader or the code, `failed` stays a textarea. */
type State = 'loading' | 'failed';

export interface SchemaFieldOptions extends SchemaEditorOptions { title: string }

export class SchemaField {
  private editor: SchemaEditor | null = null;
  private schema: { schema: unknown; name: string } | null = null;
  /** The value the page gave last, until the reader edits it: shown in the reader's own JSON mode. */
  private given: { value: unknown } | null = null;
  private asked = false;
  private gone = false;
  private readonly note = h('p', { class: 'mt-2 text-sm text-gray-600 dark:text-gray-400', role: 'status', 'data-schema-field-note': '' });
  private readonly area: HTMLTextAreaElement;
  private readonly root: HTMLElement;
  private readonly near = new IntersectionObserver((seen) => { if (seen.some((e) => e.isIntersecting)) void this.load(); }, { rootMargin: NEAR });

  constructor(private readonly host: HTMLElement, private readonly o: SchemaFieldOptions) {
    this.area = h('textarea', {
      class: `${INPUT} font-mono`, rows: 6, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': `${o.title} (JSON)`, ...o.contentAttrs,
      oninput: () => { this.given = null; this.say(); o.onEdit?.(); },
      onfocus: () => void this.load(),
      onkeydown: (e) => {
        const k = e as KeyboardEvent;
        if (k.key === 'Enter' && (k.metaKey || k.ctrlKey)) { k.preventDefault(); o.onRun?.(); }
      },
    });
    this.area.value = o.text ?? '';
    this.root = h('div', { class: 'min-w-0', 'data-schema-field': 'loading' }, this.area, this.note);
    host.replaceChildren(this.root);
  }

  /** The input schema the document is held to, and the tool it belongs to: from here on there is something to load the editor for. */
  setSchema(schema: unknown, name: string): void {
    this.schema = { schema, name };
    if (!this.asked) this.near.observe(this.host);
    this.editor?.setSchema(schema, name);
  }
  /** Show a value the page gives; not an edit of the reader's. */
  set(value: unknown): void {
    if (this.editor) { this.editor.set(value); return; }
    this.given = { value };
    this.area.value = prettyJson(value);
    this.say();
  }
  text(): string { return this.editor?.text() ?? this.area.value; }
  destroy(): void {
    this.gone = true;
    this.near.disconnect();
    this.editor?.destroy();
  }

  private say(): void {
    const p = parseJson(this.area.value);
    const failed = this.root.dataset.schemaField === 'failed';
    this.area.setAttribute('aria-invalid', String(failed && !p.ok));
    this.note.textContent = !failed ? '' : `The editor did not load, so this is a plain text field: nothing is suggested or checked, and it is sent as written.${
      p.ok ? '' : p.error === EMPTY ? ' It is empty.' : ` Not JSON yet: ${p.error}`}`;
  }

  /** Load the editor once and put it in the textarea's place. */
  private async load(): Promise<void> {
    if (this.asked) return;
    this.asked = true;
    this.near.disconnect();
    let code: typeof import('./schema-editor') | undefined;
    try {
      code = await import('./schema-editor');
    } catch {
      this.root.dataset.schemaField = 'failed' satisfies State;
      this.say();
      return;
    }
    // no code and no error: the tab is reloading into a newer build (src/core/offline.ts reloadOnStaleChunk)
    if (this.gone || !code) return;
    const { area } = this;
    const focused = document.activeElement === area;
    const [from, to] = [area.selectionStart, area.selectionEnd];
    // the tree has no caret: a reader already typing keeps a text
    const mode = focused && storedMode() === 'tree' ? 'pretty' as const : undefined;
    this.editor = code.mountSchemaEditor(this.host, { ...this.o, text: area.value, mode });
    if (this.given && !focused) this.editor.set(this.given.value);
    if (this.schema) this.editor.setSchema(this.schema.schema, this.schema.name);
    if (focused) this.editor.focusAt(from, to);
  }
}
