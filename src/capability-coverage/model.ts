// The capability coverage matrix as the #/coverage page reads it (issue #75, rule
// project.capability-coverage): public/capability-coverage.json, derived by
// scripts/capability-matrix.mjs, is the only source; nothing here is typed but the headings. The
// page's state is its URL: a row kind, a column whose gaps to show, and the cell whose evidence is
// open.
import { entry } from '../core/catalogue';
import { REPO } from '../landing/proof';

export type Kind = 'capability' | 'lab' | 'algorithm';

/** A cell: holds, a gap, or not applicable to its row's kind (`na` names the reason). */
export interface Cell { ok: boolean | null; n?: number; d?: number; evidence?: string[]; note?: string; na?: number }
export interface Row { id: string; kind: Kind; title: string; cells: Record<string, Cell> }
export interface Coverage {
  states: string[];
  columns: Record<string, { state: string; holds: string }>;
  not_applicable: { rows: string[]; columns: string[]; reason: string }[];
  rows: Row[];
  gaps: Record<string, number>;
  applicable: Record<string, number>;
  ceilings: Record<string, { max: number; reason: string }>;
}

export interface CoverageState {
  /** The one row kind shown, or every kind. */
  kind: Kind | 'all';
  /** Only rows with a gap: in this column, in any (`any`), or every row (''). */
  gaps: string;
  /** The open cell: its row and column, both empty when none is open. */
  row: string;
  col: string;
}

export const HEADINGS: Record<Kind, string> = { capability: 'Capabilities', lab: 'Labs', algorithm: 'Algorithm folders' };

/** The row kinds in the order the matrix lists them. */
export const kindsOf = (c: Coverage): Kind[] => [...new Set(c.rows.map((r) => r.kind))];

/** The columns that judge a row kind; the others are not applicable to it. */
export const columnsOf = (c: Coverage, kind: Kind): string[] =>
  Object.keys(c.columns).filter((col) => !c.not_applicable.some((n) => n.rows.includes(kind) && n.columns.includes(col)));

export function parseCoverage(query: string, c: Coverage): CoverageState {
  const p = new URLSearchParams(query);
  const k = p.get('kind') as Kind;
  const g = p.get('gaps') ?? '';
  const row = p.get('row') ?? '';
  const col = p.get('col') ?? '';
  // only a judged cell opens: a not-applicable one has no evidence to show
  const open = c.rows.find((r) => r.id === row)?.cells[col]?.ok != null;
  return {
    kind: kindsOf(c).includes(k) ? k : 'all',
    gaps: g === 'any' || g in c.columns ? g : '',
    ...(open ? { row, col } : { row: '', col: '' }),
  };
}

/** The address of a state; defaults are left out, so the plain page is `#/coverage`. */
export function coverageHref(s: CoverageState): string {
  const p = new URLSearchParams();
  if (s.kind !== 'all') p.set('kind', s.kind);
  if (s.gaps) p.set('gaps', s.gaps);
  if (s.row && s.col) { p.set('row', s.row); p.set('col', s.col); }
  const q = p.toString();
  return q ? `#/coverage?${q}` : '#/coverage';
}

/** The rows a state shows, in the matrix's order. */
export function visibleRows(c: Coverage, s: CoverageState): Row[] {
  return c.rows.filter((r) => (s.kind === 'all' || r.kind === s.kind)
    && (!s.gaps || Object.entries(r.cells).some(([col, cell]) => cell.ok === false && (s.gaps === 'any' || col === s.gaps))));
}

export interface ColumnSummary { col: string; state: string; holds: string; held: number; applicable: number; gaps: number; max: number; reason: string }

/** Each column counted from the rows, beside the ceiling its gaps may not exceed. */
export function summary(c: Coverage): ColumnSummary[] {
  return Object.entries(c.columns).map(([col, { state, holds }]) => {
    const judged = c.rows.filter((r) => r.cells[col].ok !== null);
    const gaps = judged.filter((r) => r.cells[col].ok === false).length;
    return { col, state, holds, held: judged.length - gaps, applicable: judged.length, gaps, max: c.ceilings[col].max, reason: c.ceilings[col].reason };
  });
}

/** What a judged cell shows: the same words as docs/CAPABILITY-COVERAGE.md (a not-applicable cell shows n/a). */
export function cellText(cell: Cell, col: string): string {
  return col === 'perf' ? `${((cell.n ?? 0) / 1024).toFixed(1)} KiB of ${((cell.d ?? 0) / 1024).toFixed(0)}` : `${cell.n} of ${cell.d}`;
}

/** Where a row lives in the site: a capability's MCP tool, a lab, or an algorithm's live plate (else its folder). */
export function rowHref(r: Row): string {
  if (r.kind === 'capability') return `#/mcp?tool=${encodeURIComponent(r.id.replaceAll('.', '_'))}`;
  if (r.kind === 'lab') return `#/lab/${encodeURIComponent(r.id.replace(/^lab\./, ''))}`;
  const slug = r.id.replace(/^algorithms\//, '');
  return entry(slug)?.status === 'live' ? `#/p/${encodeURIComponent(slug)}` : `${REPO}/tree/main/${r.id}`;
}

/** A file or folder of the repository a cell names as its evidence. */
export const evidenceHref = (path: string): string => `${REPO}/blob/main/${path}`;
