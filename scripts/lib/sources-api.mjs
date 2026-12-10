// The Sources data as an API (ADR 0028): one derivation of the cited works and their
// inventories from the catalogue model, shipped three ways from the same bytes: the static
// file api/sources.json of the build, the data the runtime's `algoglyph.sources.*` MCP tools
// answer from (crates/algoglyph-runtime/data/sources.json, written by `npm run catalogue --
// sources --write`, held current by `--check`), and the tests.
export const SOURCES_SCHEMA = 'algoglyph.sources/v1';
export const RUNTIME_FILE = 'crates/algoglyph-runtime/data/sources.json';
export const API_FILE = 'api/sources.json';

/** The cited works, most cited first; an inventoried work carries its chapters and algorithms. */
export function sourcesApi(model) {
  const byId = new Map(model.entries.map((e) => [e.id, e]));
  const out = [];
  for (const s of model.sources) {
    const cited = model.entries.filter((e) => e.sources.some((c) => c.id === s.id));
    const inv = (model.inventories ?? []).find((i) => i.source === s.id);
    if (!cited.length && !inv) continue;
    const live = cited.filter((e) => e.status === 'live').length;
    const chapters = (inv?.chapters ?? []).map((c) => {
      const ids = [...new Set(c.algorithms.map((a) => a.entry))];
      const chapterLive = ids.filter((id) => byId.get(id)?.status === 'live').length;
      return {
        n: c.n, title: c.title, total: ids.length, live: chapterLive, planned: ids.length - chapterLive,
        algorithms: c.algorithms.map((a) => ({
          section: a.section, name: a.name, entry: a.entry, title: byId.get(a.entry).title, status: byId.get(a.entry).status,
        })),
      };
    });
    out.push({
      id: s.id, title: s.title, author: s.author ?? null, publisher: s.publisher ?? null, year: s.year ?? null, kind: s.kind,
      url: s.url ?? null, inventoried: !!inv, cited: cited.length, live, planned: cited.length - live, chapters,
    });
  }
  out.sort((a, b) => b.cited - a.cited || a.title.localeCompare(b.title));
  return { schema: SOURCES_SCHEMA, sources: out };
}

export const sourcesJson = (model) => `${JSON.stringify(sourcesApi(model), null, 1)}\n`;
