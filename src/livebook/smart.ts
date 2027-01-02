// A Smart Cell's controls (ADR 0015), derived from its capability's card: one control per
// parameter, of the parameter's type, with its bounds, unit, options and help from the contract;
// nothing per capability. A parameter bound to another cell's value is shown as that binding,
// not as a control. The cell's request (its JSON source) is the one value: a control changes that value
// as it stands now and nothing else of it, and an edit of the JSON moves the controls. Text in a control that
// the request does not have is the reader's: it stays, and its note says why it waits.
import { h, INPUT, LABEL } from '../core/dom';
import { part, said } from '../core/say';
import { parseJson, sameValue } from '../ui/json-model';
import { JsonView } from '../ui/json-view';
import { setIn } from '../ui/schema-model';
import type { Cell } from './format';
import { at, type CapabilityCard, type Param } from './session';

/** The binding that supplies a parameter, if one does (a bound map supplies its fields). */
export const boundBy = (cell: Cell, path: string): string | undefined => {
  for (const [p, ref] of Object.entries(cell.bind ?? {})) if (path === p || path.startsWith(`${p}.`)) return ref;
  return undefined;
};

/**
 * A control: the text a reader sees in it, the text it would have for a value, and the value its text
 * stands for, or what it must be instead. `same` says whether two of its texts mean one value.
 */
interface Control {
  el: HTMLElement;
  text(): string;
  textOf(value: unknown): string;
  show(text: string): void;
  read(): { value: unknown } | { must: string };
  same?(a: string, b: string): boolean;
}
/** The reader typed; the reader is done with the control for now. */
interface Told { typed: () => void; done: () => void }

function control(p: Param, id: string, now: unknown, on: Told, readonly = false): Control {
  const common = { id, 'data-param': p.path, 'aria-describedby': `${id}-note` };
  const heard = <T extends HTMLElement>(el: T): T => { el.addEventListener('input', on.typed); el.addEventListener('change', on.done); return el; };
  if (p.type === 'boolean') {
    const c = heard(h('input', { ...common, type: 'checkbox', class: 'w-4 h-4 rounded text-primary-600 border-gray focus:ring-primary-500 dark:bg-gray-700' }) as HTMLInputElement);
    // a tick the request does not name shows what the tool does without it
    return { el: c, text: () => String(c.checked), textOf: (v) => String((v === undefined ? p.default : v) === true), show: (t) => { c.checked = t === 'true'; }, read: () => ({ value: c.checked }) };
  }
  if (p.options?.length) {
    const sel = heard(h('select', { ...common, class: INPUT }, ...p.options.map((o) => h('option', { translate: 'no', value: JSON.stringify(o) }, String(o)))) as HTMLSelectElement);
    const known = p.options.map((o) => JSON.stringify(o));
    // a value the request names and no option is shows as none, never as another one
    return { el: sel, text: () => sel.value, textOf: (v) => { const t = JSON.stringify(v === undefined ? p.default ?? p.options![0] : v); return known.includes(t) ? t : ''; }, show: (t) => { sel.value = t; }, read: () => ({ value: JSON.parse(sel.value) }) };
  }
  // what a browser does not read as a number has no value, and is text all the same
  const typed = (n: HTMLInputElement) => (n.validity?.badInput ? 'not a number' : n.value);
  if (p.type === 'integer' || p.type === 'number') {
    const n = heard(h('input', {
      ...common, type: 'number', class: INPUT, placeholder: String(p.default ?? ''),
      min: p.min, max: p.max, step: p.step ?? (p.type === 'integer' ? 1 : 'any'), inputmode: p.type === 'integer' ? 'numeric' : 'decimal',
    }) as HTMLInputElement);
    return { el: n, text: () => typed(n), textOf: (v) => (typeof v === 'number' ? String(v) : ''), show: (t) => { n.value = t; }, read: () => {
      const v = Number(n.value);
      if (n.value === '' || !Number.isFinite(v)) return { must: 'a number' };
      if (p.type === 'integer' && !Number.isInteger(v)) return { must: 'a whole number' };
      if ((p.min !== undefined && v < p.min) || (p.max !== undefined && v > p.max)) return { must: `between ${p.min ?? '−∞'} and ${p.max ?? '∞'}` };
      return { value: v };
    } };
  }
  if (p.type === 'point') {
    const xs = [0, 1].map((i) => heard(h('input', { type: 'number', step: 1, class: INPUT, 'aria-label': part(`${said(p.label)} ${'xy'[i]}`), 'aria-describedby': `${id}-note`, 'data-param': `${p.path}.${i}` }) as HTMLInputElement));
    return { el: h('div', { id, class: 'grid grid-cols-2 gap-2', role: 'group' }, ...xs), text: () => xs.map(typed).join(),
      textOf: (v) => { const at = v === undefined ? p.default : v; return [0, 1].map((i) => String((Array.isArray(at) ? at as number[] : [])[i] ?? 0)).join(); },
      show: (t) => { t.split(',').forEach((x, i) => { xs[i].value = x; }); },
      read: () => (xs.some((x) => x.value === '') ? { must: 'a number' } : { value: xs.map((x) => Number(x.value)) }) };
  }
  if (p.type === 'json') {
    // a JSON view as the input: read when the focus leaves it, as a text field's change is
    const textOf = (v: unknown) => (v === undefined ? '' : JSON.stringify(v));
    const v = new JsonView({ text: textOf(now), editable: !readonly, title: p.label, maxHeight: '12rem', contentAttrs: common, attrs: { 'data-param-json': p.path }, onChange: on.typed });
    v.root.addEventListener('focusout', (e) => { if (!v.root.contains(e.relatedTarget as Node | null)) on.done(); });
    return { el: v.root, text: () => v.text(), textOf, show: (t) => { v.setText(t); }, same: (a, b) => a === b || sameValue(a, b), read: () => { const r = parseJson(v.text()); return r.ok ? { value: r.value } : { must: 'valid JSON' }; } };
  }
  const s = heard(h('input', { ...common, translate: 'no', type: 'text', class: INPUT, placeholder: String(p.default ?? '') }) as HTMLInputElement);
  return { el: s, text: () => s.value, textOf: (v) => (typeof v === 'string' ? v : ''), show: (t) => { s.value = t; }, read: () => ({ value: s.value }) };
}

/** The request as an object, or null while it is none: unfinished JSON, a list, a word. An empty one asks for nothing yet. */
const requestOf = (text: string): Record<string, unknown> | null => {
  const r = parseJson(text.trim() || '{}');
  return r.ok && r.value && typeof r.value === 'object' && !Array.isArray(r.value) ? r.value as Record<string, unknown> : null;
};

/** How long the JSON must stand before what waits beside it is taken in: a reader still typing is not written between. */
const SETTLED_MS = 300;

/**
 * The form of a Smart Cell. `text` is the request as it stands, `write` receives the new one; `read` shows
 * an edited one; `settle` takes in what waited for it. What a reader has typed in a control and the
 * request does not have (refused, unfinished, or set while the JSON could not be read) stays there, with a
 * note that lives as long as that text.
 */
export function smartForm(cell: Cell, card: CapabilityCard, o: { text: () => string; write: (source: string) => void }, readonly = false): { root: HTMLElement; read: (text: string) => void; settle: () => void } {
  const all: { path: string; c: Control; asked: string; waits: boolean; note: (why: string, about?: string) => void }[] = [];
  const unread = h('p', { class: 'hidden sentence text-red-700 dark:text-red-400', role: 'alert', 'data-form-unread': '' }, 'The request as JSON is not an object yet. What you set here is taken in once it can be read.');
  const first = requestOf(o.text()) ?? {};
  const own = (x: typeof all[number]) => !(x.c.same ?? ((a, b) => a === b))(x.c.text(), x.asked);
  const clean = (x: typeof all[number]) => { x.waits = false; x.note(''); };
  let later = 0;
  // an emptied editor is about to be typed in, so only a run writes into it
  const settle = (blank = true) => {
    clearTimeout(later);
    const waiting = all.filter((x) => x.waits);
    if (!waiting.length || !requestOf(o.text()) || !(blank || o.text().trim())) return;
    let text = o.text();
    for (const x of waiting) { const r = x.c.read(); if ('value' in r) text = setIn(text, x.path, r.value); clean(x); x.asked = x.c.text(); }
    o.write(text);
  };
  const read = (text: string) => {
    const now = requestOf(text);
    unread.classList.toggle('hidden', now !== null);
    if (!now) return;
    for (const x of all) {
      const mine = own(x);
      const value = at(now, x.path);
      x.asked = x.c.textOf(value);
      // a default the request does not name is not yet what the reader chose
      if (x.waits && value === undefined) continue;
      if (!own(x)) clean(x); else if (!mine) { x.c.show(x.asked); x.asked = x.c.text(); }
    }
    clearTimeout(later);
    if (all.some((x) => x.waits)) later = window.setTimeout(() => settle(false), SETTLED_MS);
  };
  const fields = card.cell.params.map((p) => {
    const id = `p-${cell.id}-${p.path.replace(/\W/g, '-')}`;
    const bound = boundBy(cell, p.path);
    // a tick stands in its own label, which is the finger's target on a phone
    const tick = p.type === 'boolean';
    const label = h('label', { for: id, class: tick ? 'choice gap-2 text-sm font-medium text-heading' : LABEL }, p.label, p.unit ? h('span', { class: 'ms-1 text-body-subtle' }, `(${p.unit})`) : null);
    if (bound) {
      return h('div', { 'data-bound': p.path }, h('span', { class: LABEL }, p.label),
        h('span', { class: 'inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300' }, 'from the value', h('code', { translate: 'no' }, bound)));
    }
    const note = h('p', { id: `${id}-note`, class: 'hidden mt-1 sentence text-red-700 dark:text-red-400', role: 'alert', 'data-control-note': p.path });
    let about = '';
    const say = (why: string, of = '') => { about = of; note.textContent = why; note.classList.toggle('hidden', !why); };
    const c: Control = control(p, id, at(first, p.path), {
      typed: () => { if (about && c.text() !== about) { x.waits = false; say(''); } },
      done: () => {
        if (!own(x)) { clean(x); return; }
        const r = c.read();
        if ('must' in r) { x.waits = false; say(`${p.label} must be ${r.must}.`, c.text()); return; }
        const text = o.text();
        if (!requestOf(text)) { x.waits = true; unread.classList.remove('hidden'); say('Not in the request yet.', c.text()); return; }
        clean(x);
        x.asked = c.text();
        o.write(setIn(text, p.path, r.value));
      },
    }, readonly);
    const x = { path: p.path, c, asked: c.textOf(at(first, p.path)), waits: false, note: say };
    c.show(x.asked);
    x.asked = c.text(); // as the control writes it
    all.push(x);
    if (readonly) for (const el of [c.el, ...c.el.querySelectorAll('input,select,textarea')]) el.setAttribute('disabled', '');
    if (tick) label.prepend(c.el);
    return h('div', { class: p.type === 'json' ? 'sm:col-span-2' : '' }, label, tick ? null : c.el,
      p.help ? h('p', { class: 'mt-1 sentence text-body-muted' }, p.help) : null, note);
  });
  read(o.text());
  return { root: h('div', { class: 'space-y-2', 'data-smart-form': card.id },
    h('div', { class: 'grid gap-3 sm:grid-cols-2' }, ...fields), unread), read, settle };
}
