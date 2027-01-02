import './styles/app.css';
import Alpine from 'alpinejs';
import 'flowbite';
import { CATALOGUE, children, collection as findCollection, entry, ENTRIES, facet as findFacet, facetEntries, facetTools,
  figure as findFigure, lab as findLab,
  labsUnder, linkGroups, liveCollections, node, roots, routedChapters, search, source, titleOf, trail, under,
  tellSummaries, type Chapter, type Collection, type Entry, type Facet, type Figure, type Lab, type Status, type TaxNode,
} from './core/catalogue';
import { type Claim, expectationText, setupText } from './core/claims';
import { factCards, facts, pick, spread } from './core/facts';
import {
  defaults, type Chart, type Outcome, type ParamDef, type Params, type Plate, type Question, type Stat, type Theme,
} from './core/plate';
import { saidInputs, spoken, type Said } from './core/inputs';
import { dropPanels, panelOf, putPanel } from './core/chart-panels';
import { chartLayout, LAYOUT_KEY, nextLayout, storedLayout, WIDE_PX, type ChartLayout } from './core/layout';
import { fullScreen } from './core/full-screen';
import { noteHtml } from './core/notes';
import { freshSeed } from './core/random';
import { ownsFlowLink, parseRoute } from './core/route';
import { BASE, LANG, localeHref, shareHref } from './core/base';
import { areasOf, said } from './core/say';
import { citationHref, sourcesHref, sourceViews } from './core/sources';
import { optionValue, parseData, type DataError } from './core/data';
import { PACE_KEY } from './core/pace';
import { dataTokens, HashWriter, parse as parseShared, serialise, snap } from './core/share';
import { DataStore, readFile } from './core/upload';
import { cameraNote, grabFrame, type CameraState } from './core/camera';
import { ARM_OFF, type ArmChoice, type ArmInput } from './core/pose/arm';
import { downloadText, POSE_DIR } from './core/pose/files';
import { ArmCamera, armNote, cameraOn, isTrouble, type ArmState } from './core/pose/session';
import { ThumbQueue } from './core/thumbs';
import { copyOnClick } from './ui/copy';
import type { Stage } from './core/stage';
import type { Wall } from './core/wall';
import { labRunnable, loadLab, loadPlate } from './registry';
import { BOOKS } from './livebook/books';
import { COPIED_MS, copyText, installCard } from './mcp/card';
import { heroCards, wingCards } from './landing/wings';
import { type Badge, type Case, complexityBadges } from './ui/complexity';
import { moreMenu } from './ui/more-menu';
import { pageKey } from './ui/page-keys';
import { WingGallery } from './ui/wing-gallery';
import { WingViewer } from './ui/wing-viewer';
import { demo } from './landing/demo';
import { parseMode, setGlobalMode, storedMode } from './ui/json-model';
import { built, proofCards, REPO } from './landing/proof';

import type { View } from './core/route';
import type { Studio } from './flow/studio';
import type { BookPage } from './livebook/view';
import type { Screen as WorkflowScreen } from './workflow/screen';
import type { McpPage } from './mcp-routes/page';
import type { IdePage } from './ide/page';
import type { Shell } from './ui/shell';
import codeDocs from 'virtual:code-docs';
import { codeDocsBar, labBar, toolHref, type BarLink } from './ide/links';
import { CARD_FILE, MCP_ENDPOINT, TOOLS_DIR, TOOLS_FILE } from './mcp-routes/routes';
import { builtChain, chainStages, WEBMCP_DOCS } from './landing/chain';
import { builtLabs, labHref, labsOfComparison, labsOfPlate, PARAMS as LAB_PARAMS } from './landing/labs/links';
import type { LabsPage } from './landing/labs/mount';
import { registerOffline, reloadOnStaleChunk } from './core/offline';

// before the first lazy import: a tab of an older build whose chunk is gone reloads once into the
// new build (src/core/offline.ts, issue #108)
reloadOnStaleChunk();
// every code block's Copy, the landing's and those the lazy pages bring (ADR 0055)
copyOnClick(document);

const LOG_STEPS = 1000;

const THUMB_CACHE = `algoglyph:thumb:v3${LANG === 'en' ? '' : `:${LANG}`}`;
// the texts of the code in the page's language (ADR 0057); an English page loads none of it
let loadTexts: (area: string) => Promise<void> = () => Promise.resolve();
const plateTexts = (id: string) => Promise.all(areasOf('plate', false, id).map(loadTexts));
/** How long a page in another language waits for its words before it shows itself without them. */
const TEXTS_WAIT_MS = 10_000;
/** The same without a network: a table read before comes from the cache, another one not until the network is back. */
const TEXTS_AWAY_MS = 1000;
/** The tables that came, or that this page has given up waiting for. */
const wordsHere = new Set<string>();
let routeTurn = 0;
const routeAreas = (r: ReturnType<typeof parseRoute>): string[] => areasOf(r.view, !r.key && !r.facet && !r.collection, r.view === 'lab' ? findLab(r.id)?.id : entry(r.id)?.id);
/** Every table of `areas`, or the end of the wait. */
const wordsOf = (areas: string[]): Promise<void> => new Promise((done) => {
  const end = () => { areas.forEach((a) => wordsHere.add(a)); done(); };
  setTimeout(end, navigator.onLine ? TEXTS_WAIT_MS : TEXTS_AWAY_MS);
  void Promise.all(areas.map(loadTexts)).then(end);
});
const FACTS = facts(CATALOGUE);
const LIVE = ENTRIES.filter((e) => e.status === 'live');
// the home page's wing gallery: every wing, with its featured plate (src/landing/wings.ts)
const WING_CARDS = wingCards(ENTRIES, roots(), codeDocs.tools);
const HERO_CARDS = heroCards(WING_CARDS);
// p5 and the stage load with the first plate or thumbnail, not with the catalogue pages
const stageModule = () => import('./core/stage');
// the running wall (#/<facet>?view=running) loads with its first visit, p5 and the stage with it
const wallModule = () => import('./core/wall');
// ECharts loads with the first chart a plate publishes
const chartModule = () => import('./core/charts');
const readLayout = () => storedLayout(() => localStorage.getItem(LAYOUT_KEY));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Not reactive on purpose: p5 instances must never be wrapped in Alpine proxies.
let stage: Stage | null = null;
let plateCode: Plate | null = null;
// the query of the route being loaded, applied once the plate's controls are known
let pendingQuery = '';
/** The list the browse view shows ('' on another page), undefined before the first route. */
let browseList: string | undefined;
/** A list draws this many entries, and as many more on request; how far each was opened is kept for the visit. */
const PAGE = 24;
const limits = new Map<string, number>();
/** Where the reader stood in each list of this visit, by its history entry. The browser restores a
 *  place before the list is drawn, so coming back from a short page would land at the top. */
const places = new Map<string, number>();
let placeKey = '';
addEventListener('scroll', () => { if (placeKey) places.set(placeKey, scrollY); }, { passive: true });
// a reader's own data for the plate shown (ADR 0010): in memory only, never in Alpine's proxies
let store: DataStore | null = null;
/** The camera a reader started on the plate shown (src/core/pose/session.ts). */
let armCamera: ArmCamera | null = null;
// the flow editor (docs/rfc/0001-typed-reactive-dag.md): loaded with the first visit, never proxied
let studio: Studio | null = null;
/** The query the editor last wrote to the address bar: a route with it is the editor's own. */
let studioQuery = '';
let studioToken = 0;

/** The flow studio's starred blocks: this browser's own list, never part of a link. */
const FLOW_FAVORITES_KEY = 'algoglyph.flow.favorites';
/** Digests of the code of function blocks this reader wrote or allowed (ADR 0045); the newest last. */
const FLOW_ALLOWED_KEY = 'algoglyph.flow.allowed';
const FLOW_ALLOWED_CAP = 200;
const flowAllowed = (): string[] => {
  try { return JSON.parse(localStorage.getItem(FLOW_ALLOWED_KEY) ?? '[]').filter((t: unknown) => typeof t === 'string'); } catch { return []; }
};

async function openStudio(query: string, toggleTheme: () => void): Promise<void> {
  const token = ++studioToken;
  const { mountStudio } = await import('./flow/studio');
  const host = document.getElementById('flow-host');
  if (token !== studioToken || !host) return;
  studio?.unmount();
  studioQuery = query;
  studio = mountStudio(host, {
    query,
    theme: currentTheme,
    writeLink: (q) => {
      if (token !== studioToken || !ownsFlowLink(location.hash, studioQuery)) return;
      studioQuery = q;
      history.replaceState(null, '', `#/flow?${q}`);
    },
    toggleTheme,
    allowed: {
      read: flowAllowed,
      add: (key, instead) => {
        const keys = [...flowAllowed().filter((k) => k !== key && k !== instead), key].slice(-FLOW_ALLOWED_CAP);
        try { localStorage.setItem(FLOW_ALLOWED_KEY, JSON.stringify(keys)); } catch { /* this page only */ }
      },
    },
    favorites: {
      read: () => {
        try { return JSON.parse(localStorage.getItem(FLOW_FAVORITES_KEY) ?? '[]').filter((t: unknown) => typeof t === 'string'); } catch { return []; }
      },
      write: (types) => {
        try { localStorage.setItem(FLOW_FAVORITES_KEY, JSON.stringify(types)); } catch { /* this page only */ }
      },
    },
  });
}

// the livebooks (ADR 0015): loaded with the first visit; a route is the page's own key and query
let bookPage: BookPage | null = null;
let bookRoute = '';
let bookToken = 0;

async function openBook(key: string, query: string): Promise<void> {
  const token = ++bookToken;
  const { mountBook } = await import('./livebook/view');
  const host = document.getElementById('book-host');
  if (token !== bookToken || !host) return;
  bookPage?.unmount();
  bookRoute = `${key}?${query}`;
  bookPage = mountBook(host, { key, query, theme: currentTheme, go: (hash) => { location.hash = hash; }, flowAllowed });
}

function closeBook(): void {
  bookToken++;
  bookPage?.unmount();
  bookPage = null;
  bookRoute = '';
}

// the workflow screen (src/workflow): loaded with the first visit, like the editor
let workflow: WorkflowScreen | null = null;
let workflowQuery = '';
let workflowToken = 0;

async function openWorkflow(query: string): Promise<void> {
  const token = ++workflowToken;
  const { mountScreen } = await import('./workflow/screen');
  const host = document.getElementById('workflow-host');
  if (token !== workflowToken || !host) return;
  workflow?.unmount();
  workflowQuery = query;
  workflow = mountScreen(host, {
    query,
    writeLink: (q) => {
      workflowQuery = q;
      history.replaceState(null, '', `#/workflow?${q}`);
    },
  });
}

// the MCP page (src/mcp-routes, ADR 0018): loaded with the first visit, like the workflow screen
let mcpPage: McpPage | null = null;
let mcpQuery = '';
let mcpToken = 0;

async function openMcp(query: string): Promise<void> {
  const token = ++mcpToken;
  const { mountPage } = await import('./mcp-routes/page');
  const host = document.getElementById('mcp-host');
  if (token !== mcpToken || !host) return;
  mcpPage?.unmount();
  mcpQuery = query;
  mcpPage = mountPage(host, {
    query,
    writeLink: (q) => {
      mcpQuery = q;
      history.replaceState(null, '', `#/mcp?${q}`);
    },
  });
}

// the Sources page (src/sources, ADR 0028): rendered afresh for each route, its state the URL
let sourcesPage: { unmount(): void } | null = null;
async function openSources(id: string, query: string): Promise<void> {
  const { mountSources } = await import('./sources/page');
  const host = document.getElementById('sources-host');
  if (!host) return;
  sourcesPage?.unmount();
  sourcesPage = mountSources(host, id, query);
}

// the capability coverage page (src/capability-coverage, issue #75): rendered afresh for each route, its state the URL
let coveragePage: { unmount(): void } | null = null;
async function openCoverage(query: string): Promise<void> {
  const { mountCoverage } = await import('./capability-coverage/page');
  const host = document.getElementById('coverage-host') as HTMLElement;
  coveragePage?.unmount();
  coveragePage = mountCoverage(host, query);
}

// the algorithm graph page (src/contract/graph-page.ts, ADR 0032): opens the code of a graph of typed algorithm nodes
let graphPage: { unmount(): void } | null = null;
let graphQuery = '';
let graphToken = 0;

async function openGraph(query: string): Promise<void> {
  const token = ++graphToken;
  const { mountGraphPage } = await import('./contract/graph-page');
  const host = document.getElementById('graph-host');
  if (token !== graphToken || !host) return;
  graphPage?.unmount();
  graphQuery = query;
  graphPage = mountGraphPage(host, {
    query,
    writeLink: (q) => {
      graphQuery = q;
      history.replaceState(null, '', `#/graph?${q}`);
    },
  });
}

function closeGraph(): void {
  graphToken++;
  graphPage?.unmount();
  graphPage = null;
  graphQuery = '';
}

// a plate's code and docs (src/ide, ADR 0019): loaded with the first visit, like the MCP page; a
// route inside the same plate's IDE (a heading, another file) is handed to it, not remounted
let idePage: IdePage | null = null;
let ideId = '';
let ideQuery = '';
let ideToken = 0;

async function openIde(id: string, query: string): Promise<void> {
  const token = ++ideToken;
  const { mountIde } = await import('./ide/page');
  const host = document.getElementById('ide-host');
  if (token !== ideToken || !host) return;
  idePage?.unmount();
  ideId = id;
  ideQuery = query;
  idePage = mountIde(host, {
    id,
    query,
    writeLink: (q) => {
      ideQuery = q;
      history.replaceState(null, '', `#/ide/${encodeURIComponent(id)}${q ? `?${q}` : ''}`);
    },
    leave: () => { location.hash = `#/p/${encodeURIComponent(id)}`; },
  });
}

// a plate's "try it" shell (src/ide/try.ts, ADR 0024): loaded on a plate a Rhai package computes;
// its state (tab, theme, maximised) rides in the plate's link as `shell=…`
let plateShell: Shell | null = null;
let plateShellId = '';
let plateShellState = '';
let plateShellAbort: AbortController | null = null;

async function openPlateShell(id: string, writeHash: () => void): Promise<void> {
  const host = document.getElementById('plate-shell-host');
  if (!host) return;
  if (plateShell && plateShellId === id && host.contains(plateShell.root)) { plateShell.setState(plateShellState); return; }
  if (plateShellId === id && plateShellAbort) return;
  closePlateShell();
  plateShellId = id;
  const ctl = new AbortController();
  plateShellAbort = ctl;
  try {
    const { mountTryShell } = await import('./ide/try');
    if (ctl.signal.aborted) return;
    // a shell closed by a navigation (its signal aborted) never writes its plate's link over the
    // address the reader went to: the certified labs' round trip came back to #/p/<plate>?seed=...
    // instead of the lab it clicked (Browser gate, run 49760828709)
    const sh = await mountTryShell(host, { id, state: plateShellState, signal: ctl.signal, onState: (v) => {
      if (ctl.signal.aborted) return;
      plateShellState = v;
      writeHash();
    } });
    if (ctl.signal.aborted) { sh?.destroy(); return; }
    plateShell = sh;
  } catch (err) {
    if (!ctl.signal.aborted) console.warn('the try-it shell did not load', err);
  }
}

function closePlateShell(): void {
  plateShellAbort?.abort();
  plateShellAbort = null;
  plateShell?.destroy();
  plateShell = null;
  plateShellId = '';
}

function closeIde(): void {
  ideToken++;
  idePage?.unmount();
  idePage = null;
  ideId = '';
  ideQuery = '';
}

function closeMcp(): void {
  mcpToken++;
  mcpPage?.unmount();
  mcpPage = null;
  mcpQuery = '';
}

function closeWorkflow(): void {
  workflowToken++;
  workflow?.unmount();
  workflow = null;
  workflowQuery = '';
}

function closeStudio(): void {
  studioToken++;
  studio?.unmount();
  studio = null;
  studioQuery = '';
}

/** What the data card shows of one declared input; a plain snapshot, rebuilt on every change. */
interface DataView {
  id: string; title: string; note: string; replaces: string; ignores: string[];
  columns: { key: string; unit: string }[]; rows: string; accepts: string; formats: string;
  selected: boolean;
  loaded: { rows: number; from: string; digest: string } | null;
  travels: boolean;
  errors: { where: string; reason: string }[];
  marker: { rows: number; digest: string } | null;
  same: boolean | null;
}

const where = (e: DataError) => [e.row !== undefined ? `row ${e.row}` : '', e.col ? `column ${e.col}` : ''].filter(Boolean).join(', ');
const hashWriter = new HashWriter(250);
let thumbObserver: IntersectionObserver | null = null;
// the gallery's queue: renders only while the collection is shown (src/core/thumbs.ts)
let thumbs: ThumbQueue | null = null;
// a facet's cards running their plates live (src/core/wall.ts); never proxied
let wall: Wall | null = null;
let wallToken = 0;
// the wing gallery's live card and the wing's full view (ADR 0029); never proxied
let wingGallery: WingGallery | null = null;
// a complexity badge's colours by case: the Pro badge pairs, AA in both themes
const BADGE: Record<Case, string> = {
  best: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  average: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
  worst: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
  every: 'bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300',
  space: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
  note: 'bg-neutral-tertiary-medium text-body-strong',
};
// the hero's own gallery of one card (index.html data-hero-stage): the plate the reader picks
let heroGallery: WingGallery | null = null;
let wingViewer: WingViewer | null = null;

/** Open the full view on a wing (#/?wing=<key>), or close it when the route has none. */
function syncWingViewer(key: string): void {
  const card = WING_CARDS.find((c) => c.key === key);
  if (!card?.featured) { wingViewer?.close(); return; }
  wingViewer ??= new WingViewer({
    load: async (id) => (await loadPlate(id)) ?? null, seed: posterSeed, theme: currentTheme, reducedMotion,
    onClose: () => { if (new URLSearchParams(location.hash.split('?')[1] ?? '').has('wing')) location.hash = '#/'; },
  });
  void wingViewer.open(card);
}

function closeWall(): void {
  wallToken++;
  wall?.close();
  wall = null;
}
// the certified labs (src/landing/labs, ADR 0027): mounted on the home page when it nears the
// viewport or a link names one; the checkers, the charts and the evidence load with them
const CERT_LABS = builtLabs()?.labs ?? [];
let certLabs: LabsPage | null = null;
let certObserver: IntersectionObserver | null = null;
let certHost: HTMLElement | null = null;
/** idle: nothing mounted or pending; waiting: for the section to near the viewport; busy: loading or mounted. */
let certState: 'idle' | 'waiting' | 'busy' = 'idle';

function closeCertLabs(): void {
  certObserver?.disconnect();
  certObserver = null;
  certLabs?.unmount();
  certLabs = null;
  certState = 'idle';
}

/** The query of the home route's hash (`#/?cert=…`). */
const hashQuery = (): string => location.hash.slice(location.hash.indexOf('?') + 1 || location.hash.length);

function openCertLabs(host: HTMLElement): void {
  closeCertLabs();
  if (!CERT_LABS.length) return;
  // the home page's DOM stays while a plate is open: remember the host, mount it again on return
  certHost = host;
  const mount = async () => {
    certObserver?.disconnect();
    certObserver = null;
    certState = 'busy';
    const [{ mountLabs }, evidence] = await Promise.all([import('./landing/labs/mount'), import('../docs/evidence/certified-labs.json')]);
    if (certHost !== host || !host.isConnected) return;
    certLabs = mountLabs(host, {
      data: { labs: CERT_LABS, evidence: evidence.default as never }, query: hashQuery(),
      writeLink: (q) => history.replaceState(history.state, '', `#/?${q}`),
    });
  };
  if (new URLSearchParams(hashQuery()).has(LAB_PARAMS.lab)) {
    void mount().then(() => host.scrollIntoView({ block: 'start' }));
    return;
  }
  certState = 'waiting';
  certObserver = new IntersectionObserver((seen) => { if (seen.some((x) => x.isIntersecting)) void mount(); }, { rootMargin: '800px' });
  certObserver.observe(host);
}

/**
 * What makes two mounts the same scenario for a guess: the seed and every parameter except the
 * pace and the purely cosmetic ones, which change how a run looks, never what it answers.
 */
function scenarioOf(plate: Plate, params: Params, seed: number): string {
  const keys = plate.params.filter((d) => d.key !== PACE_KEY && !d.cosmetic).map((d) => d.key);
  return JSON.stringify([seed, ...keys.map((k) => params[k])]);
}

function currentTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function cacheGet(key: string): string | null {
  try { return sessionStorage.getItem(key); } catch { return null; }
}

function cacheSet(key: string, value: string): void {
  try { sessionStorage.setItem(key, value); } catch { /* storage full or blocked */ }
}

interface DrawerLike { hide(): void; isVisible(): boolean }

/**
 * Flowbite's drawer marks the sidebar aria-hidden even where CSS shows it (desktop), and leaves
 * its links focusable when it is hidden (mobile). Keep both true: visible means exposed, hidden
 * means inert.
 */
function syncSidebar(): void {
  const aside = document.getElementById('sidebar');
  if (!aside) return;
  if (window.innerWidth >= 1024) {
    if (aside.hasAttribute('aria-hidden')) aside.removeAttribute('aria-hidden');
    aside.inert = false;
  } else {
    aside.inert = aside.getAttribute('aria-hidden') === 'true'
      || (!aside.hasAttribute('aria-modal') && aside.classList.contains('-translate-x-full'));
  }
}

function watchSidebar(): void {
  const aside = document.getElementById('sidebar');
  if (!aside) return;
  new MutationObserver(syncSidebar).observe(aside, {
    attributes: true, attributeFilter: ['aria-hidden', 'aria-modal', 'class'],
  });
  window.addEventListener('resize', syncSidebar);
  syncSidebar();
}

/**
 * Hide the phone drawer on a route change. The first route runs at Alpine's init, before
 * Flowbite builds its instances on the window's load event; asking for the drawer then made
 * Flowbite warn "Instance with ID sidebar does not exist" on every load (#61). A drawer not
 * built yet is not open, so there is nothing to close.
 */
function closeDrawer(): void {
  const registry = (window as unknown as {
    FlowbiteInstances?: {
      instanceExists(kind: string, id: string): boolean;
      getInstance(kind: string, id: string): DrawerLike | undefined;
    };
  }).FlowbiteInstances;
  if (!registry?.instanceExists('Drawer', 'sidebar')) return;
  const drawer = registry.getInstance('Drawer', 'sidebar');
  if (drawer?.isVisible() && window.innerWidth < 1024) drawer.hide();
}

/** A fixed poster seed per entry, so the gallery looks the same on every visit. */
const posterSeed = (id: string) => 1009 + 7919 * ENTRIES.findIndex((e) => e.id === id);

Alpine.data('app', () => ({
  /** The page's language, and the same route in the other one (the navbar's EN | CS switch). */
  lang: LANG,
  langHref(to: 'en' | 'cs') { return localeHref(to, location.hash); },
  facts: FACTS,
  factCards: factCards(FACTS, CATALOGUE.labs.find((l) => labRunnable(l.id))?.id),
  wings: roots(),
  labs: CATALOGUE.labs,
  // figure collections with a routed page (ADR 0009); none is shown before its source review
  collections: liveCollections(),
  // the landing (src/landing): the wing gallery's cards, the demo's real tool call and answer, the
  // proof's derived numbers, the live demo the hero opens
  wingCards: WING_CARDS,
  /** The hero's plates (src/landing/wings.ts heroCards) and the one it shows. */
  heroCards: HERO_CARDS,
  heroKey: HERO_CARDS[0]?.key ?? '',
  /** Show another wing's plate in the hero: the running one stops, the new picture is drawn. */
  pickHero(key: string) {
    if (key === this.heroKey) return;
    heroGallery?.idle();
    this.heroKey = key;
    this.$nextTick(() => this.observeThumbs());
  },
  /** #/collection: the whole collection's gallery, without the home page around it. */
  collection: false,
  demo: demo(),
  /** The navbar's JSON switch: every JSON view's mode, remembered (src/ui/json-model.ts). */
  jsonMode: storedMode(),
  setJsonMode(m: string) { const v = parseMode(m); if (v) { this.jsonMode = v; setGlobalMode(v); } },
  /** Mount a JSON view into `host` once, CodeMirror loaded only then (the landing demo's panels). */
  jsonView(host: HTMLElement, text: string, title: string, hook: string) {
    if (host.childElementCount) return;
    void import('./ui/json-view').then((m) => m.mountJsonView(host, { text, title, attrs: { [hook]: '' } }));
  },
  /** The certified labs (config/certified-labs.yaml): the landing's section, the plate and lab pages' links. */
  certLabs: CERT_LABS,
  certHref: labHref,
  openCertLabs(host: HTMLElement) { openCertLabs(host); },
  /** The labs that certify the plate shown, and those that certify a comparison lab's plates. */
  certForPlate(id: string) { return labsOfPlate(CERT_LABS, id); },
  certForLab(id: string) { const l = findLab(id); return l ? labsOfComparison(CERT_LABS, l.entries) : []; },
  proof: proofCards({ capabilities: CATALOGUE.capabilities.length, live: FACTS.live, labs: FACTS.labs,
    ...built(), certLabs: CERT_LABS.length ? { count: CERT_LABS.length, href: labHref(CERT_LABS[0].id) } : null, toolsHref: `${BASE}capabilities.json` }),
  // the delivery chain (src/landing/chain.ts, ADR 0025): Rust → WebAssembly → derived Pages (MCP)
  // → GitHub Pages, with the facts the build read; empty outside a build
  chain: ((f) => (f ? chainStages(f, { manifest: 'capabilities.json', card: CARD_FILE, tools: TOOLS_FILE,
    toolsDir: TOOLS_DIR, endpoint: MCP_ENDPOINT }, BASE, REPO) : []))(builtChain()),
  webmcpDocs: WEBMCP_DOCS,
  demoPlate: CATALOGUE.capabilities.find((c) => c.id === 'algoglyph.pathfinding.compare')?.catalogue[0] ?? '',
  // the install channel's line (src/mcp/card.ts): Claude Code gets the MCP server from this site
  install: installCard(),
  // sections across the wings (catalogue/facets.yaml), each with its entries in catalogue order
  facets: CATALOGUE.facets.map((f) => ({ ...f, items: facetEntries(f.id) })),
  /** The facet the browse view shows, or '' (#/<facet id>). */
  facetId: '',
  /** The facet's or node's cards run their plates live (?view=running). */
  wallOn: false,
  /** Each running card's first readout, shown on the card. */
  wallStats: {} as Record<string, string>,
  open: Object.fromEntries(CATALOGUE.roots.map((k) => [k, false])) as Record<string, boolean>,
  query: '',
  /** The reader's choice of status; none yet opens a list on what runs (`statusShown`). */
  status: '' as Status | 'all' | '',
  /** How many entries of the list are drawn. */
  limit: PAGE,
  /** The search under a phone's top bar is open. */
  searching: false,
  view: 'browse' as View,
  /** The shipped livebooks and runbooks (livebooks/*.livemd), for the sidebar and the journeys. */
  books: BOOKS.map((b) => ({ id: b.id, title: b.doc.title, kind: b.doc.kind })),
  /** The Experiment journey's livebook: the card's text describes this one, whatever else ships. */
  experiment: BOOKS.map((b) => ({ id: b.id, title: b.doc.title })).find((b) => b.id === 'pathfinding-laboratory'),
  nodeKey: '',
  currentId: '',
  /** The plate the address names while its words load: the next arrow press counts from it. */
  awaited: '',
  /** The page the address names waits for its words. */
  waiting: false,
  /** `<collection>/<vol>/<ch>/<fig>` on a figure page; the collection or chapter on its index. */
  figureKey: '',
  defs: [] as ParamDef[],
  params: {} as Params,
  seed: 0,
  stats: [] as Stat[],
  // what the plate publishes, one panel per chart title, in the order the titles first appear
  charts: [] as Chart[],
  chartViews: {} as Record<string, 'chart' | 'table'>,
  // where the charts sit (src/core/layout.ts): the reader's choice, else by the viewport's width
  layoutChoice: readLayout(),
  wide: window.innerWidth >= WIDE_PX,
  chartsOpen: true,
  running: false,
  // a plate's prediction (its `predict`): the reader's guesses stay in this tab, never in a link;
  // a new scenario clears them, every new run clears the outcome
  predictQs: [] as Question[],
  guesses: {} as Record<string, string>,
  outcome: null as Outcome | null,
  runStarted: false,
  scenarioKey: '',
  // the scenario a run has started on: its guess stays locked until the scenario changes or the
  // default is restored, so a reset or a remount (theme, width) never reopens it after the fact
  ranKey: '',
  // only Run both starts the next mount of a predict plate playing; every other mount is paused
  playNext: false,
  loading: false,
  error: '',
  paused: reducedMotion,
  reducedMotion,
  theme: currentTheme(),
  thumbs: {} as Record<string, string>,
  copied: false,
  dataSlots: [] as DataView[],
  /** True when a copied link of this plate carries a reader's data (said beside Copy link). */
  dataTravels: false,
  pasted: {} as Record<string, string>,
  /** The declared input the plate shown takes a camera frame into (#70), or '' for none. */
  cameraFor: '',
  cameraState: 'idle' as CameraState,
  /** What the data card says of the camera now (src/core/camera.ts cameraNote). */
  cameraText: '',
  /** How the plate shown reads the reader's arm (ADR 0037), or null when it does not. */
  armInput: null as ArmInput | null,
  armState: 'off' as ArmState,
  armText: '',
  /** The share of the pose model that has arrived, in per cent. */
  armPart: 0,
  /** The arm the reader wants read; it stays in this tab. */
  armChoice: 'auto' as ArmChoice,
  armSize: downloadText(),
  armLicence: `${BASE}${POSE_DIR}LICENSE.txt`,
  armCredits: `${BASE}${POSE_DIR}NOTICE.txt`,
  cameraOn, isTrouble,
  keys: [
    ['Space', 'Play / pause'], ['.', 'Step one frame'], ['R', 'Reseed'], ['D', 'Default parameters'],
    ['S', 'Save PNG'], ['F', 'Full screen'], ['← →', 'Previous / next live plate'], ['G', 'Collection'],
    ['C', 'Charts beside, over or below the plate'], ['T', 'Toggle theme'], ['/', 'Search'], ['V', 'Reset the view (where a plate offers it)'],
    ['↑ ↓ ← → Enter', 'In a JSON tree: move, close, open, show the node in Pretty'],
  ] as [string, string][],

  init() {
    window.addEventListener('hashchange', () => this.route());
    window.addEventListener('keydown', (e) => this.key(e));
    window.addEventListener('resize', () => { this.wide = window.innerWidth >= WIDE_PX; });
    const fit = new ResizeObserver(() => this.placeCharts());
    for (const id of ['stage', 'plate-main']) {
      const el = document.getElementById(id);
      if (el) fit.observe(el);
    }
    thumbs = new ThumbQueue(
      (id, signal) => this.renderThumb(id, signal),
      (id) => this.view === 'browse' && !this.thumbs[id]
        && !!document.querySelector(`[data-thumb="${CSS.escape(id)}"]`),
    );
    thumbObserver = new IntersectionObserver((seen) => {
      for (const s of seen) {
        const id = (s.target as HTMLElement).dataset.thumb;
        if (!id) continue;
        if (s.isIntersecting) this.queueThumb(id);
        else thumbs?.drop(id);
      }
    }, { rootMargin: '200px' });
    this.$watch('params', () => {
      if (this.view === 'browse' || !plateCode) return;
      hashWriter.schedule(() => {
        // the route may have changed since the knob moved: never write a plate URL over it
        if (this.view !== 'browse' && plateCode) this.writeHash();
      });
    });
    this.route();
    watchSidebar();
  },

  // ---- catalogue views -------------------------------------------------------------------
  get node(): TaxNode | undefined { return this.nodeKey ? node(this.nodeKey) : undefined; },
  get facet(): Facet | undefined { return this.facetId ? findFacet(this.facetId) : undefined; },
  /**
   * The MCP tools a facet links for one member, each with its #/mcp route: a `served-tools`
   * facet's (catalogue/facets.yaml), the facet shown when none is given; none for a tag facet.
   */
  memberTools(id: string, f?: Facet): { name: string; href: string }[] {
    return facetTools(f ?? this.facet, id).map((name) => ({ name, href: toolHref(name) }));
  },
  get trail(): TaxNode[] { return this.nodeKey ? trail(this.nodeKey) : []; },
  get current(): Entry | undefined {
    return this.view === 'plate' || this.view === 'figure' ? entry(this.currentId) : undefined;
  },
  get currentFigure(): { chapter: Chapter; figure: Figure } | undefined {
    return this.view === 'figure' ? findFigure(this.figureKey) : undefined;
  },
  get currentCollection(): Collection | undefined {
    return this.view === 'figures' || this.view === 'figure'
      ? findCollection(this.figureKey.split('/')[0]) : undefined;
  },
  /** The chapters an index page lists: the collection's, or one chapter's. */
  figureChapters(): Chapter[] {
    const [c, v, ch] = this.figureKey.split('/');
    return routedChapters(CATALOGUE.chapters, c, v && ch ? `${v}/${ch}` : '');
  },
  figureClass(f: Figure): string {
    return { experiment: 'Real experiment', 'thought-experiment': 'Thought experiment',
      schematic: 'Schematic', plot: 'Plot' }[f.class];
  },
  /** The parameters a page opens with over the plate's defaults: a figure's setup, else none. */
  base(): Params {
    return this.view === 'figure' ? { ...(this.currentFigure?.figure.setup ?? {}) } : {};
  },
  get currentLab(): Lab | undefined { return this.view === 'lab' ? findLab(this.currentId) : undefined; },
  /** A live plate's code-and-docs bar (src/ide/links.ts): its MCP tools, its docs, its IDE; a lab's is its tool. */
  get codeBar(): BarLink[] {
    if (this.currentLab) return labBar(this.currentLab.id, codeDocs);
    const e = this.view === 'plate' ? entry(this.currentId) : undefined;
    return e?.status === 'live' ? codeDocsBar(e.id, codeDocs) : [];
  },
  /** A live plate a Rhai package computes shows the "try it" shell (src/ide/try.ts, ADR 0024). */
  get tryShell(): boolean {
    const e = this.view === 'plate' ? entry(this.currentId) : undefined;
    return e?.status === 'live' && !!codeDocs.rhai?.[e.id];
  },
  get currentTrail(): TaxNode[] { return this.current ? trail(this.current.taxonomy) : []; },
  children(key: string): TaxNode[] { return children(key); },
  shelves(): TaxNode[] { return this.nodeKey ? children(this.nodeKey) : []; },
  /** Labs of the wing or shelf shown (all of them for the collection); a facet shows none. */
  labsHere(): Lab[] { return this.facetId ? [] : labsUnder(this.nodeKey); },
  runnable(id: string): boolean { return labRunnable(id); },
  labEntries(l: Lab): Entry[] { return l.entries.map((id) => entry(id)).filter(Boolean) as Entry[]; },
  sourceHref(id: string, ref?: string): string { return citationHref(id, ref); },
  sourcesCount: sourceViews().length,
  /** The landing's Sources section: the most cited works, an inventoried one with its chapters' coverage. */
  sourcesHome: sourceViews().slice(0, 4).map((v) => ({
    id: v.source.id, title: v.source.title, author: v.source.author ?? '', year: v.source.year ?? '', href: v.href,
    cited: v.cited, live: v.live, planned: v.planned,
    chapters: v.inventoried ? v.chapters.map((c) => ({
      n: c.n, title: c.title, live: c.live, total: c.total, pct: c.total ? Math.round((100 * c.live) / c.total) : 0,
      href: sourcesHref(v.source.id, `chapter=${c.n}`),
    })) : [],
  })),
  sourceTitle(id: string): string { return source(id)?.title ?? id; },
  sourceAuthor(id: string): string { return source(id)?.author ?? ''; },
  wingOf(e: Entry): TaxNode | undefined { return node(e.path[0]); },
  linkGroups(e: Entry) { return linkGroups(e); },
  /** Counts the tables of texts that came: a note is said again once its own is here. */
  tables: 0,
  /** A note in the page's language, whole before its links are cut out of it: a piece of a sentence has no translation. */
  /** Texts the page joins into one line, each said by itself: in `'Try: ' + title` the build has put the first words into Czech, so the line is no text the lookup knows. */
  /** What an algorithm, a section or a lab is about, in the page's language once its table is here. */
  about(x?: { summary?: string } | null) { return this.tables < 0 ? '' : x?.summary ?? ''; },
  told(texts: string[] = [], between = ' ') { return this.tables < 0 ? '' : texts.map(said).join(between); },
  note(text: string): string { return this.tables < 0 ? '' : noteHtml(said(text), titleOf); },
  entryOf(id: string): Entry | undefined { return entry(id); },
  /** Whether a chart can come: a comparison always measures, a plate says it by its record (catalogue/inputs.json). */
  mayChart(): boolean { return this.charts.length > 0 || !this.current?.inputs || !!this.current.inputs.chart; },
  /** What the plate's picture takes, in a reader's words (src/core/inputs.ts, #69). */
  inputsOf(e: Entry): Said[] { return e.inputs ? saidInputs(e.inputs, e.data.map((d) => d.title), this.byTouch) : []; },
  /** The pointer is a finger: what the picture takes is said in its words. */
  byTouch: matchMedia('(pointer: coarse)').matches, spoken,
  /** True keys of a properties map, as badge labels. */
  traits(e: Entry): { label: string; on: boolean }[] {
    const p = e.algorithm?.properties ?? {};
    return Object.entries(p).map(([k, on]) => ({ label: k.replace(/_/g, ' '), on: Boolean(on) }));
  },
  applyPreset(x: { params?: Record<string, string | number | boolean> }) {
    if (!plateCode || !x.params) return;
    const known = new Set(plateCode.params.map((d) => d.key));
    for (const [k, v] of Object.entries(x.params)) if (known.has(k)) this.params[k] = v;
    void this.mount();
  },
  shelfOf(e: Entry): TaxNode | undefined { return node(e.taxonomy); },
  /** A card names its shelf only where the page is not that shelf already. */
  showShelf(e: Entry): boolean { return !!node(e.taxonomy) && e.taxonomy !== this.nodeKey; },
  /** The labs that compare this entry, for its card's link. */
  labsOf(id: string): Lab[] { return CATALOGUE.labs.filter((l) => l.entries.includes(id)); },
  /** A gallery card's complexity line as badges (src/ui/complexity.ts). */
  badges(e: Entry): Badge[] { return e.complexity ? complexityBadges(e.complexity) : []; },
  badgeClass(c: Case): string { return BADGE[c]; },
  /** A claim's expectation and setup in words (src/core/claims.ts, shared with the instrument). */
  claimExpects(c: Claim): string { return expectationText(c); },
  claimSetup(c: Claim): string { return setupText(c); },
  /** Bring the readout a claim reads into view and focus it (the hash is the route, so no anchor). */
  focusReadout(label: string) {
    const row = [...document.querySelectorAll<HTMLElement>('[data-readout]')].find((el) => el.dataset.readout === label);
    if (!row) return;
    row.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
    row.focus({ preventScroll: true });
  },

  /** The entries the browse view lists: the node's subtree, or every match of a search. */
  shown(): Entry[] {
    const q = this.query.trim();
    if (this.tables < 0 || (!this.nodeKey && !this.facetId && !this.collection && !q)) return []; // a table brings words to search
    const status = this.statusShown();
    return search(this.scope(), q).filter((e) => status === 'all' || e.status === status);
  },
  /** The status listed: the reader's, or what runs where something does; a search looks everywhere. */
  statusShown(): Status | 'all' { return this.status || (!this.query.trim() && this.scopeCount('live') ? 'live' : 'all'); },
  setStatus(s: Status | 'all') { this.status = s; this.limit = PAGE; this.$nextTick(() => this.observeThumbs()); },
  /** The entries drawn as cards, those with a plate, and the lines after them, three to a card's place. */
  cards(): Entry[] { return this.shown().filter((e) => e.status === 'live').slice(0, this.limit); },
  rows(): Entry[] {
    const all = this.shown();
    const live = all.filter((e) => e.status === 'live').length;
    return all.filter((e) => e.status !== 'live').slice(0, Math.max(0, this.limit - live) * 3);
  },
  left(): number { return this.shown().length - this.cards().length - this.rows().length; },
  more(all: boolean) {
    this.limit = all ? Infinity : this.limit + PAGE;
    limits.set(browseList ?? '', this.limit);
    this.$nextTick(() => this.observeThumbs());
  },
  /** What the browse view lists before search and status: a facet's entries, or a node's subtree. */
  scope(): Entry[] { return this.facetId ? facetEntries(this.facetId) : under(this.nodeKey); },
  scopeCount(s: Status | 'all'): number {
    const scope = search(this.scope(), this.query.trim());
    return s === 'all' ? scope.length : scope.filter((e) => e.status === s).length;
  },
  pct(n: TaxNode): number { return Math.round((100 * n.live) / Math.max(1, n.live + n.planned)); },

  neighbour(offset: number): Entry {
    const i = LIVE.findIndex((p) => p.id === (this.awaited || this.currentId));
    return LIVE[(Math.max(0, i) + offset + LIVE.length) % LIVE.length];
  },

  /** Positions of a log slider (RangeParam.log): the pace multiplier spans 1/8 to 4096. */
  LOG_STEPS,
  logPos(d: ParamDef): number {
    if (d.kind !== 'range') return 0;
    const v = Math.max(d.min, Number(this.params[d.key]));
    return Math.round((LOG_STEPS * Math.log(v / d.min)) / Math.log(d.max / d.min));
  },
  setLog(d: ParamDef, pos: string) {
    if (d.kind !== 'range') return;
    this.params[d.key] = snap(d, d.min * (d.max / d.min) ** (Number(pos) / LOG_STEPS));
  },

  /** Readout labels are set in capitals, unless a symbol in them would change meaning (σ is not
   * Σ, ħ is not Ħ, λ is not Λ): those keep their case. */
  caseOf(label: string): string {
    return /[\u0370-\u03ff\u0127\u1d00-\u1dbf\u2090-\u209c]/.test(label) ? 'normal-case' : 'uppercase';
  },

  /** Whether a control applies in the plate's current mode (ParamBase.when). */
  applies(d: ParamDef): boolean {
    return !d.when || d.when.values.includes(String(this.params[d.when.key]));
  },

  fmt(value: unknown, d: ParamDef): string {
    if (d.kind !== 'range') return String(value);
    if (d.log) return `×${Number(Number(value).toPrecision(3))}`;
    const decimals = d.step < 1 ? Math.min(4, Math.ceil(-Math.log10(d.step))) : 0;
    return Number(value).toFixed(decimals);
  },

  go(hash: string) { if (location.hash !== hash) location.hash = hash; },
  /** Copy the install (or uninstall) line; where the browser refuses, select it for the reader.
   * 'hero' is the install line from the hero's call to action. */
  async copyInstall(which: 'line' | 'uninstall' | 'hero') {
    const ok = await copyText(this.install[which === 'hero' ? 'line' : which]);
    if (!ok) (document.getElementById(`install-${which}`) as HTMLInputElement | null)?.select();
    this.install.copied = ok ? which : '';
    if (ok) setTimeout(() => { if (this.install.copied === which) this.install.copied = ''; }, COPIED_MS);
  },
  // ---- the wing gallery (src/ui/wing-gallery.ts, ADR 0029) ----------------------------------
  /** The home page is shown: the hero, the wing gallery and the sections. */
  get home(): boolean {
    return this.view === 'browse' && !this.nodeKey && !this.facetId && !this.collection && !this.query.trim();
  },
  scrollToId(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  },
  openRandom() {
    const p = pick(LIVE.filter((x) => x.id !== this.currentId));
    if (p) this.go(`#/p/${p.id}`);
  },
  /** The search that is on the page: the top bar's, which a phone opens. */
  openSearch() {
    this.searching = true;
    // at once, or the keys typed right after "/" are still the page's: a phone hides the form until Alpine redraws it
    document.getElementById('bar-search')?.classList.remove('max-md:hidden');
    document.getElementById('topbar-search')?.focus();
  },
  onSearch() {
    this.limit = PAGE;
    if (this.searching) window.scrollTo({ top: 0 });
    if (this.view !== 'browse') this.go(this.nodeKey ? `#/c/${this.nodeKey}` : '#/');
    this.$nextTick(() => this.observeThumbs());
  },

  /** Shows the page the address names, once its words are here: no text is drawn in English first. */
  route() {
    hashWriter.cancel();
    closeDrawer();
    const r = parseRoute(location.hash);
    const turn = ++routeTurn;
    const areas = LANG === 'en' ? [] : routeAreas(r);
    // a table that comes after the wait still turns the page's texts and the ones Alpine holds
    for (const area of areas) void loadTexts(area).then(() => { this.tables += 1; });
    const here = areas.every((x) => wordsHere.has(x));
    this.waiting = !here;
    this.awaited = !here && r.view === 'plate' ? r.id : '';
    if (here) this.show(r);
    else void wordsOf(areas).then(() => { if (turn === routeTurn) this.show(r); });
  },
  show(r: ReturnType<typeof parseRoute>) {
    this.waiting = false;
    this.awaited = '';
    // another list opens at its top, however far down the page the link was; Back and Forward come to
    // an entry this page has already marked, and return to the place the reader left
    const list = r.view === 'browse' ? `browse ${r.key} ${r.facet ?? ''} ${!!r.collection}` : '';
    const moved = browseList !== undefined && list !== browseList;
    browseList = list;
    if (moved) this.limit = limits.get(list) ?? PAGE;
    if (moved && !this.query.trim()) this.searching = false;
    placeKey = '';
    // a facet is a browse view of its own; every other route leaves it
    this.facetId = r.facet ?? '';
    // the wall runs only on its own route: a plate, a lab or another page owns the main thread
    this.wallOn = !!r.running;
    if (!r.running) closeWall();
    this.collection = !!r.collection;
    // the certified labs run on the home page only; coming back to it mounts them again
    if (r.view !== 'browse' || r.key || r.facet || r.collection) closeCertLabs();
    else if (certHost?.isConnected && (certState === 'idle' || (certState === 'waiting' && new URLSearchParams(hashQuery()).has(LAB_PARAMS.lab)))) {
      const host = certHost;
      this.$nextTick(() => openCertLabs(host));
    }
    // a reader's camera belongs to the plate it was started on; that plate is going, so it is not remounted
    if (r.view !== 'plate' || r.id !== this.currentId) { this.armState = 'off'; this.stopArm(); }
    syncWingViewer(r.view === 'browse' && !r.facet && !r.collection ? r.wing ?? '' : '');
    if (r.view !== 'flow') closeStudio();
    // the studio is full viewport: the site's top bar, sidebar and footer step aside (app.css)
    document.body.classList.toggle('studio-open', r.view === 'flow');
    if (r.view !== 'book') closeBook();
    if (r.view !== 'plate') closePlateShell();
    else {
      plateShellState = new URLSearchParams(r.query).get('shell') ?? '';
      if (r.id !== plateShellId) closePlateShell();
      if (codeDocs.rhai?.[r.id] && entry(r.id)?.status === 'live') this.$nextTick(() => void openPlateShell(r.id, () => this.writeHash()));
    }
    if (r.view === 'book') {
      stage?.unmount();
      plateCode = null;
      store = null;
      this.dataSlots = [];
      this.dataTravels = false;
      thumbObserver?.disconnect();
      thumbs?.close();
      this.view = 'book';
      this.figureKey = '';
      this.nodeKey = '';
      this.currentId = '';
      document.title = 'Livebooks · algoglyph';
      if (!bookPage || `${r.key}?${r.query}` !== bookRoute) {
        window.scrollTo({ top: 0 });
        void openBook(r.key, r.query);
      }
      return;
    }
    if (r.view !== 'ide') closeIde();
    if (r.view === 'ide') {
      stage?.unmount();
      plateCode = null;
      store = null;
      this.dataSlots = [];
      this.dataTravels = false;
      thumbObserver?.disconnect();
      thumbs?.close();
      this.view = 'ide';
      this.figureKey = '';
      this.nodeKey = '';
      this.currentId = r.id;
      document.title = `Code and docs: ${entry(r.id)?.title ?? r.id} · algoglyph`;
      if (idePage && ideId === r.id) {
        if (r.query !== ideQuery) { ideQuery = r.query; idePage.update(r.query); }
      } else {
        void openIde(r.id, r.query);
      }
      return;
    }
    if (r.view !== 'sources') { sourcesPage?.unmount(); sourcesPage = null; }
    if (r.view === 'sources') {
      stage?.unmount();
      plateCode = null;
      store = null;
      this.dataSlots = [];
      this.dataTravels = false;
      thumbObserver?.disconnect();
      thumbs?.close();
      this.view = 'sources';
      this.figureKey = '';
      this.nodeKey = '';
      this.currentId = '';
      document.title = `${r.key ? source(r.key)?.title ?? 'Sources' : 'Sources'} · algoglyph`;
      window.scrollTo({ top: 0 });
      void openSources(r.key, r.query);
      return;
    }
    if (r.view !== 'coverage') { coveragePage?.unmount(); coveragePage = null; }
    if (r.view === 'coverage') {
      stage?.unmount();
      plateCode = null;
      store = null;
      this.dataSlots = [];
      this.dataTravels = false;
      thumbObserver?.disconnect();
      thumbs?.close();
      // a cell or a filter keeps the reader's place; arriving from another page starts at the top
      if (this.view !== 'coverage') window.scrollTo({ top: 0 });
      this.view = 'coverage';
      this.figureKey = '';
      this.nodeKey = '';
      this.currentId = '';
      document.title = 'Capability coverage · algoglyph';
      void openCoverage(r.query);
      return;
    }
    if (r.view !== 'graph') closeGraph();
    if (r.view === 'graph') {
      stage?.unmount();
      plateCode = null;
      store = null;
      this.dataSlots = [];
      this.dataTravels = false;
      thumbObserver?.disconnect();
      thumbs?.close();
      this.view = 'graph';
      this.figureKey = '';
      this.nodeKey = '';
      this.currentId = '';
      document.title = 'Algorithm graph · algoglyph';
      if (!graphPage || r.query !== graphQuery) {
        window.scrollTo({ top: 0 });
        void openGraph(r.query);
      }
      return;
    }
    if (r.view !== 'mcp') closeMcp();
    if (r.view === 'mcp') {
      stage?.unmount();
      plateCode = null;
      store = null;
      this.dataSlots = [];
      this.dataTravels = false;
      thumbObserver?.disconnect();
      thumbs?.close();
      this.view = 'mcp';
      this.figureKey = '';
      this.nodeKey = '';
      this.currentId = '';
      document.title = 'MCP connection · algoglyph';
      // a link the page wrote itself is its own state; any other one is opened afresh
      if (!mcpPage || r.query !== mcpQuery) {
        window.scrollTo({ top: 0 });
        void openMcp(r.query);
      }
      return;
    }
    if (r.view !== 'workflow') closeWorkflow();
    if (r.view === 'workflow') {
      stage?.unmount();
      plateCode = null;
      store = null;
      this.dataSlots = [];
      this.dataTravels = false;
      thumbObserver?.disconnect();
      thumbs?.close();
      this.view = 'workflow';
      this.figureKey = '';
      this.nodeKey = '';
      this.currentId = '';
      document.title = 'From intent to result · algoglyph';
      // a link the screen wrote itself is its own state; any other one is opened afresh
      if (!workflow || r.query !== workflowQuery) {
        window.scrollTo({ top: 0 });
        void openWorkflow(r.query);
      }
      return;
    }
    if (r.view === 'flow') {
      stage?.unmount();
      plateCode = null;
      store = null;
      this.dataSlots = [];
      this.dataTravels = false;
      thumbObserver?.disconnect();
      thumbs?.close();
      this.view = 'flow';
      this.figureKey = '';
      this.nodeKey = '';
      this.currentId = '';
      document.title = 'Flow · algoglyph';
      // a link the editor wrote itself is its own state; any other one is opened afresh
      if (!studio || r.query !== studioQuery) {
        window.scrollTo({ top: 0 });
        void openStudio(r.query, () => this.toggleTheme());
      }
      return;
    }
    if (r.view === 'figures') {
      stage?.unmount();
      plateCode = null;
      thumbObserver?.disconnect();
      this.view = 'figures';
      this.figureKey = r.key;
      this.nodeKey = '';
      this.currentId = '';
      document.title = `${findCollection(r.key.split('/')[0])?.title} · algoglyph`;
      window.scrollTo({ top: 0 });
      return;
    }
    if (r.view === 'browse') {
      const seen: string | undefined = history.state?.seen;
      const top = seen ? places.get(seen) : 0;
      if (moved && top !== undefined) {
        // x-show reveals in the next frame (in a hidden tab, the next task); until then the page is too
        // short to scroll. This is queued after it, so it runs in that same frame.
        const revealed = document.visibilityState === 'visible' ? requestAnimationFrame : setTimeout;
        this.$nextTick(() => revealed(() => window.scrollTo({ top })));
      }
      placeKey = seen ?? crypto.randomUUID();
      history.replaceState({ ...history.state, seen: placeKey }, '');
      stage?.unmount();
      plateCode = null;
      store = null;
      this.dataSlots = [];
      this.dataTravels = false;
      this.view = 'browse';
      this.figureKey = '';
      thumbs?.resume();
      this.nodeKey = r.key;
      this.currentId = '';
      this.status = r.status ?? '';
      if (r.key) this.open[r.key.split('/')[0]] = true;
      document.title = r.key ? `${node(r.key)?.title} · algoglyph`
        : r.facet ? `${findFacet(r.facet)?.title} · algoglyph` : r.collection ? 'Collection · algoglyph' : 'algoglyph';
      this.$nextTick(() => this.observeThumbs());
      return;
    }
    // a plate or a lab owns the main thread: the gallery's queue stops and forgets its cards
    thumbObserver?.disconnect();
    thumbs?.close();
    const figureKey = r.view === 'figure' ? r.key : '';
    // two figures can share one plate: a different figure is a different page
    const changed = r.id !== this.currentId || r.view !== this.view || figureKey !== this.figureKey;
    this.view = r.view;
    this.figureKey = figureKey;
    if (changed) {
      this.currentId = r.id;
      this.canReset = false;
      // the pause a guess imposed belongs to that plate: the next one starts as any plate does
      if (this.predictQs.length) this.paused = reducedMotion;
      this.predictQs = [];
      this.ranKey = '';
      this.playNext = false;
      this.guesses = {};
      this.outcome = null;
      this.scenarioKey = '';
      this.stats = [];
      this.resetChart();
      // panels are named alike on every plate: a table chosen here is not the next plate's choice
      this.chartViews = {};
      this.defs = [];
      this.error = '';
      plateCode = null;
      store = null;
      this.dataSlots = [];
      this.dataTravels = false;
      stage?.unmount();
      const e = r.view === 'plate' ? entry(r.id) : undefined;
      if (e) this.open[e.path[0]] = true;
      const fig = r.view === 'figure' ? findFigure(r.key)?.figure : undefined;
      document.title = `${(fig?.title ?? e?.title ?? findLab(r.id)?.title) ?? ''} · algoglyph`;
      if (e?.status === 'planned') {
        window.scrollTo({ top: 0 });
        return;
      }
    }
    // the route carries every changed knob; a link redraws the same picture (src/core/share.ts)
    pendingQuery = r.query;
    let paramsDiffer = false;
    if (!changed && plateCode) {
      const wanted = { ...defaults(plateCode), ...this.base(), ...parseShared(plateCode.params, r.query).params };
      paramsDiffer = plateCode.params.some((d) => wanted[d.key] !== this.params[d.key]);
      if (paramsDiffer) Object.assign(this.params, wanted);
      if (store) {
        const before = store.all().map((x) => x.table?.digest ?? '').join();
        store.fromLink(dataTokens(r.query));
        this.settleData();
        if (store.all().map((x) => x.table?.digest ?? '').join() !== before) paramsDiffer = true;
      }
    }
    const seed = r.seed ?? (changed ? freshSeed() : this.seed);
    if (!changed && !paramsDiffer && seed === this.seed && plateCode) {
      this.writeHash(); // unknown or ill-fitting keys: show the canonical URL
      return;
    }
    this.seed = seed;
    if (plateCode) this.writeHash();
    void this.load(changed);
  },

  /** Load the plate if needed and mount it; scroll to the top only for a new plate. */
  async load(changed: boolean) {
    const id = this.currentId;
    const view = this.view;
    if (!plateCode) {
      this.loading = true;
      try {
        const p = view === 'lab' ? await loadLab(id) : await loadPlate(id);
        if (this.currentId !== id || this.view !== view) return;
        if (!p) throw new Error(view === 'lab' ? `this lab needs at least ${CATALOGUE.labMin} live plates` : 'not runnable');
        plateCode = p;
        this.defs = p.params;
        this.predictQs = p.predict ?? [];
        store = view === 'plate' ? new DataStore(entry(id)?.data ?? []) : null;
        this.cameraFor = view === 'plate' ? p.camera?.data ?? '' : '';
        this.cameraState = 'idle';
        this.cameraText = '';
        this.armInput = view === 'plate' ? p.arm ?? null : null;
        this.armState = 'off';
        store?.fromLink(dataTokens(pendingQuery));
        this.params = { ...defaults(p), ...this.base(), ...parseShared(p.params, pendingQuery).params };
        this.settleData();
        this.writeHash();
      } catch (err) {
        this.error = String(err instanceof Error ? err.message : err);
        console.error(err);
        return;
      } finally {
        this.loading = false;
      }
    }
    this.$nextTick(() => {
      void this.mount();
      if (changed) window.scrollTo({ top: 0 });
    });
  },

  writeHash() {
    // A late write (the try-it shell's state, a settled knob) rewrites only the page it belongs
    // to: a reader who has already followed a link away is never pulled back to this plate.
    const here = parseRoute(location.hash);
    if (here.view !== this.view || here.id !== this.currentId) return;
    if (this.view === 'figure' && here.key !== this.figureKey) return;
    const query = plateCode
      ? serialise(plateCode.params, this.params, this.seed, this.base(), store?.tokens(this.params) ?? {})
      : `seed=${this.seed}`;
    const path = this.view === 'figure' ? this.figureKey : `${this.view === 'lab' ? 'lab' : 'p'}/${this.currentId}`;
    // the try-it shell's own state (src/ui/shell.ts), kept after the plate's knobs
    const shell = this.view === 'plate' && plateShellState ? `&shell=${encodeURIComponent(plateShellState)}` : '';
    const hash = `#/${path}?${query}${shell}`;
    if (location.hash !== hash) history.replaceState(null, '', hash);
  },

  canReset: false,
  resetView() { stage?.reset(); },

  async mount(attempt = 0) {
    const host = document.getElementById('stage');
    if (!plateCode || !host) return;
    if (!stage) {
      const { Stage } = await stageModule();
      stage ??= new Stage(host, () => { if (this.view !== 'browse') void this.mount(); });
    }
    if (!plateCode) return;
    if (!stage.ready()) {
      if (attempt < 60) requestAnimationFrame(() => void this.mount(attempt + 1));
      return;
    }
    // a plate that asks for a guess mounts paused (a new scenario, a reset, a theme or width
    // change alike) unless Run both asked for this mount, so a run never starts unasked
    const key = scenarioOf(plateCode, this.params, this.seed);
    if (key !== this.scenarioKey) {
      // the first mount keeps a guess made while the stage was still loading
      if (this.scenarioKey) this.guesses = {};
      this.scenarioKey = key;
      this.ranKey = '';
    }
    if (this.playNext) this.ranKey = key;
    if (plateCode.predict?.length) this.paused = !this.playNext;
    this.playNext = false;
    this.outcome = null;
    // another input was picked (by the select, a link, the defaults): the camera has no reader left
    const arm = plateCode.arm;
    if (arm && this.armState === 'on' && this.params[arm.param] !== arm.value) this.stopArm();
    this.runStarted = !this.paused;
    const mountedId = this.currentId;
    const mountedView = this.view;
    stage.mount(plateCode, {
      params: this.params,
      seed: this.seed,
      theme: this.theme,
      paused: this.paused,
      onStats: (rows) => { this.stats = rows; },
      // a sim whose work outlives its unmount (a lab's measurements) never charts onto the next page
      onChart: (c) => { if (this.currentId === mountedId && this.view === mountedView) this.putChart(c); },
      onPanels: (panels) => { if (this.currentId === mountedId && this.view === mountedView) this.keepCharts(panels); },
      onLoopChange: (running) => { this.running = running; },
      onOutcome: (o) => {
        this.outcome = o;
        // the result appears under the map: bring it into view once, as the answer to Run both
        if (o) requestAnimationFrame(() => this.bring('[data-outcome]'));
      },
      data: (id) => store?.table(id) ?? null,
      onOffer: (id, text) => this.offerData(id, text),
      ...(plateCode.arm ? { arm: () => armCamera?.view() ?? ARM_OFF } : {}),
    });
    this.canReset = stage.canReset();
  },

  changed(d: ParamDef) {
    if (store && d.kind === 'select') this.syncData();
    // a chart of the seeded arm says nothing of the reader's own
    if (d.key === this.armInput?.param) this.resetChart();
    if (d.rebuild) void this.mount();
  },

  // ---- a reader's own data (ADR 0010): read here, never sent; the link carries it when small ----
  /**
   * A select left on a declared input with nothing to read goes back to its default, unless a
   * link named data it does not carry: then it stays, so the link keeps the marker the reader
   * can restore by attaching the file. The plate runs its default input meanwhile.
   */
  settleData() {
    if (!store || !plateCode) return;
    for (const s of store.all()) {
      const def = plateCode.params.find((d) => d.key === s.decl.replaces);
      if (!def || this.params[def.key] !== optionValue(s.decl.id)) continue;
      if (!s.table && !s.marker) this.params[def.key] = def.value;
    }
    this.syncData();
  },
  syncData() {
    this.dataSlots = (store?.all() ?? []).map((s) => {
      const d = s.decl;
      const selected = this.params[d.replaces] === optionValue(d.id);
      return {
        id: d.id, title: d.title, note: d.note ?? '', replaces: d.replaces, ignores: d.ignores ?? [],
        columns: d.columns.map((c) => ({ key: c.key, unit: c.unit === '1' ? 'a pure number' : c.unit })),
        rows: `${d.rows.min} to ${d.rows.max} rows`,
        accepts: d.accepts.map((f) => f.toUpperCase()).join(' or '),
        formats: [...d.accepts.flatMap((f) => (f === 'csv' ? ['.csv', '.tsv', '.txt', 'text/csv'] : ['.json', 'application/json']))].join(','),
        selected,
        loaded: s.table ? { rows: s.table.rows, from: s.from === 'file' ? `the file ${s.name}` : s.from === 'paste' ? 'the pasted text' : s.from === 'camera' ? s.name : s.from === 'drawing' ? 'your drawing' : 'the link', digest: s.table.digest.slice(0, 12) } : null,
        travels: !!s.table && selected && store!.carries({ [d.replaces]: optionValue(d.id) }),
        errors: s.errors.map((e) => ({ where: where(e), reason: e.reason })),
        marker: s.marker ? { rows: s.marker.rows, digest: s.marker.digest.slice(0, 12) } : null,
        same: s.same,
      };
    });
    // a plain property, set with the slots it summarises
    this.dataTravels = this.dataSlots.some((s) => s.travels);
  },

  /** Whether a control does nothing right now, because the data it would shape is the reader's. */
  ignoredNow(key: string): boolean {
    return this.dataSlots.some((s) => s.selected && !!s.loaded && s.ignores.includes(key));
  },
  /** Run on a table just accepted: pick it in its select, rewrite the link, remount. */
  useData(id: string) {
    const s = store?.get(id);
    if (!s || !plateCode) return;
    if (s.table) this.params[s.decl.replaces] = optionValue(id);
    this.syncData();
    this.writeHash();
    void this.mount();
  },
  async attachFile(id: string, ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    await this.readInto(id, file);
  },
  async dropFile(id: string, ev: DragEvent) {
    await this.readInto(id, ev.dataTransfer?.files?.[0]);
  },
  async readInto(id: string, file: File | undefined) {
    const s = store?.get(id);
    if (!s || !file) return;
    const r = await readFile(s.decl, file);
    if (store?.get(id) !== s) return; // the plate changed while the file was read
    if (store.set(id, r, 'file', file.name)) this.useData(id);
    else this.syncData();
  },
  usePasted(id: string) {
    const s = store?.get(id);
    if (!s) return;
    if (store!.set(id, parseData(s.decl, this.pasted[id] ?? ''), 'paste')) this.useData(id);
    else this.syncData();
  },
  /**
   * On the reader's click only: ask for the camera, take one frame, let the plate turn it into its
   * table, and run on that table as on a file (#70). The camera is off again before this returns.
   */
  async takeFrame(id: string) {
    const s = store?.get(id);
    const cam = plateCode?.camera;
    if (!s || !cam || cam.data !== id || this.cameraState === 'asking') return;
    const say = (state: Exclude<CameraState, 'idle'>, detail = '') => { this.cameraState = state; this.cameraText = cameraNote(state, detail); };
    say('asking');
    const f = await grabFrame();
    if (store?.get(id) !== s) return; // the plate changed while the camera was asked
    if (!f.ok) { say(f.state, f.reason); return; }
    const t = cam.frame(f.rgba, f.width, f.height);
    if (!t.ok) { say('failed', t.reason); return; }
    say('taken', t.summary);
    // a table the parser refuses (it never should: the plate writes it) shows its errors as a file's would
    if (store.set(id, parseData(s.decl, t.csv, 'csv'), 'camera', t.summary)) this.useData(id); else this.syncData();
  },
  /**
   * On the reader's press only: switch the camera on and let the plate read their arm from it
   * (src/core/pose/session.ts). The plate moves to its camera input once the model reads, and back
   * to its default input when the camera goes off, whoever switched it off.
   */
  startArm() {
    const video = document.querySelector<HTMLVideoElement>('[data-arm-video]');
    if (!this.armInput || !video) return;
    this.armPart = 0;
    armCamera = new ArmCamera({
      video,
      base: new URL(`${BASE}${POSE_DIR}`, location.href.split('#')[0]).href,
      choice: () => this.armChoice,
      onProgress: (part) => { this.armPart = Math.round(100 * part); },
      onState: (state, detail) => {
        const was = this.armState;
        this.armState = state;
        this.armText = armNote(state, detail);
        if (state === 'on' || was === 'on') this.pickArm(state === 'on');
      },
    });
    void armCamera.start();
  },
  /** Put the plate on its camera input, or back on its default one, and start it afresh. */
  pickArm(on: boolean) {
    const arm = plateCode?.arm;
    const def = plateCode?.params.find((d) => d.key === arm?.param);
    if (!arm || !def) return;
    if (on) this.params[arm.param] = arm.value;
    else if (this.params[arm.param] === arm.value) this.params[arm.param] = def.value;
    else return; // the plate is already on another input, and mounted on it
    // a chart of the input that was, and a pause the reader's press overrules
    this.resetChart();
    if (on) { this.paused = false; this.bringPicture(); }
    this.writeHash();
    void this.mount();
  },
  stopArm() { armCamera?.stop(); },
  clearData(id: string) {
    if (this.dropData(id)) void this.mount();
  },
  /** Forget a declared input's table and return its select to the default; false when there is none. */
  dropData(id: string): boolean {
    const s = store?.get(id);
    if (!s || !plateCode) return false;
    store!.clear(id);
    const def = plateCode.params.find((d) => d.key === s.decl.replaces);
    if (def && this.params[def.key] === optionValue(id)) this.params[def.key] = def.value;
    this.syncData();
    this.writeHash();
    return true;
  },
  /**
   * An input the reader made on the canvas (a drawn curve): validated like a pasted one, picked,
   * shown in the data card's text for editing and written into the link. The plate runs it
   * already, so nothing remounts; null withdraws it.
   */
  offerData(id: string, text: string | null) {
    const s = store?.get(id);
    if (!s) return;
    if (text === null) { this.dropData(id); return; }
    if (store!.set(id, parseData(s.decl, text, 'csv'), 'drawing')) {
      this.params[s.decl.replaces] = optionValue(id);
      this.pasted[id] = text;
    }
    this.syncData();
    this.writeHash();
  },
  togglePause() {
    this.paused = !this.paused;
    if (!this.paused) { this.runStarted = true; this.ranKey = this.scenarioKey; }
    stage?.setPaused(this.paused);
  },
  step() {
    this.paused = true;
    this.runStarted = true;
    this.ranKey = this.scenarioKey;
    this.bringPicture();
    stage?.step();
  },
  /** Take a started run to its end at once; its outcome is what the replay would have shown. */
  skip() {
    this.bringPicture();
    stage?.finish();
  },
  /** A plate that asks for a guess carries its own run controls, so the toolbar shows none. */
  guided(): boolean {
    return this.view === 'plate' && this.predictQs.length > 0;
  },
  /** A guess is locked once a run of this scenario has started, until the scenario changes. */
  guessLocked(): boolean {
    return this.runStarted || !!this.outcome || (this.ranKey !== '' && this.ranKey === this.scenarioKey);
  },
  /**
   * Scroll an element into view as little as needed. A plate runs only while its stage is on
   * screen (src/core/stage.ts), so Run both must not start a run the reader cannot see.
   */
  bring(selector: string) {
    document.querySelector(selector)?.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
  },
  /** The picture itself: on a phone its card, with the words under it, is taller than the screen, and the card's end would be shown. */
  bringPicture() { this.bring(document.getElementById('stage')?.offsetHeight ? '#stage' : '#stage-card'); },
  /** Run the scenario: from where it stands, or again from the start once it has finished. */
  runBoth() {
    this.bringPicture();
    // the card shows before the stage has loaded: the mount on its way starts the run
    if (!this.scenarioKey) {
      this.playNext = true;
      return;
    }
    this.ranKey = this.scenarioKey;
    if (this.outcome) {
      this.playNext = true;
      void this.mount();
      return;
    }
    this.paused = false;
    this.runStarted = true;
    stage?.setPaused(false);
  },
  /** The same scenario from its first step, paused: the guess and the map stay. */
  resetRun() {
    this.paused = true;
    void this.mount();
  },
  /** A question's option label for a value; '' for none. */
  optionLabel(q: Question, value: string): string {
    return q.options.find((o) => o.value === value)?.label ?? '';
  },
  /** How the reader's guess compares with what the run measured. */
  verdict(q: Question): { right: boolean | null; text: string } {
    if (!this.outcome) return { right: null, text: '' };
    const measured = this.optionLabel(q, this.outcome.answers[q.id] ?? '');
    const guess = this.guesses[q.id];
    if (!guess) return { right: null, text: `No guess. Measured: ${measured}.` };
    const right = guess === this.outcome.answers[q.id];
    return { right, text: `${right ? 'Right' : 'Not this time'}: you said ${this.optionLabel(q, guess)}; measured: ${measured}.` };
  },
  /** The capability a plate computes with, as the manifest of this build describes it. */
  capabilityOf(e: Entry | undefined): { id: string; contract_version: number } | undefined {
    return e?.capability ? CATALOGUE.capabilities.find((c) => c.id === e.capability) : undefined;
  },
  capabilitiesUrl: `${BASE}capabilities.json`,
  // WebMCP (ADR 0016): the tools are the manifest's capabilities; the count is what registered
  capabilities: CATALOGUE.capabilities,
  webmcp: 'modelContext' in document,
  webmcpTools: 0,
  // the MCP routes the build derives (ADR 0018), linked from the WebMCP section
  mcpRoutes: { card: `${BASE}${CARD_FILE}`, tools: `${BASE}${TOOLS_FILE}` },
  reseed() { this.seed = freshSeed(); this.writeHash(); void this.mount(); },
  resetParams() {
    if (!plateCode) return;
    // Restore default scenario: the first map and a fresh guess, even when the map already is it
    this.guesses = {};
    this.ranKey = '';
    Object.assign(this.params, defaults(plateCode), this.base());
    this.syncData();
    void this.mount();
  },
  save() { stage?.save(`algoglyph-${this.currentId}-${this.seed}`); },
  // the canvas and its charts together, so a full-screen plate still shows what it measures
  fullscreen() { fullScreen(document.getElementById('plate-view')); },
  async copyLink() {
    hashWriter.cancel();
    if (plateCode && this.view !== 'browse') this.writeHash();
    try {
      await navigator.clipboard.writeText(shareHref(location.href, (head, key) => !!(head === 'p' ? entry(key) : head === 'c' ? node(key) : findLab(key))));
      this.copied = true;
      window.setTimeout(() => { this.copied = false; }, 1500);
    } catch {
      this.copied = false;
    }
  },

  toggleTheme() {
    this.theme = this.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', this.theme === 'dark');
    try { localStorage.setItem('color-theme', this.theme); } catch { /* this page only */ }
    document.dispatchEvent(new CustomEvent('dark-mode', { detail: this.theme }));
    if (this.view !== 'browse') void this.mount();
    wall?.restart();
    wingGallery?.restart();
    heroGallery?.restart();
    wingViewer?.restart();
    void this.drawChart();
    this.thumbs = {};
    thumbs?.clear();
    this.$nextTick(() => this.observeThumbs());
  },

  // ---- charts: what a plate publishes, as an ECharts line chart or as a table -----------------
  get layout(): ChartLayout { return chartLayout(this.layoutChoice, this.wide ? WIDE_PX : 0); },
  setLayout(l: ChartLayout) {
    this.layoutChoice = l;
    this.chartsOpen = true;
    try { localStorage.setItem(LAYOUT_KEY, l); } catch { /* this page only */ }
    // the stage remounts itself at its new width; the overlay follows the canvas it covers
    this.$nextTick(() => this.placeCharts());
  },
  /**
   * Over the canvas: the overlay starts at the canvas's top and is never taller than it. Measured
   * from the grid area it shares with the canvas, which moves with the canvas whatever scrolls
   * and whatever padding full screen adds.
   */
  placeCharts() {
    const view = document.getElementById('plate-view');
    const main = document.getElementById('plate-main');
    const host = document.getElementById('stage');
    if (!view || !main || !host) return;
    const top = host.getBoundingClientRect().top - main.getBoundingClientRect().top;
    view.style.setProperty('--stage-top', `${Math.round(top)}px`);
    view.style.setProperty('--stage-h', `${host.clientHeight}px`);
  },
  /** A chart replaces the one in its panel, or opens the next panel. */
  putChart(c: Chart) {
    const { added } = putPanel(this.charts, c);
    // a new panel exists only after Alpine renders it
    if (added) this.$nextTick(() => void this.drawChart(panelOf(c))); else void this.drawChart(panelOf(c));
  },
  /** Only the panels the present run has charts for stay, each where it stands. */
  keepCharts(panels: ReadonlySet<string>) {
    const gone = dropPanels(this.charts, panels).map((name) => document.getElementById(`chart-${name}`));
    if (gone.length) void chartModule().then(({ disposeChart }) => gone.forEach((el) => el && disposeChart(el)));
  },
  panelOf,
  chartView(c: Chart): 'chart' | 'table' { return this.chartViews[panelOf(c)] ?? 'chart'; },
  /** Render one panel's chart, or every panel's when `only` is left out (a theme change). */
  async drawChart(only?: string) {
    const { renderChart } = await chartModule();
    this.charts.forEach((c) => {
      if (only !== undefined && panelOf(c) !== only) return;
      const el = document.getElementById(`chart-${panelOf(c)}`);
      if (!el || this.chartView(c) !== 'chart') return;
      renderChart(el, JSON.parse(JSON.stringify(c)) as Chart, this.theme);
    });
  },
  resetChart() {
    this.charts = [];
    void chartModule().then(({ disposeChart }) => {
      document.querySelectorAll<HTMLElement>('[data-chart]').forEach((el) => disposeChart(el));
    });
  },
  showChart(i: number, view: 'chart' | 'table') {
    const c = this.charts[i];
    if (!c) return;
    this.chartViews[panelOf(c)] = view;
    if (view === 'chart') this.$nextTick(() => void this.drawChart(panelOf(c)));
  },
  /** At most twelve rows per series, evenly spaced, for the table view. */
  chartRows(i: number): { series: string; x: string; y: string }[] {
    const chart = this.charts[i];
    if (!chart) return [];
    const f = (v: number) => (Math.abs(v) >= 1e5 || (Math.abs(v) > 0 && Math.abs(v) < 1e-2) ? v.toExponential(2) : v.toLocaleString('en-US', { maximumFractionDigits: 3 }));
    return chart.series.flatMap((s) => spread(s.points, 12).map(([x, y]) => ({ series: s.name, x: f(x), y: f(y) })));
  },

  // ---- lazy thumbnails: rendered for cards in view, one at a time ---------------------------
  /** The address of the facet's or node's page with its status filter kept, running or as pictures. */
  browseHref(running: boolean): string {
    const q = new URLSearchParams();
    if (this.status) q.set('status', this.status);
    if (running) q.set('view', 'running');
    const s = q.toString();
    return `#/${this.facetId || `c/${this.nodeKey}`}${s ? `?${s}` : ''}`;
  },
  async observeWall() {
    const token = ++wallToken;
    const { Wall } = await wallModule();
    if (token !== wallToken || !this.wallOn || this.view !== 'browse') return;
    wall ??= new Wall({
      load: async (id) => (await loadPlate(id)) ?? null,
      seed: posterSeed,
      theme: () => this.theme,
      paused: reducedMotion,
      onStat: (id, text) => {
        if (text) this.wallStats[id] = text;
        else delete this.wallStats[id];
      },
    });
    // a gallery card's own data-live is its hover state (src/ui/wing-gallery.ts), not a wall slot
    wall.observe([...document.querySelectorAll<HTMLElement>('main [data-live]:not([data-gallery-card])')]);
    (window as unknown as { __wall?: Wall }).__wall = wall;
  },

  observeThumbs() {
    if (!thumbObserver || this.view !== 'browse') return;
    // disconnect delivers no leaving callbacks: cards gone from the page leave the queue here
    thumbObserver.disconnect();
    if (this.wallOn) {
      // the running cards draw themselves: no thumbnail takes their frames
      thumbs?.keep(new Set());
      void this.observeWall();
      return;
    }
    const cards = [...document.querySelectorAll<HTMLElement>('[data-thumb]')];
    thumbs?.keep(new Set(cards.map((el) => el.dataset.thumb ?? '')));
    cards.forEach((el) => thumbObserver?.observe(el));
  },
  queueThumb(id: string) {
    if (this.thumbs[id]) return;
    const cached = cacheGet(`${THUMB_CACHE}:${this.theme}:${id}`);
    if (cached) { this.thumbs[id] = cached; return; }
    thumbs?.add(id);
  },
  async renderThumb(id: string, signal: AbortSignal) {
    const [p] = await Promise.all([loadPlate(id), plateTexts(id)]);
    if (!p || signal.aborted) return;
    const { thumbnail } = await stageModule();
    if (signal.aborted) return;
    const theme = this.theme;
    const url = await thumbnail(p, defaults(p), posterSeed(id), theme, undefined, undefined, signal);
    if (theme !== this.theme) return;
    this.thumbs[id] = url;
    cacheSet(`${THUMB_CACHE}:${theme}:${id}`, url);
  },

  key(e: KeyboardEvent) {
    if (!pageKey(e)) return;
    const k = e.key.toLowerCase();
    if (k === 't') this.toggleTheme();
    else if (k === 'g') this.go('#/collection');
    else if (k === '/') {
      e.preventDefault();
      this.openSearch();
    }
    if (this.view === 'browse' || !plateCode) return;
    if (k === ' ') { e.preventDefault(); this.togglePause(); } else if (k === '.') this.step();
    else if (k === 'r') this.reseed();
    else if (k === 'd') this.resetParams();
    else if (k === 'v') this.resetView();
    else if (k === 's') this.save();
    else if (k === 'f') this.fullscreen();
    else if (k === 'c' && this.charts.length) this.setLayout(nextLayout(this.layout));
    else if (k === 'arrowleft' && this.view === 'plate') this.go(`#/p/${this.neighbour(-1).id}`);
    else if (k === 'arrowright' && this.view === 'plate') this.go(`#/p/${this.neighbour(1).id}`);
  },
}));

declare global {
  interface Window { Alpine: typeof Alpine }
}

// what a plate's toolbar leaves out on a phone
Alpine.data('moreMenu', moreMenu);

// the hero's stage of one card (index.html data-hero-stage), a WingGallery of its own
Alpine.data('heroStage', () => ({
  init(this: { $el: HTMLElement }) {
    heroGallery = new WingGallery(this.$el, {
      load: async (id) => (await loadPlate(id)) ?? null, seed: posterSeed, theme: currentTheme, reducedMotion,
    });
  },
  destroy() {
    heroGallery?.close();
    heroGallery = null;
  },
}));

// the wing gallery (src/ui/wing-gallery.ts, ADR 0029) on the landing and on every browse page:
// each grid's instance lives in its own closure, and `wingGallery` names the one on the page, so
// a page that mounts its grid before the last one is destroyed keeps its own
Alpine.data('wingGallery', () => {
  let own: WingGallery | null = null;
  return {
    init(this: { $el: HTMLElement }) {
      own = new WingGallery(this.$el, {
        load: async (id) => (await loadPlate(id)) ?? null, seed: posterSeed, theme: currentTheme, reducedMotion,
      });
      wingGallery = own;
    },
    destroy() {
      own?.close();
      if (wingGallery === own) wingGallery = null;
      own = null;
    },
  };
});

window.Alpine = Alpine;
if (LANG === 'en') Alpine.start();
else {
  // the first page's words come before the app starts: until then its markup is cloaked
  void import('./core/say-page').then((m) => { m.holdAll(undefined, tellSummaries); loadTexts = m.loadTexts; return wordsOf(routeAreas(parseRoute(location.hash))); })
    .catch(console.warn).then(() => Alpine.start());
}
// the offline service worker (src/sw.ts, docs/ARCHITECTURE.md#offline): production builds only
if (import.meta.env.PROD) void registerOffline(undefined, BASE);
// WebMCP (ADR 0016): where the browser offers document.modelContext, every capability is an
// in-page MCP tool; the module and the lab load only then, so no other visitor pays for them
if ('modelContext' in document) void import('./webmcp').then((m) => m.register());
