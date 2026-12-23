// The site's routes, parsed in one place:
//   #/                     the home page: the hero, the wing gallery and the sections
//   #/?status=live|planned  the same, the status filter kept for the views it opens
//   #/?wing=<key>          the home page with that wing's full view open (ADR 0029)
//   #/c/<taxonomy path>    a node of the taxonomy
//   #/c/<path>?view=running  the same node with every card running its plate live
//   #/p/<id>?seed=…&…      a plate; the query carries its seed and changed parameters
//   #/lab/<id>?seed=…&…    a lab, the same query format
//   #/flow?g=…|preset=…     the flow editor (docs/rfc/0001-typed-reactive-dag.md); g is a graph,
//                          a link of either version (src/flow/link.ts, docs/rfc/0002-flowlink-v2.md)
//   #/book[/<path>][?…]     the livebooks (ADR 0015); the path names a document (src/livebook/view.ts)
//   #/workflow?text=…&mode=…&start=…&target=…&input=…   intent → plan → run (src/workflow)
//   #/mcp?tool=…            the MCP routes, called live through the service worker (src/mcp-routes)
//   #/coverage?kind=…&gaps=…&row=…&col=…   the capability coverage matrix (src/capability-coverage, issue #75)
//   #/sources[/<id>][?chapter=<n>&status=live|planned]   the cited works, and one work's chapters (ADR 0028)
//   #/ide/<id>?file=…&theme=…&view=…&max=…&h=…   a plate's code and docs (src/ide, ADR 0019)
//   #/collection?status=…   the whole collection's gallery, filtered by lifecycle (the KPI cards
//                          link here), without the home page around it
//   #/<facet>              a section across the wings (catalogue/facets.yaml), e.g. #/3d
//   #/<facet>?view=running  the same section with every card running its plate live
//   #/<collection>                       a figure collection (ADR 0009), e.g. #/feynman
//   #/<collection>/<vol>/<ch>            one chapter of it, e.g. #/feynman/III/01
//   #/<collection>/<vol>/<ch>/<fig>?…    a figure page on its plate, the plate's query format
// Anything that does not resolve (an unknown id, a malformed percent-encoding, a figure whose
// page is not routed) is the collection.
import {
  CATALOGUE, entry, facet as findFacet, figureAt, lab as findLab, node, routedChapters, source, type Chapter,
  type Collection, type Status,
} from './catalogue';
import { parseSeed } from './share';

export type View = 'browse' | 'plate' | 'lab' | 'figures' | 'figure' | 'flow' | 'book' | 'workflow' | 'mcp' | 'ide' | 'graph' | 'sources' | 'coverage';

export interface Route {
  view: View;
  key: string;
  id: string;
  seed?: number;
  query: string;
  /** The collection's status filter, on the browse views. */
  status?: Status | 'all';
  /** A facet's id, when the browse view shows one (catalogue/facets.yaml). */
  facet?: string;
  /** A facet or node whose cards each run their plate live (?view=running, src/core/wall.ts). */
  running?: boolean;
  /** The whole collection's gallery (#/collection), the home page's hero and sections left out. */
  collection?: boolean;
  /** The home page's wing whose full view is open (#/?wing=<key>, ADR 0029). */
  wing?: string;
}

/** What the figure routes resolve against; the catalogue's own by default (tests pass fixtures). */
export interface FigureModel { collections: Collection[]; chapters: Chapter[] }


const HOME: Route = { view: 'browse', key: '', id: '', query: '' };

export function parseRoute(hash: string,
  figures: FigureModel = CATALOGUE): Route {
  const raw = hash.replace(/^#\/?/, '');
  const at = raw.indexOf('?');
  const path = at < 0 ? raw : raw.slice(0, at);
  const query = at < 0 ? '' : raw.slice(at + 1);
  let parts: string[];
  try {
    parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return HOME;
  }
  const seed = parseSeed(query);
  const st = new URLSearchParams(query).get('status');
  const status = st === 'live' || st === 'planned' || st === 'all' ? st : undefined;
  if (parts[0] === 'p' && parts[1] && entry(parts[1])) {
    return { view: 'plate', key: '', id: parts[1], seed, query };
  }
  if (parts[0] === 'flow' && parts.length === 1) return { view: 'flow', key: '', id: '', query };
  if (parts[0] === 'book') return { view: 'book', key: parts.slice(1).join('/'), id: '', query };
  if (parts[0] === 'workflow' && parts.length === 1) return { view: 'workflow', key: '', id: '', query };
  if (parts[0] === 'mcp' && parts.length === 1) return { view: 'mcp', key: '', id: '', query };
  if (parts[0] === 'coverage' && parts.length === 1) return { view: 'coverage', key: '', id: '', query };
  if (parts[0] === 'sources' && parts.length <= 2 && (parts.length === 1 || source(parts[1]))) return { view: 'sources', key: parts[1] ?? '', id: '', query };
  if (parts[0] === 'graph' && parts.length === 1) return { view: 'graph', key: '', id: '', query };
  if (parts[0] === 'collection' && parts.length === 1) return { view: 'browse', key: '', id: '', query: '', status, collection: true };
  if (parts[0] === 'ide' && parts.length === 2 && entry(parts[1])?.status === 'live') return { view: 'ide', key: '', id: parts[1], query };
  if (parts[0] === 'lab' && parts[1] && findLab(parts[1])) {
    return { view: 'lab', key: '', id: parts[1], seed, query };
  }
  if (parts.length === 1 && findFacet(parts[0])) {
    const running = new URLSearchParams(query).get('view') === 'running';
    return { view: 'browse', key: '', id: '', query: '', status, facet: parts[0], ...(running ? { running } : {}) };
  }
  const coll = parts[0] && !['p', 'c', 'lab', 'flow', 'book', 'workflow', 'mcp', 'ide', 'graph', 'sources', 'coverage', 'collection'].includes(parts[0])
    ? figures.collections.find((c) => c.id === parts[0]) : undefined;
  if (coll && parts.length === 4) {
    const key = parts.join('/');
    const at = figureAt(figures.chapters, key);
    if (at) return { view: 'figure', key, id: at.figure.plate, seed, query };
  }
  if (coll && (parts.length === 1 || parts.length === 3)) {
    const chapter = parts.length === 3 ? `${parts[1]}/${parts[2]}` : '';
    if (routedChapters(figures.chapters, coll.id, chapter).length) {
      return { view: 'figures', key: parts.join('/'), id: '', query: '' };
    }
  }
  if (parts[0] === 'c' && parts.length > 1 && node(parts.slice(1).join('/'))) {
    const running = new URLSearchParams(query).get('view') === 'running';
    return { view: 'browse', key: parts.slice(1).join('/'), id: '', query: '', status, ...(running ? { running } : {}) };
  }
  const w = new URLSearchParams(query).get('wing') ?? '';
  const wing = w && CATALOGUE.roots.includes(w) ? w : '';
  return status || wing ? { ...HOME, ...(status ? { status } : {}), ...(wing ? { wing } : {}) } : HOME;
}

/**
 * Whether the flow editor may still write its link over `hash`: only while the address shows the
 * studio's own link (`query`). The editor holds a link write back 300 ms after a change; a reader
 * who navigates meanwhile, even to another flow link, owns the address, and the late write would
 * otherwise put the old graph back before the hashchange is read (Browser gate, issue #112).
 */
export function ownsFlowLink(hash: string, query: string): boolean {
  const r = parseRoute(hash);
  return r.view === 'flow' && r.query === query;
}
