// The Sources view, derived (ADR 0028): every cited work of catalogue/sources.yaml, and for a
// work with an inventory (catalogue/sources/<id>.yaml) its chapters and sections, each algorithm
// the catalogue entry that holds it, live or planned, with everything the catalogue already has
// for that entry: its plate, its labs, its runtime capability (and so its MCP tool) and its
// related entries. A work without an inventory is listed by what its entries cite, grouped by
// the part they name. Nothing here is written by hand; the same functions serve the page, the
// entry pages' citation links and the tests, which check that every link resolves.
import { CATALOGUE, type Catalogue, type Entry, type Lab, type Source, type Status } from './catalogue';

export interface Algorithm {
  section: string;
  name: string;
  entry: Entry;
  /** Where each thing the catalogue has for it lives; every href resolves (test/sources.test.ts). */
  links: AlgoLinks;
}

export interface AlgoLinks {
  /** Its page (a plate when live, the catalogued page when planned). */
  entry: string;
  /** Its comparison labs, #/lab/<id>. */
  labs: { id: string; title: string; href: string }[];
  /** Its MCP tool, #/mcp?tool=<name>, when a runtime capability backs it. */
  tool: { name: string; href: string } | null;
  related: { id: string; title: string; href: string; type: string }[];
}

export interface ChapterView {
  n: number;
  title: string;
  algorithms: Algorithm[];
  /** Distinct entries of the chapter, by lifecycle. */
  total: number;
  live: number;
  planned: number;
  /** Labs that hold at least one of the chapter's entries, most entries first. */
  labs: { lab: Lab; count: number; href: string }[];
}

export interface SourceView {
  source: Source;
  href: string;
  /** True when catalogue/sources/<id>.yaml exists; the chapters then are the work's own. */
  inventoried: boolean;
  chapters: ChapterView[];
  /** Entries citing the work (derived citations included), distinct. */
  cited: number;
  live: number;
  planned: number;
  /** Chapters with at least one live algorithm over all chapters; the coverage the list shows. */
  coveredChapters: number;
}

export const sourcesHref = (id = '', query = ''): string => `#/sources${id ? `/${encodeURIComponent(id)}` : ''}${query ? `?${query}` : ''}`;

/** The chapter number a derived citation names ("Ch. 11, §11.4.2 …"), or null for another form. */
export const citationChapter = (ref?: string): number | null => {
  const m = /^Ch\. (\d+)[,\s]/.exec(ref ?? '');
  return m ? Number(m[1]) : null;
};

/** The link of one citation of an entry: its work, at the chapter when the citation names one. */
export const citationHref = (id: string, ref?: string): string => {
  const ch = citationChapter(ref);
  return sourcesHref(id, ch ? `chapter=${ch}` : '');
};

export const toolName = (capability: string): string => capability.replaceAll('.', '_');

function links(c: Catalogue, e: Entry, labById: Map<string, Lab>, byId: Map<string, Entry>): AlgoLinks {
  const cap = e.capability ? c.capabilities.find((x) => x.id === e.capability) : undefined;
  return {
    entry: `#/p/${e.id}`,
    labs: e.labs.filter((l) => labById.has(l)).map((l) => ({ id: l, title: (labById.get(l) as Lab).title, href: `#/lab/${l}` })),
    tool: cap ? { name: toolName(cap.id), href: `#/mcp?tool=${toolName(cap.id)}` } : null,
    related: (e.links ?? []).filter((l) => byId.has(l.to)).map((l) => ({
      id: l.to, title: (byId.get(l.to) as Entry).title, href: `#/p/${l.to}`, type: l.title,
    })),
  };
}

/** The view of one cited work; undefined for an id that is not one. */
export function sourceView(id: string, c: Catalogue = CATALOGUE): SourceView | undefined {
  const source = c.sources.find((s) => s.id === id);
  if (!source) return undefined;
  const byId = new Map(c.entries.map((e) => [e.id, e]));
  const labById = new Map(c.labs.map((l) => [l.id, l]));
  const inv = (c.inventories ?? []).find((i) => i.source === id);
  const chapters: ChapterView[] = [];
  if (inv) {
    for (const ch of inv.chapters) {
      const algorithms = ch.algorithms.map((r) => ({
        section: r.section, name: r.name, entry: byId.get(r.entry) as Entry,
        links: links(c, byId.get(r.entry) as Entry, labById, byId),
      }));
      chapters.push(chapterOf(ch.n, ch.title, algorithms, c));
    }
  } else {
    // no inventory: the entries that cite it, grouped by the part they name
    const groups = new Map<string, Algorithm[]>();
    for (const e of c.entries) {
      for (const s of e.sources) {
        if (s.id !== id) continue;
        const part = s.ref?.trim() || 'Unspecified part';
        if (!groups.has(part)) groups.set(part, []);
        (groups.get(part) as Algorithm[]).push({ section: '', name: e.title, entry: e, links: links(c, e, labById, byId) });
      }
    }
    [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })).forEach(([part, algorithms], i) => {
      chapters.push(chapterOf(i + 1, part, algorithms, c));
    });
  }
  const cited = new Set(c.entries.filter((e) => e.sources.some((s) => s.id === id)).map((e) => e.id));
  const count = (st: Status) => [...cited].filter((x) => byId.get(x)?.status === st).length;
  return {
    source, href: sourcesHref(id), inventoried: !!inv, chapters, cited: cited.size, live: count('live'), planned: count('planned'),
    coveredChapters: chapters.filter((x) => x.live > 0).length,
  };
}

function chapterOf(n: number, title: string, algorithms: Algorithm[], c: Catalogue): ChapterView {
  const distinct = new Map(algorithms.map((a) => [a.entry.id, a.entry]));
  const live = [...distinct.values()].filter((e) => e.status === 'live').length;
  const tally = new Map<string, number>();
  for (const e of distinct.values()) for (const l of e.labs) tally.set(l, (tally.get(l) ?? 0) + 1);
  const labs = [...tally.entries()].flatMap(([id, count]) => {
    const lab = c.labs.find((l) => l.id === id);
    return lab ? [{ lab, count, href: `#/lab/${id}` }] : [];
  }).sort((a, b) => b.count - a.count || a.lab.title.localeCompare(b.lab.title));
  return { n, title, algorithms, total: distinct.size, live, planned: distinct.size - live, labs };
}

/** Every cited work, as a view, most cited first. */
export function sourceViews(c: Catalogue = CATALOGUE): SourceView[] {
  return c.sources.map((s) => sourceView(s.id, c) as SourceView)
    .filter((v) => v.cited > 0 || v.inventoried)
    .sort((a, b) => b.cited - a.cited || a.source.title.localeCompare(b.source.title));
}

/** Every href a view shows, for the test that holds them to the catalogue. */
export function viewHrefs(v: SourceView): string[] {
  const out = [v.href];
  for (const ch of v.chapters) {
    for (const l of ch.labs) out.push(l.href);
    for (const a of ch.algorithms) {
      out.push(a.links.entry, ...a.links.labs.map((l) => l.href), ...a.links.related.map((r) => r.href));
      if (a.links.tool) out.push(a.links.tool.href);
    }
  }
  return out;
}
