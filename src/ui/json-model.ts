// The JSON views' model (src/ui/json-view.ts, rule project.code-surfaces-use-the-shell): pure
// helpers with no DOM and no editor, so Node tests them (test/ui-json-model.test.ts) and the
// navbar's global switch reads the remembered mode without loading CodeMirror. Compact is one
// line, Pretty keeps a container on one line when it fits and breaks the rest, Tree walks the
// value; a string that holds an object or an array as JSON (MCP's result.content[0].text) is a
// subtree of its own, reached through the ⟨JSON⟩ step.

export const MODES = ['compact', 'pretty', 'tree'] as const;
export type JsonMode = (typeof MODES)[number];
/** The step into a string that holds JSON. */
export const EMBED: unique symbol = Symbol('json-in-string');
export type Seg = string | number | typeof EMBED;

/** The mode a stored or linked word names, or null. */
export const parseMode = (s: unknown): JsonMode | null => (MODES.includes(s as JsonMode) ? (s as JsonMode) : null);

/** Where the global switch is remembered, and the event that tells every view it moved. */
export const STORE_KEY = 'algoglyph-json-mode';
export const MODE_EVENT = 'algoglyph:json-mode';
/** The views' mode when the reader has chosen none. */
export const DEFAULT_MODE: JsonMode = 'pretty';

/** The mode the reader chose for every view, remembered across visits. */
export function storedMode(store: Pick<Storage, 'getItem'> | null = globalThis.localStorage ?? null): JsonMode {
  try { return parseMode(store?.getItem(STORE_KEY)) ?? DEFAULT_MODE; } catch { return DEFAULT_MODE; }
}

/** Set every view's mode (the navbar's switch): remembered, then told to every view on the page. */
export function setGlobalMode(m: JsonMode, store: Pick<Storage, 'setItem'> | null = globalThis.localStorage ?? null, target: EventTarget = globalThis): void {
  try { store?.setItem(STORE_KEY, m); } catch { /* a private window keeps it for this page only */ }
  target.dispatchEvent(new CustomEvent(MODE_EVENT, { detail: m }));
}

/** Pretty JSON that keeps a container on one line when it fits in `width` characters. */
export function prettyJson(value: unknown, width = 72, indent = ''): string {
  const flat = JSON.stringify(value);
  if (flat === undefined) return 'null';
  if (value === null || typeof value !== 'object' || flat.length + indent.length <= width) return flat;
  const inner = `${indent}  `;
  const items = Array.isArray(value)
    ? value.map((v) => inner + prettyJson(v ?? null, width, inner))
    : Object.entries(value).filter(([, v]) => v !== undefined && typeof v !== 'function')
      .map(([k, v]) => `${inner}${JSON.stringify(k)}: ${prettyJson(v, width, inner).trimStart()}`);
  if (!items.length) return Array.isArray(value) ? '[]' : '{}';
  return Array.isArray(value) ? `[\n${items.join(',\n')}\n${indent}]` : `{\n${items.join(',\n')}\n${indent}}`;
}

/** A value as a mode writes it (Tree shows the Pretty text when it falls back to the document). */
export const formatJson = (value: unknown, mode: JsonMode): string => (mode === 'compact' ? JSON.stringify(value) ?? 'null' : prettyJson(value));

/** A string that holds an object or an array as JSON, parsed; otherwise undefined. */
export function embedded(v: unknown): object | undefined {
  if (typeof v !== 'string' || v.length < 2 || !/^\s*[[{]/.test(v)) return undefined;
  try {
    const p: unknown = JSON.parse(v);
    return p !== null && typeof p === 'object' ? p : undefined;
  } catch { return undefined; }
}

/** `$.a.b[0]["odd key"]⟨JSON⟩.c`: a path as a reader copies it. */
export function formatPath(segs: readonly Seg[]): string {
  return `$${segs.map((s) => (s === EMBED ? '⟨JSON⟩' : typeof s === 'number' ? `[${s}]` : /^[A-Za-z_$][\w$]*$/.test(s) ? `.${s}` : `[${JSON.stringify(s)}]`)).join('')}`;
}

/** A path as one string, for sets and DOM keys. */
export const segKey = (segs: readonly Seg[]): string => JSON.stringify(segs.map((s) => (s === EMBED ? '⟨JSON⟩' : s)));

/** The value at a path, following ⟨JSON⟩ into strings; undefined when there is none. */
export function valueAt(root: unknown, segs: readonly Seg[]): unknown {
  let v: unknown = root;
  for (const s of segs) {
    v = s === EMBED ? embedded(v) : v !== null && typeof v === 'object' && Object.hasOwn(v, s) ? (v as Record<string | number, unknown>)[s] : undefined;
    if (v === undefined) return undefined;
  }
  return v;
}

/** A node's children: an array's items, an object's entries, a JSON string's parsed value. */
export function children(v: unknown): [Seg, unknown][] {
  const e = embedded(v);
  if (e !== undefined) return [[EMBED, e]];
  if (Array.isArray(v)) return v.map((x, i) => [i, x]);
  if (v !== null && typeof v === 'object') return Object.entries(v);
  return [];
}

/** Whether a node opens: a non-empty container or a string holding JSON. */
export const isBranch = (v: unknown): boolean => (v !== null && typeof v === 'object' && Object.keys(v).length > 0) || embedded(v) !== undefined;

/** How many nodes a value has, the root and every string's JSON counted. */
export function countNodes(v: unknown): number {
  let n = 1;
  for (const [, c] of children(v)) n += countNodes(c);
  return n;
}

/** Every path whose key or primitive value contains `q` (case-insensitive), at most `limit`. */
export function searchJson(root: unknown, q: string, limit = 400): Seg[][] {
  const out: Seg[][] = [];
  const needle = q.trim().toLowerCase();
  const walk = (v: unknown, segs: Seg[]) => {
    if (out.length >= limit) return;
    const last = segs[segs.length - 1];
    const keyHit = typeof last === 'string' && last.toLowerCase().includes(needle);
    const valHit = (v === null || typeof v !== 'object') && embedded(v) === undefined && String(v).toLowerCase().includes(needle);
    if (segs.length && (keyHit || valHit)) out.push(segs);
    for (const [k, c] of children(v)) walk(c, [...segs, k]);
  };
  if (needle) walk(root, []);
  return out;
}

/** The reason a blank document gives: nothing to show yet, which is not an error. */
export const EMPTY = 'empty';

/** A document parsed, or the reason it is not JSON (EMPTY when it is blank). */
export function parseJson(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  if (!text.trim()) return { ok: false, error: EMPTY };
  try { return { ok: true, value: JSON.parse(text) }; } catch (e) { return { ok: false, error: (e as Error).message }; }
}

/** Whether two documents hold the same value, so that one is only the other laid out anew. */
export function sameValue(a: string, b: string): boolean {
  const [p, q] = [parseJson(a), parseJson(b)];
  return p.ok && q.ok && JSON.stringify(p.value) === JSON.stringify(q.value);
}

/**
 * The mode an editable view opens a document in, when it is not the reader's own (undefined): the
 * tree has no caret, so a reader already typing keeps a text, and it shows no document that does
 * not parse, so what is written so far stays where it can be corrected.
 */
export const openingMode = (text: string, typing: boolean, stored: JsonMode = storedMode()): JsonMode | undefined =>
  (stored === 'tree' && (typing || !parseJson(text).ok) ? 'pretty' : undefined);
