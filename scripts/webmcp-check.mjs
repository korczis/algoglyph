#!/usr/bin/env node
// WebMCP in a real browser (ADR 0016): the page registers every capability as an in-page MCP tool,
// and each tool answers what the native server answers, byte for byte.
//
//   node scripts/webmcp-check.mjs [--dist dist]        the built site, served on 127.0.0.1
//   node scripts/webmcp-check.mjs --url <base url>     a deployed site (the Pages verify job)
//   ... [--native <algoglyph binary>]                  also hold the answers to `capabilities mcp`
//
// The reference is the native MCP server's own code, never the page's: the lab module the site
// serves (found in its service worker's precache list) is instantiated here in Node and asked for
// each line as `algoglyph capabilities mcp` would be ({"op":"mcp","line"} → the line it writes),
// and, with --native, the binary itself. In Chromium started with --enable-features=WebMCP:
//   - page.webmcp.tools() lists exactly the server's tools, with its descriptions and schemas,
//     and the landing page's WebMCP card lists the same names and says how many registered;
//   - document.modelContext.getTools() gives each tool the server's title, its hints in WebMCP
//     terms (readOnlyHint, untrustedContentHint, consequentialHint), and its output schema where
//     the browser exposes one (Chrome 159 and later);
//   - every tool, called with every example of its capability (public/capabilities.json, as the
//     site serves it), gives the server's text, isError and structured content;
//   - the reference requests give the kernels' committed fixtures; an invalid request gives the
//     kernel's refusal; a refusal carries no structured content, as natively;
//   - the page carries the origin-trial tag exactly when config/webmcp.yaml has a token.
// Without the feature the page offers no tools and says so.
// The MCP Connection screen (#/mcp, issue #57), in both browsers: one option per transport of the
// server card, each checked against its source: streamable HTTP ready with the routes' tools/list
// while a service worker controls the page, WebMCP registered with the tools page.webmcp lists
// where document.modelContext exists and absent where it does not, stdio with this site's install
// line (copied, or selected when the clipboard refuses) and its manifest's tools; no Connect.
// In a browser without service workers, POST /mcp says so and counts no tools.
// AUDIT_COVERAGE=<dir> records those pages' V8 coverage for scripts/coverage.mjs.
// Exit 1 on any finding, 2 on bad use.
// AUDIT_CHANNEL names a browser channel as for scripts/audit-ui.mjs (the lundra runner: chrome).
import { request } from './lib/mcp.mjs';
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createInterface } from 'node:readline';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { loadWebmcp, trialText } from './lib/vite-webmcp.mjs';
import { cover } from './lib/v8-coverage.mjs';
import { installLine } from '../src/mcp/manifest.ts';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const URL_ARG = opt('--url', '');
const DIST = resolve(opt('--dist', 'dist'));
const NATIVE = opt('--native', '');
const log = (msg) => console.log(`webmcp-check: ${msg}`);
const failures = [];
const fail = (what) => failures.push(what);
const check = (ok, what) => { if (!ok) fail(what); };

/** A value with every object's keys sorted, so two parses compare whatever their order. */
const sorted = (v) => (Array.isArray(v) ? v.map(sorted)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

let server = null;
let base = URL_ARG;
if (!base) {
  if (!existsSync(join(DIST, 'index.html'))) {
    console.error(`webmcp-check: ${DIST}/index.html missing; run npm run build first, or pass --url`);
    process.exit(2);
  }
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
  server = createServer((req, res) => {
    const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    let file = join(DIST, path);
    if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  // the lab answers synchronously below, for longer than the 5 s after which an idle connection is
  // closed on a busy machine; the next read then met a reset
  server.keepAliveTimeout = 600_000;
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
}
if (!base.endsWith('/')) base += '/';
const bust = `nocache=${Date.now()}`;
const get = async (path, as = 'text') => {
  const res = await fetch(`${base}${path}${path.includes('?') ? '&' : '?'}${bust}`);
  if (!res.ok) throw new Error(`${base}${path}: HTTP ${res.status}`);
  return as === 'bytes' ? new Uint8Array(await res.arrayBuffer()) : res.text();
};
log(`site ${base}`);

// --- the reference: the native server's code in the lab module this site serves --------------
const sw = await get('sw.js');
const labPath = sw.match(/assets\/algoglyph_lab-[A-Za-z0-9_-]+\.wasm/)?.[0];
if (!labPath) {
  console.error('webmcp-check: the service worker names no algoglyph_lab wasm');
  process.exit(1);
}
const lab = (await WebAssembly.instantiate(await get(labPath, 'bytes'), {})).instance.exports;
const labAsk = (request) => {
  const bytes = new TextEncoder().encode(request);
  const at = lab.ag_lab_input(bytes.length);
  if (at) new Uint8Array(lab.memory.buffer, at, bytes.length).set(bytes);
  const len = lab.ag_lab_run(bytes.length);
  return new TextDecoder().decode(new Uint8Array(lab.memory.buffer, lab.ag_lab_output(), len));
};
let rpc = 0;
/** One JSON-RPC request answered by the lab module as `algoglyph capabilities mcp` answers it. */
const mcp = (method, params) => {
  const line = JSON.stringify(request(++rpc, method, params));
  const envelope = JSON.parse(labAsk(JSON.stringify({ op: 'mcp', line })));
  if (!envelope.ok) throw new Error(`the lab refused an MCP line: ${envelope.error.message}`);
  return JSON.parse(envelope.result.reply);
};
const tools = mcp('tools/list').result.tools;
const callNative = (name, input) => mcp('tools/call', { name, arguments: input }).result;
log(`${labPath}: ${tools.length} tools`);

// --- optionally, the binary itself ---------------------------------------------------------------
let native = null;
if (NATIVE) {
  const child = spawn(NATIVE, ['capabilities', 'mcp'], { stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  let id = 0;
  native = {
    async ask(method, params) {
      child.stdin.write(`${JSON.stringify(request(++id, method, params))}\n`);
      const reply = JSON.parse((await lines.next()).value);
      if (reply.error) throw new Error(`--native ${NATIVE}: ${method}: ${reply.error.message}`);
      return reply.result;
    },
    close() { child.stdin.end(); },
  };
  const listed = (await native.ask('tools/list')).tools;
  if (!same(listed, tools)) {
    // a binary of another tree: one finding, not one per call
    fail(`--native ${NATIVE}: tools/list differs from the lab module's (${listed.length} tools, the site's ${tools.length}); build it from this tree`);
    native.close();
    native = null;
  }
}

// --- the page --------------------------------------------------------------------------------------
const manifest = JSON.parse(await get('capabilities.json'));
const fixture = (path) => JSON.parse(readFileSync(`crates/algoglyph-kernels/fixtures/${path}`, 'utf8'));
const html = await get('');
const { token, trial } = loadWebmcp(process.cwd());
const tag = /<meta http-equiv="origin-trial" content="([^"]*)"/.exec(html)?.[1] ?? '';
check(tag === token, `the page's origin-trial tag is '${tag}', config/webmcp.yaml says '${token}'`);

/**
 * What the network refused while a case ran, the worker's own requests included (Playwright reports
 * them on the context): without it a stopped case names a timeout and not its cause.
 */
function refusals(ctx) {
  const seen = [];
  ctx.on('response', (r) => { if (r.status() >= 400) seen.push(`${r.status()} ${r.url()}`); });
  ctx.on('requestfailed', (r) => seen.push(`${r.failure()?.errorText ?? 'failed'} ${r.url()}`));
  return () => (seen.length ? `; ${seen.length} request(s) refused: ${seen.slice(0, 5).join(', ')}` : '; no request was refused');
}

/**
 * The #/mcp connection screen in `b`, each option against its source (issue #57). `webmcp` says
 * whether the browser offers document.modelContext; with it, `listed` is page.webmcp.tools().
 */
async function connectionScreen(b, webmcp) {
  const where = `#/mcp ${webmcp ? 'with' : 'without'} WebMCP`;
  const ctx = await b.newContext();
  const refused = refusals(ctx);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  const page = await ctx.newPage();
  await cover(page);
  page.setDefaultTimeout(90_000);
  page.on('console', (m) => { if (m.type() === 'error') fail(`${where}: console error: ${m.text()}`); });
  page.on('pageerror', (e) => fail(`${where}: page error: ${e.message}`));
  try {
    await page.goto(base);
    await page.waitForFunction(() => navigator.serviceWorker?.ready.then(() => true));
    await page.goto(`${base}#/mcp`);
    await page.reload();
    const card = JSON.parse(await get('mcp/server.json'));
    const installed = JSON.parse(await get('mcp/manifest.json'));
    await page.locator('[data-conn="streamable-http"][data-conn-state="ready"]').waitFor();
    await page.locator('[data-conn="stdio"][data-conn-state="served"]').waitFor();
    await page.locator(`[data-conn="webmcp"][data-conn-state="${webmcp ? 'registered' : 'absent'}"]`).waitFor();
    const shown = Object.fromEntries(await page.locator('[data-conn]').evaluateAll((els) => els.map((e) => [e.dataset.conn, e.dataset.connTools])));
    check(same(Object.keys(shown), Object.keys(card.transports)), `${where}: the options are ${Object.keys(shown).join(' ')}, the card's transports ${Object.keys(card.transports).join(' ')}`);
    // streamable HTTP: the routes' tools/list, answered while the worker controls the page
    check(shown['streamable-http'] === String(tools.length), `${where}: POST /mcp shows ${shown['streamable-http']} tools, tools/list has ${tools.length}`);
    check(await page.evaluate(() => navigator.serviceWorker.controller !== null), `${where}: POST /mcp is ready, but no service worker controls the page`);
    // WebMCP: present exactly when the browser offers it, with the tools it registered
    check((await page.evaluate(() => 'modelContext' in document)) === webmcp, `${where}: document.modelContext presence is not ${webmcp}`);
    const presence = await page.textContent('[data-conn="webmcp"] [data-conn-fact="model-context"]');
    check(presence === (webmcp ? 'present' : 'absent'), `${where}: the screen says document.modelContext is ${presence}`);
    const inPage = webmcp ? String((await page.webmcp.tools()).length) : '';
    check(shown.webmcp === inPage, `${where}: WebMCP shows '${shown.webmcp}' tools, the browser lists '${inPage}'`);
    // stdio: this site's install line and its manifest's tools
    check((await page.inputValue('[data-conn-line]')) === installLine(base), `${where}: the install line is not ${installLine(base)}`);
    check(shown.stdio === String(installed.tools.length), `${where}: stdio shows ${shown.stdio} tools, the manifest ${installed.tools.length}`);
    await page.click('[data-conn-copy]');
    await page.locator('[data-conn-copy]').getByText('Copied').waitFor();
    check((await page.evaluate(() => navigator.clipboard.readText())) === installLine(base), `${where}: Copy did not copy the install line`);
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('denied')); });
    await page.click('[data-conn-copy]');
    await page.locator('[data-conn-copy]').getByText('Select and copy').waitFor();
    check(await page.evaluate(() => {
      const i = document.querySelector('[data-conn-line]');
      return document.activeElement === i && i.selectionStart === 0 && i.selectionEnd === i.value.length;
    }), `${where}: a refused copy does not select the line`);
    // no fake Connect: the site holds no session to connect to
    const connect = await page.locator('[data-mcp-page] button, [data-mcp-page] a, [data-mcp-page] [role="button"]').filter({ hasText: /\bconnect\b/i }).count();
    check(connect === 0, `${where}: ${connect} Connect control(s) drawn`);
    log(`${where}: ${Object.keys(shown).join(', ')} checked against the card, tools/list, the manifest and the browser`);
  } catch (e) {
    fail(`${where}: stopped: ${e.message.split('\n')[0]}${refused()}`);
  } finally {
    await ctx.close();
  }
}

/** The screen where the browser offers no service worker: POST /mcp says so, with no tools. */
async function connectionNoWorker(b) {
  const where = '#/mcp without a service worker';
  const ctx = await b.newContext();
  const refused = refusals(ctx);
  await ctx.addInitScript(() => { delete Navigator.prototype.serviceWorker; });
  const page = await ctx.newPage();
  await cover(page);
  page.on('pageerror', (e) => fail(`${where}: page error: ${e.message}`));
  try {
    await page.goto(`${base}#/mcp`);
    const http = page.locator('[data-conn="streamable-http"][data-conn-state="unsupported"]');
    await http.waitFor({ timeout: 90_000 });
    check(!(await page.evaluate(() => 'serviceWorker' in navigator)), `${where}: the browser still offers a service worker`);
    check((await http.getAttribute('data-conn-tools')) === '', `${where}: POST /mcp counts tools no worker answered`);
    check((await http.locator('[data-conn-badge]').textContent()) === 'No service worker', `${where}: the badge does not say so`);
    log(`${where}: POST /mcp says no service worker answers it`);
  } catch (e) {
    fail(`${where}: stopped: ${e.message.split('\n')[0]}${refused()}`);
  } finally {
    await ctx.close();
  }
}

const channel = process.env.AUDIT_CHANNEL ?? '';
const launch = (features) => chromium.launch({ ...(channel ? { channel } : {}), headless: true, args: features ? [`--enable-features=${features}`] : [] });

const browser = await launch('WebMCP');
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(90_000);
  page.on('console', (m) => { if (m.type() === 'error') fail(`console error: ${m.text()}`); });
  page.on('pageerror', (e) => fail(`page error: ${e.message}`));
  await page.goto(base);
  log(`browser ${browser.version()}`);
  await page.locator('[data-webmcp-status]').getByText(`${tools.length} tools are registered on this page`).waitFor();

  const listed = await page.webmcp.tools();
  check(same(listed.map((t) => t.name).sort(), tools.map((t) => t.name).sort()),
    `page.webmcp.tools() lists ${listed.map((t) => t.name).join(' ')}; the server lists ${tools.map((t) => t.name).join(' ')}`);
  for (const t of tools) {
    const l = listed.find((x) => x.name === t.name);
    if (!l) continue;
    check(l.description === t.description, `${t.name}: description '${l.description}' is not the server's '${t.description}'`);
    check(same(l.inputSchema, t.inputSchema), `${t.name}: the input schema is not the server's`);
    check(l.annotations?.readOnly === true, `${t.name}: not read-only`);
    check(l.annotations?.untrustedContent !== true, `${t.name}: marked as returning untrusted content`);
  }
  // Playwright's projection drops title and outputSchema; an in-page agent reads the Tool objects
  // of document.modelContext.getTools(), whose fields are prototype getters (#62)
  const inPage = await page.evaluate(async () => (await document.modelContext.getTools()).map((t) => ({
    name: t.name, title: t.title, hasOutputSchema: 'outputSchema' in t, outputSchema: t.outputSchema ?? null,
    annotations: t.annotations ? { ...t.annotations } : null,
  })));
  const exposesOutput = inPage.some((t) => t.hasOutputSchema);
  for (const t of tools) {
    const p = inPage.find((x) => x.name === t.name);
    if (!p) { fail(`${t.name}: not in document.modelContext.getTools()`); continue; }
    check(p.title === t.title, `${t.name}: in-page title '${p.title}' is not the server's '${t.title}'`);
    // the server's MCP hints in WebMCP terms: read-only, nothing untrusted, nothing consequential
    check(p.annotations?.readOnlyHint === true && p.annotations?.untrustedContentHint === false
      && p.annotations?.consequentialHint === false,
    `${t.name}: in-page annotations ${JSON.stringify(p.annotations)} are not the server's read-only, closed-world hints`);
    // Chrome exposes outputSchema from 159; where the Tool has it, it is the server's
    if (exposesOutput) check(same(p.outputSchema, t.outputSchema), `${t.name}: the in-page output schema is not the server's`);
  }
  log(`in page: title and annotations on ${inPage.length} tools; outputSchema ${exposesOutput ? 'held to the server\'s' : 'not exposed by this browser (Chrome 159 and later)'}`);
  const card = await page.locator('[data-webmcp-tool]').evaluateAll((as) => as.map((a) => a.dataset.tool));
  check(same(card, tools.map((t) => t.name)), `the landing card lists ${card.join(' ')}`);

  /** The page's answer against the server's: the text byte for byte, the rest by value. */
  const call = async (name, input, label) => {
    const got = await page.webmcp.callTool(name, input);
    const want = callNative(name, input);
    check(got.content?.[0]?.text === want.content[0].text, `${label}: the text is not the server's, byte for byte`);
    check(got.isError === want.isError, `${label}: isError ${got.isError}, the server's ${want.isError}`);
    check(('structuredContent' in got) === ('structuredContent' in want) && same(got.structuredContent, want.structuredContent),
      `${label}: the structured content is not the server's`);
    if (native) {
      const bin = await native.ask('tools/call', { name, arguments: input });
      check(got.content?.[0]?.text === bin.content[0].text, `${label}: the text is not the binary's, byte for byte`);
    }
    return got;
  };
  let calls = 0;
  for (const c of manifest.capabilities) {
    for (const ex of c.examples ?? []) {
      await call(c.id.replaceAll('.', '_'), ex.input, `${c.id} example ${ex.name}`);
      calls++;
    }
  }
  const reference = [
    ['algoglyph_pathfinding_compare', fixture('pathfinding/reference.json'), fixture('pathfinding/reference.summary.json')],
    ['algoglyph_pathfinding_compare', { ...fixture('pathfinding/reference.json'), detail: 'trace' }, fixture('pathfinding/reference.trace.json')],
    ['algoglyph_filter_one-euro', fixture('one-euro/reference.json'), fixture('one-euro/reference.result.json')],
    ['algoglyph_maze_generate', fixture('maze/reference.json'), fixture('maze/reference.ascii.json')],
    ['algoglyph_dsp_fm-receive', fixture('dsp-fm-receive/reference.json'), fixture('dsp-fm-receive/reference.result.json')],
    ['algoglyph_dsp_fir-design', fixture('dsp-fir-design/reference.json'), fixture('dsp-fir-design/reference.result.json')],
    ['algoglyph_dsp_spectrum', fixture('dsp-spectrum/reference.json'), fixture('dsp-spectrum/reference.result.json')],
    ['algoglyph_dsp_mode-s', fixture('dsp-mode-s/reference.json'), fixture('dsp-mode-s/reference.result.json')],
    ['algoglyph_dsp_ook-bursts', fixture('dsp-ook-bursts/reference.json'), fixture('dsp-ook-bursts/reference.result.json')],
    ...['modulations', 'modem-symbols', 'modem-audio', 'modem-echo'].map((n) => [`algoglyph_dsp_${n}`, fixture(`dsp-${n}/reference.json`), fixture(`dsp-${n}/reference.result.json`)]),
  ];
  for (const [name, request, envelope] of reference) {
    const got = await call(name, request, `${name} reference`);
    check(same(got.structuredContent, envelope.result), `${name} reference: not the committed fixture`);
    calls++;
  }
  const refused = await call('algoglyph_pathfinding_compare', { grid: 'x' }, 'an invalid request');
  const error = JSON.parse(refused.content?.[0]?.text ?? '{}').error;
  check(refused.isError === true && error?.code === 'invalid_input' && error?.reason === 'malformed_request',
    `an invalid request: not refused as invalid_input/malformed_request (${refused.content?.[0]?.text})`);
  check(!('structuredContent' in refused), 'an invalid request: a refusal carries structured content');
  log(`${listed.length} tools listed, ${calls + 1} calls answered as the server answers them`);
  await connectionScreen(browser, true);
} finally {
  await browser.close();
  native?.close();
}

// --- a browser without WebMCP: no tools, and the page says so --------------------------------------
const plain = await launch('');
try {
  const page = await plain.newPage();
  page.on('pageerror', (e) => fail(`page error without WebMCP: ${e.message}`));
  await page.goto(base);
  await page.locator('[data-webmcp-status]').getByText('Your browser does not offer WebMCP').waitFor();
  // the trial's browsers come from config/webmcp.yaml, never typed into the page
  await page.locator('[data-webmcp-status]').getByText(`an origin trial in ${trialText(trial)};`).waitFor();
  check(!(await page.evaluate(() => 'modelContext' in document)), 'without the feature, document.modelContext exists');
  await connectionScreen(plain, false);
  await connectionNoWorker(plain);
} finally {
  await plain.close();
}
server?.close();

if (failures.length) {
  for (const f of failures) console.error(`webmcp-check: FAIL ${f}`);
  process.exit(1);
}
log('ok');
