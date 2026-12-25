#!/usr/bin/env node
// One algorithm through every MCP entry point, against an oracle that is not ours: the native
// server (the official MCP SDK over stdio) and the page's service worker (POST <base>/mcp in real
// Chromium, once the worker controls the page) each answer three cases of
// algoglyph_pathfinding_compare, and every found path is checked by an independent breadth-first
// search written here: valid steps, no walls, the right ends, and cost = the shortest length.
//   case 1  the kernel's reference map                       (committed fixture)
//   case 2  the same map with its only gap moved from y=2 to y=12: the path and cost must change
//   case 3  a 65-wide grid, beyond the contract's limit: both must refuse (limit_exceeded)
// Then every certified tool (scripts/lib/mcp-certificates.mjs, ADR 0026) answers CERT_SEEDS seeded
// requests through both transports: each answer must pass its certificate, and the two must be
// byte-equal.
// Then every lab tool (algoglyph_lab_*, ADR 0038) answers a valid, a changed and an invalid request
// the same way, judged by an oracle written apart from the kernels (scripts/lib/lab-oracle.mjs).
// The two transports must also answer byte-equal. A plain HTTP POST to the static server, outside
// the browser, must NOT be answered: GitHub Pages has no MCP backend, only the worker does.
// Exit 1 on any finding.
//
//   node scripts/mcp-proof.mjs --url http://127.0.0.1:8787/ --native target/debug/algoglyph [--out dir]
//   node scripts/mcp-proof.mjs --dist dist --native ...    the built site, served on 127.0.0.1
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { chromium } from 'playwright-core';
import { serveDist } from './serve-dist.mjs';
import { LAB_CASES } from './lib/lab-oracle.mjs';
import { CERTIFIED } from './lib/mcp-certificates.mjs';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i < 0 ? dflt : args[i + 1]; };
const dist = opt('--dist');
const hosted = dist && await serveDist(dist);
const url = hosted ? hosted.base : (opt('--url') ?? '').replace(/\/?$/, '/');
const bin = opt('--native') && resolve(opt('--native'));
const out = opt('--out') && resolve(opt('--out'));
if (url === '/' || !bin) { console.error('mcp-proof: --native and one of --url and --dist are required'); process.exit(2); }

const TOOL = 'algoglyph_pathfinding_compare';
const ref = JSON.parse(readFileSync('crates/algoglyph-kernels/fixtures/pathfinding/reference.json', 'utf8'));
const moved = ref.grid.walls.filter(([x, y]) => !(x === 10 && y === 12)).concat([[10, 2]]);
const cases = {
  valid: { ...ref, detail: 'summary' },
  changed: { ...ref, detail: 'summary', grid: { ...ref.grid, walls: moved } },
  invalid: { ...ref, detail: 'summary', grid: { ...ref.grid, width: 65 } },
};
const CERT_SEEDS = 30;
const certReqs = Object.fromEntries(Object.entries(CERTIFIED).map(([t, c]) => [t, Array.from({ length: CERT_SEEDS }, (_, i) => c.gen(i + 1))]));
const labReqs = Object.fromEntries(Object.entries(LAB_CASES).map(([t, c]) => [t, [c.valid, c.changed, c.invalid]]));
const findings = [];
const fail = (m) => findings.push(m);

// the oracle: breadth-first search on the 4-connected unit-cost grid, independent of the kernels
function bfs({ grid, start, goal }) {
  const wall = new Set(grid.walls.map(([x, y]) => `${x},${y}`));
  const dist = new Map([[`${start}`, 0]]);
  const q = [start];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [x + dx, y + dy];
      if (n[0] < 0 || n[1] < 0 || n[0] >= grid.width || n[1] >= grid.height) continue;
      if (wall.has(`${n}`) || dist.has(`${n}`)) continue;
      dist.set(`${n}`, dist.get(`${x},${y}`) + 1);
      q.push(n);
    }
  }
  return dist.get(`${goal}`) ?? null;
}
function checkPath(name, who, input, res) {
  const wall = new Set(input.grid.walls.map(([x, y]) => `${x},${y}`));
  const shortest = bfs(input);
  for (const algo of ['dijkstra', 'astar']) {
    const r = res[algo];
    if (r.status !== 'found') { fail(`${who} ${name} ${algo}: status ${r.status}`); continue; }
    const p = r.path;
    if (`${p[0]}` !== `${input.start}` || `${p.at(-1)}` !== `${input.goal}`) fail(`${who} ${name} ${algo}: wrong ends`);
    p.forEach(([x, y], i) => {
      if (wall.has(`${x},${y}`)) fail(`${who} ${name} ${algo}: path enters the wall ${x},${y}`);
      if (i && Math.abs(x - p[i - 1][0]) + Math.abs(y - p[i - 1][1]) !== 1) fail(`${who} ${name} ${algo}: step ${i} is not one cell`);
    });
    if (r.cost !== p.length - 1) fail(`${who} ${name} ${algo}: cost ${r.cost} but ${p.length - 1} steps`);
    if (r.cost !== shortest) fail(`${who} ${name} ${algo}: cost ${r.cost}, the oracle's shortest is ${shortest}`);
  }
  return shortest;
}

// 1. native: the official SDK over stdio
const client = new Client({ name: 'algoglyph-proof', version: '1' });
await client.connect(new StdioClientTransport({ command: bin, args: ['capabilities', 'mcp'] }));
const { tools } = await client.listTools();
const native = {};
for (const [name, a] of Object.entries(cases)) native[name] = await client.callTool({ name: TOOL, arguments: a });
const nativeCert = {};
for (const [t, reqs] of Object.entries(certReqs)) {
  nativeCert[t] = [];
  for (const a of reqs) nativeCert[t].push(await client.callTool({ name: t, arguments: a }));
}
const nativeLab = {};
for (const [t, reqs] of Object.entries(labReqs)) {
  nativeLab[t] = [];
  for (const a of reqs) nativeLab[t].push(await client.callTool({ name: t, arguments: a }));
}
await client.close();

// 2. browser: the page's service worker answers POST <base>/mcp
const channel = process.env.AUDIT_CHANNEL ?? '';
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 60000 })
  .catch(async () => { await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 60000 }); });
const controlled = await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? null);
const rpc = (body) => page.evaluate(async ([u, b]) => {
  const r = await fetch(new URL('mcp', u), { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify(b) });
  return { status: r.status, text: await r.text() };
}, [url, body]);
const init = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'proof', version: '1' } } });
const list = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
const sw = {};
let id = 10;
for (const [name, a] of Object.entries(cases)) {
  const r = await rpc({ jsonrpc: '2.0', id: id++, method: 'tools/call', params: { name: TOOL, arguments: a } });
  sw[name] = { status: r.status, result: JSON.parse(r.text).result };
}
const swCert = {};
for (const [t, reqs] of Object.entries(certReqs)) {
  swCert[t] = [];
  for (const a of reqs) {
    const r = await rpc({ jsonrpc: '2.0', id: id++, method: 'tools/call', params: { name: t, arguments: a } });
    swCert[t].push(JSON.parse(r.text).result);
  }
}
const swLab = {};
for (const [t, reqs] of Object.entries(labReqs)) {
  swLab[t] = [];
  for (const a of reqs) {
    const r = await rpc({ jsonrpc: '2.0', id: id++, method: 'tools/call', params: { name: t, arguments: a } });
    swLab[t].push(JSON.parse(r.text).result);
  }
}
await browser.close();

// 3. outside the browser the static server has no MCP endpoint
const plain = await fetch(new URL('mcp', url), { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' });

// judge
if (!tools.some((t) => t.name === TOOL)) fail(`native tools/list has no ${TOOL}`);
const swTools = JSON.parse(list.text).result?.tools ?? [];
if (swTools.length !== tools.length) fail(`tool count differs: native ${tools.length}, worker ${swTools.length}`);
if (!controlled) fail('no service worker controls the page');
if (init.status !== 200) fail(`worker initialize answered HTTP ${init.status}`);
const costs = {};
for (const name of ['valid', 'changed']) {
  const n = native[name];
  if (n.isError) { fail(`native ${name}: refused ${n.content[0].text}`); continue; }
  costs[name] = checkPath(name, 'native', cases[name], n.structuredContent);
  const w = sw[name].result;
  if (w?.isError) { fail(`worker ${name}: refused`); continue; }
  checkPath(name, 'worker', cases[name], w.structuredContent);
  if (!isDeepStrictEqual(w.structuredContent, n.structuredContent)) fail(`${name}: worker and native differ`);
}
if (costs.valid === costs.changed) fail(`moving the gap did not change the cost (${costs.valid})`);
for (const [who, r] of [['native', native.invalid], ['worker', sw.invalid.result]]) {
  const e = r?.isError ? JSON.parse(r.content[0].text).error : null;
  if (!e || e.code !== 'limit_exceeded') fail(`${who} invalid: not refused with limit_exceeded: ${JSON.stringify(r).slice(0, 200)}`);
}
const certified = {};
for (const [t, reqs] of Object.entries(certReqs)) {
  certified[t] = 0;
  reqs.forEach((req, i) => {
    const n = nativeCert[t][i], w = swCert[t][i];
    for (const [who, r] of [['native', n], ['worker', w]]) {
      if (!r || r.isError) { fail(`${who} ${t} seed ${i + 1}: refused ${r?.content?.[0]?.text ?? ''}`); return; }
      const v = CERTIFIED[t].certify(req, JSON.parse(r.content[0].text));
      if (!v.ok) fail(`${who} ${t} seed ${i + 1}: ${v.reasons.join('; ')}`);
    }
    if (n.content[0].text !== w.content[0].text) fail(`${t} seed ${i + 1}: worker and native differ`);
    else certified[t]++;
  });
}
// a lab tool with no case here, or a case with no tool, proves nothing
const served = tools.map((t) => t.name).filter((t) => t.startsWith('algoglyph_lab_')).sort();
if (!isDeepStrictEqual(served, Object.keys(LAB_CASES).sort())) fail(`the lab tools served are ${served.join(', ')}`);
const labs = {};
for (const [t, c] of Object.entries(LAB_CASES)) {
  for (const [who, answers] of [['native', nativeLab[t]], ['worker', swLab[t]]]) {
    const [valid, changed, invalid] = answers;
    for (const [name, r] of [['valid', valid], ['changed', changed]]) {
      if (!r || r.isError) { fail(`${who} ${t} ${name}: refused ${r?.content?.[0]?.text ?? ''}`); continue; }
      for (const e of c.judge(c[name], JSON.parse(r.content[0].text))) fail(`${who} ${t} ${name}: ${e}`);
    }
    if (valid?.content?.[0]?.text === changed?.content?.[0]?.text) fail(`${who} ${t}: a changed input did not change the answer`);
    const e = invalid?.isError ? JSON.parse(invalid.content[0].text).error : null;
    if (e?.code !== c.refusal[0] || e?.reason !== c.refusal[1]) fail(`${who} ${t} invalid: not refused with ${c.refusal.join(' ')}: ${JSON.stringify(e)}`);
  }
  labs[t] = nativeLab[t].filter((r, i) => r?.content?.[0]?.text === swLab[t][i]?.content?.[0]?.text).length;
  if (labs[t] !== 3) fail(`${t}: worker and native differ`);
}
if (plain.status >= 200 && plain.status < 300) fail(`a plain HTTP POST outside the browser was answered (${plain.status})`);
if (errors.length) fail(`browser errors: ${errors.join(' | ')}`);

const summary = {
  tool: TOOL, native_tools: tools.length, worker_tools: swTools.length, worker: controlled,
  cost: { valid: costs.valid, changed: costs.changed },
  oracle: { valid: bfs(cases.valid), changed: bfs(cases.changed) },
  refusal: { native: native.invalid.isError, worker: sw.invalid.result?.isError },
  certified, labs, plain_post_outside_browser: plain.status, findings,
};
if (out) {
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'native-mcp.json'), JSON.stringify({ cases, native }, null, 2));
  writeFileSync(join(out, 'browser-mcp.json'), JSON.stringify({ url, controlled, init, sw }, null, 2));
}
console.log(JSON.stringify(summary));
process.exit(findings.length ? 1 : 0);
