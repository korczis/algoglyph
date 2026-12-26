// AlgoGlyph Live Markdown (ADR 0015): a livebook or a runbook as one Markdown file that reads as
// a document in any editor and diff, with its executable cells as fenced blocks under a one-line
// HTML comment. The parser and the serializer here are the only ones: serialize(parse(text)) is
// the canonical text, and parse(serialize(doc)) is the same document.
//
//   <!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"…","kind":"livebook"} -->
//
//   # Title
//
//   Markdown …
//
//   ## A section                     an ordinary section: its cells see every earlier one
//
//   <!-- algoglyph:{"branch":"a-section"} -->
//   ## A branch                      a branching section: it sees its parent and what precedes
//                                    it; nothing outside sees it; it runs in its own worker
//
//   <!-- algoglyph:{"cell":"map","kind":"input"} -->
//   ```json                          a cell: the comment says what it is, the fence holds its
//   { … }                            source verbatim (JSON for input and smart cells, Rhai for
//   ```                              the rest)
//
//   <!-- algoglyph:flows {…} -->     the workflows its flow cells name, by digest (ADR 0043), when
//                                    the document carries them
//   <!-- algoglyph:lock {…} -->      the pins (capability versions and digests), last, so the
//                                    prose stays readable
//
// The dialect shares the .livemd extension and its shape (sections, fenced cells, metadata in
// HTML comments) with Elixir Livebook. Livebook opens such a file as Markdown and does not run
// it (its cells are Elixir); this parser opens a Livebook file read-only: its sections and prose,
// with each Elixir cell shown as a foreign cell that does not run here.

export const SCHEMA = 'algoglyph.livebook/v1';
const TAG = 'algoglyph:';
const LIVEBOOK_TAG = 'livebook:';

export type DocKind = 'livebook' | 'runbook';
export type CellKind = 'input' | 'smart' | 'rhai' | 'assert' | 'package' | 'notebook' | 'flow' | 'foreign';
export const CELL_KINDS: CellKind[] = ['input', 'smart', 'rhai', 'assert', 'package', 'notebook', 'flow', 'foreign'];
/** The fence language each kind is written in. */
export const LANG: Record<CellKind, string> = {
  input: 'json', smart: 'json', rhai: 'rhai', assert: 'rhai', package: 'rhai', notebook: 'text', flow: 'json', foreign: 'elixir',
};

/** What a runbook asks of a step (a section): an approval before it runs, and how often to retry. */
export interface Step {
  approval?: string;
  retries?: number;
}

/** A runbook cell's part in its step. */
export type Role = 'pre' | 'action' | 'post';

export interface Cell {
  type: 'cell';
  id: string;
  kind: CellKind;
  /** The fence's language, as written. */
  lang: string;
  source: string;
  /** A smart cell's capability and contract version. */
  capability?: string;
  version?: number;
  /** A smart cell's request fields, or a flow cell's `node.param`, taken from another cell's value:
   * path → `cell.path`. */
  bind?: Record<string, string>;
  /** Cells this one declares it reads, beyond those its source names. */
  uses?: string[];
  role?: Role;
}

export interface Markdown { type: 'markdown'; text: string }
export type Block = Markdown | Cell;

export interface Section {
  id: string;
  title: string;
  /** The parent section's id, for a branching section. */
  branch?: string;
  step?: Step;
  blocks: Block[];
}

export interface Pin { version: number; contract_digest: string; digest?: string }
export interface Lock { lab?: string; capabilities: Record<string, Pin> }

export interface Doc {
  schema: string;
  id: string;
  kind: DocKind;
  title: string;
  /** Prose before the first section. */
  intro: string;
  sections: Section[];
  lock: Lock;
  /** Workflows the document carries for its flow cells: digest → FlowLink query (ADR 0043). */
  flows?: Record<string, string>;
  /** True when the file is Elixir Livebook's own, read here without running. */
  foreign?: boolean;
}

export class FormatError extends Error {
  constructor(readonly line: number, message: string) {
    super(`line ${line}: ${message}`);
  }
}

export const slug = (s: string): string => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';

/** A cell id: a Rhai identifier, so a cell names another by it. */
export const CELL_ID = /^[a-z][a-z0-9_]*$/;

function comment(line: string, tag: string): unknown | undefined {
  const m = /^<!--\s*(\S+?)(\{.*\})\s*-->\s*$/.exec(line.trim());
  if (!m || m[1] !== tag) return undefined;
  try {
    return JSON.parse(m[2]);
  } catch {
    return undefined;
  }
}

const fenceOpen = (line: string): { mark: string; lang: string } | null => {
  const m = /^(`{3,}|~{3,})\s*([\w+-]*)\s*$/.exec(line);
  return m ? { mark: m[1], lang: m[2] } : null;
};

const fenceCloses = (line: string, mark: string): boolean =>
  line.trim().startsWith(mark[0].repeat(mark.length)) && /^(`+|~+)$/.test(line.trim()) && line.trim()[0] === mark[0];

function asCell(meta: Record<string, unknown>, lang: string, source: string, line: number): Cell {
  const id = String(meta.cell ?? '');
  if (!CELL_ID.test(id)) throw new FormatError(line, `a cell id is a lowercase identifier, not '${id}'`);
  const kind = (meta.kind ?? (lang === 'json' ? 'input' : 'rhai')) as CellKind;
  if (!CELL_KINDS.includes(kind) || kind === 'foreign') throw new FormatError(line, `'${String(meta.kind)}' is not a cell kind`);
  const c: Cell = { type: 'cell', id, kind, lang: lang || LANG[kind], source };
  if (kind === 'smart') {
    if (typeof meta.capability !== 'string' || !meta.capability) throw new FormatError(line, `smart cell '${id}' names no capability`);
    if (!Number.isInteger(meta.version)) throw new FormatError(line, `smart cell '${id}' names no contract version`);
    c.capability = meta.capability;
    c.version = meta.version as number;
  }
  if (meta.bind !== undefined) {
    if (!meta.bind || typeof meta.bind !== 'object' || Array.isArray(meta.bind)) throw new FormatError(line, `cell '${id}': bind is a map`);
    c.bind = Object.fromEntries(Object.entries(meta.bind as Record<string, unknown>).map(([k, v]) => [k, String(v)]));
  }
  if (meta.uses !== undefined) {
    if (!Array.isArray(meta.uses)) throw new FormatError(line, `cell '${id}': uses is a list`);
    c.uses = meta.uses.map(String);
  }
  if (meta.role !== undefined) {
    if (!['pre', 'action', 'post'].includes(String(meta.role))) throw new FormatError(line, `cell '${id}': role is pre, action or post`);
    c.role = meta.role as Role;
  }
  return c;
}

/** Read a document. An AlgoGlyph file is read whole or refused with the line at fault; an Elixir
 * Livebook file (no algoglyph header) is read as a foreign, read-only document. */
export function parse(text: string): Doc {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  let i = 0;
  const skipBlank = () => { while (i < lines.length && !lines[i].trim()) i++; };
  skipBlank();
  const head = comment(lines[i] ?? '', TAG) as Record<string, unknown> | undefined;
  const foreign = !head || head.schema === undefined;
  if (head && head.schema !== undefined) {
    if (head.schema !== SCHEMA) throw new FormatError(i + 1, `schema '${String(head.schema)}' is not ${SCHEMA}`);
    i++;
  }
  // Livebook's own notebook metadata comment, if any
  if (foreign && comment(lines[i] ?? '', LIVEBOOK_TAG) !== undefined) i++;
  skipBlank();
  const h1 = /^#\s+(.+?)\s*$/.exec(lines[i] ?? '');
  if (!h1) throw new FormatError(i + 1, 'a document opens with its title, `# Title`');
  const title = h1[1];
  i++;
  const kind = head?.kind === 'runbook' ? 'runbook' : 'livebook';
  if (head && head.kind !== undefined && head.kind !== 'livebook' && head.kind !== 'runbook') {
    throw new FormatError(1, `kind '${String(head.kind)}' is neither livebook nor runbook`);
  }
  const doc: Doc = {
    schema: SCHEMA, id: typeof head?.id === 'string' && head.id ? head.id : slug(title), kind, title, intro: '',
    sections: [], lock: { capabilities: {} }, ...(foreign ? { foreign: true } : {}),
  };
  let section: Section | null = null;
  let prose: string[] = [];
  let pendingSection: { branch?: string; step?: Step; livebookBranch?: number } = {};
  let foreignCount = 0;
  const flush = () => {
    const t = prose.join('\n').replace(/^\n+|\s+$/g, '');
    prose = [];
    if (!t) return;
    if (section) {
      const last = section.blocks[section.blocks.length - 1];
      if (last?.type === 'markdown') last.text += `\n\n${t}`;
      else section.blocks.push({ type: 'markdown', text: t });
    } else doc.intro = doc.intro ? `${doc.intro}\n\n${t}` : t;
  };
  const readFence = (at: number): { lang: string; source: string; next: number } | null => {
    const f = fenceOpen(lines[at] ?? '');
    if (!f) return null;
    const body: string[] = [];
    let j = at + 1;
    while (j < lines.length && !fenceCloses(lines[j], f.mark)) body.push(lines[j++]);
    if (j >= lines.length) throw new FormatError(at + 1, 'a fence that never closes');
    return { lang: f.lang, source: body.join('\n'), next: j + 1 };
  };
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    const block = /^<!--\s*algoglyph:(lock|flows)/.exec(trimmed);
    if (block) {
      const what = block[1];
      const body: string[] = [trimmed.slice(block[0].length)];
      while (!body[body.length - 1].includes('-->')) {
        i++;
        if (i >= lines.length) throw new FormatError(i, `the ${what} comment never closes`);
        body.push(lines[i]);
      }
      const json = body.join('\n').replace(/-->\s*$/, '');
      try {
        if (what === 'lock') {
          const lock = JSON.parse(json) as Lock;
          doc.lock = { ...(lock.lab ? { lab: lock.lab } : {}), capabilities: lock.capabilities ?? {} };
        } else {
          const flows = JSON.parse(json) as Record<string, unknown>;
          if (!flows || typeof flows !== 'object' || Array.isArray(flows) || !Object.values(flows).every((v) => typeof v === 'string')) {
            throw new Error('it is not a map of digests to links');
          }
          doc.flows = flows as Record<string, string>;
        }
      } catch (e) {
        throw new FormatError(i + 1, `the ${what} ${what === 'lock' ? 'is' : 'are'} not JSON: ${(e as Error).message}`);
      }
      i++;
      continue;
    }
    const meta = comment(line, TAG) as Record<string, unknown> | undefined;
    const lbMeta = foreign ? comment(line, LIVEBOOK_TAG) as Record<string, unknown> | undefined : undefined;
    if (meta && (meta.branch !== undefined || meta.step !== undefined) && meta.cell === undefined) {
      flush();
      pendingSection = {
        ...(typeof meta.branch === 'string' ? { branch: meta.branch } : {}),
        ...(meta.step && typeof meta.step === 'object' ? { step: meta.step as Step } : {}),
      };
      i++;
      continue;
    }
    if (lbMeta && typeof lbMeta.branch_parent_index === 'number') {
      flush();
      pendingSection = { livebookBranch: lbMeta.branch_parent_index };
      i++;
      continue;
    }
    const h2 = /^##\s+(.+?)\s*$/.exec(line);
    if (h2) {
      flush();
      const taken = new Set(doc.sections.map((s) => s.id));
      let id = slug(h2[1]);
      for (let k = 2; taken.has(id); k++) id = `${slug(h2[1])}-${k}`;
      section = { id, title: h2[1], blocks: [] };
      if (pendingSection.branch) section.branch = pendingSection.branch;
      if (pendingSection.livebookBranch !== undefined) {
        const parent = doc.sections[pendingSection.livebookBranch];
        if (parent) section.branch = parent.id;
      }
      if (pendingSection.step) section.step = pendingSection.step;
      pendingSection = {};
      doc.sections.push(section);
      i++;
      continue;
    }
    if (meta && meta.cell !== undefined) {
      flush();
      const at = i;
      i++;
      skipBlank();
      const f = readFence(i);
      if (!f) throw new FormatError(at + 1, `cell '${String(meta.cell)}' has no fenced source after its comment`);
      if (!section) throw new FormatError(at + 1, 'a cell sits in a section: put a `## Section` before it');
      section.blocks.push(asCell(meta, f.lang, f.source, at + 1));
      i = f.next;
      continue;
    }
    if (lbMeta) {
      // a smart cell or other Livebook object: kept as prose would lose nothing of what runs here
      i++;
      continue;
    }
    const f = fenceOpen(line);
    if (foreign && f && (f.lang === 'elixir' || f.lang === 'erlang')) {
      flush();
      const block = readFence(i)!;
      if (!section) {
        section = { id: 'setup', title: 'Setup', blocks: [] };
        doc.sections.push(section);
      }
      section.blocks.push({ type: 'cell', id: `elixir_${++foreignCount}`, kind: 'foreign', lang: block.lang, source: block.source });
      i = block.next;
      continue;
    }
    if (f) {
      // a plain fence inside prose: kept verbatim with the prose
      const block = readFence(i)!;
      prose.push(...lines.slice(i, block.next));
      i = block.next;
      continue;
    }
    prose.push(line);
    i++;
  }
  flush();
  return doc;
}

/** A fence that no line of the source can close. */
function fence(source: string): string {
  const longest = Math.max(2, ...[...source.matchAll(/`+/g)].map((m) => m[0].length));
  return '`'.repeat(longest + 1);
}

function cellMeta(c: Cell): string {
  const m: Record<string, unknown> = { cell: c.id, kind: c.kind };
  if (c.capability !== undefined) m.capability = c.capability;
  if (c.version !== undefined) m.version = c.version;
  if (c.bind && Object.keys(c.bind).length) m.bind = Object.fromEntries(Object.keys(c.bind).sort().map((k) => [k, c.bind![k]]));
  if (c.uses && c.uses.length) m.uses = c.uses;
  if (c.role) m.role = c.role;
  return `<!-- ${TAG}${JSON.stringify(m)} -->`;
}

/** The canonical text of a document. A foreign (Elixir Livebook) document is written as an
 * AlgoGlyph one: its Elixir cells stay foreign and still do not run. */
export function serialize(doc: Doc): string {
  const out: string[] = [];
  out.push(`<!-- ${TAG}${JSON.stringify({ schema: SCHEMA, id: doc.id, kind: doc.kind })} -->`, '', `# ${doc.title}`, '');
  if (doc.intro.trim()) out.push(doc.intro.trim(), '');
  for (const s of doc.sections) {
    if (s.branch !== undefined || s.step !== undefined) {
      const m: Record<string, unknown> = {};
      if (s.branch !== undefined) m.branch = s.branch;
      if (s.step !== undefined) m.step = s.step;
      out.push(`<!-- ${TAG}${JSON.stringify(m)} -->`);
    }
    out.push(`## ${s.title}`, '');
    for (const b of s.blocks) {
      if (b.type === 'markdown') {
        if (b.text.trim()) out.push(b.text.replace(/^\n+|\s+$/g, ''), '');
        continue;
      }
      if (b.kind === 'foreign') {
        // written back as prose an AlgoGlyph reader shows but never runs
        out.push(`${fence(b.source)}${b.lang}`, b.source, fence(b.source), '');
        continue;
      }
      const f = fence(b.source);
      out.push(cellMeta(b), '', `${f}${b.lang}`, b.source, f, '');
    }
  }
  const flows = Object.keys(doc.flows ?? {}).sort();
  if (flows.length) {
    out.push(`<!-- ${TAG}flows`, JSON.stringify(Object.fromEntries(flows.map((k) => [k, doc.flows![k]])), null, 2), '-->', '');
  }
  const caps = Object.keys(doc.lock.capabilities).sort();
  if (caps.length || doc.lock.lab) {
    const lock = {
      ...(doc.lock.lab ? { lab: doc.lock.lab } : {}),
      capabilities: Object.fromEntries(caps.map((k) => {
        const p = doc.lock.capabilities[k];
        return [k, { version: p.version, contract_digest: p.contract_digest, ...(p.digest ? { digest: p.digest } : {}) }];
      })),
    };
    out.push(`<!-- ${TAG}lock`, JSON.stringify(lock, null, 2), '-->', '');
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n*$/, '\n');
}

/** Every cell of a document, in order, with its section. */
export function cells(doc: Doc): { cell: Cell; section: Section; index: number }[] {
  const out: { cell: Cell; section: Section; index: number }[] = [];
  for (const section of doc.sections) {
    for (const b of section.blocks) if (b.type === 'cell') out.push({ cell: b, section, index: out.length });
  }
  return out;
}

/** JSON written for a reader: two-space indent, a list of numbers or of short lists on one line. */
export function pretty(v: unknown, indent = ''): string {
  const inner = `${indent}  `;
  const flat = (x: unknown): boolean => x === null || typeof x !== 'object'
    || (Array.isArray(x) && x.length <= 4 && x.every((y) => y === null || typeof y !== 'object'));
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    if (v.every(flat)) {
      const items = v.map((x) => JSON.stringify(x));
      const one = `[${items.join(', ')}]`;
      if (one.length + indent.length <= 96) return one;
      const rows: string[] = [];
      let row = '';
      for (const it of items) {
        if (row && row.length + it.length + inner.length > 94) { rows.push(row); row = ''; }
        row = row ? `${row}, ${it}` : it;
      }
      if (row) rows.push(row);
      return `[\n${rows.map((r) => inner + r).join(',\n')}\n${indent}]`;
    }
    return `[\n${v.map((x) => inner + pretty(x, inner)).join(',\n')}\n${indent}]`;
  }
  if (v && typeof v === 'object') {
    const keys = Object.keys(v as object);
    if (!keys.length) return '{}';
    return `{\n${keys.map((k) => `${inner}${JSON.stringify(k)}: ${pretty((v as Record<string, unknown>)[k], inner)}`).join(',\n')}\n${indent}}`;
  }
  return JSON.stringify(v);
}
