// The catalogue's titles and summaries in the page's language (rule project.bilingual-site). A page
// that is not English loads assets/catalogue-<locale>.js before the app; the English page loads
// nothing. Keys: an entry by its id, the rest as node:, lab:, facet: and collection:. An algorithm
// comes with its title alone, for the menus and the links: its summary comes with the page that shows
// it (src/core/catalogue.ts tellSummaries) and is empty until then, never English.
export type Overlay = Record<string, [title: string, summary?: string]>;
interface Named { title: string; summary?: string }
export interface Localised {
  entries: (Named & { id: string })[]; nodes: (Named & { key: string })[]; labs: (Named & { id: string })[];
  facets: (Named & { id: string })[]; collections: (Named & { id: string })[];
}
export function applyOverlay<T extends Localised>(model: T, overlay: Overlay | undefined): T {
  if (!overlay) return model;
  const put = (key: string, x: Named) => {
    const t = overlay[key];
    if (!t) return;
    x.title = t[0];
    if (t.length === 1) x.summary = '';
    else if (t[1]) x.summary = t[1];
  };
  for (const e of model.entries) put(e.id, e);
  for (const n of model.nodes) put(`node:${n.key}`, n);
  for (const l of model.labs) put(`lab:${l.id}`, l);
  for (const f of model.facets) put(`facet:${f.id}`, f);
  for (const c of model.collections) put(`collection:${c.id}`, c);
  return model;
}
export const pageOverlay = (): Overlay | undefined => (globalThis as { __ALGOGLYPH_OVERLAY__?: Overlay }).__ALGOGLYPH_OVERLAY__;
