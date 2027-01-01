// What a Rhai cell may call and with what (issue #55): every capability is a function of the lab
// (crates/algoglyph-runtime/src/rhai_host.rs registers them), and its argument is one map, whose
// names and values are its published input schema's. Pure: no editor; test/livebook-calls.test.ts.
import { choices, type Choice, type Schema } from '../ui/schema-model';
import type { Seg } from '../ui/json-model';
import type { CapabilityCard } from './session';

type Card = Pick<CapabilityCard, 'id' | 'input_schema'>;

/** The name a capability has in a script, as the host registers it. */
export const functionOf = (id: string): string => id.replace(/^algoglyph\./, '').replace(/[.-]/g, '_');

/** Each capability as a name the editor offers, after the cells; choosing one writes the call, ready for its arguments. */
export const functionsOf = (cards: readonly Card[]): { label: string; detail: string; apply: string; boost: number }[] =>
  cards.map((c) => ({ label: functionOf(c.id), detail: 'capability', apply: `${functionOf(c.id)}(#{ })`, boost: 1 }));

export interface Call { name: string; path: Seg[]; kind: 'key' | 'value'; present: string[] }

/** The innermost call whose argument map holds the caret, and where in the map the caret is; null where there is none. */
export function callAt(text: string, pos: number): Call | null {
  interface Open { open: string; name: string; key: string | null; keys: string[]; index: number }
  const stack: Open[] = [];
  let word = '';
  for (const m of text.matchAll(/\/\/.*|\/\*[\s\S]*?(?:\*\/|$)|"(?:[^"\\]|\\[\s\S])*(?:"|$)|`[^`]*(?:`|$)|#\{|[\w.]+|[^\s\w]/g)) {
    const [t] = m, top = stack.at(-1);
    if (m.index >= pos) break;
    // inside a comment or a text nothing is offered
    if (/^(?:\/[/*]|["`])/.test(t)) {
      const closed = t.startsWith('/*') ? t.length > 3 && t.endsWith('*/') : !t.startsWith('//') && t.length > 1 && t.endsWith(t[0]);
      if (m.index + t.length > pos - Number(!closed)) return null;
      if (!t.startsWith('/')) word = t;
      continue;
    }
    if (/^(?:#\{|[([{])$/.test(t)) stack.push({ open: t, name: word, key: null, keys: [], index: 0 });
    else if (/^[)\]}]$/.test(t)) stack.pop();
    else if (t === ':' && top && top.key === null) { top.key = word.replace(/^"|"$/g, ''); top.keys.push(top.key); } else if (t === ',' && top) { top.key = null; top.index++; }
    word = /^[\w.]+$/.test(t) ? t : '';
  }
  const inner = stack.at(-1);
  if (inner?.open !== '#{' && inner?.open !== '[') return null;
  if (inner.open === '#{' && inner.key === null && word) return null;
  const path: Seg[] = [];
  for (let i = stack.length - 1; i >= 0; i--) {
    const s = stack[i];
    if (s.open === '(') return s.name && stack[i + 1].open === '#{' ? { name: s.name, path, kind: inner.open === '#{' && inner.key === null ? 'key' : 'value', present: inner.keys } : null;
    if (s.open === '[') path.unshift(s.index);
    else if (s.open === '#{' && s.key !== null) path.unshift(s.key);
    else if (s.open !== '#{') return null;
  }
  return null;
}

/** A JSON value as Rhai writes it, for what a new field starts as. */
const rhai = (json: string): string => json.replace(/^\{\}$/, '#{ }').replace(/^null$/, '()');

/** The names an argument map may still get at the caret, or the values its schema names there. */
export function callChoices(cards: readonly Card[], text: string, pos: number): (Choice & { apply: string })[] | null {
  const at = callAt(text, pos);
  const card = at && cards.find((c) => functionOf(c.id) === at.name);
  if (!card) return null;
  const caret = { kind: at.kind, path: at.path, from: pos, to: pos, present: at.present, colon: false, comma: false };
  return choices(card.input_schema as Schema, '', caret).filter((c) => at.kind === 'key' || !/^[[{]/.test(c.label))
    .map((c) => ({ ...c, label: at.kind === 'key' ? c.label : rhai(c.label), apply: at.kind === 'key' ? `${c.label}: ${rhai(c.start ?? '')}` : rhai(c.label) }));
}
