// TOML for the algorithm manifests (ADR 0021): `algorithms/<id>/algorithm.toml` is written by
// `just algo sync` and read by the site (src/flow/packages.ts) and the tooling. One module both
// writes and reads it, so the two cannot disagree. It writes TOML 1.0 any parser reads: tables,
// arrays of tables, inline arrays and inline tables of strings, numbers and booleans; and it reads
// exactly what it writes (and the same language written by hand: comments, blank lines, either
// quote style). TOML has no null: a null or undefined value is left out.

export type TomlValue = string | number | boolean | TomlValue[] | { [k: string]: TomlValue };
export type TomlTable = { [k: string]: TomlValue };

const BARE = /^[A-Za-z0-9_-]+$/;
const key = (k: string): string => (BARE.test(k) ? k : JSON.stringify(k));
const isTable = (v: unknown): v is TomlTable => typeof v === 'object' && v !== null && !Array.isArray(v);
const isTableArray = (v: unknown): v is TomlTable[] => Array.isArray(v) && v.length > 0 && v.every(isTable);
const present = (v: unknown): boolean => v !== null && v !== undefined;

/** One value, inline. */
function inline(v: unknown, at: string): string {
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error(`toml: ${at} is not a finite number`);
    return String(v);
  }
  if (Array.isArray(v)) return `[${v.filter(present).map((x, i) => inline(x, `${at}[${i}]`)).join(', ')}]`;
  if (isTable(v)) {
    const parts = Object.entries(v).filter(([, x]) => present(x)).map(([k, x]) => `${key(k)} = ${inline(x, `${at}.${k}`)}`);
    return parts.length ? `{ ${parts.join(', ')} }` : '{}';
  }
  throw new Error(`toml: ${at} has no TOML form`);
}

/**
 * The TOML text of a document. Scalars and inline values of a table come first, then its
 * sub-tables, then its arrays of tables, each in the order the object holds them.
 */
export function stringifyToml(doc: TomlTable, header = ''): string {
  const out: string[] = header ? [header.trimEnd(), ''] : [];
  const emit = (t: TomlTable, path: string[], arrayItem: boolean): void => {
    const name = path.map(key).join('.');
    const scalars = Object.entries(t).filter(([, v]) => present(v) && !isTable(v) && !isTableArray(v));
    const tables = Object.entries(t).filter(([, v]) => isTable(v));
    const arrays = Object.entries(t).filter(([, v]) => isTableArray(v));
    if (path.length && (arrayItem || scalars.length || !tables.length && !arrays.length)) {
      if (out.length && out[out.length - 1] !== '') out.push('');
      out.push(arrayItem ? `[[${name}]]` : `[${name}]`);
    }
    for (const [k, v] of scalars) out.push(`${key(k)} = ${inline(v, [...path, k].join('.'))}`);
    for (const [k, v] of tables) emit(v as TomlTable, [...path, k], false);
    for (const [k, v] of arrays) for (const item of v as TomlTable[]) emit(item, [...path, k], true);
  };
  emit(doc, [], false);
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n')}\n`;
}

/** A parse error names the line, so a hand edit is easy to find. */
export class TomlError extends Error {}

class Reader {
  i = 0;
  readonly s: string;
  readonly line: number;
  constructor(s: string, line: number) { this.s = s; this.line = line; }
  fail(m: string): never { throw new TomlError(`toml: line ${this.line}: ${m}`); }
  ws(): void { while (this.i < this.s.length && (this.s[this.i] === ' ' || this.s[this.i] === '\t')) this.i++; }
  peek(): string { return this.s[this.i] ?? ''; }
  key(): string[] {
    const parts: string[] = [];
    for (;;) {
      this.ws();
      const c = this.peek();
      if (c === '"' || c === '\'') parts.push(this.string());
      else {
        const m = /^[A-Za-z0-9_-]+/.exec(this.s.slice(this.i));
        if (!m) this.fail('a key is expected');
        parts.push(m[0]);
        this.i += m[0].length;
      }
      this.ws();
      if (this.peek() !== '.') return parts;
      this.i++;
    }
  }
  string(): string {
    const q = this.peek();
    if (q === '\'') {
      const end = this.s.indexOf('\'', this.i + 1);
      if (end < 0) this.fail('an unterminated literal string');
      const v = this.s.slice(this.i + 1, end);
      this.i = end + 1;
      return v;
    }
    let j = this.i + 1;
    while (j < this.s.length && this.s[j] !== '"') j += this.s[j] === '\\' ? 2 : 1;
    if (j >= this.s.length) this.fail('an unterminated string');
    const raw = this.s.slice(this.i, j + 1);
    this.i = j + 1;
    try {
      return JSON.parse(raw) as string;
    } catch {
      return this.fail(`the string ${raw} has an escape TOML does not know`);
    }
  }
  value(): TomlValue {
    this.ws();
    const c = this.peek();
    if (c === '"' || c === '\'') return this.string();
    if (c === '[') {
      this.i++;
      const out: TomlValue[] = [];
      for (;;) {
        this.ws();
        if (this.peek() === ']') { this.i++; return out; }
        out.push(this.value());
        this.ws();
        if (this.peek() === ',') { this.i++; continue; }
        if (this.peek() === ']') { this.i++; return out; }
        this.fail('a , or ] is expected in an array');
      }
    }
    if (c === '{') {
      this.i++;
      const out: TomlTable = {};
      this.ws();
      if (this.peek() === '}') { this.i++; return out; }
      for (;;) {
        const k = this.key();
        if (this.peek() !== '=') this.fail('an = is expected in an inline table');
        this.i++;
        assign(out, k, this.value(), this);
        this.ws();
        if (this.peek() === ',') { this.i++; continue; }
        if (this.peek() === '}') { this.i++; return out; }
        this.fail('a , or } is expected in an inline table');
      }
    }
    const m = /^(true|false|[+-]?(?:\d[\d_]*)(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)/.exec(this.s.slice(this.i));
    if (!m) this.fail('a value is expected');
    this.i += m[0].length;
    if (m[0] === 'true' || m[0] === 'false') return m[0] === 'true';
    return Number(m[0].replaceAll('_', ''));
  }
  end(): void {
    this.ws();
    if (this.peek() === '#' || this.i >= this.s.length) return;
    this.fail(`unexpected ${JSON.stringify(this.s.slice(this.i, this.i + 12))}`);
  }
}

function assign(t: TomlTable, path: string[], v: TomlValue, r: Reader): void {
  let at = t;
  for (const k of path.slice(0, -1)) {
    if (!(k in at)) at[k] = {};
    const next = at[k];
    if (!isTable(next)) r.fail(`${path.join('.')}: ${k} is not a table`);
    at = next;
  }
  const last = path[path.length - 1];
  if (last in at) r.fail(`${path.join('.')} is defined twice`);
  at[last] = v;
}

/** Strip a comment that is not inside a string. */
function uncomment(line: string): string {
  let q = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '\\' && q === '"') i++;
      else if (c === q) q = '';
    } else if (c === '"' || c === '\'') q = c;
    else if (c === '#') return line.slice(0, i);
  }
  return line;
}

/**
 * Parse TOML text. A value spans one line, except an inline array, which may continue until
 * its brackets close. Throws a TomlError naming the line.
 */
export function parseToml(text: string): TomlTable {
  const root: TomlTable = {};
  let current = root;
  const lines = text.split(/\r?\n/);
  for (let n = 0; n < lines.length; n++) {
    let line = uncomment(lines[n]).trim();
    if (!line) continue;
    const r0 = new Reader(line, n + 1);
    if (line.startsWith('[[') || line.startsWith('[')) {
      const many = line.startsWith('[[');
      r0.i = many ? 2 : 1;
      const path = r0.key();
      if (!line.slice(r0.i).startsWith(many ? ']]' : ']')) r0.fail('a table header must close');
      r0.i += many ? 2 : 1;
      r0.end();
      let at = root;
      for (const k of path.slice(0, -1)) {
        const next = at[k];
        if (next === undefined) at = (at[k] = {}) as TomlTable;
        else if (isTable(next)) at = next;
        else if (Array.isArray(next) && isTable(next[next.length - 1])) at = next[next.length - 1] as TomlTable;
        else r0.fail(`${k} is not a table`);
      }
      const last = path[path.length - 1];
      if (many) {
        const list = (at[last] ??= []) as TomlValue[];
        if (!Array.isArray(list)) r0.fail(`${path.join('.')} is not an array of tables`);
        const t: TomlTable = {};
        list.push(t);
        current = t;
      } else {
        if (at[last] !== undefined && !isTable(at[last])) r0.fail(`${path.join('.')} is defined twice`);
        current = (at[last] ??= {}) as TomlTable;
      }
      continue;
    }
    // an inline array may run over several lines: join until its brackets balance
    while (depth(line) > 0 && n + 1 < lines.length) line = `${line} ${uncomment(lines[++n]).trim()}`;
    const r = new Reader(line, n + 1);
    const k = r.key();
    if (r.peek() !== '=') r.fail('an = is expected after a key');
    r.i++;
    const v = r.value();
    r.end();
    assign(current, k, v, r);
  }
  return root;
}

/** Open brackets minus closed ones, outside strings. */
function depth(line: string): number {
  let d = 0;
  let q = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '\\' && q === '"') i++;
      else if (c === q) q = '';
    } else if (c === '"' || c === '\'') q = c;
    else if (c === '[' || c === '{') d++;
    else if (c === ']' || c === '}') d--;
  }
  return d;
}
