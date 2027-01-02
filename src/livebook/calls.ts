// What a Rhai cell may call and with what (issue #55): every capability is a function of the lab
// (crates/algoglyph-runtime/src/rhai_host.rs registers them), and its argument is one map, whose
// names and values are its published input schema's. Pure: no editor; test/livebook-calls.test.ts.
import { choices, type Choice, type Schema } from '../ui/schema-model';
import type { Seg } from '../ui/json-model';
import { inside, lex } from './rhai-lex';
import type { CapabilityCard } from './session';

type Card = Pick<CapabilityCard, 'id' | 'input_schema'>;

/** The name a capability has in a script, as the host registers it. */
export const functionOf = (id: string): string => id.replace(/^algoglyph\./, '').replace(/[.-]/g, '_');

/** Each capability as a name the editor offers, after the cells; choosing one writes the call, ready for its arguments. */
export const functionsOf = (cards: readonly Card[]): { label: string; detail: string; apply: string; boost: number }[] =>
  cards.map((c) => ({ label: functionOf(c.id), detail: 'capability', apply: `${functionOf(c.id)}(#{ })`, boost: 1 }));

export interface Call { name: string; path: Seg[]; kind: 'key' | 'value'; present: string[] }

interface Open { open: string; name: string; key: string | null; keys: { name: string; from: number }[]; index: number }

/**
 * The innermost call whose argument map holds the caret, where in the map the caret is, and every name the
 * map has, those after the caret too; null where there is none.
 */
export function callAt(text: string, pos: number): Call | null {
  const stack: Open[] = [];
  // the brackets open at the caret, each as it stood there; its names are still read to the map's end
  let here: Open[] | null = null;
  let word = '';
  let from = 0;
  let typed = '';
  const within = inside(text, pos);
  if (within?.kind === 'comment') return null;
  const stop = () => { here = stack.map((s) => ({ ...s })); typed = word; };
  for (const t of lex(text)) {
    if (!here && (t.from >= pos || t.from === within?.from)) stop();
    if (t.kind === 'comment') continue;
    const top = stack.at(-1);
    if (/^(?:#\{|[([{])$/.test(t.text)) stack.push({ open: t.text, name: word, key: null, keys: [], index: 0 });
    else if (/^[)\]}]$/.test(t.text)) stack.pop();
    else if (t.text === ':' && top && top.key === null) { top.key = word.replace(/^"|"$/g, ''); top.keys.push({ name: top.key, from }); } else if (t.text === ',' && top) { top.key = null; top.index++; }
    word = t.kind === 'text' || /^[\w.]+$/.test(t.text) ? t.text : '';
    from = t.from;
  }
  if (!here) stop();
  const open = here!;
  const inner = open.at(-1);
  if (inner?.open !== '#{' && inner?.open !== '[') return null;
  if (inner.open === '#{' && inner.key === null && typed) return null;
  const path: Seg[] = [];
  for (let i = open.length - 1; i >= 0; i--) {
    const s = open[i];
    // the name at the caret is the one being written, so it is not one the map has
    if (s.open === '(') return s.name && open[i + 1].open === '#{' ? { name: s.name, path, kind: inner.open === '#{' && inner.key === null ? 'key' : 'value', present: inner.keys.filter((k) => k.from !== pos).map((k) => k.name) } : null;
    if (s.open === '[') path.unshift(s.index);
    else if (s.open === '#{' && s.key !== null) path.unshift(s.key);
    else if (s.open !== '#{') return null;
  }
  return null;
}

/** A JSON value as Rhai writes it, for what a new field starts as. */
const rhai = (json: string): string => json.replace(/^\{\}$/, '#{ }').replace(/^null$/, '()');

/** What may be written at the caret, and the text it replaces. */
export interface Offer { from: number; to: number; options: (Choice & { apply: string })[] }

/**
 * The names an argument map may still get at the caret, or the values its schema names there. In a text
 * only the values that are texts, each in the place of the whole of it; a name between quotes is the reader's.
 */
export function callChoices(cards: readonly Card[], text: string, pos: number): Offer | null {
  const at = callAt(text, pos);
  const card = at && cards.find((c) => functionOf(c.id) === at.name);
  const quoted = inside(text, pos);
  if (!card || (quoted && at.kind === 'key')) return null;
  const caret = { kind: at.kind, path: at.path, from: pos, to: pos, present: at.present, colon: false, comma: false };
  // a name that has its value already is only renamed
  const named = at.kind === 'key' ? /^\w*(?=\s*:)/.exec(text.slice(pos))?.[0] : undefined;
  const options = choices(card.input_schema as Schema, '', caret).filter((c) => at.kind === 'key' || (quoted ? c.label.startsWith('"') : !/^[[{]/.test(c.label)))
    .map((c) => ({ ...c, label: at.kind === 'key' ? c.label : rhai(c.label), apply: at.kind === 'key' ? (named === undefined ? `${c.label}: ${rhai(c.start ?? '')}` : c.label) : rhai(c.label) }));
  return { from: quoted?.from ?? pos, to: quoted?.to ?? pos + (named?.length ?? 0), options };
}
