// A document's cells as a typed DAG (ADR 0015). Which cell a cell may read is decided by where it
// sits, and which cells it does read is inferred from its source and checked against that:
//
// - a cell in an ordinary section sees every earlier cell of every ordinary section;
// - a cell in a branching section sees what its parent section saw, the parent's own cells, and
//   the earlier cells of its own branch; nothing outside a branch sees into it, and a branch does
//   not branch again;
// - a Rhai cell reads the cells whose ids it names (an identifier outside strings and comments);
//   a smart cell reads the cells its `bind` names, and the package cell of a `user.<name>`
//   capability; any cell may add `uses`.
//
// Edges only point backwards in the document, so the graph has no cycle by construction; a
// reference to a later cell, to another branch or to no cell is a diagnostic naming both cells.
// A cell's fingerprint is its own definition and the fingerprints of what it reads, so a change
// marks exactly the cells downstream of it, and nothing else, stale.
import { sha256Hex } from '../core/data';
import { FLOW_BIND, flowRef } from './flow';
import { cells, CELL_ID, type Cell, type Doc, type Section } from './format';

export interface Diag { cell?: string; section?: string; message: string }

export interface Node {
  cell: Cell;
  section: Section;
  /** The section whose worker runs it: a branch's own id, or '' for the main line. */
  lane: string;
  deps: string[];
}

export interface Graph {
  nodes: Map<string, Node>;
  order: string[];
  diags: Diag[];
}

const RHAI_WORDS = new Set([
  'let', 'const', 'if', 'else', 'switch', 'do', 'while', 'loop', 'until', 'for', 'in', 'continue', 'break',
  'return', 'throw', 'try', 'catch', 'fn', 'private', 'import', 'export', 'as', 'true', 'false', 'this', 'global',
]);

/** The identifiers a Rhai source names, outside strings, character literals and comments. */
export function identifiers(source: string): Set<string> {
  const out = new Set<string>();
  let i = 0;
  const n = source.length;
  while (i < n) {
    const c = source[i];
    if (c === '/' && source[i + 1] === '/') {
      while (i < n && source[i] !== '\n') i++;
    } else if (c === '/' && source[i + 1] === '*') {
      i = source.indexOf('*/', i + 2);
      i = i < 0 ? n : i + 2;
    } else if (c === '"' || c === '`' || c === "'") {
      i++;
      while (i < n && source[i] !== c) i += source[i] === '\\' ? 2 : 1;
      i++;
    } else if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_]/.test(source[j])) j++;
      const word = source.slice(i, j);
      // a field (x.word) or a map key (word:) is not a variable
      const prev = source.slice(0, i).trimEnd().slice(-1);
      const next = source.slice(j).trimStart()[0];
      if (prev !== '.' && next !== ':' && !RHAI_WORDS.has(word)) out.add(word);
      i = j;
    } else i++;
  }
  return out;
}

/** A dotted path a binding may name: identifier segments, never one that reaches a prototype. */
export const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
export const safePath = (p: string): boolean => p.split('.').every((k) => /^[A-Za-z0-9_]+$/.test(k) && !FORBIDDEN_KEYS.has(k));

/** What a cell reads: its declared `uses`, what its source and bindings name, and the packages
 * it calls (`user_square(…)`, `invoke("user.square", …)`), whose source is part of its result. */
function reads(c: Cell, known: Set<string>): string[] {
  const out = new Set<string>(c.uses ?? []);
  if (c.kind === 'rhai' || c.kind === 'assert') {
    for (const w of identifiers(c.source)) if (known.has(w) && w !== c.id) out.add(w);
    for (const m of c.source.matchAll(/\buser[._]([a-z][a-z0-9_]*)/g)) if (known.has(m[1]) && m[1] !== c.id) out.add(m[1]);
  }
  if (c.kind === 'smart' || c.kind === 'flow') {
    for (const ref of Object.values(c.bind ?? {})) out.add(ref.split('.')[0]);
    if (c.capability?.startsWith('user.')) out.add(c.capability.slice('user.'.length));
  }
  return [...out];
}

/** The graph of a document, with every reason it cannot run as written. */
export function graph(doc: Doc): Graph {
  const diags: Diag[] = [];
  const nodes = new Map<string, Node>();
  const order: string[] = [];
  const sections = new Map(doc.sections.map((s, i) => [s.id, { s, i }]));
  for (const s of doc.sections) {
    if (s.branch === undefined) continue;
    const p = sections.get(s.branch);
    if (!p) diags.push({ section: s.id, message: `branches from '${s.branch}', which is no section` });
    else if (p.i >= sections.get(s.id)!.i) diags.push({ section: s.id, message: `branches from '${s.branch}', which comes after it` });
    else if (p.s.branch !== undefined) diags.push({ section: s.id, message: `branches from '${s.branch}', itself a branch; a branch does not branch again` });
  }
  const all = cells(doc);
  const known = new Set(all.map((x) => x.cell.id));
  // where each cell is, to decide what it may see
  const at = new Map<string, { section: Section; si: number; ci: number }>();
  for (const { cell, section, index } of all) {
    if (!CELL_ID.test(cell.id)) diags.push({ cell: cell.id, message: `'${cell.id}' is not a cell id (a lowercase identifier)` });
    if (at.has(cell.id)) {
      diags.push({ cell: cell.id, message: `two cells are called '${cell.id}'` });
      continue;
    }
    at.set(cell.id, { section, si: sections.get(section.id)!.i, ci: index });
  }
  const visible = (reader: { section: Section; ci: number }, target: { section: Section; si: number; ci: number }): boolean => {
    if (target.ci >= reader.ci) return false;
    if (target.section.branch !== undefined) return target.section.id === reader.section.id;
    if (reader.section.branch === undefined) return true;
    // a branch reader: the main line up to the end of its parent section
    const parent = sections.get(reader.section.branch);
    return parent !== undefined && target.si <= parent.i;
  };
  for (const { cell, section } of all) {
    if (nodes.has(cell.id)) {
      diags.push({ cell: cell.id, message: `a second cell is named '${cell.id}'; only the first one runs` });
      continue;
    }
    for (const [path, ref] of Object.entries(cell.bind ?? {})) {
      if (!(cell.kind === 'flow' ? FLOW_BIND.test(path) : safePath(path)) || !safePath(ref)) diags.push({ cell: cell.id, message: `binds '${path}' to '${ref}': a binding names identifier paths only` });
    }
    const here = at.get(cell.id)!;
    const deps: string[] = [];
    for (const d of reads(cell, known)) {
      const there = at.get(d);
      if (!there) diags.push({ cell: cell.id, message: `reads '${d}', which is no cell` });
      else if (!visible(here, there)) {
        const why = there.ci >= here.ci ? 'which comes after it'
          : there.section.branch !== undefined ? `which is inside the branch '${there.section.title}'` : 'which this branch cannot see';
        diags.push({ cell: cell.id, message: `reads '${d}', ${why}` });
      } else deps.push(d);
    }
    if (cell.kind === 'smart') {
      if (!cell.capability) diags.push({ cell: cell.id, message: 'names no capability' });
      try {
        const req = JSON.parse(cell.source);
        if (!req || typeof req !== 'object' || Array.isArray(req)) diags.push({ cell: cell.id, message: 'its request is not a JSON map' });
      } catch (e) {
        diags.push({ cell: cell.id, message: `its request is not JSON: ${(e as Error).message}` });
      }
    }
    if (cell.kind === 'input') {
      try {
        JSON.parse(cell.source);
      } catch (e) {
        diags.push({ cell: cell.id, message: `its value is not JSON: ${(e as Error).message}` });
      }
    }
    if (cell.kind === 'flow') {
      const ref = flowRef(cell.source);
      if (typeof ref === 'string') diags.push({ cell: cell.id, message: ref });
    }
    if (cell.kind === 'package' && /_/.test(cell.id)) {
      diags.push({ cell: cell.id, message: 'a package cell is named as its package is: lowercase letters and digits' });
    }
    nodes.set(cell.id, { cell, section, lane: section.branch !== undefined ? section.id : '', deps });
    order.push(cell.id);
  }
  return { nodes, order, diags };
}

/** Pins a fingerprint reads for a smart cell: the contract it was evaluated against. */
export type PinOf = (capability: string) => string;
/** What else a cell's result depends on that its definition does not show (a notebook cell: the
 * digest of the livebook it runs; a flow cell: the build whose nodes run it). */
export type ExtraOf = (cell: Cell) => string;

const stable = (v: unknown): string => JSON.stringify(v, (_, x) => (
  x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, (x as Record<string, unknown>)[k]])) : x));

/** Every cell's fingerprint: its definition, the contract digest of its capability, the lab
 * module it runs in, and the fingerprints of what it reads. */
export function fingerprints(g: Graph, pin: PinOf, lab: string, extra: ExtraOf = () => ''): Map<string, string> {
  const fps = new Map<string, string>();
  for (const id of g.order) {
    const { cell } = g.nodes.get(id)!;
    const own = {
      kind: cell.kind, source: cell.source, capability: cell.capability ?? null, version: cell.version ?? null,
      contract: cell.capability ? pin(cell.capability) : null, bind: cell.bind ?? null, lab, extra: extra(cell),
      deps: [...g.nodes.get(id)!.deps].sort().map((d) => [d, fps.get(d) ?? '']),
    };
    fps.set(id, `sha256:${sha256Hex(stable(own))}`);
  }
  return fps;
}

/** The cells a cell needs, itself last, in document order. */
export function closure(g: Graph, ids: string[]): string[] {
  const need = new Set<string>();
  const visit = (id: string) => {
    if (need.has(id) || !g.nodes.has(id)) return;
    need.add(id);
    for (const d of g.nodes.get(id)!.deps) visit(d);
  };
  ids.forEach(visit);
  return g.order.filter((id) => need.has(id));
}

/** The cells downstream of a cell, itself included, in document order. */
export function downstream(g: Graph, id: string): string[] {
  const hit = new Set([id]);
  for (const x of g.order) if (g.nodes.get(x)!.deps.some((d) => hit.has(d))) hit.add(x);
  return g.order.filter((x) => hit.has(x));
}
