// What a JSON Schema says about a document a reader is typing (src/ui/schema-editor.ts): the
// problems of a parsed value, and what may stand at the caret of a text that need not parse yet.
// Pure: no DOM, no editor, no tool named; test/schema-model.test.ts holds it to every published
// tool's schema and to what the real tool refuses. The keywords read are the ones the published
// schemas use (KEYWORDS); the test refuses a schema that starts to use another, so a constraint
// is never skipped in silence. A union (oneOf, anyOf) accepts a value one of its branches accepts:
// the published unions are told apart by a constant, as serde's tagged enums are.
import { formatPath, type Seg } from './json-model';

export interface Schema {
  $ref?: string;
  $defs?: Record<string, Schema>;
  type?: string | string[];
  description?: string;
  default?: unknown;
  const?: unknown;
  enum?: unknown[];
  oneOf?: Schema[];
  anyOf?: Schema[];
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean | Schema;
  items?: Schema;
  prefixItems?: Schema[];
  minItems?: number;
  maxItems?: number;
  minimum?: number;
  maximum?: number;
}

/** Every keyword read here: the constraints checked, then the annotations that constrain nothing. */
export const KEYWORDS: readonly string[] = [
  '$ref', '$defs', 'type', 'const', 'enum', 'oneOf', 'anyOf', 'properties', 'required', 'additionalProperties', 'items', 'prefixItems',
  'minItems', 'maxItems', 'minimum', 'maximum',
  'default', 'description', 'title', 'format', '$schema',
];

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const text = (v: unknown): string => {
  const s = JSON.stringify(v);
  return s.length > 60 ? `${s.slice(0, 59)}…` : s;
};
const kindOf = (v: unknown): string => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

/** A schema with its `$ref` followed; what stands beside the reference (a default) wins. */
export function resolve(root: Schema, s: Schema): Schema {
  if (!s.$ref) return s;
  const { $ref, ...beside } = s;
  const to = $ref.split('/').slice(1).reduce<unknown>((at, k) => (at as Record<string, unknown> | undefined)?.[k], root);
  return isObject(to) ? { ...resolve(root, to as Schema), ...beside } : beside;
}

/** The schema when it says what an arguments object holds; null when nothing can be derived from it. */
export function usable(s: unknown): Schema | null {
  if (!isObject(s)) return null;
  const r = resolve(s as Schema, s as Schema);
  return isObject(r.properties) || Array.isArray(r.oneOf) || Array.isArray(r.anyOf) ? s as Schema : null;
}

/**
 * `schema` for a request some of whose values come from elsewhere (a livebook cell's bindings):
 * `from` maps a dotted path to what supplies it. Such a field is not asked for, and whatever is typed
 * in it is taken, since it is replaced; every other field stays as the schema has it.
 */
export function bound(schema: Schema, from: Record<string, string>): Schema {
  const loosen = (s: Schema, [k, ...rest]: string[], ref: string): Schema => {
    const at = resolve(schema, s);
    const union = at.oneOf ? 'oneOf' : at.anyOf ? 'anyOf' : null;
    if (union) return { ...at, [union]: at[union]!.map((b) => loosen(b, [k, ...rest], ref)) };
    const own = at.properties && Object.hasOwn(at.properties, k) ? at.properties[k] : null;
    if (!own) return at;
    const next = rest.length ? loosen(own, rest, ref) : { description: `Comes from ${ref}: what stands here is replaced.` };
    // an object is still asked for while the reader owes one of its fields
    return { ...at, properties: { ...at.properties, [k]: next }, required: at.required?.filter((x) => x !== k || (rest.length > 0 && next.required?.length)) };
  };
  return { ...Object.entries(from).reduce((s, [path, ref]) => loosen(s, path.split('.'), ref), schema), $defs: schema.$defs };
}

/** The schemas a value may follow: a union's branches, without those its constants rule out. */
function branches(root: Schema, s: Schema, value: unknown): Schema[] {
  const r = resolve(root, s);
  const union = r.oneOf ?? r.anyOf;
  if (!union) return [r];
  const all = union.flatMap((b) => branches(root, b, value));
  const ruledOut = (b: Schema) => isObject(value) && Object.entries(b.properties ?? {})
    .some(([k, p]) => p.const !== undefined && k in value && !same(p.const, value[k]));
  const kept = all.filter((b) => !ruledOut(b));
  return kept.length ? kept : all;
}

// ---------- problems ----------

export interface Problem {
  path: Seg[];
  /** What the mark covers: the value, the name of a field that may not be there, or an object's brace. */
  at: 'value' | 'key' | 'open';
  message: string;
}

/** The most problems named at once; the rest are found when these are fixed. */
export const MAX_PROBLEMS = 20;

/** A value of another type than the schema names, null allowed beside it or not. */
const WRONG_TYPE: Record<string, (at: string, v: string, none: boolean) => string> = {
  integer: (at, v, none) => (none ? `${at} must be an integer or null, not ${v}` : `${at} must be an integer, not ${v}`),
  object: (at, v, none) => (none ? `${at} must be an object or null, not ${v}` : `${at} must be an object, not ${v}`),
  array: (at, v, none) => (none ? `${at} must be a list or null, not ${v}` : `${at} must be a list, not ${v}`),
  string: (at, v, none) => (none ? `${at} must be text or null, not ${v}` : `${at} must be text, not ${v}`),
  number: (at, v, none) => (none ? `${at} must be a number or null, not ${v}` : `${at} must be a number, not ${v}`),
  boolean: (at, v, none) => (none ? `${at} must be true, false or null, not ${v}` : `${at} must be true or false, not ${v}`),
};
const typesOf = (s: Schema): string[] => (s.type === undefined ? [] : [s.type].flat());
const isType = (t: string, v: unknown): boolean => (t === 'integer' ? Number.isInteger(v) : kindOf(v) === t);
const list = (values: unknown[]): string => values.map(text).join(', ');
/** The value at `path` is none of `values`. Each message is a whole sentence of the code: that is what a translation is of. */
const notOneOf = (path: Seg[], values: unknown[], v: unknown): string => (values.length === 1
  ? `${formatPath(path)} must be ${text(values[0])}, not ${text(v)}` : `${formatPath(path)} must be one of ${list(values)}, not ${text(v)}`);
const notAField = (path: Seg[], names: string[]): string => (names.length === 1
  ? `${formatPath(path)} is not a field here: expected ${text(names[0])}` : `${formatPath(path)} is not a field here: expected one of ${list(names)}`);

/** Every reason `schema` refuses `value`, in document order, at most `limit`. */
export function problems(schema: Schema, value: unknown, limit = MAX_PROBLEMS): Problem[] {
  const out: Problem[] = [];
  const walk = (s: Schema, v: unknown, path: Seg[]): void => {
    if (out.length >= limit) return;
    const at = formatPath(path);
    const bad = (message: string, mark: Problem['at'] = 'value') => { out.push({ path, at: mark, message }); };
    const r = resolve(schema, s);
    if (r.oneOf ?? r.anyOf) { union(r, v, path); return; }
    if (r.const !== undefined && !same(r.const, v)) { bad(notOneOf(path, [r.const], v)); return; }
    if (r.enum && !r.enum.some((e) => same(e, v))) { bad(notOneOf(path, r.enum, v)); return; }
    const types = typesOf(r);
    if (types.length && !types.some((t) => isType(t, v))) {
      const named = types.filter((t) => t !== 'null');
      bad(named.length === 1 ? WRONG_TYPE[named[0]](at, text(v), named.length < types.length) : notOneOf(path, named.length ? types : [null], v));
      return;
    }
    if (typeof v === 'number') {
      if (r.minimum !== undefined && v < r.minimum) bad(`${at} must be at least ${r.minimum}, not ${text(v)}`);
      if (r.maximum !== undefined && v > r.maximum) bad(`${at} must be at most ${r.maximum}, not ${text(v)}`);
    } else if (Array.isArray(v)) {
      if (r.minItems !== undefined && v.length < r.minItems) bad(`${at} must have at least ${r.minItems} items, not ${v.length}`);
      if (r.maxItems !== undefined && v.length > r.maxItems) bad(`${at} must have at most ${r.maxItems} items, not ${v.length}`);
      v.forEach((x, i) => { const item = r.prefixItems?.[i] ?? r.items; if (item) walk(item, x, [...path, i]); });
    } else if (isObject(v)) {
      for (const k of r.required ?? []) if (!Object.hasOwn(v, k)) bad(`${at} lacks the field ${text(k)}`, 'open');
      for (const [k, x] of Object.entries(v)) {
        const p = r.properties && Object.hasOwn(r.properties, k) ? r.properties[k] : r.additionalProperties;
        if (p === false) out.push({ path: [...path, k], at: 'key', message: notAField([...path, k], Object.keys(r.properties ?? {})) });
        else if (isObject(p)) walk(p, x, [...path, k]);
      }
    }
  };
  // a union: the branch the value's constant names is the one it is judged by; with no such branch
  // the values that would name one are the message
  const union = (r: Schema, v: unknown, path: Seg[]): void => {
    const all = (r.oneOf ?? r.anyOf)!.map((b) => resolve(schema, b));
    const tries = all.map((b) => problems({ ...b, $defs: schema.$defs }, v, limit));
    if (tries.some((t) => !t.length)) return;
    const consts = all.map((b) => b.const);
    if (consts.every((c) => c !== undefined)) { out.push({ path, at: 'value', message: notOneOf(path, consts, v) }); return; }
    const tag = Object.keys(all[0].properties ?? {}).find((k) => all.every((b) => b.properties?.[k]?.const !== undefined));
    if (tag && isObject(v)) {
      const names = all.map((b) => b.properties![tag].const);
      const i = names.findIndex((n) => same(n, v[tag]));
      if (i >= 0) { walk(all[i], v, path); return; }
      const where = Object.hasOwn(v, tag) ? { path: [...path, tag], at: 'value' as const } : { path, at: 'open' as const };
      out.push({ ...where, message: where.at === 'open' ? `${formatPath(path)} lacks the field ${text(tag)}: one of ${list(names)}` : notOneOf(where.path, names, v[tag]) });
      return;
    }
    // no constant tells the branches apart: the one the value comes nearest to
    const near = tries.reduce((a, b) => (b.length < a.length ? b : a));
    out.push(...near.map((p) => ({ ...p, path: [...path, ...p.path], message: `${formatPath(path)}${p.message.slice(1)}` })));
  };
  walk(schema, value, []);
  return out.slice(0, limit);
}

// ---------- a document that need not parse ----------

export interface DocNode { kind: 'object' | 'array' | 'string' | 'word'; from: number; to: number; closed: boolean; props: DocProp[]; items: DocNode[] }
export interface DocProp { key: string; from: number; to: number; colon: number; comma: number; value: DocNode | null }

const parsed = (raw: string): unknown => { try { return JSON.parse(raw); } catch { return raw.replace(/^"|"$/g, ''); } };

/** The text as a tree with every token's place, however unfinished it is; null when it holds nothing. */
export function readDoc(doc: string): DocNode | null {
  let root: DocNode | null = null;
  const stack: DocNode[] = [];
  const put = (n: DocNode): void => {
    const top = stack.at(-1);
    const last = top?.props.at(-1);
    if (!top) root ??= n;
    else if (top.kind === 'array') top.items.push(n);
    else if (last && last.colon >= 0 && last.comma < 0) last.value ??= n;
    else top.props.push({ key: String(parsed(doc.slice(n.from, n.to))), from: n.from, to: n.to, colon: -1, comma: -1, value: null });
  };
  const node = (kind: DocNode['kind'], from: number, to: number, closed: boolean): DocNode => ({ kind, from, to, closed, props: [], items: [] });
  for (const m of doc.matchAll(/"(?:[^"\\\n]|\\.)*("?)|[{}[\],:]|[^\s{}[\],:"]+/g)) {
    const [t] = m, from = m.index, to = from + t.length;
    const last = stack.at(-1)?.props.at(-1);
    if (t === '{' || t === '[') {
      const n = node(t === '{' ? 'object' : 'array', from, doc.length + 1, false);
      put(n);
      stack.push(n);
    } else if (t === '}' || t === ']') {
      const n = stack.pop();
      if (n) { n.to = to; n.closed = true; }
    } else if (t === ':') { if (last) last.colon = from; } else if (t === ',') { if (last) last.comma = from; } else if (t[0] === '"') put(node('string', from, to, t.length > 1 && m[1] === '"'));
    else put(node('word', from, to, true));
  }
  return root;
}

/** The value a tree holds, its unfinished parts left out. */
function valueOf(doc: string, n: DocNode): unknown {
  if (n.kind === 'array') return n.items.map((i) => valueOf(doc, i));
  if (n.kind === 'object') return Object.fromEntries(n.props.flatMap((p) => (p.value ? [[p.key, valueOf(doc, p.value)]] : [])));
  return parsed(doc.slice(n.from, n.to));
}

/** The place in the document a problem marks. A name written twice is its last, the one JSON keeps. */
export function rangeOf(root: DocNode | null, p: Pick<Problem, 'path' | 'at'>): { from: number; to: number } {
  let n = root;
  let key: DocProp | undefined;
  for (const seg of p.path) {
    key = n?.props.filter((x) => x.key === seg).at(-1);
    n = (n?.kind === 'array' ? n.items[seg as number] : key?.value) ?? null;
  }
  if (p.at === 'key' && key) return { from: key.from, to: key.to };
  return n ? { from: n.from, to: p.at === 'open' ? n.from + 1 : n.to } : { from: 0, to: 0 };
}

/**
 * The document, JSON of an object, with the value at a dotted path set and every other character as it
 * was: a layout, and a number JavaScript would round, are the reader's.
 */
export function setIn(doc: string, path: string, value: unknown): string {
  const keys = path.split('.');
  const nest = (rest: string[]) => rest.reduceRight((v, k) => `{${JSON.stringify(k)}: ${v}}`, JSON.stringify(value));
  const put = (from: number, to: number, s: string) => doc.slice(0, from) + s + doc.slice(to);
  let n = readDoc(doc);
  if (!n) return nest(keys);
  for (const [i, k] of keys.entries()) {
    const at: DocNode | null | undefined = n.props.filter((p) => p.key === k).at(-1)?.value;
    if (at && (i === keys.length - 1 || at.kind !== 'object')) return put(at.from, at.to, nest(keys.slice(i + 1)));
    if (at) { n = at; continue; }
    const last = n.props.at(-1);
    if (!last) return put(n.from, n.to, nest(keys.slice(i)));
    const gap = doc.slice(n.from + 1, n.props[0].from); // on a line of its own where the first one is
    return put(last.value!.to, last.value!.to, `,${gap.includes('\n') ? gap : ' '}${JSON.stringify(k)}: ${nest(keys.slice(i + 1))}`);
  }
  return doc;
}

// ---------- completion ----------

export interface Caret {
  kind: 'key' | 'value';
  /** The container's path for a key, the value's own for a value. */
  path: Seg[];
  /** The token the caret is in, which a choice replaces; empty where nothing is typed yet. */
  from: number;
  to: number;
  /** The names the object already has, without the one being typed. */
  present: string[];
  /** A colon already follows the name. */
  colon: boolean;
  /** The entry before ends without its comma. */
  comma: boolean;
}

/** Where the caret stands: in a name, in a value, or where one may be typed; null where neither may. */
export function caretAt(doc: string, pos: number): Caret | null {
  const root = readDoc(doc);
  if (!root) return doc.trim() ? null : { kind: 'value', path: [], from: pos, to: pos, present: [], colon: false, comma: false };
  let n: DocNode = root;
  const path: Seg[] = [];
  const on = (x: { from: number; to: number }) => x.from <= pos && pos <= x.to;
  const within = (x: DocNode) => x.from < pos && pos < x.to;
  const value = (seg: Seg, x: DocNode | null): Caret => ({ kind: 'value', path: [...path, seg], from: x?.from ?? pos, to: x?.to ?? pos, present: [], colon: false, comma: false });
  for (;;) {
    if (n.kind === 'string' || n.kind === 'word' || !within(n)) return null;
    if (n.kind === 'array') {
      const i = n.items.findIndex(on);
      const x: DocNode | undefined = n.items[i];
      if (!x) {
        const before: number = n.items.filter((y) => y.to <= pos).length;
        return /[[,]\s*$/.test(doc.slice(n.from, pos)) ? value(before, null) : null;
      }
      if (x.kind === 'string' || x.kind === 'word') return value(i, x);
      path.push(i);
      n = x;
      continue;
    }
    const names: string[] = n.props.map((p) => p.key);
    const i: number = n.props.filter((p) => p.from < pos).length - 1;
    const p: DocProp | undefined = n.props[i];
    const key = (comma: boolean): Caret => ({ kind: 'key', path, from: pos, to: pos, present: names, colon: false, comma });
    if (!p) return key(false);
    if (pos <= p.to) return { ...key(false), from: p.from, to: p.to, present: names.filter((_, j) => j !== i), colon: p.colon >= 0 };
    if (p.comma >= 0 && pos > p.comma) return key(false);
    if (p.colon < 0 || pos <= p.colon) return null;
    if (!p.value) return value(p.key, null);
    const leaf = p.value.kind === 'string' || p.value.kind === 'word';
    if (leaf && on(p.value)) return value(p.key, p.value);
    if (!leaf && within(p.value)) {
      path.push(p.key);
      n = p.value;
      continue;
    }
    // after a finished entry: another may follow, with the comma it lacks
    return pos > p.value.to && p.comma < 0 ? key(true) : null;
  }
}

export interface Choice {
  /** What the list shows and the typed text is matched with. */
  label: string;
  detail: string;
  info?: string;
  /** The value written after a name, where the schema gives one to start from. */
  start?: string;
}

/** The schemas of the value at `path`, by the document's other values where a union asks. */
function schemasAt(root: Schema, path: readonly Seg[], value: unknown): Schema[] {
  let at: Schema[] = [root];
  let v = value;
  path.forEach((seg, i) => {
    let of = v;
    // a constant being replaced does not rule its own alternatives out
    if (i === path.length - 1 && isObject(v)) { const { [seg as string]: _, ...rest } = v; of = rest; }
    at = at.flatMap((s) => branches(root, s, of)).flatMap((s) => {
      if (typeof seg === 'number') return s.prefixItems?.[seg] ?? s.items ?? [];
      const own = s.properties && Object.hasOwn(s.properties, seg as string) ? s.properties[seg as string] : s.additionalProperties;
      return isObject(own) ? [own as Schema] : [];
    });
    v = (v as Record<Seg & string, unknown> | undefined)?.[seg as string];
  });
  return at;
}

/** A schema in a few words: its type, its bounds. */
export function describe(root: Schema, s: Schema): string {
  const all = branches(root, s, undefined);
  const types = [...new Set(all.flatMap(typesOf))].join(' or ');
  const { minimum: lo, maximum: hi } = all[0];
  return types + (lo !== undefined && hi !== undefined ? `, ${lo} to ${hi}` : lo !== undefined ? `, at least ${lo}` : hi !== undefined ? `, at most ${hi}` : '');
}

interface Named { v: unknown; info?: string }

/** The values a schema names: its default first, then its constants, true, false and null. */
function values(root: Schema, s: Schema): Choice[] {
  const r = resolve(root, s);
  const all = branches(root, s, undefined);
  const own = all.flatMap((b): Named[] => (b.const !== undefined ? [{ v: b.const, info: b.description }] : (b.enum ?? []).map((v) => ({ v }))));
  const simple = all.flatMap(typesOf).flatMap((t): unknown[] => (t === 'boolean' ? [true, false] : t === 'null' ? [null] : [])).map((v): Named => ({ v }));
  const isDefault = (v: unknown) => r.default !== undefined && same(v, r.default);
  const list = [...own, ...simple];
  if (r.default !== undefined && !list.some((x) => isDefault(x.v))) list.unshift({ v: r.default });
  return list.sort((a, b) => Number(isDefault(b.v)) - Number(isDefault(a.v)))
    .map((x) => ({ label: JSON.stringify(x.v), detail: isDefault(x.v) ? 'default' : 'value', info: x.info }));
}

/** What a new field starts as: its default, its only value, or an empty container to type in. */
function start(root: Schema, s: Schema): string {
  const r = resolve(root, s);
  const named = values(root, s).filter((c) => c.label !== 'null');
  if (r.default !== undefined && r.default !== null) return JSON.stringify(r.default);
  if (named.length) return named.length === 1 ? named[0].label : '';
  const [t] = branches(root, s, undefined).flatMap(typesOf);
  return { string: '""', object: '{}', array: '[]' }[t] ?? '';
}

/** What the schema offers at the caret: the names an object may still get (the one that tells a union apart first, then the required), or the values it names. */
export function choices(schema: Schema, doc: string, at: Caret): Choice[] {
  const tree = readDoc(doc);
  const value = tree ? valueOf(doc, tree) : undefined;
  const seen = new Set<string>();
  const once = (c: Choice) => !seen.has(c.label) && Boolean(seen.add(c.label));
  if (at.kind === 'value') {
    if (!at.path.length) return [{ label: '{}', detail: 'the arguments' }];
    return schemasAt(schema, at.path, value).flatMap((s) => values(schema, s)).filter(once);
  }
  const here = at.path.reduce<unknown>((v, seg) => (v as Record<string, unknown> | undefined)?.[seg as string], value);
  return schemasAt(schema, at.path, value).flatMap((s) => branches(schema, s, here)).flatMap((s) => Object.entries(s.properties ?? {})
    .map(([k, p]) => ({
      label: k, detail: `${describe(schema, p)}${s.required?.includes(k) ? ', required' : ''}`, info: resolve(schema, p).description, start: start(schema, p), needed: Number(s.required?.includes(k) ?? false) + Number(p.const !== undefined),
    })))
    .filter((c) => !at.present.includes(c.label) && once(c))
    .sort((a, b) => b.needed - a.needed)
    .map(({ needed: _, ...c }) => c);
}

/** The edit that writes a choice at the caret: the token replaced, its colon and commas as JSON needs them. */
export function edit(doc: string, at: Caret, c: Choice): { from: number; to: number; insert: string; caret: number; more: boolean } {
  if (at.kind === 'value') return { from: at.from, to: at.to, insert: c.label, caret: at.from + (at.path.length ? c.label.length : 1), more: !at.path.length };
  const value = c.start ?? '';
  const head = `${at.comma ? ', ' : ''}${JSON.stringify(c.label)}${at.colon ? '' : ': '}`;
  const next = !at.colon && /^\s*"/.test(doc.slice(at.to)) ? ',' : '';
  const insert = at.colon ? head : `${head}${value}${next}`;
  const empty = value === '""' || value === '{}' || value === '[]';
  // the caret waits inside an empty text, object or list, else after the value
  const caret = at.from + head.length + (at.colon ? 0 : empty ? 1 : value.length);
  return { from: at.from, to: at.to, insert, caret, more: !at.colon && (value === '' || value === '{}') };
}
