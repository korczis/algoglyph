#!/usr/bin/env node
// The MCP routes in a real browser (ADR 0018): the site publishes its MCP server as files derived
// from the registry, and its service worker answers `POST <base>/mcp` with the lab module, byte for
// byte what `algoglyph capabilities mcp` answers.
//
//   node scripts/mcp-routes-check.mjs [--dist dist]        the built site, served on 127.0.0.1
//   node scripts/mcp-routes-check.mjs --url <base url>     a deployed site (the Pages verify job)
//   ... [--native <algoglyph binary>]                      the reference is the binary itself
//   ... [--shots <dir>]                                    screenshots of #/mcp, 390 and 1440 px, both themes
//
// The reference is the native server, never the page: the binary with --native, else the lab
// module the site serves (found in its service worker's precache list) instantiated here in Node,
// which runs the native server's code. It checks:
//   - static: every route file is what src/mcp-routes/routes.ts derives from the site's own lab
//     module and revision (reproducible, byte for byte); tools.json is the reference's tools/list
//     result byte for byte; each tool file carries each example of its capability with the
//     reference's reply line verbatim; the card names the reference's server, the site's revision,
//     its lab module and every tool; .well-known/mcp.json and mcp/server.json are one file;
//   - dynamic, in Chromium: once the service worker controls the page, POST <base>/mcp answers
//     initialize, ping, tools/list, every example of every tool, the kernels' reference fixtures,
//     an invalid request, an unknown tool, a refused revision, a legacy client's messages (sent
//     before its handshake) and a parse error with the reference's line, byte for
//     byte, under the worker's x-algoglyph-mcp header; a notification gets 202 and no body;
//     GET gives the card, a GET for an event stream and a DELETE get 405;
//   - the #/mcp page, driven by clicks: it lists every tool, loads a tool's examples, calls it and
//     edited arguments through the route, and shows the reference's reply, ran locally;
//   - mcp/ and cs/mcp/ at 390 px: each tool's name, title and description inside the screen.
// Exit 1 on any finding, 2 on bad use. AUDIT_CHANNEL names a browser channel as for audit-ui.mjs.
import { discovery, headers, LEGACY, PROTOCOL, request } from './lib/mcp.mjs';
import { productionFile } from './lib/production-fetch.mjs';
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createInterface } from 'node:readline';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { SITE } from '../src/core/site.ts';
import { installLine } from '../src/mcp/manifest.ts';
import { commandBlock } from './lib/highlight.mjs';
import { czechWords } from './lib/tool-words.mjs';
import {
  ANSWERED_BY, CARD_FILE, INDEX_FILE, MCP_ENDPOINT, ROUTES_SCHEMA, SERVER_FILE, TOOLS_FILE, rawResult, routeFiles, rpc, toolFile,
} from '../src/mcp-routes/routes.ts';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const URL_ARG = opt('--url', '');
const DIST = resolve(opt('--dist', 'dist'));
const NATIVE = opt('--native', '');
const SHOTS = opt('--shots', '');
const log = (msg) => console.log(`mcp-routes-check: ${msg}`);
const failures = [];
const fail = (what) => failures.push(what);
const check = (ok, what) => { if (!ok) fail(what); };

let server = null;
let base = URL_ARG;
if (!base) {
  if (!existsSync(join(DIST, 'index.html'))) {
    console.error(`mcp-routes-check: ${DIST}/index.html missing; run npx vite build first, or pass --url`);
    process.exit(2);
  }
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
  // as Pages serves: a file, a directory's index.html, else 404 (a POST reaches no server: 405)
  server = createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'content-type': 'text/html' });
      res.end('<html>405 Not Allowed</html>');
      return;
    }
    const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    let file = join(DIST, path);
    if (file.startsWith(DIST) && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!file.startsWith(DIST) || !existsSync(file)) {
      res.writeHead(404, { 'content-type': 'text/html' });
      res.end('<html>404</html>');
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  // the native runs below hold this process longer than Node's 5 s idle limit, and the next fetch
  // would reuse a connection the server had closed (ECONNRESET)
  server.keepAliveTimeout = 0;
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
}
if (!base.endsWith('/')) base += '/';
const get = productionFile(base);
log(`site ${base}`);

// --- the reference: the binary, or the native server's code in the lab module this site serves --
const sw = await get('sw.js');
const labPath = sw.match(/assets\/algoglyph_lab-[A-Za-z0-9_-]+\.wasm/)?.[0];
if (!labPath) {
  console.error('mcp-routes-check: the service worker names no algoglyph_lab wasm');
  process.exit(1);
}
const labBytes = await get(labPath, 'bytes');
const labExports = new WebAssembly.Instance(new WebAssembly.Module(labBytes), {}).exports;
/** One request to the lab module ({"op":…} → its envelope), as src/core/capability-host.ts asks it. */
const labAsk = (request) => {
  const bytes = new TextEncoder().encode(request);
  const at = labExports.ag_lab_input(bytes.length);
  if (at) new Uint8Array(labExports.memory.buffer, at, bytes.length).set(bytes);
  const len = labExports.ag_lab_run(bytes.length);
  return new TextDecoder().decode(new Uint8Array(labExports.memory.buffer, labExports.ag_lab_output(), len));
};
/** The line `algoglyph capabilities mcp` writes for one line, from the lab module. */
const lab = {
  reply(line) {
    const envelope = JSON.parse(labAsk(JSON.stringify({ op: 'mcp', line })));
    if (!envelope.ok) throw new Error(`the lab refused an MCP line: ${envelope.error.message}`);
    return envelope.result.reply;
  },
};
/** The reference's line for one request line (null for none). */
let reference = async (line) => lab.reply(line);
let closeNative = () => {};
if (NATIVE) {
  const child = spawn(NATIVE, ['capabilities', 'mcp'], { stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  closeNative = () => child.stdin.end();
  // the binary answers in order; a notification has no line, so it is never asked for one
  reference = async (line) => {
    let msg = null;
    try { msg = JSON.parse(line); } catch { /* the binary answers a parse error */ }
    child.stdin.write(`${line}\n`);
    if (msg && typeof msg === 'object' && !Array.isArray(msg) && !('id' in msg)) return lab.reply(line);
    return (await lines.next()).value;
  };
  const listed = await reference(rpc(1, 'tools/list'));
  if (listed !== lab.reply(rpc(1, 'tools/list'))) {
    console.error(`mcp-routes-check: --native ${NATIVE}: tools/list is not the site's lab module's; build it from this tree`);
    process.exit(1);
  }
  log(`reference: ${NATIVE} capabilities mcp`);
} else {
  log(`reference: ${labPath} (the native server's code; pass --native for the binary)`);
}

// --- the static routes ------------------------------------------------------------------------------
const revision = (await get('revision.txt')).trim();
const html = await get('');
const manifest = JSON.parse(await get('capabilities.json'));
const examples = Object.fromEntries(JSON.parse(labAsk(JSON.stringify({ op: 'manifest' })))
  .result.capabilities.map((c) => [c.id.replaceAll('.', '_'), c.examples ?? []]));
const css = (await get(INDEX_FILE)).match(/href="\.\.\/(assets\/index-[^"]+\.css)"/)?.[1] ?? '';
check(css && html.includes(css), `${INDEX_FILE} links ${css || 'no stylesheet'}, which the page does not use`);
const want = routeFiles(lab, { revision, site: SITE, lab: labPath, install: installLine(SITE), examples, css, code: commandBlock, words: czechWords() });
const served = {};
for (const file of Object.keys(want)) {
  try {
    served[file] = await get(file);
  } catch (e) {
    fail(`${file}: ${e.message}`);
    continue;
  }
  check(served[file] === want[file], `${file}: not what the routes derive from this site's lab module and revision`);
}
const toolsLine = await reference(rpc(2, 'tools/list'));
check(served[TOOLS_FILE] === `${rawResult(toolsLine, 2)}\n`, `${TOOLS_FILE}: not the reference's tools/list result, byte for byte`);
const tools = JSON.parse(rawResult(toolsLine, 2)).tools;
const card = JSON.parse(served[CARD_FILE] ?? '{}');
const init = discovery(JSON.parse(rawResult(await reference(rpc(1, 'server/discover')), 1)));
check(card.schema === ROUTES_SCHEMA, `${CARD_FILE}: schema ${card.schema}`);
check(card.name === init.serverInfo.name && card.version === init.serverInfo.version && card.protocolVersion === init.protocolVersion,
  `${CARD_FILE}: names ${card.name} ${card.version} ${card.protocolVersion}; the server is ${init.serverInfo.name} ${init.serverInfo.version} ${init.protocolVersion}`);
check(card.revision === revision, `${CARD_FILE}: revision ${card.revision}, the site's is ${revision}`);
check(card.lab === labPath, `${CARD_FILE}: lab ${card.lab}, the worker's is ${labPath}`);
check(card.tools?.count === tools.length && JSON.stringify(card.tools?.names) === JSON.stringify(tools.map((t) => t.name)),
  `${CARD_FILE}: lists ${card.tools?.count} tools, the server ${tools.length}`);
check(served[SERVER_FILE] === served[CARD_FILE], `${SERVER_FILE} is not ${CARD_FILE}`);
check(JSON.stringify(tools.map((t) => t.name)) === JSON.stringify(manifest.capabilities.map((c) => c.id.replaceAll('.', '_'))),
  'the tools are not the capabilities of capabilities.json, in order');
let embedded = 0;
for (const t of tools) {
  const file = served[toolFile(t.name)] ?? '';
  const exs = manifest.capabilities.find((c) => c.id.replaceAll('.', '_') === t.name)?.examples ?? [];
  check(JSON.stringify(JSON.parse(file || '{}').tool) === JSON.stringify(t), `${toolFile(t.name)}: the tool is not the server's entry`);
  for (const [i, ex] of exs.entries()) {
    const line = rpc(i + 1, 'tools/call', { name: t.name, arguments: ex.input });
    check(file.includes(`"request":${line},"response":${await reference(line)}`),
      `${toolFile(t.name)}: example ${ex.name} does not carry the reference's reply line verbatim`);
    embedded++;
  }
}
log(`static: ${Object.keys(want).length} files (card, server.json, tools.json, ${tools.length} tool files, index) reproduce; ${embedded} example replies are the reference's bytes`);

// --- the dynamic route, in a browser ----------------------------------------------------------------
const fixture = (path) => JSON.parse(readFileSync(`crates/algoglyph-kernels/fixtures/${path}`, 'utf8'));
const requests = [
  ['server/discover', rpc(1, 'server/discover')],
  ['initialize', JSON.stringify({
    jsonrpc: '2.0', id: 4, method: 'initialize',
    params: {
      protocolVersion: LEGACY, capabilities: {},
      clientInfo: { name: 'mcp-routes-check', version: '1' },
    },
  })],
  ['notifications/initialized', JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })],
  ['tools/list', rpc(3, 'tools/list')],
  ['ping, which 2026-07-28 removed', rpc(5, 'ping'), 404],
  ['an unsupported revision', rpc(6, 'tools/list').replaceAll(PROTOCOL, '1900-01-01'), 400],
  ...[['ping'], ['tools/list'], ['tools/call', { name: 'algoglyph_euclid-gcd', arguments: { a: 1071, b: 462 } }],
    ['tools/call', { name: 'algoglyph_no_such_tool', arguments: {} }]].map(([method, params], i) =>
    [`a legacy ${method} ${params?.name ?? ''}`, JSON.stringify({ jsonrpc: '2.0', id: 7 + i, method, params })]),
];
let id = 20;
for (const c of manifest.capabilities) {
  for (const ex of c.examples ?? []) requests.push([`${c.id} example ${ex.name}`, rpc(id++, 'tools/call', { name: c.id.replaceAll('.', '_'), arguments: ex.input })]);
}
requests.push(
  ['pathfinding reference', rpc(id++, 'tools/call', { name: 'algoglyph_pathfinding_compare', arguments: fixture('pathfinding/reference.json') })],
  ['pathfinding trace', rpc(id++, 'tools/call', { name: 'algoglyph_pathfinding_compare', arguments: { ...fixture('pathfinding/reference.json'), detail: 'trace' } })],
  ['one-euro reference', rpc(id++, 'tools/call', { name: 'algoglyph_filter_one-euro', arguments: fixture('one-euro/reference.json') })],
  ['maze reference', rpc(id++, 'tools/call', { name: 'algoglyph_maze_generate', arguments: fixture('maze/reference.json') })],
  ['fm-receive reference', rpc(id++, 'tools/call', { name: 'algoglyph_dsp_fm-receive', arguments: fixture('dsp-fm-receive/reference.json') })],
  ['fir-design reference', rpc(id++, 'tools/call', { name: 'algoglyph_dsp_fir-design', arguments: fixture('dsp-fir-design/reference.json') })],
  ['spectrum reference', rpc(id++, 'tools/call', { name: 'algoglyph_dsp_spectrum', arguments: fixture('dsp-spectrum/reference.json') })],
  ['mode-s reference', rpc(id++, 'tools/call', { name: 'algoglyph_dsp_mode-s', arguments: fixture('dsp-mode-s/reference.json') })],
  ['ook-bursts reference', rpc(id++, 'tools/call', { name: 'algoglyph_dsp_ook-bursts', arguments: fixture('dsp-ook-bursts/reference.json') })],
  ...['modulations', 'modem-symbols', 'modem-audio', 'modem-echo'].map((n) => [`${n} reference`, rpc(id++, 'tools/call', { name: `algoglyph_dsp_${n}`, arguments: fixture(`dsp-${n}/reference.json`) })]),
  ['an invalid request', rpc(id++, 'tools/call', { name: 'algoglyph_pathfinding_compare', arguments: { grid: 'x' } })],
  ['an unknown tool', rpc(id++, 'tools/call', { name: 'algoglyph_no_such_tool', arguments: {} })],
  ['a parse error', 'not json', 400],
);

const channel = process.env.AUDIT_CHANNEL ?? '';
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(120_000);
  let expect405 = false;
  let expectedRefusals = 0;
  page.on('console', (m) => {
    // the 405s this check asks for below are the browser's to log, not the site's errors
    if (expectedRefusals > 0 && m.type() === 'error' &&
        /40[04]/.test(m.text()) && m.location().url === base + MCP_ENDPOINT) {
      expectedRefusals--;
      return;
    }
    if (m.type() === 'error' && !(expect405 && m.text().includes('405'))) fail(`console error: ${m.text()}`);
  });
  page.on('pageerror', (e) => fail(`page error: ${e.message}`));
  await page.goto(base);
  log(`browser ${browser.version()}`);
  // the worker installs (precaching the build) and claims the page
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 180_000 });
  const script = await page.evaluate(() => navigator.serviceWorker.controller.scriptURL);
  check(script === `${base}sw.js`, `the page is controlled by ${script}`);

  expectedRefusals = requests.filter(([, , status]) => status).length;
  // Sent last to first, so the legacy calls arrive before the handshake: HTTP keeps no session.
  const answers = await page.evaluate(async ({ url, lines, header }) => {
    const out = [];
    for (const [body, headers] of lines) {
      const t0 = performance.now();
      const res = await fetch(url, { method: 'POST', body, headers });
      out.push({ status: res.status, text: await res.text(), by: res.headers.get(header) ?? '', ms: performance.now() - t0 });
    }
    return out;
  }, { url: `${base}${MCP_ENDPOINT}`, lines: requests.toReversed().map(([, body]) => {
    if (body === 'not json') return [body, { 'content-type': 'application/json' }];
    const message = JSON.parse(body);
    return [body, message.params?._meta ? headers(message) : {
      'content-type': 'application/json', 'MCP-Protocol-Version': LEGACY,
    }];
  }), header: ANSWERED_BY });
  answers.reverse();
  let equal = 0;
  let accepted = 0;
  let ms = 0;
  for (const [i, [what, line, expected = 200]] of requests.entries()) {
    const a = answers[i];
    ms += a.ms;
    check(a.by.startsWith('service-worker') && a.by.includes(labPath), `POST ${what}: answered by '${a.by}', not the worker's lab module`);
    const ref = await reference(line);
    if (ref === null) {
      check(a.status === 202 && a.text === '', `POST ${what}: ${a.status} '${a.text.slice(0, 80)}', a notification gets 202 and no body`);
      if (a.status === 202) accepted++;
    } else {
      check(a.status === expected && a.text === ref,
        `POST ${what}: HTTP ${a.status}, expected ${expected}. Reply: ${a.text.slice(0, 160)}`);
      if (a.status === expected && a.text === ref) equal++;
    }
  }
  log(`dynamic: POST ${MCP_ENDPOINT} answered ${requests.length} requests in the service worker, ${equal} replies byte-equal to the reference, ${accepted} notification accepted (202), ${(ms / requests.length).toFixed(1)} ms each on average`);

  const mismatch = request(1, 'tools/call', { name: 'algoglyph_euclid-gcd', arguments: { a: 1, b: 1 } });
  expectedRefusals++;
  const crossed = await page.evaluate(async ({ url, body, h }) => {
    const res = await fetch(url, { method: 'POST', body, headers: { ...h, 'Mcp-Name': 'algoglyph_quicksort' } });
    return { status: res.status, code: (await res.json()).error?.code };
  }, { url: `${base}${MCP_ENDPOINT}`, body: JSON.stringify(mismatch), h: headers(mismatch) });
  check(crossed.status === 400 && crossed.code === -32020,
    `POST with another Mcp-Name: HTTP ${crossed.status}, code ${crossed.code}, not 400 and -32020`);

  expect405 = true;
  const other = await page.evaluate(async ({ url, header }) => {
    const card = await fetch(url);
    const stream = await fetch(url, { headers: { accept: 'text/event-stream' } });
    const del = await fetch(url, { method: 'DELETE' });
    return { card: { status: card.status, text: await card.text(), by: card.headers.get(header) }, stream: stream.status, del: del.status };
  }, { url: `${base}${MCP_ENDPOINT}`, header: ANSWERED_BY });
  expect405 = false;
  check(other.card.status === 200 && other.card.text === served[CARD_FILE] && other.card.by?.startsWith('service-worker'),
    `GET ${MCP_ENDPOINT}: ${other.card.status}, not the server card from the worker`);
  check(other.stream === 405, `GET ${MCP_ENDPOINT} for an event stream: ${other.stream}, not 405`);
  check(other.del === 405, `DELETE ${MCP_ENDPOINT}: ${other.del}, not 405`);
  log(`dynamic: GET ${MCP_ENDPOINT} gives the card; an event stream and DELETE get 405`);

  // --- the #/mcp page, by clicks -------------------------------------------------------------------
  const go = async (p) => {
    await p.goto(`${base}#/mcp`);
    await p.locator('[data-mcp-status="ready"]').waitFor();
  };
  await page.locator('[data-nav-mcp]').first().evaluate((a) => a.click());
  await page.locator('[data-mcp-status="ready"]').waitFor();
  const options = await page.locator('[data-mcp-tool] option').evaluateAll((os) => os.map((o) => o.value));
  check(JSON.stringify(options) === JSON.stringify(tools.map((t) => t.name)), `#/mcp lists ${options.length} tools, the server ${tools.length}`);
  const pick = 'algoglyph_euclid-gcd';
  await page.locator('[data-mcp-tool]').selectOption(pick);
  await page.waitForFunction((t) => location.hash === `#/mcp?tool=${t}`, pick);
  // the examples come from the tool's own file, after the address has changed: wait for them, then judge
  const wanted = examples[pick].map((e) => e.name);
  const shownExamples = () => page.locator('[data-mcp-example]').evaluateAll((bs) => bs.map((b) => b.dataset.mcpExample));
  const exampleNames = async () => {
    await page.waitForFunction((w) => JSON.stringify([...document.querySelectorAll('[data-mcp-example]')].map((b) => b.dataset.mcpExample)) === w,
      JSON.stringify(wanted), { timeout: 20_000 }).catch(() => {});
    return shownExamples();
  };
  let names = await exampleNames();
  check(JSON.stringify(names) === JSON.stringify(wanted), `#/mcp: ${pick} shows examples ${names.join(' ')}`);
  // a slow file of a tool chosen before does not replace the examples of the tool chosen after it
  const slow = 'algoglyph_maze_generate';
  await page.evaluate((name) => {
    const real = window.fetch;
    window.fetch = async (...a) => {
      const res = await real(...a);
      if (String(a[0]).includes(`${name}.json`)) {
        await new Promise((r) => { window.releaseSlow = r; });
        window.fetch = real;
        setTimeout(() => { window.slowDone = true; }, 300);
      }
      return res;
    };
  }, slow);
  await page.locator('[data-mcp-tool]').selectOption(slow);
  await page.waitForFunction(() => !!window.releaseSlow);
  check((await shownExamples()).length === 0, '#/mcp shows the last tool\'s examples while the next tool\'s load');
  await page.locator('[data-mcp-tool]').selectOption(pick);
  await exampleNames();
  await page.evaluate(() => window.releaseSlow());
  await page.waitForFunction(() => window.slowDone === true);
  names = await shownExamples();
  check(JSON.stringify(names) === JSON.stringify(wanted), `#/mcp: a late reply for ${slow} replaced the examples of ${pick}: ${names.join(' ')}`);
  // a page that failed here is asked again, so that the rest is judged and not waited for
  if (JSON.stringify(names) !== JSON.stringify(wanted)) {
    await page.locator('[data-mcp-tool]').selectOption(slow);
    await page.locator('[data-mcp-tool]').selectOption(pick);
    await exampleNames();
  }
  /** Click Call and hold the page's request and response to the reference. */
  const callAndCompare = async (label) => {
    // the request and the response are JSON views (src/ui/json-view.ts): data-json is the value whole
    const before = await page.locator('[data-mcp-request]').getAttribute('data-json');
    await page.locator('[data-mcp-call]').click();
    await page.waitForFunction((b) => document.querySelector('[data-mcp-request]')?.getAttribute('data-json') !== b, before);
    await page.locator('[data-mcp-local="true"]').waitFor();
    const sent = await page.locator('[data-mcp-request]').getAttribute('data-json');
    const shown = JSON.parse(await page.locator('[data-mcp-response]').getAttribute('data-json'));
    const ref = JSON.parse(await reference(sent));
    check(JSON.stringify(shown) === JSON.stringify(ref), `#/mcp ${label}: the response shown is not the reference's`);
    check(Number(await page.locator('[data-mcp-latency]').getAttribute('data-mcp-latency')) >= 0, `#/mcp ${label}: no latency`);
    return ref;
  };
  await page.locator(`[data-mcp-example="${examples[pick].at(-1).name}"]`).click();
  await callAndCompare(`${pick} example ${examples[pick].at(-1).name}`);
  const edited = { ...examples[pick][0].input };
  for (const k of Object.keys(edited)) if (typeof edited[k] === 'number') edited[k] += 7;
  await page.locator('[data-mcp-args]').fill(JSON.stringify(edited));
  await callAndCompare(`${pick} with edited arguments`);
  await page.locator('[data-mcp-args]').fill('{ not json');
  await page.locator('[data-mcp-call]').click();
  await page.locator('[data-mcp-error]').getByText('The arguments are not JSON').waitFor();
  // a phone's width holds the page: no horizontal overflow with a long reply on it
  await page.setViewportSize({ width: 390, height: 900 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow <= 0, `#/mcp at 390 px overflows by ${overflow} px`);
  // the list of tools on a phone: each tool's name, title and description inside the screen, still a table
  const cut = () => page.evaluate(() => [...document.querySelectorAll('tbody tr')].filter((tr) => tr.cells.length !== 3
    || [...tr.cells].some((c) => { const b = c.getBoundingClientRect(); return b.left < 0 || b.right > innerWidth || !b.height || c.scrollWidth > c.clientWidth; })).length);
  for (const dir of ['', 'cs/']) {
    const at = `${dir}mcp/ at 390 px`;
    await page.goto(`${base}${dir}mcp/`);
    const rows = await page.getByRole('rowheader').count(), cells = await page.getByRole('cell').count(), heads = await page.getByRole('columnheader').count();
    check(rows === options.length && cells === 2 * rows && heads === 3, `${at}: ${rows} tools, ${cells} cells and ${heads} column names are a table's, of ${options.length} tools`);
    const over = await cut();
    check(over === 0, `${at}: ${over} tool(s) have a name, title or description beyond the screen`);
    // the control: the same list laid out as a wide table is refused
    await page.addStyleTag({ content: 'table{display:table!important}tbody{display:table-row-group!important}tr{display:table-row!important}tbody th,td{display:table-cell!important;white-space:nowrap!important}' });
    check(await cut() > 0, `${at}: the control, a table wider than the screen, passes`);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  // a deep link opens the tool it names
  await page.goto(`${base}#/mcp?tool=algoglyph_maze_generate`);
  await page.reload();
  await page.locator('[data-mcp-status="ready"]').waitFor();
  check(await page.locator('[data-mcp-tool]').inputValue() === 'algoglyph_maze_generate', '#/mcp?tool= does not open the tool it names');
  // the landing links the page
  await page.goto(base);
  check(await page.locator('[data-mcp-link]').getAttribute('href') === '#/mcp', 'the landing does not link #/mcp');
  log(`page: #/mcp lists ${options.length} tools and called ${pick} twice through the route, ran locally`);

  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    for (const theme of ['light', 'dark']) {
      for (const width of [390, 1440]) {
        const ctx = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: theme });
        await ctx.addInitScript((t) => localStorage.setItem('color-theme', t), theme);
        const p = await ctx.newPage();
        await p.goto(base);
        await p.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 180_000 });
        await go(p);
        await p.locator('[data-mcp-call]').click();
        await p.locator('[data-mcp-local="true"]').waitFor();
        const file = join(SHOTS, `mcp-${width}-${theme}.png`);
        await p.screenshot({ path: file, fullPage: true });
        log(`screenshot ${file}`);
        await ctx.close();
      }
    }
  }
} finally {
  await browser.close();
  closeNative();
}
server?.close();

if (failures.length) {
  for (const f of failures) console.error(`mcp-routes-check: FAIL ${f}`);
  process.exit(1);
}
log('ok');
