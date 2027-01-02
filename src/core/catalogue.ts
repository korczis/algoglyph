// The catalogue as the site reads it: the model scripts/lib/catalogue.mjs validated at build
// time (virtual:catalogue). Navigation, numbering, counts, search and labs are derived here;
// nothing in the interface is written by hand (ADR 0004).
import { LANG } from './base';
import type { Claim } from './claims';
import type { DataDecl } from './data';
import type { Inputs } from './inputs';
import { applyOverlay, pageOverlay } from './overlay';
import model from 'virtual:catalogue';

export type Status = 'live' | 'planned';

export interface Cite {
  id: string;
  ref?: string;
}

export interface Entry {
  id: string;
  no: string;
  title: string;
  status: Status;
  engine: string;
  mode: string | null;
  /** The taxonomy leaf, `wing/shelf`. */
  taxonomy: string;
  path: string[];
  labs: string[];
  sources: Cite[];
  tags: string[];
  complexity: string;
  /** What a reader sees an input change; the inputs themselves are `inputs`. */
  interaction: string;
  /** What the plate takes, derived by running it (catalogue/inputs.json, #69); null for a planned one. */
  inputs: Inputs | null;
  motivation: string;
  /** The runtime capability the plate computes with (crates/algoglyph-runtime), or null. */
  capability: string | null;
  /** The other capabilities the plate calls; absent when there are none. */
  also_calls?: string[];
  /** The capabilities that compute the entry although its plate does not call them; absent when there are none. */
  also_served?: string[];
  summary: string;
  notes: string[];
  /** Entries this one names as related, and the entries that name it (derived). */
  related: string[];
  backlinks: string[];
  aliases: string[];
  pedagogy: Pedagogy | null;
  algorithm: AlgorithmFacts | null;
  bounds: Bounds | null;
  experiments: Experiment[];
  /** What the plate measures, checked by test/claims.test.ts on every build (ADR 0007). */
  claims: Claim[];
  /** Inputs a reader may supply (ADR 0010): each adds the option data:<id> to a select. */
  data: DataDecl[];
  /** Typed links, declared or derived from catalogue/relations.yaml. */
  links: Link[];
  /** Derived from code and tests; never authored (ADR 0005 §3). */
  evidence: { implemented: boolean; tested: 'harness' | 'unit' | null; claims: { declared: number; instrument: string | null } | null };
  maturity: { reached: string[]; next: string | null };
  /** Figure occurrences this entry's plate models (ADR 0009), derived from catalogue/figures. */
  figures: FigureRef[];
}

export interface FigureRef { collection: string; chapter: string; id: string; title: string; route: string; routed: boolean }

/** A figure occurrence of a cited work (ADR 0009); everything but the authored record is derived. */
export interface Figure {
  id: string;
  section: string;
  anchor: string | null;
  class: 'experiment' | 'thought-experiment' | 'schematic' | 'plot';
  title: string;
  paraphrase: string;
  plate: string;
  setup: Record<string, string | number | boolean>;
  pedagogy: Pedagogy | null;
  /** Outcomes the page's run measures (ADR 0007), with the figure's setup under each. */
  claims: Claim[];
  route: string;
  /** The chapter's canonical URL, with the figure's anchor once the review recorded it. */
  source: string;
  /** Whether the page exists: a source review on the chapter, and a live, tested plate. */
  routed: boolean;
  prev: string | null;
  next: string | null;
}

export interface Chapter {
  /** `<volume>/<two-digit chapter>`, e.g. III/01. */
  key: string;
  collection: string;
  work: string;
  volume: string;
  chapter: number;
  title: string;
  url: string;
  sameAs: { volume: string; chapter: number; url: string }[];
  review: { by: string; date: string; method: string; note?: string } | null;
  figures: Figure[];
}

export interface Collection { id: string; title: string; work: string; summary: string; chapters: string[] }

export interface Link { to: string; type: string; title: string; reason: string; derived: boolean }
export interface Pedagogy {
  difficulty?: string; prerequisites?: string[]; objectives?: string[]; misconceptions?: string[]; questions?: string[];
}
export interface AlgorithmFacts {
  paradigm?: string; properties?: Record<string, boolean>; preconditions?: string[]; postconditions?: string[];
  invariants?: string[]; limitations?: string[];
}
export interface Bounds { model?: string; best?: string; average?: string; worst?: string; space?: string }
export interface Experiment { id: string; title: string; params?: Record<string, string | number | boolean>; observe?: string }
export interface RelationType { id: string; title: string; inverse_title?: string; meaning: string }

export interface TaxNode {
  key: string;
  id: string;
  title: string;
  summary: string;
  path: string[];
  depth: number;
  children: string[];
  live: number;
  planned: number;
}

export interface Lab {
  id: string;
  title: string;
  summary: string;
  engine: string;
  metrics?: string[];
  entries: string[];
}

export interface InventoryRow { section: string; name: string; entry: string }
export interface InventoryChapter { n: number; title: string; algorithms: InventoryRow[] }
export interface Inventory { source: string; chapters: InventoryChapter[] }

export interface Source {
  id: string;
  title: string;
  author?: string;
  publisher?: string;
  year?: number;
  kind: string;
  url?: string;
}

/**
 * A section across the wings (catalogue/facets.yaml): every entry carrying its tag, or, for a
 * derived facet, every entry its `from` computes (`served-tools`: each live entry a served MCP
 * tool belongs to, with its tools; `complete`: each live entry that owes no part).
 */
export interface Facet {
  id: string;
  title: string;
  summary: string;
  /** A tag facet's tag; a derived facet has none. */
  tag?: string;
  /** A derived facet's source (scripts/lib/catalogue.mjs DERIVED_FACETS); a tag facet has none. */
  from?: 'served-tools' | 'complete';
  /** A plate drawn in one of these modes must carry the tag; the catalogue gate refuses one that does not. */
  modes: string[];
  entries: string[];
  /** A `served-tools` facet's MCP tool names per member, each opened at #/mcp?tool=<name>. */
  tools?: Record<string, string[]>;
}

export interface Catalogue {
  relationTypes: RelationType[];
  /** Sections across the wings, at #/<id> (catalogue/facets.yaml). */
  facets: Facet[];
  /** The fewest live entries a lab runs with (scripts/lib/catalogue.mjs LAB_MIN). */
  labMin: number;
  nodes: TaxNode[];
  roots: string[];
  entries: Entry[];
  labs: Lab[];
  sources: Source[];
  /** A cited work's algorithms by chapter and section (catalogue/sources/<id>.yaml, ADR 0028). */
  inventories?: Inventory[];
  /**
   * Entries with no kernel file that a catalogue/<family>-sidecar.yaml maps to a compiled
   * kernel: the sidecar, the adapter directory src/kernels/<adapter>/ that plays it, and the
   * kernel id (checked against the module's manifest), with the largest n it plays at when its
   * measured rebuild cost bounds it (ArrayKernel.maxN).
   */
  sidecar?: Record<string, { sidecar: string; adapter: string; kernel: string; maxN?: number }>;
  /** The capabilities of this build's runtime manifest (public/capabilities.json). */
  capabilities: { id: string; contract_version: number; title: string; catalogue: string[] }[];
  /** Figure collections and their chapters (ADR 0009). */
  collections: Collection[];
  chapters: Chapter[];
}

export const CATALOGUE = applyOverlay(model as Catalogue, pageOverlay());
export const ENTRIES = CATALOGUE.entries;
const NODES = new Map(CATALOGUE.nodes.map((n) => [n.key, n]));
const BY_ID = new Map(ENTRIES.map((e) => [e.id, e]));
const LABS = new Map(CATALOGUE.labs.map((l) => [l.id, l]));
const SOURCES = new Map(CATALOGUE.sources.map((s) => [s.id, s]));

export const entry = (id: string): Entry | undefined => BY_ID.get(id);

/** A figure page, if routed: the chapter and the figure at `<collection>/<volume>/<chapter>/<id>`. */
export function figureAt(chapters: Chapter[], key: string): { chapter: Chapter; figure: Figure } | undefined {
  const [collection, volume, ch, id] = key.split('/');
  const chapter = chapters.find((c) => c.collection === collection && c.key === `${volume}/${ch}`);
  const figure = chapter?.figures.find((f) => f.id === id && f.routed);
  return chapter && figure ? { chapter, figure } : undefined;
}

/** The routed figures of a collection, chapter by chapter, optionally of one chapter key. */
export function routedChapters(chapters: Chapter[], collection: string, key = ''): Chapter[] {
  return chapters
    .filter((c) => c.collection === collection && (!key || c.key === key))
    .map((c) => ({ ...c, figures: c.figures.filter((f) => f.routed) }))
    .filter((c) => c.figures.length > 0);
}

export const collection = (id: string): Collection | undefined =>
  CATALOGUE.collections.find((c) => c.id === id);
/** Collections with at least one routed figure: the ones the navigation shows. */
export const liveCollections = (): Collection[] =>
  CATALOGUE.collections.filter((c) => routedChapters(CATALOGUE.chapters, c.id).length > 0);
export const figure = (key: string) => figureAt(CATALOGUE.chapters, key);
export const node = (key: string): TaxNode | undefined => NODES.get(key);
export const facet = (id: string): Facet | undefined => CATALOGUE.facets.find((f) => f.id === id);
/** A facet's entries in catalogue order (wing, shelf, plate number), not in the order found. */
export const facetEntries = (id: string): Entry[] => {
  const ids = new Set(facet(id)?.entries ?? []);
  return ENTRIES.filter((e) => ids.has(e.id));
};
/** The MCP tools a facet links for one member (a `served-tools` facet's); none for a tag facet. */
export const facetTools = (f: Facet | undefined, id: string): string[] => f?.tools?.[id] ?? [];
export const lab = (id: string): Lab | undefined => LABS.get(id);
export const source = (id: string): Source | undefined => SOURCES.get(id);
export const roots = (): TaxNode[] => CATALOGUE.roots.map((k) => NODES.get(k) as TaxNode);
export const children = (key: string): TaxNode[] =>
  (NODES.get(key)?.children ?? []).map((k) => NODES.get(k) as TaxNode);

/** The nodes from the wing down to `key`, for a breadcrumb. */
export function trail(key: string): TaxNode[] {
  const parts = key.split('/');
  return parts.map((_, i) => NODES.get(parts.slice(0, i + 1).join('/'))).filter(Boolean) as TaxNode[];
}

/** Every entry at or below `key`, in catalogue order. An empty key is the whole collection. */
export function under(key: string): Entry[] {
  if (!key) return ENTRIES;
  const prefix = `${key}/`;
  return ENTRIES.filter((e) => e.taxonomy === key || e.taxonomy.startsWith(prefix));
}

/** Labs whose entries fall under `key`. */
export function labsUnder(key: string): Lab[] {
  const ids = new Set(under(key).map((e) => e.id));
  return CATALOGUE.labs.filter((l) => l.entries.some((id) => ids.has(id)));
}

/** Everything an entry links to, each id once, grouped by why: its typed links first (declared
 * and derived), then its lab mates and its shelf siblings. */
export function links(e: Entry): { id: string; why: string }[] {
  const out = new Map<string, string>();
  const add = (id: string, why: string) => { if (id !== e.id && !out.has(id) && BY_ID.has(id)) out.set(id, why); };
  for (const l of e.links) add(l.to, l.title);
  for (const l of e.labs) for (const id of LABS.get(l)?.entries ?? []) add(id, 'Same lab');
  for (const x of ENTRIES) if (x.taxonomy === e.taxonomy) add(x.id, 'Same shelf');
  return [...out].map(([id, why]) => ({ id, why }));
}

/** The same links as groups of one reason each, in the order they were found. */
export function linkGroups(e: Entry): { why: string; entries: Entry[] }[] {
  const groups = new Map<string, Entry[]>();
  for (const l of links(e)) (groups.get(l.why) ?? groups.set(l.why, []).get(l.why))!.push(BY_ID.get(l.id) as Entry);
  return [...groups].map(([why, entries]) => ({ why, entries }));
}

/** A text as the searches compare it: accents and case folded. */
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** What a search reads of an entry, the first the most telling: its title, its tags, shelves and cost, its summary. */
const hay = (e: Entry): [string, string, string] => [fold(e.title), fold([e.complexity,
  ...e.tags, ...e.path.map((_, i) => NODES.get(e.path.slice(0, i + 1).join('/'))?.title ?? '')].join(' ')), fold(e.summary)];
const HAY = new Map(ENTRIES.map((e) => [e.id, hay(e)]));

/** The endings Czech words take in their cases, folded; cut where at least four letters stay (halda and haldou are hald). */
const ENDING = /(?<=^.{4,})(?:ich|ych|ach|ech|ami|emi|imi|ymi|iho|eho|imu|emu|ou|em|um|im|ym|am|[aeiouy])$/u;
/** A folded word without its case ending: what a Czech query and a Czech text are compared by. */
export const stem = (word: string): string => word.replace(ENDING, '');
/** The stems of what a search reads of an entry, field by field, made when a Czech query first asks for them. */
const STEMS = new Map<string, Set<string>[]>();
const stems = (id: string, read: string[]): Set<string>[] => {
  let of = STEMS.get(id);
  if (!of) STEMS.set(id, of = read.map((t) => new Set((t.match(/[\p{L}\p{N}]+/gu) ?? []).map(stem))));
  return of;
};

/** The summaries of algorithms in the page's language, by id, when their table is here: shown and searched. */
export function tellSummaries(of: Record<string, string>): void {
  for (const [id, summary] of Object.entries(of)) {
    const e = BY_ID.get(id);
    if (!e) continue;
    e.summary = summary;
    HAY.set(id, hay(e));
    STEMS.delete(id);
  }
}

/**
 * Entries matching every word of the query (diacritics and case folded), the closest first and otherwise
 * in catalogue order. A word that starts in the title comes before one in the tags and shelves, then in the
 * summary; one inside another word counts in a title or a tag alone (sort in mergesort), after all of these,
 * and in a summary not at all (heap in cheapest). On a Czech page a word is found in its other cases too
 * (halda in haldou), in each place after the form that was typed. An entry is as close as its farthest word.
 */
export function search(entries: Entry[], query: string, lang: 'en' | 'cs' = LANG): Entry[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return entries;
  const starts = words.map((w) => new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')}`, 'u'));
  const cases = lang === 'cs' ? words.map(stem) : null;
  const far = (e: Entry): number => {
    const read = HAY.get(e.id);
    if (!read) return Infinity;
    return Math.max(...words.map((w, i) => {
      const at = read.findIndex((t) => starts[i].test(t));
      const other = cases ? stems(e.id, read).findIndex((t) => t.has(cases[i])) : -1;
      if (at >= 0 && (other < 0 || at <= other)) return 2 * at;
      if (other >= 0) return 2 * other + 1;
      const inside = read.slice(0, 2).findIndex((t) => t.includes(w));
      return inside >= 0 ? 2 * read.length + inside : Infinity;
    }));
  };
  return entries.map((e) => [e, far(e)] as const).filter(([, d]) => d < Infinity).sort(([, a], [, b]) => a - b).map(([e]) => e);
}

/** The title a route's page has: an author writes `#/p/<id>`, `#/c/<path>` or `#/lab/<id>`, so a renamed entry renames every mention. */
export const titleOf = (kind: string, key: string): string | undefined =>
  (kind === 'p' ? entry(key) : kind === 'c' ? node(key) : lab(key))?.title;
