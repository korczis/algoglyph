#!/usr/bin/env node
// Browser gate for the built site (rule project.ui-quality-gate): serves dist/, opens it in one
// Chrome launch and checks, in light and dark, at phone and desktop widths:
//   - axe-core finds no WCAG 2.0/2.1/2.2 A or AA violation on the collection, a wing, a planned
//     entry, a plate and a lab
//   - no console error, Flowbite warning or uncaught exception anywhere
//   - no horizontal overflow
//   - every facet (catalogue/facets.yaml) is linked from the sidebar and shown on the landing
//     page, and its page at #/<id> shows exactly its live entries and passes axe; a derived facet
//     (from: served-tools, #/try-mcp) links each member's plate and exactly its MCP tools there and
//     on the landing, and (dark desktop) every member's plate opens, every tool link opens #/mcp
//     and every tool's file is served; a tag facet links no tool, and a tool not served is refused
//   - every live entry's thumbnail renders on its wing page (dark, desktop; one wait per card)
//   - a reader's input made on the canvas (scripts/lib/audit-draw.mjs, #73): fourier-epicycles drawn
//     by mouse, finger and keys (focus ring, 24 px, the page's shortcuts waiting, Delete and Remove
//     your data back to the default, the link restoring it), fft-butterfly hearing a fake device's tone
//   - every live plate and every runnable lab mounts a canvas of non-zero size and publishes a
//     readout
//   - every routed figure page (ADR 0009) mounts its plate with its setup, opens on its canonical
//     link (the seed alone: the setup is the link's base), keeps a seed it is given and shows one
//     card per figure claim, and the figure collection and chapter indexes pass axe
//   - what each plate takes (scripts/lib/audit-inputs.mjs, #69; dark desktop): every plate's page says
//     its record of catalogue/inputs.json; every input a plate takes on its picture or from a device
//     is made and changes the run; per engine, one plate without any: its controls change the run,
//     and a press and a drag change nothing
//   - every documented field an entry declares is on its page (dark desktop pass, every plate):
//     its objectives, prerequisites, paradigm, bounds model and difficulty, and one card per
//     claim (ADR 0007; that a claim's readout exists is test/claims.test.ts's to prove)
//   - every plate that asks for a guess (a predict card) is an experiment the gate walks through,
//     in the dark theme at both widths: reached from its shelf, it opens paused and still, takes a
//     guess, runs both searches to an outcome with a verdict per question, changes one condition
//     (the old outcome and guess cleared), runs again without a guess, resets the run, restores
//     the default scenario, and its shared link, opened again, restores the scenario and the same
//     outcome; axe passes in the guess and the outcome states
//   - a browse page (scripts/lib/audit-browse.mjs): on the derived shelf, the header's stats say the
//     catalogue's counts, one lab spans the row, every card's complexity badges keep its words, a
//     card runs under the pointer and on Run, Run all opens the running view, no sidebar title is
//     cut and the colour scheme follows the theme; axe and overflow on both views
//   - Home and Collection (scripts/lib/audit-home.mjs): Home is the sidebar's first link and current
//     at #/; Collection opens #/collection, every entry without the hero, and is then current
//   - the landing (scripts/lib/audit-landing.mjs): the hero copies the install line, the wing
//     gallery (src/ui/wing-gallery.ts, scripts/lib/audit-wing-gallery.mjs, ADR 0029) shows every
//     wing as the catalogue derives it, moves nothing until the reader acts, runs a card on focus,
//     pointer, Space or Run, moves between cards by arrows, opens a wing's full view whose address
//     survives a reload and which Escape closes, and mounts paused under reduced motion; the
//     demo's answer is the fixture's text, the demo button opens its plate
//   - the landing's journeys (scripts/lib/audit-journeys.mjs): every "Where to start" card, read from
//     the page, leads by keyboard or press to a place with a heading and a next step, and its plain
//     link leads past the landing; planted broken journeys are refused
//   - the workflow screen (scripts/lib/audit-workflow.mjs): landing → #/workflow, both prefilled
//     intents planned, run and exported, every shown node, binding and value equal to the export
//     and the plan identities to the native (MCP) fixtures, a negative weight refused with its row
//     and no request off the page, a stale result cleared, the route opened directly; the request
//     edited as JSON and, in the json section, the #/mcp arguments, each completed and marked by the
//     tool's own input schema (scripts/lib/audit-schema-editor.mjs)
//   - on a phone, every control takes a finger (44 px), a field types at 16 px and no page scrolls
//     sideways, on one page of every kind in both languages with all that opens on it, and on every
//     route in the doctrine section (scripts/lib/audit-targets.mjs, rule project.one-control-one-code-block)
//   - under a thumb (scripts/lib/audit-phone.mjs), on a plate of every wing: a finger on the picture
//     scrolls the page, the controls stand within a screen of it, a note shows no Markdown, full screen
//     enlarges the picture and carries its way out, and the top bar's controls stay clear of one another
//   - every game (a live entry tagged `game`) is played, in the dark theme at both widths: drawn
//     by three.js, started by a key on the desktop and by a press on the canvas on a phone, its keys never taken by
//     the page's shortcuts (R reseeds, D restores the defaults, arrows change the plate), every
//     player's view rendered, a hint counted, a key in a form control left to it, a race won along
//     the way out by keys alone, the next maze opened with Enter, the one- and two-player layouts
//     raced, and full screen giving the canvas more room
//   - no gallery thumbnail starts rendering behind the first plate opened after the wings
//     (src/core/thumbs.ts; counted, not timed)
//   - a reader's arm by the live camera (scripts/lib/audit-arm.mjs, ADR 0037): nothing of the model
//     before the press, only the site's files after it, the angle against a drawn clip's true one,
//     an empty scene without one, every track ended on every way out, and each camera state
//   - every contracted algorithm's IDE panel (scripts/lib/audit-contract.mjs, ADR 0031): edit, run,
//     live, step, the independent oracle, a stale result refused, the draft kept locally
//   - every package with bilingual documents (scripts/lib/audit-i18n.mjs, rule
//     project.bilingual-algorithm-docs): CS and EN rendered, the switch keeping the algorithm, the
//     input, the mode, the step and the result, both languages in the URL and after a reload
//   - every plate's code and docs (scripts/lib/audit-ide.mjs, ADR 0019): every Rhai package's plate
//     and one plate per wing, their code-and-docs bar against the build's record (an MCP link per
//     tool, or "Not callable via MCP yet"), the docs rendered, the IDE's files highlighted with the
//     derived provenance and the repository's bytes, a Rhai package run equal to its tool's fixture
//   - the livebooks (scripts/lib/audit-book.mjs, ADR 0036): a lock of another lab build is said, with
//     both digests, until it is updated; stored results stay within 50 MB and no draft is removed;
//     the document is shown while its lab is held back, and when its lab does not start
//   - the Academy's lessons (scripts/lib/audit-lessons.mjs): one per algorithm contract, a search,
//     exercises whose links open the changed script and are judged, a reader's draft kept
//   - offline (src/sw.ts): the service worker installs on the first visit with every hashed asset
//     of the build in a cache named by its revision; with the context offline and its server
//     stopped, a cold reload renders the landing page, a plate and the livebooks with readouts
//   - update (scripts/lib/audit-update.mjs, issue #108): build A, then build B on the same server;
//     one reload of a reader's tab puts B's worker in control of every tab, its MCP route answering
//     with B's revision and card from B's cache, the tab reloading itself once and tools/list
//     answering 200 (a planted B that ignores the page must stay
//     waiting); a lost lazy chunk reloads a page once and never in a loop
// What exists is read from the catalogue (scripts/lib/catalogue.mjs), the source the site is
// built from, never from a list kept here.
//
//   node scripts/audit-ui.mjs [--dist dist | --url <site>] [--screenshots <dir>] [--previews <dir>]
//                             [--only data,plates,... | --skip doctrine,...] [--shard k/n]
//                             [--ide-sample id,id]
//
// --url judges a deployed site instead of --dist (e.g. --url https://korczis.github.io/algoglyph/
// --only flow after a deploy); the offline section needs --dist, since it stops its own server.
// The ide section reads the repository's bytes at the commit the site's revision.txt names.
// --ide-sample narrows the ide section's derived sample to the plates named (a negative control
// on a planted defect), refusing one that is not in it.
//
// --previews also writes the published preview images in the same browser launch: every
// plate's canvas at desktop width as <id>.jpg (dark) and <id>-light.jpg, the landing page as
// gallery.jpg / gallery-light.jpg, and the 1200x630 social card og.jpg (dark landing page).
//
// One launch per run on purpose: each headless Chrome launch on macOS leaves a large
// code-signing clone behind, so the gate opens many pages in one browser.
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { parse as parseYaml } from 'yaml';
import { auditFlowLink, linkText } from './lib/audit-flowlink.mjs';
import { auditFlowStudio } from './lib/audit-flow-studio.mjs';
import { auditLessons } from './lib/audit-lessons.mjs';
import { loadLessons } from './lib/lessons.mjs';
import { auditCells } from './lib/audit-schema-editor.mjs';
import { auditFlowCells, auditLeave, auditLock, auditProse, auditReach, auditShipped, auditStart, auditStore, shotAt } from './lib/audit-book.mjs';
import { auditBrowse } from './lib/audit-browse.mjs';
import { auditHome } from './lib/audit-home.mjs';
import { auditCharts, rest } from './lib/audit-charts.mjs';
import { auditChartWords } from './lib/audit-chart-words.mjs';
import { enterFull, leaveFull, proveDropOut } from './lib/audit-fullscreen.mjs';
import { auditPlatePage, plateLink } from './lib/audit-plate-page.mjs';
import { auditContract, contractSample } from './lib/audit-contract.mjs';
import { auditI18n } from './lib/audit-i18n.mjs';
import { optedIn } from './lib/i18n.mjs';
import { auditIde, ideSample } from './lib/audit-ide.mjs';
import { auditSources } from './lib/audit-sources.mjs';
import { showAll } from './lib/audit-hands.mjs';
import { auditPhone } from './lib/audit-phone.mjs';
import { auditTargets } from './lib/audit-targets.mjs';
import { auditCapabilityCoverage } from './lib/audit-capability-coverage.mjs';
import { toolName } from './lib/algorithm-tools.mjs';
import { docNames } from './lib/audit-docs.mjs';
import { loadCatalogue } from './lib/catalogue.mjs';
import { labTools } from './lib/lab-tools.mjs';
import { saidInputs } from '../src/core/inputs.ts';
import { auditInstall } from './lib/audit-install.mjs';
import { auditJourneys, journeysControl } from './lib/audit-journeys.mjs';
import { auditDoctrine, derive as deriveRoutes, negativeControl as doctrineControl } from './lib/audit-doctrine.mjs';
import { auditLanding } from './lib/audit-landing.mjs';
import { auditCertified } from './lib/audit-certified.mjs';
import { auditWorkflow } from './lib/audit-workflow.mjs';
import { auditArm } from './lib/audit-arm.mjs';
import { auditCamera } from './lib/audit-camera.mjs';
import { auditJson } from './lib/audit-json.mjs';
import { auditUpdate } from './lib/audit-update.mjs';
import { auditWays } from './lib/audit-ways.mjs';
import { auditInputs } from './lib/audit-inputs.mjs';
import { auditLiveInput } from './lib/audit-live-input.mjs';
import { auditDraw, auditMic } from './lib/audit-draw.mjs';
import { cover } from './lib/v8-coverage.mjs';
import { distFiles } from './lib/vite-offline.mjs';
import { productionFile } from './lib/production-fetch.mjs';
import { precacheList } from '../src/core/offline.ts';
import { deal, placeSolo, unmeasured } from './lib/shard-plan.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const DIST = resolve(opt('--dist', 'dist'));
// --url <site>: judge a deployed site (production) instead of serving --dist here
const URL_ARG = opt('--url', '');
const SHOTS = opt('--screenshots', '');
const PREVIEWS = opt('--previews', '');
// --only collection,browse,wings,planned,plates,data,draw,camera,arm,labs,figures,flow,book,experiments,layout,offline,update,ways,workflow,games,install,landing,journeys,ide,contract,i18n,targets,doctrine,certified,sources,coverage,json,live,inputs: run those
// sections alone (each still in both themes and both widths). The default runs every section; verify
// never passes it. CI's doctrine job passes --only doctrine and its browser job --skip doctrine.
const SECTIONS = ['collection', 'browse', 'facets', 'wings', 'planned', 'plates', 'data', 'draw', 'camera', 'arm', 'labs', 'figures', 'flow', 'book', 'experiments', 'layout', 'offline', 'update', 'ways', 'workflow', 'games', 'install', 'landing', 'journeys', 'ide', 'contract', 'i18n', 'doctrine', 'certified', 'sources', 'coverage', 'json', 'targets', 'phone', 'live', 'inputs'];
const ONLY = opt('--only', '').split(',').filter(Boolean);
// --skip doctrine,...: every section but those. CI judges the doctrine pass in a job of its own, in
// parts of its own, so the browser job skips it; together the two judge what one run judges.
const SKIP = opt('--skip', '').split(',').filter(Boolean);
for (const [flag, list] of [['--only', ONLY], ['--skip', SKIP]]) {
  for (const s of list) {
    if (!SECTIONS.includes(s)) { console.error(`audit-ui: ${flag} ${s}: not one of ${SECTIONS.join(', ')}`); process.exit(2); }
  }
}
if (ONLY.length && SKIP.length) { console.error('audit-ui: --only and --skip together: pass one'); process.exit(2); }
const section = (s) => (ONLY.length === 0 || ONLY.includes(s)) && !SKIP.includes(s);
// --shard k/n: the k-th of n parts, so CI can run the gate as n jobs side by side. Plates, wings,
// data pages, labs, contracts and the doctrine pass's routes are dealt round-robin (each part gets every n-th),
// the wing pages by their cards (the thumbnails each proves), heaviest first to the lightest part.
// Every other section runs once per pass, and each (section, pass) runs in one part: the part with
// the fewest measured seconds placed so far, heaviest first (config/budgets.yaml browser.solo_s).
// The n parts together judge exactly what one run judges, except that each part's first plate and
// lab also get axe. A hosted runner needed over 130 min for the whole gate (run 43674866608, cut
// at its 150 min bound); the self-hosted runner and verify run it whole (1/1).
const SHARD = opt('--shard', '1/1');
const [K, N] = SHARD.split('/').map(Number);
if (!(Number.isInteger(K) && Number.isInteger(N) && K >= 1 && K <= N)) {
  console.error(`audit-ui: --shard ${SHARD}: not k/n with 1 <= k <= n`);
  process.exit(2);
}
const share = (list) => deal(list, K, N);
/** The items of part k when each item weighs `weight`: heaviest first, each to the lightest part. */
const shareBy = (list, weight) => {
  const load = Array(N).fill(0);
  const part = new Map();
  for (const x of [...list].sort((u, v) => weight(v) - weight(u))) {
    const j = load.indexOf(Math.min(...load));
    load[j] += weight(x);
    part.set(x, j);
  }
  return list.filter((x) => part.get(x) === K - 1);
};
const first = K === 1;

/** The #/mcp route of a tool (src/ide/links.ts toolHref). */
const toolRoute = (t) => `#/mcp?tool=${encodeURIComponent(t)}`;

/**
 * The tool links each card shows under `scope`, by member: { id: [href, ...] }. A gallery card's
 * links are its siblings (`own` false), a landing card's its children (`own` true).
 */
const cardTools = (p, scope, member, own) => p.locator(`${scope} [${member}]`).evaluateAll((cards, [m, o]) => Object.fromEntries(cards
  .filter((c) => c.checkVisibility()).map((c) => [c.getAttribute(m), [...(o ? c : c.parentElement).querySelectorAll(':scope > [data-facet-tool]')]
    .map((a) => a.getAttribute('href'))])), [member, own]);

/** Whether the site serves a tool's file (mcp/tools/<name>.json naming it): the routes' own answer. */
async function served(t) {
  // a static host may answer a missing file with the page itself: the tool's own JSON, or nothing
  const r = await fetch(`${base}mcp/tools/${encodeURIComponent(t)}.json`).catch(() => null);
  try { return Boolean(r?.ok) && (await r.json()).name === t; } catch { return false; }
}

/**
 * A derived facet (catalogue/facets.yaml `from: served-tools`, issue #98): on the landing page and
 * at #/<id> every member's card links its plate and exactly its tools at #/mcp?tool=<name>, and a
 * tag facet's cards link none. In the dark desktop pass every member's plate is opened (its bar
 * links the facet's tools), every tool link is followed to the MCP page and every tool's file is
 * served; a negative control proves the served check refuses a tool the registry does not serve.
 */
async function facetTools(p, f, want, where, walk) {
  const expected = Object.fromEntries(want.map((id) => [id, (f.tools?.[id] ?? []).map(toolRoute)]));
  const page = await cardTools(p, 'main', 'data-gallery-card', false);
  if (f.from !== 'served-tools') {
    // negative control: a tag facet, or the facet of what is complete, carries no tools, so its cards, here and on the landing, link none
    const any = Object.entries(page).filter(([, ts]) => ts.length).map(([id]) => id);
    await p.goto(base, { waitUntil: 'load' });
    await p.waitForSelector(`[data-facet-home="${f.id}"]`, { timeout: READOUT_MS }).catch(() => undefined);
    const home = await p.locator(`[data-facet-home="${f.id}"] [data-facet-tool]`).count();
    if (any.length || home) fail(where, `a tag facet's cards link MCP tools: ${any.join(', ')}${home ? ` and ${home} on the landing` : ''}`);
    return;
  }
  for (const id of want) {
    if (JSON.stringify(page[id] ?? []) !== JSON.stringify(expected[id])) {
      fail(where, `the card of ${id} links ${JSON.stringify(page[id] ?? [])}, not its tools ${JSON.stringify(expected[id])}`);
    }
  }
  await p.goto(base, { waitUntil: 'load' });
  await p.waitForSelector(`[data-facet-home="${f.id}"]`, { timeout: READOUT_MS }).catch(() => undefined);
  const home = await cardTools(p, `[data-facet-home="${f.id}"]`, 'data-facet-member', true);
  // a phone's landing shows the first cards alone, each with its tools, and the facet's link leads to
  // the rest; every other width shows them all
  const inOrder = live.map((e) => e.id).filter((id) => want.includes(id)); // the catalogue's order, which the landing keeps
  const few = p.viewportSize().width < 640 ? inOrder.filter((id) => home[id]) : inOrder;
  if (few.length < Math.min(want.length, 4) || JSON.stringify(few) !== JSON.stringify(inOrder.slice(0, few.length))) fail(`${where} landing`, `shows the cards ${few.join(', ')}, not the first of the facet's`);
  const plates = await p.locator(`[data-facet-home="${f.id}"] [data-facet-member] > a[href^="#/p/"]`)
    .evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  for (const id of few) {
    if (JSON.stringify(home[id] ?? []) !== JSON.stringify(expected[id])) {
      fail(`${where} landing`, `the card of ${id} links ${JSON.stringify(home[id] ?? [])}, not its tools ${JSON.stringify(expected[id])}`);
    }
    if (!plates.includes(`#/p/${id}`)) fail(`${where} landing`, `no card links the plate #/p/${id}`);
  }
  if (!walk) return;
  // the first member's tool link, clicked on the landing card as a reader would
  const [id0] = want;
  const t0 = f.tools[id0][0];
  await p.click(`[data-facet-home="${f.id}"] [data-facet-member="${id0}"] [data-facet-tool="${t0}"]`);
  await p.waitForFunction((h) => location.hash === h && document.querySelector('[data-mcp-tool]'), toolRoute(t0), { timeout: READOUT_MS })
    .catch(() => fail(`${where} ${id0}`, `the landing card's tool link did not open ${toolRoute(t0)}`));
  for (const id of want) {
    const at = `${where} ${id}`;
    await p.goto(`${base}#/p/${id}`, { waitUntil: 'load' });
    const bar = await p.waitForFunction((x) => document.querySelector('[data-code-docs] [data-code-docs-link="ide"]')
      ?.getAttribute('href') === `#/ide/${x}`, id, { timeout: READOUT_MS }).then(() => true).catch(() => false);
    if (!bar) { fail(at, 'its plate page did not open'); continue; }
    const links = await p.locator('[data-code-docs] [data-code-docs-link="mcp"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    for (const href of expected[id]) if (!links.includes(href)) fail(at, `its plate's bar does not link ${href} (${links.join(', ') || 'no tool'})`);
    for (const t of f.tools[id]) {
      await p.goto(`${base}${toolRoute(t)}`, { waitUntil: 'load' });
      await p.waitForFunction((h) => location.hash === h && document.querySelector('[data-mcp-tool]'), toolRoute(t), { timeout: READOUT_MS })
        .catch(() => fail(at, `${toolRoute(t)} does not open the MCP page`));
      if (!(await served(t))) fail(at, `the tool ${t} is not served (mcp/tools/${t}.json)`);
    }
  }
  // negative control: the served check refuses a tool the registry does not serve
  if (await served('algoglyph_no-such-tool')) fail(where, 'negative control: a tool the registry does not serve passed the served check');
  log(`${where}: ${want.length} member(s), each plate opened and each tool linked, routed and served; a tool not served refused`);
}
// The data section runs with the page's CPU slowed this many times (Chrome DevTools throttling), so
// a fast machine meets the timing a slow runner has: Lundra's x86 runner failed plates of the
// data loop that every fast machine passed (run 43317023187), and 8× here reproduced it.
const DATA_CPU_THROTTLE = 8;
const JPEG = { type: 'jpeg', quality: 82 };
const AXE = readFileSync(resolve('node_modules/axe-core/axe.min.js'), 'utf8');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.txt': 'text/plain', '.png': 'image/png', '.webp': 'image/webp',
};

if (!URL_ARG && !existsSync(join(DIST, 'index.html'))) {
  console.error(`audit-ui: ${DIST}/index.html missing; run npm run build first`);
  process.exit(2);
}
// the command line the flow checks run (scripts/flow.mjs) computes with the audited site's own lab
// module: this job downloads dist and has no src/wasm
if (!URL_ARG) {
  const found = readdirSync(join(DIST, 'assets')).filter((f) => /^algoglyph_lab-[\w-]+\.wasm$/.test(f));
  if (found.length !== 1) {
    console.error(`audit-ui: ${DIST}/assets holds ${found.length} lab modules, not one`);
    process.exit(2);
  }
  process.env.ALGOGLYPH_LAB = join(DIST, 'assets', found[0]);
}

const serveDist = (req, res) => {
  const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  let file = join(DIST, path);
  // a folder answers with its own page, as GitHub Pages does: p/<id>/ is not the app
  if (path.endsWith('/') && existsSync(join(file, 'index.html'))) file = join(file, 'index.html');
  if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) {
    file = join(DIST, 'index.html');
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
};
/** dist/ on a port of its own; the offline section stops its own server to take the network away. */
async function listen() {
  const srv = createServer(serveDist);
  // The sections fetch from this process too. Work that holds it past Node's idle limit (5 s) lets the
  // server close a kept connection as the next fetch takes it: ECONNRESET, "stopped: fetch failed".
  srv.keepAliveTimeout = 0;
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { srv, url: `http://127.0.0.1:${srv.address().port}/` };
}
const { srv: server, url: base } = URL_ARG
  ? { srv: { close() {} }, url: URL_ARG.endsWith('/') ? URL_ARG : `${URL_ARG}/` }
  : await listen();
// the commit a deployed site was built from: the ide section reads the repository's bytes there
const REV = URL_ARG ? (await productionFile(base)('revision.txt')).trim() : '';

const failures = [];
// said as it is found, too: a browser closed from outside took three parts' findings with it
const fail = (where, what) => { failures.push(`${where}: ${what}`); console.error(`audit-ui: finding: ${where}: ${what}`); };
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
if (PREVIEWS) mkdirSync(PREVIEWS, { recursive: true });

// Playwright's own Chromium (`playwright-core install chromium`) unless AUDIT_CHANNEL names a
// channel; the lundra runner sets AUDIT_CHANNEL=chrome (ADR 0003). Not Google Chrome by default:
// on macOS every headless Google Chrome launch left a ~1.4 GB code_sign_clone in the user temp
// folder, and 25 of them (36 GB) filled the shared disk on 2026-11-12.
const channel = process.env.AUDIT_CHANNEL ?? '';
const browser = await chromium.launch({
  ...(channel ? { channel } : {}),
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

const log = (msg) => console.log(`audit-ui: ${msg}`);

async function page(context, label) {
  const p = await context.newPage();
  // AUDIT_COVERAGE=<dir>: the bytes of the site's scripts this page runs, for scripts/coverage.mjs
  await cover(p);
  p.setDefaultTimeout(90000);
  p.on('console', (m) => {
    if (m.type() === 'error') fail(label, `console error: ${m.text()}`);
    // a Flowbite warning is a component asked for before or without its instance (#61)
    else if (m.type() === 'warning' && m.text().startsWith('Flowbite')) {
      fail(label, `console warning: ${m.text()}`);
    }
  });
  p.on('pageerror', (e) => fail(label, `uncaught: ${e.message}`));
  return p;
}

async function axe(p, label) {
  // once per document: a route change keeps the document, and every injected copy stays in its
  // memory, which ended the tab of a long walk (V8 out of memory)
  if (!(await p.evaluate(() => typeof window.axe?.run === 'function'))) await p.addScriptTag({ content: AXE });
  const result = await p.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const r = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    });
    return r.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0]?.target.join(' ')}`);
  });
  for (const v of result) fail(label, `axe ${v}`);
}

async function overflow(p, label) {
  const over = await answered(p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth));
  if (over === HUNG) fail(label, `the page did not answer within ${ANSWER_MS} ms (issue #112)`);
  else if (over > 1) fail(label, `horizontal overflow of ${over}px`);
}

const { errors, model } = loadCatalogue(process.cwd());
if (errors.length) {
  console.error(`audit-ui: the catalogue has ${errors.length} error(s); run npm run catalogue`);
  process.exit(2);
}
const live = model.entries.filter((e) => e.status === 'live');
// the ide section's plates: every Rhai package's plate and one per wing (scripts/lib/audit-ide.mjs)
const CAPABILITIES = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities;
const IDE_DERIVED = ideSample(live, CAPABILITIES);
// the MCP tool of each comparison lab one runs (ADR 0038), which the lab's page links
const labToolOf = new Map([...labTools(model.labs, CAPABILITIES).tools].flatMap(([lab, ids]) => ids.map((id) => [lab, toolName(id)])));
const IDE_ONLY = opt('--ide-sample', '').split(',').filter(Boolean);
for (const id of IDE_ONLY) {
  if (!IDE_DERIVED.includes(id)) { console.error(`audit-ui: --ide-sample ${id}: not in the derived sample ${IDE_DERIVED.join(',')}`); process.exit(2); }
}
const IDE_SAMPLE = IDE_ONLY.length ? IDE_ONLY : IDE_DERIVED;
// the experiments: live plates that ask for a guess first, which their entry tags `experiment`;
// a capability alone does not make one (one-euro-filter computes with one and asks nothing)
const experiments = live.filter((e) => e.tags.includes('experiment'));
// the games: live plates their entry tags `game`, played with real keys and taps
const games = live.filter((e) => e.tags.includes('game'));
// the live inputs: live plates their entry tags `live-input`, driven by a real pointer and keys
const liveInputs = live.filter((e) => e.tags.includes('live-input'));
if (section('live') && !liveInputs.length) fail('live', 'no live entry is tagged live-input: the section would judge nothing');
const planned = model.entries.filter((e) => e.status === 'planned');
const labs = model.labs.filter((l) => l.entries.filter((id) => live.some((e) => e.id === id)).length >= 2);
// figure pages exist only once their chapter is reviewed and their plate is live and tested
const figures = (model.chapters ?? []).flatMap((c) => c.figures.filter((f) => f.routed));
const indexes = [...new Set(figures.map((f) => f.route.split('/').slice(0, 2).join('/')))]
  .flatMap((c) => [c, ...new Set(figures.filter((f) => f.route.startsWith(`${c}/`))
    .map((f) => f.route.split('/').slice(0, 4).join('/')))]);
// Waits are data (config/budgets.yaml, `browser`): they bound how long a page may take to show
// its first picture and readout on the machine running the gate, a shared CI runner included.
// A lab that took 45 s to show its first readout on the x86 runner, against about 2 s for its
// neighbours (Pages run 43133085956), was a slow page, not a short wait: the readout wait stays a
// gate, and a page that misses it is fixed.
const BROWSER = parseYaml(readFileSync('config/budgets.yaml', 'utf8')).browser;
const THUMB_MS = BROWSER.thumb_ms;
const READOUT_MS = BROWSER.readout_ms;

// The passes, in the order the loop below runs them: each is a theme at a width, in a browser
// context of its own.
const PASSES = [['dark', 390, 844], ['dark', 1440, 900], ['light', 390, 844], ['light', 1440, 900]];
const passLabel = (theme, w) => `${theme} ${w}px`;
// The sections that run once per pass, not over a list dealt to the parts. Each (section, pass) is
// placed in the part with the fewest seconds so far, heaviest first, by its measured seconds
// (config/budgets.yaml browser.solo_s), so no part carries them all.
const SOLO = ['collection', 'facets', 'planned', 'draw', 'figures', 'book', 'flow', 'layout', 'offline', 'camera', 'arm', 'workflow', 'install', 'landing', 'certified', 'ide', 'sources', 'coverage', 'json', 'targets', 'phone'];
const SOLO_S = BROWSER.solo_s ?? {};
const PASS_LABELS = PASSES.map(([theme, w]) => passLabel(theme, w));
const missing = unmeasured({ passes: PASS_LABELS, sections: SOLO, seconds: SOLO_S });
if (missing.length) {
  console.error(`audit-ui: config/budgets.yaml browser.solo_s: ${missing.join(', ')}: not ${PASSES.length} measured seconds, one per pass`);
  process.exit(2);
}
const { part: placed, load: soloLoad } = placeSolo({ passes: PASS_LABELS, sections: SOLO.filter(section), seconds: SOLO_S, n: N });
if (N > 1) console.log(`audit-ui: shard ${SHARD}: ${Math.round(soloLoad[K - 1])} s of the once-per-pass sections (parts: ${soloLoad.map((x) => Math.round(x)).join(', ')} s)`);
/** Whether this part runs section `s`, which runs once per pass, in the pass `label`. A section
 *  not in SOLO would run in no part at all, so it is refused rather than skipped. */
const alone = (s, label) => {
  if (!section(s)) return false;
  if (!placed.has(`${label}|${s}`)) throw new Error(`audit-ui: ${s} in ${label} is placed in no part: add it to SOLO and browser.solo_s`);
  return placed.get(`${label}|${s}`) === K - 1;
};
/** A section that throws fails by name and the part goes on: an uncaught wait in the workflow
 *  section ended a whole part with no verdict for the sections after it (run 49760828709). */
async function guarded(where, run) {
  try {
    await run();
  } catch (e) {
    fail(where, `stopped: ${String(e?.message ?? e).split('\n')[0]}`);
  }
}
// Each section's wall time in each pass is logged ("took"), so the placement above and the part
// count are re-measured from any run's log rather than guessed.
const clock = { label: '', name: '', t: 0 };
const lap = (label, name) => {
  const now = Date.now();
  if (clock.name && clock.label === label && now - clock.t >= 1000) log(`${label} took ${clock.name} ${((now - clock.t) / 1000).toFixed(0)} s`);
  Object.assign(clock, { label, name, t: now });
};

// the running wall's cap, read from its source so the gate and the page cannot disagree
const MAX_RUNNING = Number(/export const MAX_RUNNING = (\d+);/.exec(readFileSync('src/core/wall.ts', 'utf8'))?.[1]);
if (!MAX_RUNNING) throw new Error('audit-ui: MAX_RUNNING not found in src/core/wall.ts');

// A page whose main thread never yields leaves page.evaluate waiting forever: Browser gate shards
// went silent after a lab page until the job's 90-minute limit (issue #112). The checks below
// wait for an answer at most ANSWER_MS, then report the page by name instead.
const ANSWER_MS = 2 * READOUT_MS;
const HUNG = Symbol('hung');
const answered = (promise) => {
  let timer;
  const late = new Promise((res) => { timer = setTimeout(() => res(HUNG), ANSWER_MS); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
};

const RETRIES = BROWSER.readout_retries;
const MAX_RETRIES = BROWSER.max_retries;
const retried = [];

/** The canvas and the readouts of the page now open, once they appear or the wait runs out. */
async function mounted(p) {
  // plates load on demand: wait for the condition, not for a fixed time
  await p.waitForFunction(() => {
    const c = document.querySelector('#stage canvas');
    return c && c.clientWidth > 0 && document.querySelectorAll('#main dl dd.font-mono').length > 0;
  }, null, { timeout: READOUT_MS, polling: 200 }).catch(() => {});
  const state = await answered(p.evaluate(() => {
    const c = document.querySelector('#stage canvas');
    return {
      canvas: c ? [c.clientWidth, c.clientHeight] : null,
      readouts: document.querySelectorAll('#main dl dd.font-mono').length,
    };
  }));
  // a page that does not answer reads as one that never mounted, so readout() opens it again
  // and names it; Playwright gives page.evaluate no timeout of its own (issue #112)
  return state === HUNG ? { canvas: null, readouts: 0 } : state;
}

// A page that misses its wait is opened again (browser.readout_retries): a page that never
// publishes misses every time, while a stall of the machine running the gate passes the second
// visit. Each retry is logged by name, and more than browser.max_retries in a run fails it.
/** The documented fields `e` declares, against what its page renders (data-doc hooks in index.html). */
async function documented(p, where, e) {
  const seen = await p.evaluate(() => {
    const all = (sel) => [...document.querySelectorAll(sel)];
    return {
      objectives: all('[data-doc="objective"]').length,
      prerequisites: all('[data-doc="prerequisite"]').map((a) => a.getAttribute('href')),
      paradigm: document.querySelector('[data-doc="paradigm"]')?.textContent?.trim() ?? '',
      model: document.querySelector('[data-doc="bounds-model"]')?.textContent?.trim() ?? '',
      difficulty: document.querySelector('[data-doc="difficulty"]')?.textContent?.trim() ?? '',
      claims: all('[data-doc="claim"]').length,
      inputs: all('[data-inputs] [data-input]').map((d) => `${d.querySelector('dt')?.textContent}: ${d.querySelector('dd')?.textContent}`),
      interaction: document.querySelector('[data-interaction]')?.textContent ?? '',
    };
  });
  const want = (n, what) => fail(where, `the entry declares ${what}, the page shows ${n}`);
  const objectives = e.pedagogy?.objectives?.length ?? 0;
  if (seen.objectives !== objectives) want(seen.objectives, `${objectives} objective(s)`);
  for (const id of e.pedagogy?.prerequisites ?? []) {
    if (!seen.prerequisites.includes(`#/p/${id}`)) fail(where, `prerequisite ${id} is declared but not linked on the page`);
  }
  if (e.pedagogy?.difficulty && seen.difficulty !== e.pedagogy.difficulty) want(`"${seen.difficulty}"`, `difficulty ${e.pedagogy.difficulty}`);
  if (e.algorithm?.paradigm && seen.paradigm !== e.algorithm.paradigm) want(`"${seen.paradigm}"`, `paradigm ${e.algorithm.paradigm}`);
  if (e.bounds?.model && !seen.model.includes(e.bounds.model)) want(`"${seen.model}"`, `bounds counting ${e.bounds.model}`);
  const takes = saidInputs(e.inputs, e.data.map((d) => d.title)).map((s) => `${s.label}: ${s.text}`);
  if (seen.inputs.join('|') !== takes.join('|')) want(`"${seen.inputs.join('; ')}"`, `"${takes.join('; ')}"`);
  if (seen.interaction !== e.interaction) want(`"${seen.interaction}"`, `the interaction "${e.interaction}"`);
  if (seen.claims !== e.claims.length) want(seen.claims, `${e.claims.length} claim(s)`);
  // that each claim's readout exists is test/claims.test.ts's to prove: it runs the plate until its
  // readouts settle, where this page is read at its first readout, before a run's later phases
}

async function readout(p, where, url) {
  const ok = (st) => st.canvas && st.canvas[0] && st.canvas[1] && st.readouts;
  let state = await mounted(p);
  for (let r = 0; r < RETRIES && !ok(state); r++) {
    retried.push(where);
    console.log(`audit-ui: retry ${where}: no ${state.readouts ? 'canvas' : 'readout'} in ${READOUT_MS} ms; opening it again`);
    await p.goto('about:blank');
    await p.goto(url, { waitUntil: 'load' });
    state = await mounted(p);
  }
  if (!state.canvas || !state.canvas[0] || !state.canvas[1]) fail(where, 'no canvas');
  if (!state.readouts) fail(where, 'no readout published');
}

let doctrineRoutes;
/** The routes the site's own links reach, derived once a run (the doctrine and targets sections). */
async function routesOnce(context, label) {
  if (!doctrineRoutes) {
    const d = await page(context, `${label} derive`);
    doctrineRoutes = await deriveRoutes(d, base, model);
    // left open, it sat on the last route it read for the rest of the run
    await d.close();
  }
  return doctrineRoutes;
}
try {
  for (const theme of ['dark', 'light']) {
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      const label = passLabel(theme, w);
      const desktop = w >= 1024;
      // the service worker is blocked here: a page it controls is served from its cache, past
      // page.route, so the held-back module checks would test nothing. The offline section below
      // runs the worker in its own context.
      const context = await browser.newContext({
        viewport: { width: w, height: h },
        colorScheme: theme,
        reducedMotion: 'no-preference',
        serviceWorkers: 'block',
      });
      await context.addInitScript((t) => { if (location.protocol !== 'about:') localStorage.setItem('color-theme', t); }, theme);
      // every off-screen thumbnail render appends one host to <body> (src/core/stage.ts thumbnail)
      await context.addInitScript(() => {
        window.__thumbStarts = 0;
        new MutationObserver((records) => {
          for (const r of records) {
            for (const n of r.addedNodes) {
              if (n instanceof HTMLElement && n.parentElement === document.body
                && n.style.left === '-10000px') window.__thumbStarts++;
            }
          }
        }).observe(document, { childList: true, subtree: true });
      });
      const p = await page(context, `${label} collection`);
      await p.goto(base, { waitUntil: 'load' });
      lap(label, 'collection');
      if (alone('collection', label)) {
      if (PREVIEWS && desktop) {
        // only the visible pictures count
        await p.waitForFunction(() => [...document.querySelectorAll('main [data-thumb]')]
          .filter((t) => t.checkVisibility()).map((t) => t.querySelector('img'))
          .every((i) => i?.getAttribute('src')?.startsWith('data:image')), null, { timeout: 300000, polling: 500 })
          .catch(() => log(`${label}: the mosaic did not finish before the preview`));
      }
      await overflow(p, `${label} collection`);
      await axe(p, `${label} collection`);
      log(`${label}: collection audited`);
      if (SHOTS) await p.screenshot({ path: join(SHOTS, `collection-${theme}-${w}.png`), fullPage: false });
      await auditHome({ context, base, label, page, fail, axe, overflow, log, shots: SHOTS, theme, width: w, total: model.entries.length, liveCount: live.length });
      if (PREVIEWS && desktop) {
        const suffix = theme === 'dark' ? '' : '-light';
        await p.screenshot({ ...JPEG, path: join(PREVIEWS, `gallery${suffix}.jpg`) });
        if (theme === 'dark') {
          await p.setViewportSize({ width: 1200, height: 630 });
          await p.waitForTimeout(400);
          await p.screenshot({ ...JPEG, path: join(PREVIEWS, 'og.jpg') });
          await p.setViewportSize({ width: w, height: h });
        }
      }
      }

      lap(label, 'facets');
      // a node's page as a reader meets it: header stats, lab, cards running on hover and on Run,
      // the running view, the sidebar's titles and colour scheme (scripts/lib/audit-browse.mjs)
      if (section('browse') && first) {
        await auditBrowse({ page, context, base, label, fail, axe, overflow, log, shots: SHOTS, theme, width: w, model });
      }

      // the facets (catalogue/facets.yaml): each linked from the sidebar and shown on the landing
      // page, and its page at #/<id> shows exactly its live entries, audited for overflow and axe
      for (const f of (alone('facets', label) ? model.facets : [])) {
        const where = `${label} facet ${f.id}`;
        await p.goto(base, { waitUntil: 'load' });
        await p.waitForSelector(`[data-facet-home="${f.id}"]`, { timeout: READOUT_MS })
          .catch(() => fail(where, 'not shown on the landing page'));
        if (!(await p.locator(`[data-facet-link="${f.id}"]`).count())) fail(where, 'no sidebar link');
        await p.goto(`${base}#/${f.id}`, { waitUntil: 'load' });
        await p.waitForFunction((t) => [...document.querySelectorAll('#browse-title')]
          .some((el) => el.checkVisibility() && el.textContent === t), f.title, { timeout: READOUT_MS })
          .catch(() => fail(where, `the page is not titled ${f.title}`));
        const want = f.entries.filter((id) => live.some((e) => e.id === id)).sort();
        await showAll(p);
        const shown = (await p.locator('main [data-thumb]').evaluateAll((els) => els
          .filter((el) => el.checkVisibility()).map((el) => el.getAttribute('data-thumb')))).sort();
        if (JSON.stringify(shown) !== JSON.stringify(want)) {
          fail(where, `shows ${shown.join(', ')}; its live entries are ${want.join(', ')}`);
        }
        await overflow(p, where);
        await axe(p, where);
        log(`${where}: ${shown.length} plate(s) shown`);
        await facetTools(p, f, want, where, desktop && theme === 'dark');
        // back on the facet's page (the check above leaves it) for its running wall
        await p.goto(`${base}#/${f.id}`, { waitUntil: 'load' });
        await p.waitForFunction((t) => [...document.querySelectorAll('#browse-title')]
          .some((el) => el.checkVisibility() && el.textContent === t), f.title, { timeout: READOUT_MS })
          .catch(() => fail(where, `the page is not titled ${f.title} on return`));

        // the running wall (src/core/wall.ts): reached from the page's own toggle, every live
        // card runs its plate on a canvas of its own, never more than MAX_RUNNING at once, the
        // readouts move, and leaving the page frees every stage
        const run = `${where} running`;
        await p.click('[data-wall-toggle="running"]');
        await p.waitForFunction((x) => location.hash === `#/${x}?view=running`, f.id, { timeout: READOUT_MS })
          .catch(() => fail(run, 'the toggle does not open the running view'));
        await showAll(p);
        // every change of a card's readout from one value to another, counted in the page for the
        // whole walk: a ray tracer converges on a small card within seconds and a game waits for
        // its players, so the cards left in view at the end may all have stopped, which is a
        // correct wall (Browser gate 1/4 on #21 and #22 read only those)
        await p.evaluate(() => {
          const seen = new Map();
          window.__wallMoves = 0;
          const read = () => {
            for (const el of document.querySelectorAll('main [data-wall-stat]')) {
              const key = el.getAttribute('data-wall-stat') ?? '';
              const text = el.textContent ?? '';
              const was = seen.get(key);
              if (was && text && was !== text) window.__wallMoves++;
              if (text) seen.set(key, text);
            }
          };
          new MutationObserver(read).observe(document.querySelector('main'), { subtree: true, childList: true, characterData: true });
        });
        let most = 0;
        for (const id of want) {
          await p.locator(`main [data-thumb="${id}"]`).scrollIntoViewIfNeeded();
          await p.waitForFunction((x) => document.querySelector(`main [data-live="${x}"] canvas`)?.clientWidth > 0,
            id, { timeout: READOUT_MS, polling: 200 }).catch(() => fail(run, `${id} runs no canvas`));
          most = Math.max(most, await p.evaluate(() => window.__wall?.running.length ?? 0));
        }
        if (most > MAX_RUNNING) fail(run, `${most} cards ran at once, past ${MAX_RUNNING}`);
        await p.waitForFunction(() => window.__wallMoves > 0, null, { timeout: READOUT_MS, polling: 200 })
          .catch(() => fail(run, 'no running card moved its readout'));
        // a theme change remounts the cards on the other ground; the last card is in view
        const last = want[want.length - 1];
        const ground = () => p.evaluate((x) => {
          const c = document.querySelector(`main [data-live="${x}"] canvas`);
          return c ? c.dataset.ground ?? (c.dataset.ground = String(Math.random())) : '';
        }, last);
        const mark = await ground();
        for (const _ of [0, 1]) {
          await p.keyboard.press('t');
          await p.waitForFunction(([x, m]) => {
            const c = document.querySelector(`main [data-live="${x}"] canvas`);
            return c && c.clientWidth > 0 && c.dataset.ground !== m;
          }, [last, mark], { timeout: READOUT_MS, polling: 200 }).catch(() => fail(run, `${last} did not remount on a theme change`));
        }
        await overflow(p, run);
        await axe(p, run);
        await p.goto(base, { waitUntil: 'load' });
        const left = await p.evaluate(() => (window.__wall?.running.length ?? 0) + document.querySelectorAll('[data-live] canvas').length);
        if (left) fail(run, `${left} stage(s) still running after leaving the page`);
        log(`${run}: ${want.length} plate(s) ran, at most ${most} at once`);
      }

      lap(label, 'wings');
      // the wings: each page audited for overflow; axe on the first; thumbnails proven card by
      // card in the dark desktop pass, so the wait is bounded per card and not per collection
      const proveThumbs = theme === 'dark' && desktop;
      for (const [i, wing] of (section('wings') ? shareBy(model.roots, (r) => live.filter((e) => e.path[0] === r).length) : []).entries()) {
        const where = `${label} wing ${wing}`;
        await p.goto(`${base}#/c/${wing}`, { waitUntil: 'load' });
        await p.waitForSelector('#browse-title');
        await overflow(p, where);
        if (i === 0) await axe(p, where);
        if (!proveThumbs) continue;
        const ids = live.filter((e) => e.path[0] === wing).map((e) => e.id);
        // a long wing lists its first cards and a button for the rest: every one of them is judged
        for (const until = Date.now() + 30000; Date.now() < until && await p.locator('main [data-thumb]').count() < ids.length;) { await showAll(p); await p.waitForTimeout(200); }
        // thumbnails render one after another in a queue, so a card waits for every card ahead
        // of it: the budget is derived from the cards on the page, then each card is judged
        // (run 43108000193: a 3D card behind other 3D cards outran a fixed per-card budget)
        const budget = THUMB_MS * Math.max(1, ids.length);
        const started = Date.now();
        for (const id of ids) {
          const card = p.locator(`main [data-thumb="${id}"]`);
          if (!(await card.count())) { fail(where, `no card for ${id}`); continue; }
          // the card only has to be seen by the page's IntersectionObserver: a plain scroll, not
          // Playwright's, which waits for the element to hold still and threw out of the whole
          // gate at load 56 while the cards above it were still rendering (ce6628c, numerics)
          await card.evaluate((el) => el.scrollIntoView({ block: 'center' }));
          const left = Math.max(1000, budget - (Date.now() - started));
          await p.waitForFunction((x) => document.querySelector(`main [data-thumb="${x}"] img`)
            ?.getAttribute('src')?.startsWith('data:image'), id, { timeout: left, polling: 250 })
            .catch(() => fail(where, `thumbnail ${id} did not render within the wing's budget of ${budget / 1000} s`));
        }
        log(`${where}: ${ids.length} thumbnail(s) proven`);
      }

      lap(label, 'planned');
      // a planned entry: its page states what it will be
      if (alone('planned', label) && planned.length) {
        const where = `${label} planned ${planned[0].id}`;
        await p.goto(`${base}#/p/${planned[0].id}`, { waitUntil: 'load' });
        await p.waitForSelector('#plate-title');
        await overflow(p, where);
        if (theme === 'dark') await axe(p, where);
      }

      lap(label, 'plates');
      // the plates: each mounts, draws and reports; axe on the first one
      const only = desktop ? share(live) : share(live).slice(0, 2);
      for (const [i, e] of (section('plates') ? only : []).entries()) {
        const where = `${label} plate ${e.id}`;
        log(where);
        const url = `${base}#/p/${e.id}?seed=4242`;
        await p.goto(url, { waitUntil: 'load' });
        await readout(p, where, url);
        if (theme === 'dark' && desktop) await documented(p, where, e);
        if (i === 0) {
          // the wings queued their cards; none of them may start once a plate owns the page. The
          // count is taken once the plate has mounted: a render that began in the moment before
          // the navigation is the gallery's, and counting from before the navigation failed a
          // gate on exactly that (quick-find, light 1440 px, on bbe3cbb)
          const mounted = await p.evaluate(() => window.__thumbStarts);
          await p.waitForTimeout(1500);
          const behind = (await p.evaluate(() => window.__thumbStarts)) - mounted;
          if (behind > 0) fail(where, `${behind} gallery thumbnail render(s) started behind the plate`);
        }
        // previews let a plate develop for longer before its picture is taken
        await p.waitForTimeout(PREVIEWS && desktop ? 6000 : 600);
        await overflow(p, where);
        if (i === 0) await axe(p, where);
        if (await p.locator('[data-predict]').isVisible() && !experiments.some((x) => x.id === e.id)) {
          fail(where, 'asks for a guess, but its entry is not tagged experiment, so the experiment walkthrough skips it');
        }
        if (SHOTS && desktop) await p.screenshot({ path: join(SHOTS, `plate-${theme}-${e.id}.png`), fullPage: false });
        if (PREVIEWS && desktop) {
          const canvas = p.locator('#stage canvas');
          if (await canvas.count()) {
            const suffix = theme === 'dark' ? '' : '-light';
            await canvas.first().screenshot({ ...JPEG, path: join(PREVIEWS, `${e.id}${suffix}.jpg`) });
          }
        }
      }

      lap(label, 'experiments');
      // the experiments: predict, run both, compare, change a condition, run again, share
      for (const e of (section('experiments') && theme === 'dark' ? share(experiments) : [])) {
        const where = `${label} experiment ${e.id}`;
        log(where);
        const readouts = () => p.evaluate(() => [...document.querySelectorAll('#main dl [data-readout]')]
          .map((d) => `${d.dataset.readout}=${d.querySelector('dd')?.textContent}`).join('|'));
        // a run is judged by its progress, not by a clock: the wait for its outcome goes on while
        // the readouts keep changing and fails once they stand still for readout_ms (a run that
        // never ends) or after 15 min in all. A frame rate sampled once misjudged a loaded machine,
        // where one run went from 2 frames a second to under one (load 140, swiftshader)
        const outcomeShown = async () => {
          const started = Date.now();
          let last = await readouts();
          let moved = Date.now();
          while (Date.now() - started < 900000) {
            if (await p.locator('[data-outcome]').isVisible()) return true;
            await p.waitForTimeout(1000);
            const now = await readouts();
            if (now !== last) { last = now; moved = Date.now(); } else if (Date.now() - moved > READOUT_MS) return false;
          }
          return false;
        };
        const outcomeLines = () => p.evaluate(() => [...document.querySelectorAll('[data-outcome] li')].map((l) => l.textContent).join('\n'));
        // reached the way a reader reaches it: from its shelf
        await p.goto(`${base}#/c/${e.taxonomy}`, { waitUntil: 'load' });
        await p.click(`main a[href="#/p/${e.id}"]`);
        await p.waitForFunction((id) => location.hash.startsWith(`#/p/${id}`), e.id);
        await readout(p, where, `${base}#/p/${e.id}`);
        if (!await p.waitForSelector('[data-predict]', { state: 'visible', timeout: READOUT_MS }).then(() => true, () => false)) {
          fail(where, 'no predict card'); continue;
        }
        // a fast pace for the gate (the pace is not part of the scenario, so the guess stage stays)
        await p.evaluate(() => { location.hash = `${location.hash}&pace=256`; });
        await p.waitForFunction(() => location.hash.includes('pace=256'));
        await p.waitForTimeout(400);
        const still = await readouts();
        await p.waitForTimeout(1200);
        if (await readouts() !== still) fail(where, 'the run advanced before the reader pressed Run both');
        if (await p.locator('[data-outcome]').isVisible()) fail(where, 'an outcome is shown before the run');
        await axe(p, `${where} guess`);
        // the map is what the guess is about: on a desktop at least half of it shows beside the
        // questions, and the card's run controls are the only ones
        if (desktop) {
          await p.evaluate(() => scrollTo(0, 0));
          const shown = await p.evaluate(() => {
            const r = document.querySelector('#stage').getBoundingClientRect();
            return Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top)) / r.height;
          });
          if (shown < 0.5) fail(where, `only ${Math.round(shown * 100)} % of the map shows while the reader guesses`);
        }
        if (await p.locator('#main').getByRole('button', { name: /^(Play|Pause|Step|Reseed|Defaults)$/ }).filter({ visible: true }).count()) {
          fail(where, 'the toolbar repeats the run controls of the predict card');
        }
        // a guess: the first option of every question
        const questions = await p.locator('[data-predict] fieldset').count();
        for (let q = 0; q < questions; q++) await p.locator('[data-predict] fieldset').nth(q).locator('input[type=radio]').first().check();
        const radio = p.locator('[data-predict] fieldset input[type=radio]').first();
        const stands = async (what) => {
          const at = await readouts();
          await p.waitForTimeout(1200);
          if (await readouts() !== at) fail(where, `${what}: the run moved on its own`);
        };
        // one Step moves the run and leaves it paused (that it moves each search by exactly one
        // cell is algorithms/pathfinding-compare/tests/pathfinding-compare.test.ts's); a step starts the run, so the guess locks
        const unstepped = await readouts();
        await p.click('button[data-step]');
        await p.waitForFunction((b) => [...document.querySelectorAll('#main dl [data-readout]')]
          .map((d) => `${d.dataset.readout}=${d.querySelector('dd')?.textContent}`).join('|') !== b, unstepped, { timeout: READOUT_MS })
          .catch(() => fail(where, 'Step once did not move the run'));
        await stands('after Step once');
        if (!await radio.isDisabled()) fail(where, 'the guess can still change after a step');
        await p.click('[data-run-both]');
        if (!await radio.isDisabled()) fail(where, 'the guess can still change during the run');
        if (!await outcomeShown()) { fail(where, 'the run reached no outcome'); continue; }
        const verdicts = (await p.locator('[data-verdict]').allTextContents()).map((v) => v.replace(/\s+/g, ' ').trim());
        if (verdicts.length !== questions || verdicts.some((v) => !/you said .*measured/.test(v))) fail(where, `verdicts: ${verdicts.join(' / ')}`);
        const first = await outcomeLines();
        if (!/finished/.test(await p.locator('#stage-card').innerText())) fail(where, 'a finished run is not shown as finished');
        await axe(p, `${where} outcome`);
        await overflow(p, `${where} outcome`);
        const link = await p.evaluate(() => location.href);
        // a remount of the same scenario (a width change; a theme change is the same path) never
        // starts the run by itself and never reopens the guess the outcome judged
        await p.setViewportSize({ width: w + 120, height: h });
        await p.waitForTimeout(1500);
        await stands('after a width change');
        if (!await radio.isDisabled() || await p.locator('[data-predict] input[type=radio]:checked').count() !== questions) {
          fail(where, 'a width change reopened or dropped the guess');
        }
        await p.setViewportSize({ width: w, height: h });
        await p.waitForTimeout(1500);
        // the remount replays from the start on request; the locked guess is judged again
        await p.click('[data-run-both]');
        if (!await outcomeShown()) { fail(where, 'after a width change the run reached no outcome'); continue; }
        if (await outcomeLines() !== first) fail(where, 'after a width change the same scenario gave another outcome');
        // change one condition: the outcome and the guess are cleared, the link moves
        const change = p.locator('[data-change]').first();
        if (!await change.isVisible()) { fail(where, 'no condition to change beside the outcome'); continue; }
        await change.click();
        await p.waitForFunction((l) => location.href !== l, link);
        if (await p.locator('[data-outcome]').isVisible()) fail(where, 'the old outcome survived a change of the map');
        if (await p.locator('[data-predict] input[type=radio]:checked').count()) fail(where, 'the old guess survived a change of the map');
        await p.click('[data-run-both]');
        if (!await outcomeShown()) fail(where, 'the changed scenario reached no outcome');
        const unguessed = (await p.locator('[data-verdict]').allTextContents()).map((v) => v.replace(/\s+/g, ' ').trim());
        if (unguessed.some((v) => !v.startsWith('No guess'))) fail(where, `without a guess the verdicts read: ${unguessed.join(' / ')}`);
        // Reset run: the same scenario from its first step, paused, no outcome
        await p.click('[data-reset-run]');
        await p.waitForSelector('[data-outcome]', { state: 'hidden', timeout: 5000 }).catch(() => fail(where, 'Reset run left the outcome'));
        await stands('after Reset run');
        if (!await radio.isDisabled()) fail(where, 'Reset run reopened the guess of a scenario already run');
        // Restore default scenario: the first map and a fresh, open guess
        await p.click('[data-restore-default]');
        await p.waitForFunction(() => !location.hash.includes('pace=') && !/[?&](map|gap|goal|heuristic)=/.test(location.hash))
          .catch(() => fail(where, `Restore default scenario left ${p.url()}`));
        await stands('after Restore default scenario');
        if (await radio.isDisabled() || await p.locator('[data-predict] input[type=radio]:checked').count()) {
          fail(where, 'Restore default scenario did not give a fresh guess');
        }
        // pressed on the default map itself (the same scenario), it still clears a guess
        await radio.check();
        await p.click('[data-restore-default]');
        await p.waitForTimeout(800);
        if (await p.locator('[data-predict] input[type=radio]:checked').count()) fail(where, 'Restore default scenario kept a guess on the default map');
        await stands('after Restore default scenario on the default map');
        // the shared link, opened again (a reload, not about:blank, where the theme's init script
        // has no storage), is the same scenario and gives the same outcome
        await p.goto(link, { waitUntil: 'load' });
        await p.reload({ waitUntil: 'load' });
        await readout(p, where, link);
        if (await p.evaluate(() => location.href) !== link) fail(where, `the shared link reopened as ${p.url()}`);
        // skipped to its end, a run gives the outcome its replay gives
        await p.click('[data-run-both]');
        await p.click('[data-skip]', { timeout: READOUT_MS }).catch(() => fail(where, 'no Skip to the result during a run'));
        if (!await outcomeShown()) fail(where, 'the shared link reached no outcome');
        else if (await outcomeLines() !== first) fail(where, 'the shared link gave a different outcome');
        // the card shows before the stage's module has loaded: a guess and a Run both pressed in
        // that window are kept, not undone by the first mount
        let release = () => {};
        const held = new Promise((done) => { release = done; });
        const stageFile = /\/stage-[^/]*\.js/;
        let caught = 0;
        await p.route(stageFile, async (r) => { caught++; await held; await r.continue(); });
        await p.reload({ waitUntil: 'commit' });
        await p.locator('[data-predict] input[type=radio]').first().check({ timeout: READOUT_MS });
        if (await p.locator('button[data-step]').isEnabled()) fail(where, 'Step once is offered before there is a run to step');
        await p.click('[data-run-both]');
        if (!caught) fail(where, 'the stage module was not held back, so an early Run both went untested');
        release();
        await p.click('[data-skip]', { timeout: READOUT_MS }).catch(() => fail(where, 'a Run both pressed while the stage loaded was lost'));
        if (!await outcomeShown()) fail(where, 'an early Run both reached no outcome');
        if (!await p.locator('[data-predict] input[type=radio]').first().isChecked()) fail(where, 'a guess made while the stage loaded was lost');
        await p.unroute(stageFile);
        // a picture for the run's artefacts, not a check: the viewport like every other screenshot
        // here (a full-page capture timed out on a loaded machine and ended the whole run)
        if (SHOTS) await p.screenshot({ path: join(SHOTS, `experiment-${theme}-${w}-${e.id}.png`), fullPage: false });
      }

      // the games: drawn by three.js, started, played to a win with keys alone, the next maze
      lap(label, 'games');
      for (const e of (section('games') && theme === 'dark' ? share(games) : [])) {
        const where = `${label} game ${e.id}`;
        const players = desktop ? 3 : 2;
        // a small maze from above (the keys then point on the map) and a slow rival
        const url = `${base}#/p/${e.id}?players=${players}&size=5&camera=above&rivalSpeed=0.5&seed=7`;
        await p.goto(url, { waitUntil: 'load' });
        const canvas = p.locator('#stage canvas');
        // read without waiting: a stage that is remounting has no canvas for a moment, and a
        // locator would wait out its whole timeout and end the gate (CI run 48116576360)
        const data = () => p.evaluate(() => ({ ...document.querySelector('#stage canvas')?.dataset }));
        const until = (test, ms = READOUT_MS) => p.waitForFunction(test, null, { timeout: ms, polling: 100 }).then(() => true, () => false);
        if (!await until(() => document.querySelector('#stage canvas')?.dataset.phase === 'ready')) { fail(where, 'never ready to play'); continue; }
        if ((await data()).renderer !== 'three') fail(where, 'not drawn by three.js (no WebGL 2?)');
        const hash = await p.evaluate(() => location.hash);
        if (desktop) await p.keyboard.press('KeyD');
        else await canvas.click({ position: { x: 40, y: 40 } });
        if (!await until(() => document.querySelector('#stage canvas')?.dataset.phase === 'play')) { fail(where, `a ${desktop ? 'key' : 'press'} did not start the race`); continue; }
        // the views differ: a camera per player, each its own picture
        const views = await canvas.evaluate((c, n) => {
          const g = c.getContext('2d');
          const at = n === 3 ? [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75]] : [[0.5, 0.25], [0.5, 0.75]];
          return at.map(([x, y]) => {
            const d = g.getImageData(Math.round(c.width * x) - 40, Math.round(c.height * y) - 40, 80, 80).data;
            let sum = 0;
            let sq = 0;
            for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; sum += v; sq += v * v; }
            const n4 = d.length / 4;
            return Math.sqrt(sq / n4 - (sum / n4) ** 2);
          });
        }, players, { timeout: READOUT_MS }).catch(() => [0]);
        if (views.some((sd) => sd < 4)) fail(where, `a player's view is flat (deviation ${views.map((v) => v.toFixed(1)).join(', ')})`);
        // a hint is counted; R (reseed) and a shortcut key during a race stay the game's
        await p.keyboard.press('KeyQ');
        await p.keyboard.press('KeyR');
        await p.keyboard.press('KeyG');
        if (!await until(() => /1 hints/.test(document.querySelector('#main dl [data-readout="P1 steps"] dd')?.textContent ?? ''))) fail(where, 'the hint key was not counted');
        // a key typed into a form control is the control's, never the game's
        const focused = await p.evaluate(() => {
          const select = document.querySelector('#main select');
          if (!select) return false;
          window.__typed = 'never seen';
          select.addEventListener('keydown', (k) => { window.__typed = k.defaultPrevented ? 'taken' : 'kept'; }, { once: true });
          select.focus();
          return true;
        });
        if (focused) await p.keyboard.press('KeyD');
        const verdictTyped = focused ? await p.evaluate(() => window.__typed) : 'not tried: no select';
        if (verdictTyped !== 'kept') fail(where, `a key in a select was ${verdictTyped}`);
        await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
        // the focused control scrolled the page; the stage runs only while it is on screen
        await canvas.scrollIntoViewIfNeeded();
        // player 1 walks the way out, one cell a key, by W A S D alone
        const key = { R: 'KeyD', L: 'KeyA', D: 'KeyS', U: 'KeyW' };
        let moves = 0;
        for (; moves < 60; moves++) {
          const st = await data();
          if (st.phase !== 'play' || !st.way) break;
          const k = key[st.way[0]];
          await p.keyboard.down(k);
          const moved = await p.waitForFunction((c) => document.querySelector('#stage canvas')?.dataset.cell !== c, st.cell, { timeout: 15000, polling: 30 }).then(() => true, () => false);
          await p.keyboard.up(k);
          if (!moved) break;
        }
        const end = await data();
        if (end.phase !== 'won') fail(where, `the race was not won by keys (${moves} moves, at cell ${end.cell}, way ${end.way})`);
        if (await p.evaluate(() => location.hash) !== hash) fail(where, `a game key reached the page's shortcuts: ${hash} became ${await p.evaluate(() => location.hash)}`);
        if (!(await p.locator('#main dl [data-readout="P1 wins"] dd').textContent().catch(() => ''))?.startsWith('1')) fail(where, 'no win read out for player 1');
        // the next maze opens once the hands have had time off the keys (real time, not frames)
        if (!await until(() => document.querySelector('#stage canvas')?.dataset.next === 'ready')) fail(where, 'the next maze never became ready');
        await p.keyboard.press('Enter');
        if (!await until(() => document.querySelector('#stage canvas')?.dataset.round === '1')) fail(where, 'Enter did not open the next maze');
        if (SHOTS) await p.screenshot({ path: join(SHOTS, `game-${theme}-${w}-${e.id}.png`), fullPage: false });
        log(`${where}: won in ${moves} moves`);
        // a card of the running wall shows the maze and takes no key from the page: the race
        // never starts there, and / still reaches the page's search
        await p.goto(`${base}#/3d?view=running`, { waitUntil: 'load' });
        await p.locator(`main [data-thumb="${e.id}"]`).scrollIntoViewIfNeeded();
        const card = `main [data-live="${e.id}"] canvas`;
        if (!await until(() => !!document.querySelector('main [data-live="maze-runner"] canvas')?.dataset.phase)) fail(where, 'no running card of the game');
        else {
          await p.keyboard.press('KeyW');
          await p.keyboard.press('Enter');
          await p.waitForTimeout(800);
          const phase = await p.locator(card).evaluate((c) => c.dataset.phase).catch(() => '');
          if (phase !== 'ready') fail(where, `a key on the running wall reached the game's card (phase ${phase})`);
          await p.keyboard.press('Slash');
          const searched = await p.evaluate(() => /search/.test(document.activeElement?.id ?? ''));
          if (!searched) fail(where, 'with the game card on the page, / no longer reaches the search');
          // the search keeps the focus across the next hash change: give it back, or the next
          // key is typed into the search, which leaves the page (CI run 48116576360)
          await p.keyboard.press('Escape');
          await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
        }
        if (!desktop) continue;
        // the other layouts: one player with the whole map in a corner, two side by side without it
        for (const q of ['players=1&map=full', 'players=2&map=none&camera=eyes']) {
          await p.goto(`${base}#/p/${e.id}?${q}&size=6&seed=3`, { waitUntil: 'load' });
          // the same plate remounts on a new hash: wait for the fresh game, round 0, not the last one
          if (!await until(() => { const d = document.querySelector('#stage canvas')?.dataset; return d?.phase === 'ready' && d.round === '0'; })) { fail(where, `${q}: never ready`); continue; }
          await p.keyboard.press('KeyW');
          if (!await until(() => document.querySelector('#stage canvas')?.dataset.phase === 'play')) fail(where, `${q}: no race`);
          if ((await data()).renderer !== 'three') fail(where, `${q}: not drawn by three.js`);
        }
        // full screen (the plate view with its readouts column, src/core/layout.ts) gives the
        // canvas more room than the page did: the stage remounts at the size it now has
        const before = await p.evaluate(() => document.querySelector('#stage canvas')?.getBoundingClientRect().height ?? 0);
        await p.keyboard.press('KeyF');
        const fuller = await p.waitForFunction((b) => {
          const c = document.querySelector('#stage canvas');
          return !!document.fullscreenElement && !!c && c.getBoundingClientRect().height > b + 24;
        }, before, { timeout: 15000, polling: 100 }).then(() => true, () => false);
        if (!fuller) fail(where, `full screen kept the canvas at ${before}px of ${h}`);
        await p.evaluate(() => document.fullscreenElement && document.exitFullscreen());
      }

      lap(label, 'data');
      // a reader's own data (ADR 0010): refused with its row named, attached, run on, announced as
      // carried by the link, restored from the link alone, and never sent anywhere. Every declaring
      // plate in the dark desktop pass, the first one elsewhere.
      const declaring = share(live.filter((e) => e.data?.length));
      const slow = section('data') && declaring.length ? await context.newCDPSession(p) : null;
      const throttle = (rate) => slow?.send('Emulation.setCPUThrottlingRate', { rate });
      for (const [i, e] of (section('data') ? (theme === 'dark' && desktop ? declaring : declaring.slice(0, 1)) : []).entries()) {
        const d = e.data[0];
        const where = `${label} data ${e.id}`;
        log(where);
        const url = `${base}#/p/${e.id}?seed=4242`;
        await p.goto(url, { waitUntil: 'load' });
        await throttle(DATA_CPU_THROTTLE);
        await readout(p, where, url);
        const sent = [];
        const watch = (r) => {
          const u = r.url();
          if (u.startsWith('data:') || u.startsWith('blob:')) return;
          if (!u.startsWith(base) || r.method() !== 'GET') sent.push(`${r.method()} ${u}`);
        };
        p.on('request', watch);
        const card = p.locator('[data-data-card]').first();
        await p.fill(`#data-paste-${d.id}`, `${d.columns.map((c) => c.key).join(',')}\n1,oops\n2,3`);
        await card.getByRole('button', { name: 'Use pasted data' }).click();
        const refused = await p.waitForSelector('[data-data-errors]', { state: 'visible', timeout: 5000 }).then(() => true, () => false);
        if (!refused) fail(where, 'a value that is not a number was not refused on the page');
        // a dozen rows, within the declared bounds (tornado-sensitivity takes exactly 5, noisy-or at most 10)
        const n = Math.min(d.rows.max, Math.max(d.rows.min, 12));
        // a rising first column and a scattered rest; a value outside its column's declared bounds is
        // moved inside them on the same pattern, so a plate with narrow bounds gets a table it accepts
        const sample = (c, j, k) => {
          const raw = j === 0 ? k : (k * k * 7 + 3) % 23;
          const lo = c.min ?? -Infinity;
          const hi = c.max ?? Infinity;
          return raw >= lo && raw <= hi ? raw : Number((lo + ((hi - lo) * (raw % 23 + 0.5)) / 23).toPrecision(6));
        };
        const csv = [d.columns.map((c) => c.key).join(','),
          ...Array.from({ length: n }, (_, k) => d.columns.map((c, j) => sample(c, j, k)).join(','))].join('\n');
        await p.setInputFiles(`#data-file-${d.id}`, { name: 'mine.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
        // a reader looks back at the plate to see it run: a plate scrolled out of view is paused
        // (src/core/stage.ts), and filling the form scrolled it away
        await p.locator('#stage').scrollIntoViewIfNeeded();
        const ran = await p.waitForFunction(() => [...document.querySelectorAll('#main dl [data-readout]')]
          .some((r) => r.querySelector('dt')?.textContent === 'Input' && /^your data/.test(r.querySelector('dd')?.textContent ?? '')),
        null, { timeout: READOUT_MS, polling: 200 }).then(() => true, () => false);
        if (!ran) fail(where, 'the plate did not report running on the attached data');
        const href = p.url();
        // ADR 0010: the link carries the table only when its base64url fits the declaration's
        // url_bytes, otherwise its row count and digest. The CSV above is already canonical (the
        // declared keys, numbers as their shortest text), so its length decides which the page owes.
        const travels = Buffer.from(csv).toString('base64url').length <= d.url_bytes;
        const visible = (sel) => p.waitForSelector(sel, { state: 'visible', timeout: 5000 }).then(() => true, () => false);
        // the token as the page reads it back: URLSearchParams writes the digest's '~' as %7E
        const token = new URLSearchParams(new URL(href).hash.split('?')[1] ?? '').get(`d.${d.id}`) ?? '';
        if (travels) {
          if (!token || token.startsWith('~')) fail(where, 'the link does not carry the attached data');
          if (!(await visible('[data-data-travels]'))) fail(where, 'the page does not say that a copied link carries the data');
        } else {
          if (!new RegExp(`^~${n}\\.[0-9a-f]{16}$`).test(token)) fail(where, `a table over url_bytes ${d.url_bytes}: the link does not carry its row count and digest`);
          if (!(await visible('text=A copied link does not carry your data'))) fail(where, 'the page does not say that a copied link leaves the data behind');
        }
        if (i === 0) { await overflow(p, where); await axe(p, where); }
        // a new document on the same link (a query the server ignores), not about:blank: the
        // context's init script touches localStorage, which about:blank refuses
        const reopen = `${base}?reopen=1${new URL(href).hash}`;
        await p.goto(reopen, { waitUntil: 'load' });
        await throttle(DATA_CPU_THROTTLE);
        if (travels) {
          const back = await p.waitForFunction(() => /from the link/.test(document.querySelector('[data-data-loaded]')?.textContent ?? ''),
            null, { timeout: READOUT_MS, polling: 200 }).then(() => true, () => false);
          if (!back) fail(where, 'opening the link did not restore the data');
        } else {
          // a digest-only link names the file it was made with and runs the default input until
          // the reader attaches it again
          const told = await p.waitForSelector(`text=This link was made with a local file of ${n} rows`, { state: 'visible', timeout: READOUT_MS })
            .then(() => true, () => false);
          if (!told) fail(where, 'opening a digest-only link did not say which file it was made with');
          await readout(p, where, reopen);
          const mine = await p.evaluate(() => [...document.querySelectorAll('#main dl [data-readout]')]
            .some((r) => r.querySelector('dt')?.textContent === 'Input' && /^your data/.test(r.querySelector('dd')?.textContent ?? '')));
          if (mine) fail(where, 'a digest-only link ran on data it does not carry');
        }
        p.off('request', watch);
        for (const r of sent) fail(where, `a request left the page while it held a reader's data: ${r}`);
      }
      await throttle(1);
      await slow?.detach();

      lap(label, 'draw');
      // a reader's input made on the canvas (#73): a drawn curve by pointer, finger and keys, and
      // the microphone on the dark desktop pass (scripts/lib/audit-draw.mjs)
      if (alone('draw', label)) {
        await guarded(`${label} draw`, () => auditDraw({ context, base, label, page, fail, axe, overflow, log, desktop, theme, readoutMs: READOUT_MS }));
        if (theme === 'dark' && desktop) await auditMic({ chromium, channel, base, label, page, fail, log, readoutMs: READOUT_MS });
      }

      lap(label, 'labs');
      // the labs: each runs its kernels side by side and reports per kernel
      for (const [i, l] of (section('labs') ? share(labs) : []).entries()) {
        const where = `${label} lab ${l.id}`;
        log(where);
        const url = `${base}#/lab/${l.id}?seed=4242`;
        await p.goto(url, { waitUntil: 'load' });
        await readout(p, where, url);
        await overflow(p, where);
        if (i === 0) await axe(p, where);
        // the lab says how to call it: its tool, through the bar the plates use, or that it has none
        const bar = await p.locator('[data-code-docs] [data-code-docs-link]').evaluateAll((els) => els.map((x) => ({ kind: x.dataset.codeDocsLink, href: x.getAttribute('href'), title: x.title })));
        const tool = labToolOf.get(l.id);
        const want = tool ? { kind: 'mcp', href: `#/mcp?tool=${tool}` } : { kind: 'mcp-none', href: null };
        if (bar.length !== 1 || bar[0].kind !== want.kind || bar[0].href !== want.href) fail(where, `the bar is ${JSON.stringify(bar)}, not ${JSON.stringify(want)}`);
        else if (!tool && !bar[0].title.startsWith('TypeScript only: ')) fail(where, `the lab gives no reason: ${bar[0].title}`);
        else if (tool) {
          await (await plateLink(p, 'mcp')).click();
          // no worker answers in this context, so the tool's choice is judged by the ide section
          const opened = await p.waitForFunction((h) => location.hash === h && document.querySelector('[data-mcp-tool]'), want.href, { timeout: READOUT_MS }).then(() => true, () => false);
          if (!opened) fail(where, `its MCP link did not open ${tool}`);
          await p.goto(url, { waitUntil: 'load' });
          await readout(p, where, url);
        }
        if (SHOTS && desktop) await p.screenshot({ path: join(SHOTS, `lab-${theme}-${l.id}.png`), fullPage: false });
      }

      lap(label, 'figures');
      // the figure pages: each mounts its plate with the figure's setup and reports
      for (const [i, f] of (alone('figures', label) ? figures : []).entries()) {
        const where = `${label} figure ${f.route}`;
        log(where);
        const url = `${base}${f.route}?seed=4242`;
        await p.goto(url, { waitUntil: 'load' });
        await readout(p, where, url);
        await overflow(p, where);
        if (i === 0) await axe(p, where);
        // the canonical link of a figure at its setup is its seed alone; another seed is kept
        await p.waitForTimeout(400);
        const hash = await p.evaluate(() => location.hash);
        if (hash !== `${f.route}?seed=4242`) fail(where, `opened as ${hash}, not ${f.route}?seed=4242`);
        const cards = await p.evaluate(() => document.querySelectorAll('[data-doc="figure-claim"]').length);
        if (cards !== f.claims.length) fail(where, `${cards} figure claim card(s) for ${f.claims.length} claim(s)`);
        await p.goto(`${base}${f.route}?seed=99`, { waitUntil: 'load' });
        await readout(p, where, `${base}${f.route}?seed=99`);
        if (!(await p.evaluate(() => location.hash)).endsWith('?seed=99')) fail(where, 'did not keep the seed of its link');
        if (SHOTS && desktop) await p.screenshot({ path: join(SHOTS, `figure-${theme}-${f.route.replace(/[#/]/g, '_')}.png`), fullPage: false });
      }
      for (const [i, route] of (alone('figures', label) ? indexes : []).entries()) {
        const where = `${label} figures ${route}`;
        await p.goto(`${base}${route}`, { waitUntil: 'load' });
        await p.waitForSelector('#figures-title');
        await overflow(p, where);
        if (i === 0) await axe(p, where);
      }
      // the flow editor (docs/rfc/0001-typed-reactive-dag.md): every example the page offers mounts
      // and runs with no node failing; a refused connection says why; a point moved with the
      // keyboard changes the fit's readout and Undo brings it back; a reader's table reaches the
      // chart under the schema they approve, with no request leaving the page and no value in the link
      // the livebooks (ADR 0015): the Pathfinding Laboratory computed on the real lab module in a
      // worker, its stale propagation, its re-evaluation, reload from IndexedDB, evaluation with the
      // network off, the keyboard, the runbook's approval gate and report, a derived Smart Cell,
      // a gist import that runs nothing until trusted and refuses a link whose digest differs, and
      // the notice of a lock of another lab build and the size of the store (scripts/lib/audit-book.mjs)
      lap(label, 'book');
      if (alone('book', label)) {
        const where = `${label} book`;
        log(where);
        // the main page still draws the last lab, all through this section: on a hosted runner that held
        // the load of a lesson past 30 s (the book took 814 s), so it is parked until the flow editor
        await p.goto('about:blank');
        // its own context: it goes offline and keeps IndexedDB, and neither may touch the other pages
        const bc = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, reducedMotion: 'no-preference', serviceWorkers: 'block' });
        await bc.addInitScript((t) => { if (location.protocol !== 'about:') localStorage.setItem('color-theme', t); }, theme);
        const bp = await page(bc, where);
        const status = (id) => bp.evaluate((c) => document.querySelector(`[data-cell="${c}"]`)?.dataset.status ?? '', id);
        const until = (fn, arg, timeout = 120000) => bp.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
        const cellsAre = (want, ids) => until(([w, list]) => {
          const all = [...document.querySelectorAll('[data-cell]')].filter((c) => !list || list.includes(c.dataset.cell));
          return all.length > 0 && all.every((c) => c.dataset.status === w);
        }, [want, ids ?? null]);
        // the landing's Experiment journey opens the laboratory
        await bp.goto(base, { waitUntil: 'load' });
        await bp.click('[data-journey="experiment"]');
        if (!(await until(() => document.querySelectorAll('[data-cell]').length === 10, null, 60000))) fail(where, 'the Experiment journey did not open the laboratory');
        await bp.click('[data-evaluate-all]');
        if (!(await cellsAre('evaluated'))) {
          const bad = await bp.evaluate(() => [...document.querySelectorAll('[data-cell]')].map((c) => `${c.dataset.cell}=${c.dataset.status}`).join(' '));
          fail(where, `not every cell evaluated: ${bad}`);
        }
        const held = await bp.evaluate(() => [...document.querySelectorAll('[data-assertion]')].map((a) => a.dataset.ok));
        if (held.length !== 9 || held.some((x) => x !== 'true')) fail(where, `assertions: ${held.join(',')}`);
        if (await bp.evaluate(() => document.querySelectorAll('[data-cell="search"] [data-map]').length) !== 2) fail(where, 'the search drew no map per algorithm');
        if (!/^10 of 10 cells evaluated \(10 computed/.test(await bp.textContent('[data-book-status]') ?? '')) fail(where, `status: ${await bp.textContent('[data-book-status]')}`);
        await overflow(bp, where);
        await axe(bp, where);
        if (SHOTS) await bp.screenshot({ path: join(SHOTS, `book-${theme}-${w}.png`) });
        if (desktop) try {
          // a parameter changes: exactly its cell and what reads it go stale
          await bp.selectOption('[data-cell="blind"] select[data-param="heuristic"]', '"manhattan"');
          if (!(await cellsAre('stale', ['blind', 'blind_correct']))) fail(where, 'changing h did not stale blind and blind_correct');
          for (const id of ['map', 'search', 'metrics', 'bfs', 'correct', 'closed', 'closed_search', 'closed_correct']) {
            if (await status(id) !== 'evaluated') fail(where, `${id} lost its result: ${await status(id)}`);
          }
          await bp.click('[data-evaluate-stale]');
          if (!(await until(() => document.querySelector('[data-cell="blind_correct"]')?.dataset.status === 'failed'))) fail(where, 'with the guess on, the h = 0 assertion still held');
          // reload: the edited copy and the results kept for current fingerprints come back, cached
          await bp.reload({ waitUntil: 'load' });
          if (!(await until(() => document.querySelector('[data-revert]') && document.querySelector('[data-cell="search"]')?.dataset.status === 'evaluated', null, 60000))) fail(where, 'reload restored neither the draft nor the results');
          if (!/cached/.test(await bp.textContent('[data-cell="search"] [data-cell-origin]') ?? '')) fail(where, 'a restored result is not labelled cached');
          await bp.click('[data-revert]');
          if (!(await until(() => !document.querySelector('[data-revert]') && document.querySelector('[data-cell="blind"]')?.dataset.status === 'evaluated', null, 60000))) fail(where, 'reverting did not restore the shipped document');
          // offline: the lab is in the page; a forced re-evaluation computes with no network
          await bc.setOffline(true);
          await bp.click('[data-reevaluate="search"]');
          if (!(await until(() => /computed/.test(document.querySelector('[data-cell="search"] [data-cell-origin]')?.textContent ?? '')
            && document.querySelector('[data-cell="search"]')?.dataset.status === 'evaluated'))) fail(where, 'no re-evaluation offline');
          await bc.setOffline(false);
          // the keyboard: Ctrl+Enter in a Rhai editor evaluates its cell
          await bp.click('[data-cell="metrics"] .cm-content');
          await bp.keyboard.press('End');
          await bp.keyboard.type(' ');
          await bp.keyboard.press('Control+Enter');
          if (!(await until(() => /computed/.test(document.querySelector('[data-cell="metrics"] [data-cell-origin]')?.textContent ?? '')))) fail(where, 'Ctrl+Enter did not evaluate');
          // the toolbar: Export and Evidence download, Share opens, Update lock and Cancel leave
          // nothing running, Reset forgets every result
          for (const [button, name] of [['[data-export]', /\.livemd$/], ['[data-evidence]', /\.evidence\.json$/]]) {
            const [dl] = await Promise.all([bp.waitForEvent('download', { timeout: 30000 }), bp.click(button)]);
            if (!name.test(dl.suggestedFilename())) fail(where, `${button} downloaded ${dl.suggestedFilename()}`);
          }
          await bp.click('[data-share-toggle]');
          if (!(await bp.isVisible('[data-share] form'))) fail(where, 'Share did not open');
          await bp.click('[data-update-lock]');
          await bp.click('[data-evaluate-all]');
          await bp.click('[data-cancel]');
          if (!(await until(() => ![...document.querySelectorAll('[data-cell]')].some((c) => c.dataset.status === 'running'), null, 30000))) fail(where, 'Cancel left a cell running');
          await bp.click('[data-reset]');
          if (!(await until(() => [...document.querySelectorAll('[data-cell]')].every((c) => ['ready', 'not_evaluated'].includes(c.dataset.status)), null, 30000))) fail(where, 'Reset kept results');
          // Source, Apply: a document with a package, its Smart Cell, and a link that must not survive
          await bp.goto(`${base}#/book/new`, { waitUntil: 'load' });
          // the document before it has the same toolbar until the route changes: wait for this one
          await until(() => document.querySelector('#book-title')?.textContent === 'A new livebook' && document.querySelector('[data-source-toggle]'), null, 30000);
          await bp.click('[data-source-toggle]');
          await bp.fill('[data-source] textarea', [
            '<!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"new","kind":"livebook"} -->', '', '# Packaged', '',
            'A [link](javascript:alert(1)) that must render as text.', '', '## Square', '',
            '<!-- algoglyph:{"cell":"square","kind":"package"} -->', '', '```rhai', '//! # Square', '//!', '//! A number squared.',
            'fn example() { #{ x: 3 } }', 'fn run(i) { #{ y: i.x * i.x } }', 'fn check(i, o) { o.y == i.x * i.x }', '```', '',
            '<!-- algoglyph:{"cell":"nine","kind":"smart","capability":"user.square","version":1} -->', '', '```json', '{"x": 9}', '```', '',
          ].join('\n'));
          await bp.click('[data-source] button:has-text("Apply")');
          if (await bp.evaluate(() => document.querySelectorAll('a[href^="javascript"]').length)) fail(where, 'a javascript: link was rendered');
          await bp.click('[data-evaluate-all]');
          if (!(await cellsAre('evaluated'))) fail(where, 'the package and its Smart Cell did not evaluate in the browser');
          if ((await bp.textContent('[data-cell="nine"] [data-readout="y"] dd'))?.trim() !== '81') fail(where, 'user.square(9) is not 81');
          await bp.click('[data-revert]');
          await auditFlowCells(bp, { base, where, fail, until, axe, overflow });
          // the runbook waits for approval, then runs the laboratory and reports
          await bp.goto(`${base}#/book/pathfinding-verification`, { waitUntil: 'load' });
          await bp.click('[data-run-runbook]');
          if (!(await until(() => document.querySelector('[data-step="run-the-experiment"]')?.dataset.stepStatus === 'awaiting_approval'))) fail(where, 'the runbook did not wait for approval');
          await bp.click('[data-approve="run-the-experiment"]');
          await bp.click('[data-run-runbook]');
          if (!(await until(() => /Runbook passed/.test(document.querySelector('[data-runbook-report]')?.textContent ?? '')))) fail(where, `runbook: ${await bp.textContent('[data-runbook-report]')}`);
          await axe(bp, `${where} runbook`);
          // every capability is a Smart Cell; one runs from its derived controls
          await bp.goto(`${base}#/book`, { waitUntil: 'load' });
          if (!(await until(() => document.querySelectorAll('[data-capability]').length >= 6, null, 30000))) fail(where, 'the index lists no Smart Cells');
          await axe(bp, `${where} index`);
          // the lessons derived from the contracts, in a page of its own: it edits a script
          const lp = await page(bc, where);
          for (const f of await auditLessons({ page: lp, base, lessons: loadLessons(process.cwd()).lessons, axe: (q, w) => axe(q, `${where} ${w}`) })) fail(where, `lessons: ${f}`);
          await lp.close();
          // every Academy topic leads to a working example: its document opens and its section exists
          const topics = await bp.evaluate(() => [...document.querySelectorAll('[data-academy-link]')].map((x) => [x.dataset.academyLink, x.getAttribute('href')]));
          if (topics.length < 10) fail(where, `${topics.length} Academy topics`);
          for (const [id, href] of topics) {
            await bp.goto(`${base}${href}`, { waitUntil: 'load' });
            const section = new URLSearchParams(href.split('?')[1] ?? '').get('section');
            const ok = await until((sec) => document.querySelectorAll('[data-cell]').length > 0
              && (!sec || document.getElementById(`sec-${sec}`)), section, 30000);
            if (!ok) fail(where, `Academy ${id}: ${href} shows no working example`);
          }
          await bp.goto(`${base}#/book`, { waitUntil: 'load' });
          await until(() => document.querySelectorAll('[data-capability]').length >= 6, null, 30000);
          await bp.click('[data-open-cell="algoglyph.euclid-gcd"]');
          await until(() => document.querySelector('[data-smart-form]'), null, 30000);
          await bp.fill('[data-param="a"]', '1071');
          await bp.press('[data-param="a"]', 'Tab');
          await bp.click('[data-evaluate-all]');
          if (!(await until(() => document.querySelector('[data-readout="gcd"] dd')?.textContent !== undefined
            && document.querySelector('[data-cell]')?.dataset.status === 'evaluated'))) fail(where, 'the Euclid Smart Cell did not evaluate');
          // a gist: previewed untrusted, refused on a wrong digest
          const text = readFileSync(resolve('livebooks/pathfinding-laboratory.livemd'), 'utf8');
          const digest = `sha256:${createHash('sha256').update(text).digest('hex')}`;
          const gid = 'a'.repeat(32);
          const rev = 'b'.repeat(40);
          await bp.route('https://api.github.com/gists/**', (r) => r.fulfill({
            contentType: 'application/json',
            body: JSON.stringify({ id: gid, owner: { login: 'someone' }, history: [{ version: rev }], files: { 'lab.livemd': { filename: 'lab.livemd', content: text, size: text.length } } }),
          }));
          await bp.goto(`${base}#/book/gist/${gid}/${rev}`, { waitUntil: 'load' });
          if (!(await until(() => /names no digest/.test(document.querySelector('[data-book-page]')?.textContent ?? ''), null, 30000))) fail(where, 'a link with no digest was not refused');
          await bp.goto(`${base}#/book/gist/${gid}/${rev}?digest=sha256:${'0'.repeat(64)}`, { waitUntil: 'load' });
          if (!(await until(() => /refused/.test(document.querySelector('[data-book-page]')?.textContent ?? ''), null, 30000))) fail(where, 'a wrong digest was not refused');
          await bp.goto(`${base}#/book/gist/${gid}/${rev}?digest=${digest}`, { waitUntil: 'load' });
          if (!(await until(() => document.querySelector('[data-trust]'), null, 30000))) fail(where, 'an imported gist was not a preview');
          if (!(await cellsAre('blocked'))) fail(where, 'an untrusted import is not blocked');
          await axe(bp, `${where} gist preview`);
          await bp.click('[data-trust]');
          await bp.click('[data-evaluate-all]');
          if (!(await cellsAre('evaluated'))) fail(where, 'a trusted import did not evaluate');
          await bp.unroute('https://api.github.com/gists/**');
        } catch (e) {
          // with what it waited for: a bare timeout names no step
          fail(where, `stopped: ${e.message.split('\n').slice(0, 3).join(' ')}`);
        }
        await guarded(`${where} start`, () => auditStart(bp, { base, where, fail, until, axe, overflow, shot: shotAt(SHOTS, theme, w) }));
        await guarded(`${where} shipped`, () => auditShipped(bp, { base, where, fail, until, axe, overflow }));
        // the cells' editors (#55), on a phone under a finger, in a context of its own as on #/workflow
        const tc = desktop ? null : await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, serviceWorkers: 'block', hasTouch: true });
        await tc?.addInitScript((t) => localStorage.setItem('color-theme', t), theme);
        await guarded(`${where} cells`, () => auditCells({ page: (at) => page(tc ?? bc, at), base, where: `${where} cells`, fail, axe, overflow, touch: !desktop, whole: desktop && theme === 'dark', shot: SHOTS ? (q, name) => q.screenshot({ path: shotAt(SHOTS, theme, w)(name) }) : null }));
        await tc?.close();
        await guarded(`${where} prose`, async () => auditProse(bp, { base, where, fail, until, axe, overflow, shot: shotAt(SHOTS, theme, w), names: docNames({ entries: model.entries, ...(await fetch(`${base}sources/names.json`).then((r) => r.json())) }) }));
        if (desktop && theme === 'dark') await guarded(`${where} reach`, () => auditReach(browser, { base, where, fail, cover }));
        await guarded(`${where} leave`, () => auditLeave(bp, { base, where, fail, until }));
        await guarded(`${where} lock`, () => auditLock(bp, { base, where, fail, until, axe, overflow, shot: shotAt(SHOTS, theme, w) }));
        if (desktop) await guarded(`${where} store`, () => auditStore(bp, { base, where, fail, until, axe }));
        await bc.close();
      }
      lap(label, 'flow');
      if (alone('flow', label)) {
        const where = `${label} flow`;
        log(where);
        const settled = () => p.waitForFunction(() => {
          const b = [...document.querySelectorAll('[data-flow] [data-flow-badge]')];
          return b.length > 0 && b.every((x) => x.dataset.status && x.dataset.status !== 'idle');
        }, null, { timeout: 30000 }).then(() => true, () => false);
        await p.goto(`${base}#/flow`, { waitUntil: 'load' });
        if (!(await settled())) fail(where, 'the first example did not run');
        const presets = await p.evaluate(() => [...document.querySelectorAll('#flow-preset option')].map((o) => o.value));
        if (presets.length < 2) fail(where, `${presets.length} example(s) offered`);
        for (const id of presets) {
          await p.goto(`${base}#/flow?preset=${id}`, { waitUntil: 'load' });
          if (!(await settled())) { fail(`${where} ${id}`, 'did not run'); continue; }
          const bad = await p.evaluate(() => [...document.querySelectorAll('[data-flow] [data-node]')]
            .filter((n) => n.querySelector('[data-flow-badge]')?.dataset.status === 'error')
            .map((n) => `${n.dataset.node}: ${n.querySelector('p')?.textContent}`));
          for (const b of bad) fail(`${where} ${id}`, `node failed: ${b}`);
          await overflow(p, `${where} ${id}`);
          await axe(p, `${where} ${id}`);
          if (SHOTS && desktop) await p.screenshot({ path: join(SHOTS, `flow-${theme}-${id}.png`), fullPage: true });
        }
        // bidirectional: a point moved from the keyboard reaches the fit, and Undo restores it.
        // The badges settle before the readout renders, so the first read waits for the R² cell
        // to carry a value; reading it at once raced the render (Pages run 43801836465).
        const r2 = () => p.evaluate(() => [...document.querySelectorAll('[data-flow-readout] tr')]
          .find((tr) => tr.querySelector('th')?.textContent === 'R²')?.querySelector('td')?.dataset.value ?? '');
        const r2Ready = (timeout) => p.waitForFunction(() => [...document.querySelectorAll('[data-flow-readout] tr')]
          .find((tr) => tr.querySelector('th')?.textContent === 'R²')?.querySelector('td')?.dataset.value, null, { timeout })
          .then(() => true, () => false);
        await p.goto(`${base}#/flow?preset=fit`, { waitUntil: 'load' });
        if (!(await settled())) fail(where, 'the fit did not run');
        if (!(await r2Ready(30000))) fail(where, 'the fit showed no R²');
        const before = await r2();
        await p.focus('[data-flow-scatter] circle[data-i="3"]');
        await p.keyboard.press('Shift+ArrowUp');
        const moved = await p.waitForFunction((b) => {
          const v = [...document.querySelectorAll('[data-flow-readout] tr')]
            .find((tr) => tr.querySelector('th')?.textContent === 'R²')?.querySelector('td')?.dataset.value;
          return v && v !== b;
        }, before, { timeout: 10000 }).then(() => true, () => false);
        if (!before || !moved) fail(where, `moving a point did not change the fit's R² (${before})`);
        await p.click('[data-flow-undo]');
        const back = await p.waitForFunction((b) => [...document.querySelectorAll('[data-flow-readout] tr')]
          .find((tr) => tr.querySelector('th')?.textContent === 'R²')?.querySelector('td')?.dataset.value === b, before, { timeout: 10000 })
          .then(() => true, () => false);
        if (!back) fail(where, 'Undo did not restore the fit');
        // every point is a 24 px target (WCAG 2.5.8, issue #91): its hit circle, not its 5-unit
        // dot, takes the pointer, so a press beside the dot, inside the hit circle, drags the point.
        // Left of the dot: a later point's hit circle, drawn over this one, lies to its right.
        const targets = await p.evaluate(() => [...document.querySelectorAll('[data-flow-scatter] circle[data-i]')].map((c) => {
          const b = c.getBoundingClientRect();
          const dot = c.previousElementSibling?.getBoundingClientRect();
          return { w: b.width, h: b.height, x: b.x + b.width / 2, y: b.y + b.height / 2, dot: dot ? dot.width : 0 };
        }));
        if (!targets.length) fail(where, 'the fit drew no scatter point');
        const small = targets.filter((t) => t.w < 24 || t.h < 24);
        if (small.length) fail(where, `${small.length} scatter point(s) under 24 px: ${small.map((t) => `${t.w.toFixed(1)}x${t.h.toFixed(1)}`).join(', ')}`);
        if (targets.some((t) => t.dot >= t.w)) fail(where, 'a scatter point\'s dot is as large as its hit circle');
        const t3 = targets[3];
        if (t3) {
          const off = (t3.dot / 2 + t3.w / 2) / 2;
          const hit = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.getAttribute('data-i'), [t3.x - off, t3.y]);
          if (hit !== '3') fail(where, `a press ${off.toFixed(1)} px left of point 3's dot hits ${hit ?? 'nothing'}, not point 3`);
          await p.mouse.move(t3.x - off, t3.y);
          await p.mouse.down();
          await p.mouse.move(t3.x - off, t3.y - 30, { steps: 4 });
          await p.mouse.up();
          const dragged = await p.waitForFunction((b) => {
            const v = [...document.querySelectorAll('[data-flow-readout] tr')]
              .find((tr) => tr.querySelector('th')?.textContent === 'R²')?.querySelector('td')?.dataset.value;
            return v && v !== b;
          }, before, { timeout: 10000 }).then(() => true, () => false);
          if (!dragged) fail(where, 'dragging a point by its hit circle did not change the fit\'s R²');
          await p.click('[data-flow-undo]');
        }
        // a refused connection: a spectrum in Hz into a chart of a signal in seconds
        // A goto that changes only the hash keeps the fit's document: its settled badges and its R²
        // cell answered the waits below before the spectrum rendered (PR #37 shard 1/4, light
        // 390px). A reload gives the spectrum a fresh document, so both waits read only its own.
        await p.goto(`${base}#/flow?preset=spectrum`, { waitUntil: 'load' });
        await p.reload({ waitUntil: 'load' });
        await settled();
        // negative control: this example renders no R², so the wait above must report it missing
        if (await r2Ready(2000)) fail(where, 'the R² wait passed on a page that renders no R²');
        await p.click('[data-port="fft.out"][data-dir="out"]');
        await p.click('[data-port="wave.b"][data-dir="in"]');
        const said = await p.textContent('[data-flow-status]');
        if (!/^Refused: .*Hz where s is expected/.test(said ?? '')) fail(where, `the refused connection said: ${said}`);
        if (await p.evaluate(() => document.querySelectorAll('[data-flow] [data-edge]').length) !== 3) fail(where, 'a refused connection was drawn');
        // a reader's table: pasted, its schema approved, run, with nothing sent and nothing in the link
        await p.goto(`${base}#/flow?preset=table`, { waitUntil: 'load' });
        await settled();
        const sent = [];
        const watch = (req) => { if (!req.url().startsWith(base) && !req.url().startsWith('data:') && !req.url().startsWith('blob:')) sent.push(req.url()); };
        p.on('request', watch);
        await p.click('[data-node="csv"]');
        await p.fill('#flow-csv-csv', 'time,level\n0,4.75\n1,2.5\n2,9.125\n3,1.0625\n');
        await p.click('text=Attach pasted text');
        await p.fill('#flow-unit-csv-0', 's');
        await p.fill('#flow-unit-csv-1', 'm');
        await p.click('text=Approve schema');
        const ran = await p.waitForFunction(() => document.querySelector('[data-node="chart"] [data-flow-badge]')?.dataset.status === 'done', null, { timeout: 15000 })
          .then(() => true, () => false);
        if (!ran) fail(where, 'the attached table did not reach the chart');
        await p.waitForTimeout(500);
        const link = await linkText(p);
        if (!link.includes('"unit":"m"')) fail(where, 'the link does not carry the approved schema');
        // the inspector with a node's controls open (a form of its own) passes axe too
        await axe(p, `${where} inspector`);
        for (const v of ['4.75', '9.125', '1.0625']) if (link.includes(v)) fail(where, `the link carries the value ${v}`);
        p.off('request', watch);
        for (const r of sent) fail(where, `a request left the page while it held a reader's data: ${r}`);
        // derived from the catalogue: a family node offers the catalogue's kernels, a second one
        // chosen in the inspector runs, and the coverage panel lists every level with its reasons
        await p.goto(`${base}#/flow?preset=kernels`, { waitUntil: 'load' });
        await settled();
        const offered = await p.evaluate(() => Number(document.querySelector('[data-flow-add="grid"] [data-flow-derived]')?.dataset.flowDerived ?? 0));
        if (offered < 2) fail(where, `the grid node offers ${offered} derived kernel(s)`);
        await p.click('[data-node="grid"]');
        const kernelSel = '#flow-p-grid-kernel';
        const choices = await p.evaluate((sel) => [...document.querySelectorAll(`${sel} option`)].map((o) => o.value), kernelSel);
        const other = choices[1];
        if (!other) fail(where, 'the grid node offers one kernel only');
        else {
          await p.selectOption(kernelSel, other);
          const rerun = await p.waitForFunction(() => document.querySelector('[data-node="grid"] [data-flow-badge]')?.dataset.status === 'done', null, { timeout: 15000 })
            .then(() => true, () => false);
          if (!rerun) fail(where, `the derived kernel ${other} did not run`);
          const link = await p.getAttribute('[data-flow-inspector] a[href^="#/p/"]', 'href');
          if (link !== `#/p/${other}`) fail(where, `the inspector links ${link}, not the chosen kernel's plate`);
        }
        // the coverage panel sits at the foot of the library, a drawer on a phone
        if ((await p.getAttribute('#flow-library', 'data-open')) !== 'true') await p.click('[data-flow-pane-toggle="library"]');
        await p.click('[data-flow-coverage-panel] summary');
        const levels = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-flow-tally]')]
          .map((x) => [x.dataset.flowTally, Number(x.textContent.split(': ')[1])])));
        if (!(levels.derived > 0 && levels.inferred > 0 && levels.declared > 0)) fail(where, `coverage levels ${JSON.stringify(levels)}`);
        await p.waitForFunction(() => document.querySelectorAll('[data-flow-coverage]').length > 0, null, { timeout: 5000 }).catch(() => {});
        const listed = await p.evaluate(() => document.querySelectorAll('[data-flow-coverage="inferred"]').length);
        if (listed !== levels.inferred) fail(where, `${listed} inferred entries listed, the tally says ${levels.inferred}`);
        await axe(p, `${where} coverage`);
        await auditFlowLink({ p, browser, base, where: `${where} link`, fail, viewport: { width: w, height: h }, colorScheme: theme, newPage: page });
        const titles = new Map(model.entries.map((e) => [e.id, e.title]));
        try {
          await auditFlowStudio({ p, base, where: `${where} studio`, fail, desktop, theme, w, h, shots: SHOTS, axe, titleOf: (id) => titles.get(id), newPage: page });
        } catch (e) {
          fail(`${where} studio`, `stopped: ${e.message.split('\n')[0]}`);
        }
      }

      // The flow section is the last to use the pass's page. Closed here, it stops computing whatever
      // the sections before it left open (in a part, often a plate still running a reader's data),
      // so every section from here on starts in a browser as idle as it found it in one whole run,
      // where the page waited on the flow studio. Left open, it starved them on a hosted runner: the
      // workflow's first phase and the offline book missed their 30 s waits, and the install status
      // was gone before it was read (run 49795624218); four routes at a time, doctrine routes of
      // 7.7 s alone took 15-80 s (run 49732536804).
      await p.close();
      lap(label, 'layout');
      // where the charts sit (src/core/layout.ts): in every layout the page passes axe without
      // overflow; beside and over show the canvas and its first chart at once, in full screen too;
      // the choice survives a reload and C cycles it. A fresh context, so no other section's
      // storage decides the default, and none of this one's leaks into theirs.
      if (alone('layout', label)) {
        const lc = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, reducedMotion: 'no-preference', serviceWorkers: 'block' });
        await lc.addInitScript((t) => localStorage.setItem('color-theme', t), theme);
        const lp = await page(lc, `${label} layout`);
        const lab = labs.find((l) => l.id === 'sorting') ?? labs[0];
        const subjects = [`#/p/fibonacci-sphere?seed=4242`, ...(lab ? [`#/lab/${lab.id}?seed=4242`] : [])];
        const layoutOf = () => lp.evaluate(() => document.getElementById('plate-view')?.dataset.layout);
        const charted = () => lp.waitForFunction(() => [...document.querySelectorAll('[data-chart]')]
          .some((c) => c.querySelector('canvas') && c.getBoundingClientRect().height > 0), null, { timeout: READOUT_MS, polling: 200 })
          .then(() => true, () => false);
        // the canvas and the first chart, after the canvas is brought to the top of the viewport
        const together = () => lp.evaluate(() => {
          const card = document.getElementById('stage-card');
          const full = document.fullscreenElement;
          if (full) full.scrollTop += card.getBoundingClientRect().top - 16;
          else window.scrollTo({ top: card.getBoundingClientRect().top + window.scrollY - 72 });
          const inside = (r) => r.width > 0 && r.height > 0 && r.top >= -1 && r.left >= -1
            && r.bottom <= window.innerHeight + 1 && r.right <= window.innerWidth + 1;
          const canvas = document.querySelector('#stage canvas')?.getBoundingClientRect();
          const chart = [...document.querySelectorAll('[data-chart]')].find((c) => c.getBoundingClientRect().height > 0);
          if (!canvas || !chart) return { ok: false, why: 'no canvas or no chart' };
          // an overlay scrolls its charts: what shows of the chart is its part inside the overlay
          const box = document.getElementById('charts').getBoundingClientRect();
          const r = chart.getBoundingClientRect();
          const seen = { top: Math.max(r.top, box.top), bottom: Math.min(r.bottom, box.bottom),
            left: Math.max(r.left, box.left), right: Math.min(r.right, box.right) };
          seen.width = seen.right - seen.left;
          seen.height = seen.bottom - seen.top;
          return { ok: inside(canvas) && inside(seen) && seen.height >= 80,
            why: `canvas ${Math.round(canvas.top)}..${Math.round(canvas.bottom)}, chart ${Math.round(seen.top)}..${Math.round(seen.bottom)} of ${window.innerHeight}` };
        });
        // the charts never cover the readouts, parameters and links of the side column, nor the
        // article under the grid: at several scroll offsets of the page (or of the full-screen
        // container), no point inside their visible part hits the charts
        const covered = () => lp.evaluate(async () => {
          const box = document.fullscreenElement ?? document.scrollingElement;
          const hits = [];
          const span = box.scrollHeight - box.clientHeight;
          for (const y of [0, 400, 800, span / 2, span]) {
            box.scrollTop = Math.max(0, Math.min(span, y));
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            for (const el of document.querySelectorAll('#plate-view > :not(.plate-main):not(.plate-charts)')) {
              const s = el.getBoundingClientRect();
              const top = Math.max(s.top, 0);
              const bottom = Math.min(s.bottom, window.innerHeight);
              for (let i = 1; i < 8 && bottom > top && s.width > 0; i++) {
                for (let j = 1; j < 5; j++) {
                  const px = s.left + (s.width * j) / 5;
                  const py = top + ((bottom - top) * i) / 8;
                  if (document.elementFromPoint(px, py)?.closest('#charts')) hits.push(`scroll ${Math.round(box.scrollTop)}: (${Math.round(px)}, ${Math.round(py)})`);
                }
              }
            }
          }
          box.scrollTop = 0;
          return hits;
        });
        // over: the overlay starts at the canvas's top edge and ends inside the canvas
        const onCanvas = () => lp.evaluate(() => {
          const c = document.getElementById('stage').getBoundingClientRect();
          const o = document.getElementById('charts').getBoundingClientRect();
          const ok = o.top >= c.top - 1 && o.top <= c.top + 16 && o.bottom <= c.bottom + 1;
          return { ok, why: `overlay ${Math.round(o.top)}..${Math.round(o.bottom)}, canvas ${Math.round(c.top)}..${Math.round(c.bottom)}` };
        });
        for (const [si, route] of subjects.entries()) {
          const where = `${label} layout ${route.split('?')[0]}`;
          log(where);
          await lp.goto(`${base}${route}`, { waitUntil: 'load' });
          await lp.evaluate(() => localStorage.removeItem('chart-layout'));
          await lp.reload({ waitUntil: 'load' });
          const want = desktop ? 'beside' : 'below';
          if (await layoutOf() !== want) fail(where, `the default layout is ${await layoutOf()}, not ${want} at ${w}px`);
          if (!(await charted())) { fail(where, 'no chart was published'); continue; }
          for (const l of ['beside', 'over', 'below']) {
            await lp.click(`[data-layout-choice="${l}"]`);
            // the stage remounts at a new width after its 200 ms debounce; let it settle
            await lp.waitForTimeout(900);
            if (await layoutOf() !== l) fail(where, `choosing ${l} left the layout ${await layoutOf()}`);
            const pressed = await lp.getAttribute(`[data-layout-choice="${l}"]`, 'aria-pressed');
            if (pressed !== 'true') fail(where, `${l} is chosen but not aria-pressed`);
            if (!(await charted())) fail(where, `${l}: the chart is not drawn`);
            await overflow(lp, `${where} ${l}`);
            if (si === 0) await axe(lp, `${where} ${l}`);
            if (desktop && l !== 'below') {
              const t = await together();
              if (!t.ok) fail(where, `${l}: the canvas and the chart are not in view at once (${t.why})`);
            }
            if (l === 'over') {
              const o = await onCanvas();
              if (!o.ok) fail(where, `over: the overlay leaves the canvas (${o.why})`);
            }
            const hits = await covered();
            if (hits.length) fail(where, `${l}: the charts cover the side column at ${hits.length} point(s), first ${hits[0]}`);
            if (SHOTS && desktop && si === 0) await lp.screenshot({ path: join(SHOTS, `layout-${theme}-${l}.png`) });
          }
          // full screen (F) holds the canvas and its charts together
          if (desktop) {
            for (const l of ['beside', 'over']) {
              await lp.click(`[data-layout-choice="${l}"]`);
              await charted();
              await lp.evaluate(() => document.activeElement?.blur());
              // a loaded machine took 7.4 s to enter (2026-12-30), and an F pressed then ends it again
              if (!(await enterFull(lp, 'plate-view', READOUT_MS))) { fail(where, `${l}: F did not put the plate and its charts in full screen`); continue; }
              await lp.waitForTimeout(900);
              await charted();
              const t = await together();
              if (!t.ok) fail(where, `${l} in full screen: the canvas and the chart are not in view at once (${t.why})`);
              if (l === 'over') {
                const o = await onCanvas();
                if (!o.ok) fail(where, `over in full screen: the overlay leaves the canvas (${o.why})`);
              }
              const hits = await covered();
              if (hits.length) fail(where, `${l} in full screen: the charts cover the side column at ${hits.length} point(s), first ${hits[0]}`);
              const left = await leaveFull(lp);
              if (left) fail(where, `${l}: ${left}`);
            }
            const blind = si === 0 && await proveDropOut(lp, 'plate-view', READOUT_MS);
            if (blind) fail(where, blind);
          if (si > 0) continue;
          // over collapses to its header and opens again
          await lp.click('[data-layout-choice="over"]');
          const shown = (state) => lp.waitForSelector('#charts-body', { state, timeout: 5000 }).then(() => true, () => false);
          await lp.click('[data-charts-toggle]');
          if (!(await shown('hidden'))) fail(where, 'Hide left the charts over the canvas');
          await lp.click('[data-charts-toggle]');
          if (!(await shown('visible'))) fail(where, 'Show did not bring the charts back');
          // the choice is this browser's, so it survives a reload
          await lp.reload({ waitUntil: 'load' });
          if (await layoutOf() !== 'over') fail(where, `after a reload the layout is ${await layoutOf()}, not over`);
          // C cycles beside, over, below (once a chart exists: without one C does nothing)
          await charted();
          await lp.evaluate(() => document.activeElement?.blur());
          for (const next of ['below', 'beside', 'over']) {
            await lp.keyboard.press('c');
            if (await layoutOf() !== next) fail(where, `C gave ${await layoutOf()}, not ${next}`);
          }
          }
        }
        // a plate that publishes no chart has no layout to choose: no group, and C changes nothing
        // (at 1024..1279 px a change would remount the canvas for no chart at all)
        {
          const where = `${label} layout #/p/action-plan`;
          const url = `${base}#/p/action-plan?seed=4242`;
          await lp.goto(url, { waitUntil: 'load' });
          // a hash change keeps the previous page's canvas and readouts until this plate mounts:
          // wait for this plate's own canvas, not for any canvas
          const title = live.find((e) => e.id === 'action-plan')?.title ?? '';
          await lp.waitForFunction((t) => document.querySelector('#stage canvas')?.getAttribute('aria-label')?.startsWith(`${t}:`),
            title, { timeout: READOUT_MS, polling: 200 }).catch(() => fail(where, 'the plate did not mount'));
          await readout(lp, where, url);
          const hidden = await lp.waitForSelector('[data-layout-choice="beside"]', { state: 'hidden', timeout: 5000 })
            .then(() => true, () => false);
          if (!hidden) {
            const titles = await lp.evaluate(() => [...document.querySelectorAll('#charts h2')].map((x) => x.textContent).join(', '));
            fail(where, `the layout group shows on a plate without charts (charts: ${titles})`);
          }
          const before = await layoutOf();
          await lp.evaluate(() => document.activeElement?.blur());
          await lp.keyboard.press('c');
          if (await layoutOf() !== before) fail(where, `C changed the layout of a plate without charts to ${await layoutOf()}`);
        }
        // the plate's page itself: one row of controls on a phone, no reserved column without a chart
        await guarded(`${label} plate page`, () => auditPlatePage({ context: lc, base, label, page, fail, log, axe, desktop }));
        // a chart keeps its panel while its title changes, shows a single run, and no canvas text is cut
        await guarded(`${label} charts`, () => auditCharts({ context: lc, base, label, page, fail, log }));
        await guarded(`${label} chart words`, () => auditChartWords({ context: lc, base, label, page, fail, log, theme, desktop, labs: labs.map((l) => l.id).filter((id) => id !== 'sorting') }));
        await lc.close();
      }

      // offline (docs/ARCHITECTURE.md#offline): the first visit installs the service worker; then
      // the context goes offline and the site's own server stops, so a cold reload has nothing but
      // the worker's cache: the landing page, a plate on the wasm kernels and a livebook on the lab
      // module render with readouts and no console error. Its own context and server, so no other
      // section runs under this worker or without the network.
      lap(label, 'offline');
      if (alone('offline', label)) {
        const where = `${label} offline`;
        log(where);
        const { srv, url: ob } = await listen();
        const oc = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, reducedMotion: 'no-preference' });
        await oc.addInitScript((t) => localStorage.setItem('color-theme', t), theme);
        const op = await page(oc, where);
        const until = (fn, arg, timeout = READOUT_MS) => op.waitForFunction(fn, arg, { timeout, polling: 200 }).then(() => true, () => false);
        // the route pages are left again and again: a plate in 2D
        const page2d = live.find((e) => e.id === 'binary-search') ?? live[0];
        const plate = live.find((e) => e.id === 'maze-runner') ?? live.find((e) => e.id === 'pathfinding-compare') ?? live[0];
        try {
          await op.goto(ob, { waitUntil: 'load' });
          const revision = readFileSync(join(DIST, 'revision.txt'), 'utf8').trim();
          const installed = await op.evaluate(async (ms) => {
            const timeout = new Promise((r) => setTimeout(() => r(null), ms));
            const reg = await Promise.race([navigator.serviceWorker.ready, timeout]);
            if (!reg) return null;
            if (!navigator.serviceWorker.controller) {
              await Promise.race([new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })), timeout]);
            }
            const names = await caches.keys();
            const urls = Object.fromEntries(await Promise.all(names.map(async (n) => [n, (await (await caches.open(n)).keys()).map((q) => new URL(q.url).pathname.slice(1))])));
            return { scope: reg.scope, controlled: Boolean(navigator.serviceWorker.controller), names, urls };
          }, 120000);
          if (!installed) throw new Error('no service worker became active');
          if (installed.scope !== ob) fail(where, `the worker's scope is ${installed.scope}, not the base ${ob}`);
          if (!installed.controlled) fail(where, 'the worker does not control the page');
          const own = `algoglyph-offline-${revision}`;
          const cached = installed.urls[own] ?? [];
          if (!installed.names.includes(own)) fail(where, `no cache ${own}: ${installed.names.join(', ')}`);
          // every file the worker lists: the landing page alone reads contracts, and the Czech pages
          // open from cs/index.html, so the assets by themselves are not an installed site
          const missing = precacheList(distFiles(DIST)).filter((f) => !cached.includes(f));
          // the install holds the shell only; the active worker fetches the rest by itself, and the
          // reader may lose the network once it has: every listed file must arrive with no further visit
          const late = missing.length ? await op.evaluate(async ({ name, want, ms }) => {
            const end = Date.now() + ms;
            for (;;) {
              const held = new Set((await (await caches.open(name)).keys()).map((q) => new URL(q.url).pathname.slice(1)));
              const left = want.filter((f) => !held.has(f));
              if (!left.length || Date.now() > end) return left;
              await new Promise((r) => setTimeout(r, 250));
            }
          }, { name: own, want: missing, ms: 120000 }) : [];
          if (late.length) fail(where, `${late.length} file(s) not cached: ${late.slice(0, 5).join(', ')}`);
          if (cached.includes('sw.js')) fail(where, 'the worker precached itself');
          // a plate with a package, its code never read here: the page says so, asks for nothing (a failed
          // request is a console error, which fails the section) and opens the code by itself once the
          // network is back; read then, it opens without a network on the route pages below (issue #215)
          await oc.setOffline(true);
          await op.goto(`${ob}#/p/${page2d.id}`);
          const told = await until(() => /You are offline/.test(document.querySelector('[data-try-away]')?.textContent ?? ''));
          if (!told) fail(where, `#/p/${page2d.id} does not say that its code waits for the network`);
          await oc.setOffline(false);
          const shell = () => !!document.querySelector('[data-try-shell] [data-shell]') && !document.querySelector('[data-try-away]');
          if (!(await until(shell))) fail(where, `#/p/${page2d.id} does not open its code once the network is back`);
          await rest(op);
          await op.goto(ob, { waitUntil: 'load' });
          await new Promise((r) => { srv.close(r); srv.closeAllConnections(); });
          await oc.setOffline(true);
          // the landing page, reloaded cold
          await op.reload({ waitUntil: 'load' });
          // a thumbnail draws when it comes into view, and on a phone the first one lies below the fold
          await until(() => document.querySelector('main [data-thumb]'));
          await op.evaluate(() => document.querySelector('main [data-thumb]')?.scrollIntoView());
          if (!(await until(() => document.querySelectorAll('[data-journey]').length > 0
            && [...document.querySelectorAll('main [data-thumb] img')].some((i) => i.getAttribute('src')?.startsWith('data:image'))))) {
            fail(where, 'the landing page rendered no journey or thumbnail offline');
          }
          // a page of a route is the app's route offline, in the page's own language, and it draws there
          for (const [dir, lang] of [['', 'en'], ['cs/', 'cs']]) {
            await op.goto(`${ob}${dir}p/${page2d.id}/`, { waitUntil: 'load' });
            const want = `${ob}${dir}#/p/${page2d.id}`;
            // the plate adds its seed to the address by itself
            if (!(await until((u) => location.href.replace(/\?seed=\d+$/, '') === u, want))) fail(where, `${dir}p/${page2d.id}/ led to ${op.url()}, not ${want}`);
            const said = await op.evaluate(() => document.documentElement.lang);
            if (said !== lang) fail(where, `${dir}p/${page2d.id}/ opened a page in ${said}`);
            await readout(op, `${where} ${dir}p/${page2d.id}/`, want);
            if (!(await until(shell))) fail(where, `${dir}p/${page2d.id}/ does not open the code read before`);
            await rest(op);
          }
          // the livebooks: the index reads capabilities.json, the laboratory computes on the lab
          await op.goto(`${ob}#/book`);
          await op.reload({ waitUntil: 'load' });
          if (!(await until(() => document.querySelectorAll('[data-capability]').length >= 6))) {
            // the grid says why: still reading the manifest, or the error it could not read it with
            const said = await op.evaluate(() => document.querySelector('[data-smart-cells]')?.textContent?.trim() ?? 'no grid');
            fail(where, `#/book lists no Smart Cells offline: ${said.slice(0, 160)}`);
          }
          await op.goto(`${ob}#/book/pathfinding-laboratory`);
          await op.reload({ waitUntil: 'load' });
          if (!(await until(() => document.querySelectorAll('[data-cell]').length > 0))) fail(where, 'the laboratory did not open offline');
          await op.click('[data-evaluate-all]');
          if (!(await until(() => {
            const cells = [...document.querySelectorAll('[data-cell]')];
            return cells.length > 0 && cells.every((c) => c.dataset.status === 'evaluated');
          }, null, 120000))) fail(where, 'the laboratory did not evaluate offline');
          if (!(await op.evaluate(() => document.querySelectorAll('[data-assertion]').length))) fail(where, 'the laboratory published no assertion offline');
          await overflow(op, where);
          // last, for nothing leaves it: the 3D plate, reloaded cold on its own route. The software
          // renderer owes its frames for longer than a navigation waits, paused or not
          const plateUrl = `${ob}#/p/${plate.id}`;
          await op.goto(plateUrl);
          await op.reload({ waitUntil: 'load' });
          await readout(op, `${where} ${plate.id}`, plateUrl);
        } catch (e) {
          // with the address it was on its way to, and the one it stood at
          fail(where, `stopped: ${e.message.split('\n')[0]} ${/navigating to "[^"]*"/.exec(e.message)?.[0] ?? ''} at ${op.url()}`);
        }
        await oc.close();
        if (srv.listening) srv.close();
      }
      lap(label, 'live');
      // update (issue #108): a returning reader's reload of a new build is answered by the new
      // build's worker; once per run, its own contexts and server (scripts/lib/audit-update.mjs)
      if (section('update') && first && theme === 'dark' && !desktop) {
        await auditUpdate({ browser, serve: serveDist, dist: DIST, label, page, fail, log, width: w, height: h, theme });
      }
      // ways no other section takes (scripts/lib/audit-ways.mjs), once per run
      if (section('ways') && first && theme === 'dark' && desktop) {
        await auditWays({ browser, base, label, fail, cover, log, plate: 'binary-search', rounds: 'bitonic-sort', lab: labs.find((l) => l.entries.includes('bitonic-sort'))?.id });
      }
      // the live inputs (scripts/lib/audit-live-input.mjs): real pointer moves and arrows
      if (section('live') && theme === 'dark') {
        await guarded(`${label} live`, () => auditLiveInput({ context, base, label, page, fail, axe, overflow, log, entries: share(liveInputs), desktop }));
      }
      lap(label, 'inputs');
      // what every plate says it takes, done by a real pointer and real keys (scripts/lib/audit-inputs.mjs, #69)
      if (section('inputs') && theme === 'dark' && desktop) {
        await guarded(`${label} inputs`, () => auditInputs({ browser, base, label, page, fail, log, entries: model.entries, share, viewport: { width: w, height: h }, theme, readoutMs: READOUT_MS }));
      }
      lap(label, 'camera');
      // a camera frame for a plate's declared input (#70): Chromium's fake device in every pass,
      // the denied, missing, unsupported, dark and silent cameras in the dark desktop one
      if (alone('camera', label)) {
        await guarded(`${label} camera`, () => auditCamera({ chromium, channel, base, label, page, fail, axe, overflow, log, theme, viewport: { width: w, height: h }, full: theme === 'dark' && desktop, readoutMs: READOUT_MS }));
      }
      lap(label, 'arm');
      // a plate that reads the reader's arm from the live camera (ADR 0037, #72, #71): a clip the
      // section draws, played as Chromium's camera; every state and way out in the dark desktop pass
      if (alone('arm', label)) {
        await guarded(`${label} arm`, () => auditArm({ chromium, channel, base, label, page, fail, axe, overflow, log, theme, viewport: { width: w, height: h }, full: theme === 'dark' && desktop, readoutMs: READOUT_MS, shots: SHOTS }));
      }
      lap(label, 'workflow');
      if (alone('workflow', label)) {
        await guarded(`${label} workflow`, () => auditWorkflow({ browser, context, base, label, desktop, theme, page, fail, axe, overflow, log, shots: SHOTS }));
      }
      lap(label, 'install');
      if (alone('install', label)) {
        await guarded(`${label} install`, () => auditInstall({ context, base, label, page, fail, axe, overflow, log, dist: DIST }));
      }
      lap(label, 'landing');
      if (alone('landing', label)) {
        await guarded(`${label} landing`, () => auditLanding({ browser, context, base, label, page, fail, axe, overflow, log, shots: SHOTS, theme, width: w, model }));
      }
      lap(label, 'doctrine');
      // every "Where to start" card leads somewhere that leads on (scripts/lib/audit-journeys.mjs, I018)
      if (section('journeys') && first) {
        if (theme === 'dark' && desktop) await journeysControl(context, fail);
        await auditJourneys({ context, base, label, page, fail, log, width: w });
      }
      // the doctrine section (rule project.doctrine-gate): every route the site's links reach, judged
      // for motion, 3D, target size, labels, dead links and axe; a planted page proves it refuses
      if (section('doctrine')) {
        if (first) await doctrineControl(context, fail);
        await routesOnce(context, label);
        await auditDoctrine({ context, base, label, page, fail, axe, log, routes: doctrineRoutes, share, phone: !desktop });
      }
      lap(label, 'certified');
      if (alone('certified', label)) {
        await guarded(`${label} certified`, () => auditCertified({ browser, context, base, label, page, fail, axe, overflow, log, theme, width: w, full: desktop && theme === 'dark' }));
      }
      lap(label, 'ide');
      if (alone('ide', label)) {
        await guarded(`${label} ide`, () => auditIde({ browser, context, base, label, page, fail, axe, overflow, log, shots: SHOTS, theme, width: w, sample: IDE_SAMPLE, rev: REV }));
      }
      lap(label, 'sources');
      if (alone('sources', label)) {
        await guarded(`${label} sources`, () => auditSources({ context, base, label, page, fail, axe, overflow, log, model, desktop }));
      }
      lap(label, 'coverage');
      // the capability coverage page (scripts/lib/audit-capability-coverage.mjs, issue #75)
      if (alone('coverage', label)) {
        await guarded(`${label} coverage`, () => auditCapabilityCoverage({ context, base, label, page, fail, axe, overflow, log, model, desktop }));
      }
      lap(label, 'contract');
      // dealt to the parts: walked whole in one part it took 990 s and later crashed (job 160394994141 has the time)
      if (section('contract')) {
        await guarded(`${label} contract`, () => auditContract({ context, base, label, page, fail, axe, overflow, log, shots: SHOTS, theme, width: w, ids: share(contractSample()) }));
      }
      lap(label, 'i18n');
      // dealt to the parts, like the contracts: whole in one part it took 1545 s and its tab crashed (run 52944326686)
      if (section('i18n')) {
        await guarded(`${label} i18n`, () => auditI18n({ context, base, label, page, fail, axe, overflow, log, shots: SHOTS, theme, width: w, ids: share(optedIn(process.cwd())) }));
      }
      lap(label, 'targets');
      // a finger's targets, a field's text and the page's width on a phone (rule
      // project.one-control-one-code-block): one page of every kind, in Czech too, with all that opens
      if (!desktop && alone('targets', label)) {
        await guarded(`${label} targets`, () => auditTargets({ context, base, label, page, fail, log }));
      }
      lap(label, 'phone');
      // a plate of every wing under a thumb, its full screen both ways, the top bar from 360 to 1024 px
      if (!desktop && alone('phone', label)) {
        const wings = model.roots.map((r) => live.find((e) => e.path[0] === r)?.id).filter(Boolean);
        await guarded(`${label} phone`, () => auditPhone({ browser, base, theme, label, page, fail, axe, log, readout, entries: wings }));
      }
      lap(label, 'json');
      // the JSON view on the site's JSON surfaces (scripts/lib/audit-json.mjs)
      if (alone('json', label)) {
        await guarded(`${label} json`, () => auditJson({ browser, context, base, label, page, fail, axe, overflow, log, theme, width: w, sample: IDE_SAMPLE, shots: SHOTS }));
      }
      lap(label, '');
      await context.close();
    }
  }
  console.log(`audit-ui: ${N > 1 ? `shard ${SHARD} of ` : ''}${live.length} plates, ${labs.length} lab(s), ${figures.length} figure page(s), ${model.roots.length} wings, 2 themes, 2 widths`);
} finally {
  await browser.close();
  server.close();
}

if (retried.length) {
  console.log(`audit-ui: ${retried.length} page(s) opened again after a missed wait: ${retried.join(', ')}`);
  if (retried.length > MAX_RETRIES) fail('run', `${retried.length} retries, more than browser.max_retries ${MAX_RETRIES}: the machine or the site is too slow to judge`);
}
if (failures.length) {
  for (const f of failures) console.error(`FAIL ${f}`);
  console.error(`audit-ui: ${failures.length} failure(s)`);
  process.exit(1);
}
console.log('audit-ui: ok');
