// A Smart Cell's controls (ADR 0015), derived from its capability's card: one control per
// parameter, of the parameter's type, with its bounds, unit, options and help from the contract;
// nothing per capability. A parameter bound to another cell's value is shown as that binding,
// not as a control. Every change rewrites the cell's request (its JSON source) canonically, so
// the document stays the one truth and the form only a view of it.
import { h, INPUT, LABEL } from '../core/dom';
import { part, said } from '../core/say';
import { parseJson } from '../ui/json-model';
import { JsonView } from '../ui/json-view';
import { pretty, type Cell } from './format';
import { at, setAt, type CapabilityCard, type Param } from './session';

/** The binding that supplies a parameter, if one does (a bound map supplies its fields). */
export const boundBy = (cell: Cell, path: string): string | undefined => {
  for (const [p, ref] of Object.entries(cell.bind ?? {})) if (path === p || path.startsWith(`${p}.`)) return ref;
  return undefined;
};

function control(p: Param, value: unknown, id: string, write: (v: unknown) => void, fail: (m: string) => void, readonly = false): HTMLElement {
  const common = { id, 'data-param': p.path };
  if (p.type === 'boolean') {
    const c = h('input', { ...common, type: 'checkbox', class: 'w-4 h-4 rounded text-primary-600 border-gray focus:ring-primary-500 dark:bg-gray-700', checked: value === true }) as HTMLInputElement;
    c.addEventListener('change', () => write(c.checked));
    return c;
  }
  if (p.options?.length) {
    const sel = h('select', { ...common, class: INPUT }, ...p.options.map((o) => h('option', { translate: 'no', value: JSON.stringify(o), selected: JSON.stringify(o) === JSON.stringify(value) }, String(o)))) as HTMLSelectElement;
    sel.addEventListener('change', () => write(JSON.parse(sel.value)));
    return sel;
  }
  if (p.type === 'integer' || p.type === 'number') {
    const n = h('input', {
      ...common, type: 'number', class: INPUT, value: typeof value === 'number' ? value : '', placeholder: String(p.default ?? ''),
      min: p.min, max: p.max, step: p.step ?? (p.type === 'integer' ? 1 : 'any'), inputmode: p.type === 'integer' ? 'numeric' : 'decimal',
    }) as HTMLInputElement;
    n.addEventListener('change', () => {
      const v = Number(n.value);
      if (n.value === '' || !Number.isFinite(v)) return fail('a number');
      if (p.type === 'integer' && !Number.isInteger(v)) return fail('a whole number');
      if ((p.min !== undefined && v < p.min) || (p.max !== undefined && v > p.max)) return fail(`between ${p.min ?? '−∞'} and ${p.max ?? '∞'}`);
      write(v);
    });
    return n;
  }
  if (p.type === 'point') {
    const pt = Array.isArray(value) ? value as number[] : [0, 0];
    const xs = [0, 1].map((i) => h('input', { type: 'number', step: 1, class: INPUT, value: pt[i] ?? 0, 'aria-label': part(`${said(p.label)} ${'xy'[i]}`), 'data-param': `${p.path}.${i}` }) as HTMLInputElement);
    for (const x of xs) x.addEventListener('change', () => write(xs.map((y) => Number(y.value))));
    return h('div', { id, class: 'grid grid-cols-2 gap-2', role: 'group' }, ...xs);
  }
  if (p.type === 'json') {
    // a JSON view as the input: written when the focus leaves it, as a text field's change is
    const v = new JsonView({ text: value === undefined ? '' : JSON.stringify(value), editable: !readonly, title: p.label, maxHeight: '12rem', contentAttrs: common, attrs: { 'data-param-json': p.path } });
    v.root.addEventListener('focusout', (e) => {
      if (v.root.contains(e.relatedTarget as Node | null) || !v.o.editable) return;
      const r = parseJson(v.text());
      if (r.ok) write(r.value); else fail('valid JSON');
    });
    return v.root;
  }
  const s = h('input', { ...common, translate: 'no', type: 'text', class: INPUT, value: typeof value === 'string' ? value : '', placeholder: String(p.default ?? '') }) as HTMLInputElement;
  s.addEventListener('change', () => write(s.value));
  return s;
}

/** The form of a Smart Cell; `onSource` receives the cell's new request text. */
export function smartForm(cell: Cell, card: CapabilityCard, onSource: (source: string) => void, readonly = false): HTMLElement {
  let input: unknown;
  try {
    input = JSON.parse(cell.source);
  } catch {
    input = {};
  }
  const error = h('p', { class: 'hidden sentence text-red-700 dark:text-red-400', role: 'alert' });
  const fields = card.cell.params.map((p) => {
    const id = `p-${cell.id}-${p.path.replace(/\W/g, '-')}`;
    const bound = boundBy(cell, p.path);
    // a tick stands in its own label, which is the finger's target on a phone
    const tick = p.type === 'boolean';
    const label = h('label', { for: id, class: tick ? 'choice gap-2 text-sm font-medium text-heading' : LABEL }, p.label, p.unit ? h('span', { class: 'ms-1 text-body-subtle' }, `(${p.unit})`) : null);
    if (bound) {
      return h('div', { 'data-bound': p.path }, h('span', { class: LABEL }, p.label),
        h('span', { class: 'inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300' }, `from ${bound}`));
    }
    const value = at(input, p.path);
    const c = control(p, value, id, (v) => {
      error.classList.add('hidden');
      input = setAt(input, p.path, v);
      onSource(pretty(input));
    }, (what) => {
      error.textContent = `${p.label} must be ${what}.`;
      error.classList.remove('hidden');
    }, readonly);
    if (readonly) for (const el of [c, ...c.querySelectorAll('input,select,textarea')]) el.setAttribute('disabled', '');
    if (tick) label.prepend(c);
    return h('div', { class: p.type === 'json' ? 'sm:col-span-2' : '' }, label, tick ? null : c,
      p.help ? h('p', { class: 'mt-1 sentence text-body-muted' }, p.help) : null);
  });
  return h('div', { class: 'space-y-2', 'data-smart-form': card.id },
    h('div', { class: 'grid gap-3 sm:grid-cols-2' }, ...fields), error);
}
