// What every Rhai editor of the site shares (ADR 0040): the first error underlined where it is, a
// function's parameters and comment on hover, and formatting (Shift-Alt-F). All of it is the lab's
// `analyse`, the code `algoglyph fmt` runs, so the page and the repository agree.
import { StateEffect, StateField, type Extension } from '@codemirror/state';
import { Decoration, EditorView, hoverTooltip, keymap, ViewPlugin, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import type { LabRequest, Envelope } from '../livebook/lab';

export interface Fault { line: number; column: number; message: string }
export interface RhaiFunction { name: string; params: string[]; line: number; doc: string }
export interface Analysis { fault: Fault | null; functions: RhaiFunction[]; formatted: string | null }
export type Ask = (req: LabRequest) => Promise<Envelope<unknown>>;

/** What the lab says of `source`; null when it cannot say (it failed, or was cancelled). */
export async function analyse(ask: Ask, source: string): Promise<Analysis | null> {
  const r = await ask({ op: 'analyse', source });
  return r.ok ? r.result as Analysis : null;
}

/** A function as its signature. */
export const signature = (f: Pick<RhaiFunction, 'name' | 'params'>): string => `${f.name}(${f.params.join(', ')})`;

/** The word a fault points at, as offsets; a fault past the text marks its last character. */
export function faultRange(source: string, fault: Fault): { from: number; to: number } {
  const lines = source.split('\n');
  const n = Math.min(Math.max(fault.line, 1), lines.length);
  const start = lines.slice(0, n - 1).reduce((sum, l) => sum + l.length + 1, 0);
  const from = Math.min(start + Math.max(fault.column, 1) - 1, start + lines[n - 1].length);
  const word = /^\w+/.exec(source.slice(from))?.[0].length ?? 1;
  const to = Math.min(from + word, source.length);
  return from < to ? { from, to } : { from: Math.max(0, to - 1), to };
}

const setAnalysis = StateEffect.define<Analysis | null>();

interface Shown { analysis: Analysis | null; marks: DecorationSet }

const shown = StateField.define<Shown>({
  create: () => ({ analysis: null, marks: Decoration.none }),
  update(value, tr) {
    let next = tr.docChanged ? { ...value, marks: value.marks.map(tr.changes) } : value;
    for (const e of tr.effects) {
      if (!e.is(setAnalysis)) continue;
      const fault = e.value?.fault;
      const { from, to } = fault ? faultRange(tr.state.doc.toString(), fault) : { from: 0, to: 0 };
      next = {
        analysis: e.value,
        marks: fault && from < to ? Decoration.set([Decoration.mark({ class: 'ag-fault', attributes: { title: fault.message } }).range(from, to)]) : Decoration.none,
      };
    }
    return next;
  },
  provide: (f) => EditorView.decorations.from(f, (v) => v.marks),
});

/** The analysis an editor shows now. */
export const analysisOf = (view: EditorView): Analysis | null => view.state.field(shown, false)?.analysis ?? null;

/** Formats the editor's text, keeping the cursor on its line; false when it does not compile. */
export async function formatEditor(view: EditorView, ask: Ask): Promise<boolean> {
  const before = view.state.doc;
  const a = await analyse(ask, before.toString());
  // the reader typed on while the lab answered: their text wins
  if (!a || view.state.doc !== before) return false;
  if (a.formatted === null) {
    view.dispatch({ effects: setAnalysis.of(a) });
    return false;
  }
  if (a.formatted !== before.toString()) {
    const at = before.lineAt(view.state.selection.main.head);
    const text = view.state.toText(a.formatted);
    const line = text.line(Math.min(at.number, text.lines));
    view.dispatch({ changes: { from: 0, to: before.length, insert: text }, selection: { anchor: Math.min(line.from + (view.state.selection.main.head - at.from), line.to) }, scrollIntoView: true });
  }
  return true;
}

export interface AssistOptions {
  ask: Ask;
  /** Hears each analysis, for the status line and the Format button. */
  onAnalysis?: (a: Analysis | null) => void;
  /** Functions the host calls or offers, explained on hover beside the script's own. */
  known?: () => RhaiFunction[];
  /** Milliseconds of quiet before a changed text is analysed. */
  delay?: number;
  /** Analyse only once the reader is in the editor: a page of many cells starts no work of its own. */
  onFocus?: boolean;
}

export function rhaiAssist(o: AssistOptions): Extension {
  const watcher = ViewPlugin.fromClass(class {
    timer = 0;
    gone = false;
    constructor(readonly view: EditorView) { if (!o.onFocus) this.later(0); }
    update(u: ViewUpdate) {
      if (u.docChanged) this.later(o.delay ?? 350);
      else if (o.onFocus && u.focusChanged && u.view.hasFocus && !analysisOf(u.view)) this.later(0);
    }
    later(ms: number) {
      window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => void this.look(), ms);
    }
    async look() {
      const doc = this.view.state.doc;
      const a = await analyse(o.ask, doc.toString());
      if (this.gone || this.view.state.doc !== doc) return;
      this.view.dispatch({ effects: setAnalysis.of(a) });
      o.onAnalysis?.(a);
    }
    destroy() { this.gone = true; window.clearTimeout(this.timer); }
  });
  const hover = hoverTooltip((view, pos) => {
    const word = view.state.wordAt(pos);
    if (!word) return null;
    const name = view.state.sliceDoc(word.from, word.to);
    const f = [...(analysisOf(view)?.functions ?? []), ...(o.known?.() ?? [])].find((x) => x.name === name);
    if (!f) return null;
    return {
      pos: word.from, end: word.to, above: true,
      create: () => {
        const dom = document.createElement('div');
        dom.className = 'ag-hover';
        const code = document.createElement('code');
        code.textContent = signature(f);
        dom.append(code);
        if (f.doc) {
          const p = document.createElement('p');
          p.textContent = f.doc;
          dom.append(p);
        }
        return { dom };
      },
    };
  });
  return [shown, watcher, hover, keymap.of([{ key: 'Shift-Alt-f', run: (view) => { void formatEditor(view, o.ask); return true; } }])];
}
