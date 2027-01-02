// A Smart Cell's controls (ADR 0015), derived from its capability's card: one control per
// parameter, of the parameter's type, with its bounds, unit, options and help from the contract;
// nothing per capability. A parameter bound to another cell's value is shown as that binding,
// not as a control. The cell's request (its JSON source) is the one value: a control changes that value
// as it stands now, an edit of the JSON moves the controls, and while the JSON does not parse a control
// changes nothing and says why.
import { h, INPUT, LABEL } from '../core/dom';
import { part, said } from '../core/say';
import { parseJson, sameValue } from '../ui/json-model';
import { JsonView } from '../ui/json-view';
import { pretty, type Cell } from './format';
import { at, setAt, type CapabilityCard, type Param } from './session';

/** The binding that supplies a parameter, if one does (a bound map supplies its fields). */
export const boundBy = (cell: Cell, path: string): string | undefined => {
  for (const [p, ref] of Object.entries(cell.bind ?? {})) if (path === p || path.startsWith(`${p}.`)) return ref;
  return undefined;
};

/** A control and how it shows a value that came from elsewhere. */
interface Control { el: HTMLElement; show(value: unknown): void }

function control(p: Param, id: string, write: (v: unknown) => void, fail: (m: string) => void, readonly = false): Control {
  const common = { id, 'data-param': p.path };
  if (p.type === 'boolean') {
    const c = h('input', { ...common, type: 'checkbox', class: 'w-4 h-4 rounded text-primary-600 border-gray focus:ring-primary-500 dark:bg-gray-700' }) as HTMLInputElement;
    c.addEventListener('change', () => write(c.checked));
    return { el: c, show: (v) => { c.checked = v === true; } };
  }
  if (p.options?.length) {
    const sel = h('select', { ...common, class: INPUT }, ...p.options.map((o) => h('option', { translate: 'no', value: JSON.stringify(o) }, String(o)))) as HTMLSelectElement;
    sel.addEventListener('change', () => write(JSON.parse(sel.value)));
    // a value the request names and no option is shows as none, never as another one
    return { el: sel, show: (v) => { sel.value = JSON.stringify(v === undefined ? p.default ?? p.options![0] : v) ?? ''; } };
  }
  if (p.type === 'integer' || p.type === 'number') {
    const n = h('input', {
      ...common, type: 'number', class: INPUT, placeholder: String(p.default ?? ''),
      min: p.min, max: p.max, step: p.step ?? (p.type === 'integer' ? 1 : 'any'), inputmode: p.type === 'integer' ? 'numeric' : 'decimal',
    }) as HTMLInputElement;
    n.addEventListener('change', () => {
      const v = Number(n.value);
      if (n.value === '' || !Number.isFinite(v)) return fail('a number');
      if (p.type === 'integer' && !Number.isInteger(v)) return fail('a whole number');
      if ((p.min !== undefined && v < p.min) || (p.max !== undefined && v > p.max)) return fail(`between ${p.min ?? '−∞'} and ${p.max ?? '∞'}`);
      write(v);
    });
    return { el: n, show: (v) => { n.value = typeof v === 'number' ? String(v) : ''; } };
  }
  if (p.type === 'point') {
    const xs = [0, 1].map((i) => h('input', { type: 'number', step: 1, class: INPUT, 'aria-label': part(`${said(p.label)} ${'xy'[i]}`), 'data-param': `${p.path}.${i}` }) as HTMLInputElement);
    for (const x of xs) x.addEventListener('change', () => write(xs.map((y) => Number(y.value))));
    return { el: h('div', { id, class: 'grid grid-cols-2 gap-2', role: 'group' }, ...xs), show: (v) => { xs.forEach((x, i) => { x.value = String((Array.isArray(v) ? v as number[] : [])[i] ?? 0); }); } };
  }
  if (p.type === 'json') {
    // a JSON view as the input: written when the focus leaves it, as a text field's change is
    const v = new JsonView({ text: '', editable: !readonly, title: p.label, maxHeight: '12rem', contentAttrs: common, attrs: { 'data-param-json': p.path } });
    v.root.addEventListener('focusout', (e) => {
      if (v.root.contains(e.relatedTarget as Node | null) || !v.o.editable) return;
      const r = parseJson(v.text());
      if (r.ok) write(r.value); else fail('valid JSON');
    });
    return { el: v.root, show: (x) => { const t = x === undefined ? '' : JSON.stringify(x); if (!sameValue(v.text(), t)) v.setText(t); } };
  }
  const s = h('input', { ...common, translate: 'no', type: 'text', class: INPUT, placeholder: String(p.default ?? '') }) as HTMLInputElement;
  s.addEventListener('change', () => write(s.value));
  return { el: s, show: (v) => { s.value = typeof v === 'string' ? v : ''; } };
}

/** The request as an object, or null while it is none: unfinished JSON, a list, a word. An empty one asks for nothing yet. */
const requestOf = (text: string): Record<string, unknown> | null => {
  const r = parseJson(text.trim() || '{}');
  return r.ok && r.value && typeof r.value === 'object' && !Array.isArray(r.value) ? r.value as Record<string, unknown> : null;
};

/** The form of a Smart Cell. `text` is the request as it stands, `write` receives the new one; `read` shows an edited one. */
export function smartForm(cell: Cell, card: CapabilityCard, o: { text: () => string; write: (source: string) => void }, readonly = false): { root: HTMLElement; read: (text: string) => void } {
  const shown: [string, Control][] = [];
  let last: Record<string, unknown> = {};
  const unread = h('p', { class: 'hidden sentence text-red-700 dark:text-red-400', role: 'alert', 'data-form-unread': '' }, 'The request as JSON is not an object yet, so these controls change nothing. Finish it first.');
  const read = (text: string) => {
    const now = requestOf(text);
    unread.classList.toggle('hidden', now !== null);
    if (now) { last = now; for (const [path, c] of shown) c.show(at(now, path)); }
  };
  const error = h('p', { class: 'hidden sentence text-red-700 dark:text-red-400', role: 'alert' });
  const fields = card.cell.params.map((p) => {
    const id = `p-${cell.id}-${p.path.replace(/\W/g, '-')}`;
    const bound = boundBy(cell, p.path);
    const label = h('label', { for: id, class: LABEL }, p.label, p.unit ? h('span', { class: 'ms-1 text-body-subtle' }, `(${p.unit})`) : null);
    if (bound) {
      return h('div', { 'data-bound': p.path }, h('span', { class: LABEL }, p.label),
        h('span', { class: 'inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300' }, 'from the value', h('code', { translate: 'no' }, bound)));
    }
    const made = control(p, id, (v) => {
      error.classList.add('hidden');
      const now = requestOf(o.text());
      if (now) o.write(pretty(setAt(now, p.path, v)));
      else { unread.classList.remove('hidden'); made.show(at(last, p.path)); }
    }, (what) => {
      error.textContent = `${p.label} must be ${what}.`;
      error.classList.remove('hidden');
    }, readonly);
    const c = made.el;
    shown.push([p.path, made]);
    if (readonly) for (const el of [c, ...c.querySelectorAll('input,select,textarea')]) el.setAttribute('disabled', '');
    return h('div', { class: p.type === 'json' ? 'sm:col-span-2' : '' }, label, c,
      p.help ? h('p', { class: 'mt-1 sentence text-body-muted' }, p.help) : null);
  });
  read(o.text());
  return { root: h('div', { class: 'space-y-2', 'data-smart-form': card.id },
    h('div', { class: 'grid gap-3 sm:grid-cols-2' }, ...fields), error, unread), read };
}
