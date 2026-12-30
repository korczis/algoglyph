// mcp-routes (ADR 0018): the static routes derived from the native server in the lab module
// (src/mcp-routes/routes.ts, the vite plugin scripts/lib/vite-mcp-routes.mjs), the dynamic route
// the service worker answers (src/mcp-routes/serve.ts) and the page's client (client.ts). The
// reference is the lab module's own reply to each line, the native server's code, and the
// published manifest (public/capabilities.json); scripts/mcp-routes-check.mjs holds the built and
// deployed site to the binary in a real browser.
import { CAPABILITIES, discovery, headers, LEGACY, request, VERSION } from '../scripts/lib/mcp.mjs';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { CapabilityHost } from '../src/core/capability-host';
import { parseRoute } from '../src/core/route';
import { controlled, endpoint, post, ranLocally } from '../src/mcp-routes/client';
import {
  ANSWERED_BY, CARD_FILE, INDEX_FILE, METHODS, ROUTES_SCHEMA, SERVER_FILE, TOOLS_FILE, indexPage, rawResult, routeFiles, rpc, serverCard,
  serverFacts, toolDocument, toolFile,
} from '../src/mcp-routes/routes';
import { answerPost, bodyLine, mcpRoute, serveMcp, type McpServe } from '../src/mcp-routes/serve';
import { czechWords } from '../scripts/lib/tool-words.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { commandBlock } from '../scripts/lib/highlight.mjs';
import { labExamples, mcpRouteFiles, mcpRoutes } from '../scripts/lib/vite-mcp-routes.mjs';

const LAB = readFileSync('src/wasm/algoglyph_lab.wasm');
const host = () => new CapabilityHost(new WebAssembly.Instance(new WebAssembly.Module(LAB), {}).exports);
const manifest = JSON.parse(readFileSync('public/capabilities.json', 'utf8'));
const SITE = 'https://korczis.github.io/algoglyph/';
const SCOPE = SITE;
const INPUT = { revision: 'abc123', site: SITE, lab: 'assets/algoglyph_lab-x.wasm', install: `curl -fsSL ${SITE}install.sh | sh`, examples: {}, css: 'assets/index-y.css', code: commandBlock, words: czechWords() };

describe('static routes', () => {
  const files = mcpRouteFiles({ lab: LAB, labUrl: 'assets/algoglyph_lab-x.wasm', revision: 'abc123', css: 'assets/index-y.css' });
  const server = host();
  const toolsLine = server.reply(rpc(2, 'tools/list'))!;

  it('publishes the card twice, tools.json, one file per tool and the index', () => {
    const tools = JSON.parse(files[TOOLS_FILE]).tools as { name: string }[];
    expect(Object.keys(files).sort()).toEqual([CARD_FILE, SERVER_FILE, TOOLS_FILE, INDEX_FILE, `cs/${INDEX_FILE}`, ...tools.map((t) => toolFile(t.name))].sort());
    expect(files[SERVER_FILE]).toBe(files[CARD_FILE]);
    expect(tools.map((t) => t.name)).toEqual(manifest.capabilities.map((c: { id: string }) => c.id.replaceAll('.', '_')));
  });

  it('tools.json is the server\'s tools/list result, byte for byte', () => {
    expect(files[TOOLS_FILE]).toBe(`${toolsLine.slice('{"id":2,"jsonrpc":"2.0","result":'.length, -1)}\n`);
  });

  it('the card names the server, the build and every tool', () => {
    const card = JSON.parse(files[CARD_FILE]);
    const init = discovery(JSON.parse(server.reply(rpc(1, 'server/discover'))!).result);
    expect(card).toMatchObject({
      schema: ROUTES_SCHEMA, name: init.serverInfo.name, version: init.serverInfo.version, protocolVersion: init.protocolVersion,
      revision: 'abc123', site: SITE, lab: 'assets/algoglyph_lab-x.wasm',
    });
    expect(card.transports['streamable-http']).toMatchObject({ endpoint: 'mcp', url: `${SITE}mcp`, methods: [...METHODS] });
    expect(card.transports.stdio.install).toBe(`curl -fsSL ${SITE}install.sh | sh`);
    expect(card.tools.count).toBe(manifest.capabilities.length);
  });

  it('each tool file carries every example of its capability with the server\'s reply verbatim', () => {
    for (const c of manifest.capabilities) {
      const name = c.id.replaceAll('.', '_');
      const text = files[toolFile(name)];
      const doc = JSON.parse(text);
      expect(doc.tool.name).toBe(name);
      expect(doc.examples.map((e: { name: string }) => e.name)).toEqual((c.examples ?? []).map((e: { name: string }) => e.name));
      (c.examples ?? []).forEach((ex: { input: unknown }, i: number) => {
        const line = rpc(i + 1, 'tools/call', { name, arguments: ex.input });
        expect(text).toContain(`"request":${line},"response":${server.reply(line)}`);
      });
    }
  });

  it('the index lists every tool, escaped, with the page\'s stylesheet', () => {
    expect(files[INDEX_FILE]).toContain('href="../assets/index-y.css"');
    // the install command is the site's code block, and its Copy is answered on this page
    expect(files[INDEX_FILE]).toContain(commandBlock(INPUT.install));
    expect(files[INDEX_FILE]).toContain('copyOnClick');
    for (const c of manifest.capabilities) expect(files[INDEX_FILE]).toContain(`href="../mcp/tools/${c.id.replaceAll('.', '_')}.json"`);
    const card = serverCard(serverFacts(server), INPUT);
    const page = indexPage(card, [{ name: '<x>', title: 'a & b', description: '"q"', inputSchema: {}, outputSchema: {}, annotations: {} }], { code: commandBlock });
    expect(page).toContain('&#60;x&#62;');
    expect(page).toContain('a &#38; b');
    expect(page).not.toContain('rel="stylesheet"');
    const cs = files[`cs/${INDEX_FILE}`];
    expect(cs).toContain('<html lang="cs"');
    expect(cs).toContain('<h1 class="mb-2 text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl dark:text-white">Cesty MCP</h1>');
    expect(cs).toContain('href="../../mcp/tools.json"');
    // a tool's Czech comes from its package and the tables; one without any stays English and says so
    expect(cs).toContain('<td class="px-4 py-3">Laboratoř union-find</td>');
    const odd = indexPage(card, [{ name: 'x', title: 'Nobody wrote this', description: 'd', inputSchema: {}, outputSchema: {}, annotations: {} }], INPUT, 'cs');
    expect(odd).toContain('<td class="px-4 py-3" lang="en">Nobody wrote this</td>');
    expect(indexPage(card, [], { code: commandBlock }, 'cs')).toContain('>Kopírovat</button>');
    for (const p of [files[INDEX_FILE], cs]) expect(p.match(/hreflang="(?:en|cs|x-default)"/g)).toHaveLength(5);
  });

  it('is reproducible, and the examples are the lab\'s own', () => {
    expect(mcpRouteFiles({ lab: LAB, labUrl: 'assets/algoglyph_lab-x.wasm', revision: 'abc123', css: 'assets/index-y.css' })).toEqual(files);
    const ex = labExamples(new WebAssembly.Instance(new WebAssembly.Module(LAB), {}).exports);
    expect(ex['algoglyph_pathfinding_compare'].map((e) => e.name)).toEqual(manifest.capabilities[0].examples.map((e: { name: string }) => e.name));
    expect(routeFiles(host(), { ...INPUT, examples: ex })[TOOLS_FILE]).toBe(files[TOOLS_FILE]);
  });

  it('refuses a reply that is not a result', () => {
    expect(() => rawResult(null, 1)).toThrow(/not a result/);
    expect(() => rawResult('{"error":{},"id":1,"jsonrpc":"2.0"}', 1)).toThrow(/not a result/);
    expect(rawResult('{"id":7,"jsonrpc":"2.0","result":{"a":1.0}}', 7)).toBe('{"a":1.0}');
    expect(() => toolDocument({ reply: () => null }, { name: 't' } as never, [{ name: 'e', input: {} }])).toThrow(/no reply/);
  });

  it('the plugin emits the files from the lab module the build emits, and refuses none or two', () => {
    const plugin = mcpRoutes({ revision: () => 'r1' }) as unknown as { generateBundle(this: unknown, o: unknown, b: unknown): void };
    const emitted: string[] = [];
    const ctx = { emitFile: (f: { fileName: string }) => emitted.push(f.fileName), error: (m: string) => { throw new Error(m); }, info: vi.fn() };
    plugin.generateBundle.call(ctx, {}, {
      a: { type: 'asset', fileName: 'assets/algoglyph_lab-z.wasm', source: LAB },
      b: { type: 'asset', fileName: 'assets/index-q.css', source: '' },
    });
    expect(emitted).toContain(CARD_FILE);
    expect(emitted).toContain(TOOLS_FILE);
    expect(() => plugin.generateBundle.call(ctx, {}, {})).toThrow(/0 lab modules/);
  });
});

describe('the dynamic route', () => {
  const req = (method: string, path = 'mcp', init: { mode?: string; accept?: string } = {}) => ({
    url: `${SCOPE}${path}`, method, mode: init.mode ?? 'cors', headers: new Headers(init.accept ? { accept: init.accept } : {}),
  });

  it('takes exactly <scope>mcp, and leaves a navigation to the reader', () => {
    expect(mcpRoute(req('POST'), SCOPE)).toBe('post');
    expect(mcpRoute(req('GET'), SCOPE)).toBe('card');
    expect(mcpRoute(req('HEAD'), SCOPE)).toBe('card');
    expect(mcpRoute(req('GET', 'mcp', { accept: 'text/event-stream' }), SCOPE)).toBe('stream');
    expect(mcpRoute(req('DELETE'), SCOPE)).toBe('method');
    expect(mcpRoute(req('GET', 'mcp', { mode: 'navigate' }), SCOPE)).toBeNull();
    expect(mcpRoute(req('POST', 'mcp/'), SCOPE)).toBeNull();
    expect(mcpRoute(req('POST', 'mcp/tools.json'), SCOPE)).toBeNull();
    expect(mcpRoute({ url: 'https://example.com/algoglyph/mcp', method: 'POST' }, SCOPE)).toBeNull();
    expect(mcpRoute({ url: 'https://korczis.github.io/other/mcp', method: 'POST' }, SCOPE)).toBeNull();
  });

  it('keeps the body\'s bytes but its line breaks', () => {
    expect(bodyLine('{"a":\n1.0,\r\n"b":2}')).toBe('{"a": 1.0,  "b":2}');
  });

  it('answers each message with the server\'s line, a notification with 202', () => {
    const server = host();
    const line = rpc(5, 'tools/call', { name: 'algoglyph_euclid-gcd', arguments: manifest.capabilities.find((c: { id: string }) => c.id === 'algoglyph.euclid-gcd').examples[0].input });
    const a = answerPost(server, line, 'sw');
    expect(a).toEqual({ status: 200, body: host().reply(line), headers: { 'content-type': 'application/json', [ANSWERED_BY]: 'sw' } });
    expect(answerPost(server, '{"jsonrpc":"2.0","method":"notifications/initialized"}', 'sw')).toEqual({ status: 202, body: '', headers: { [ANSWERED_BY]: 'sw' } });
    expect(JSON.parse(answerPost(server, 'not json', 'sw').body).error.code).toBe(-32700);
  });

  const serve = (over: Partial<McpServe> = {}): McpServe => ({
    server: async () => host(),
    card: async () => new Response('{"card":1}'),
    reset: vi.fn(),
    by: 'service-worker; lab=x',
    ...over,
  });

  const discover = () => new Request(`${SCOPE}mcp`, {
    method: 'POST', headers: headers(request(1, 'server/discover')), body: rpc(1, 'server/discover'),
  });

  it('serves POST, the card, HEAD and the 405s as responses', async () => {
    const o = serve();
    const post1 = await serveMcp(o, 'post', discover());
    expect(post1.status).toBe(200);
    expect(await post1.text()).toBe(host().reply(rpc(1, 'server/discover')));
    expect(post1.headers.get(ANSWERED_BY)).toBe('service-worker; lab=x');
    const note = await serveMcp(o, 'post', new Request(`${SCOPE}mcp`, {
      method: 'POST', headers: { 'MCP-Protocol-Version': LEGACY },
      body: '{"jsonrpc":"2.0","method":"notifications/initialized"}',
    }));
    expect([note.status, await note.text()]).toEqual([202, '']);
    const card = await serveMcp(o, 'card', new Request(`${SCOPE}mcp`));
    expect([card.status, await card.text(), card.headers.get('content-type')]).toEqual([200, '{"card":1}', 'application/json']);
    const head = await serveMcp(o, 'card', new Request(`${SCOPE}mcp`, { method: 'HEAD' }));
    expect(await head.text()).toBe('');
    for (const r of ['stream', 'method'] as const) {
      const res = await serveMcp(o, r, new Request(`${SCOPE}mcp`, { method: 'DELETE' }));
      expect([res.status, res.headers.get('allow')]).toEqual([405, 'GET, HEAD, POST']);
    }
  });

  it('serves a legacy client without a session, in the shape its revision has', async () => {
    const lab = host();
    const o = serve({ server: async () => lab });
    const send = async (message: unknown, h: Record<string, string>) => {
      const res = await serveMcp(o, 'post', new Request(`${SCOPE}mcp`, {
        method: 'POST', headers: h, body: JSON.stringify(message),
      }));
      return { status: res.status, body: await res.json() };
    };
    const old = { 'content-type': 'application/json', 'MCP-Protocol-Version': LEGACY };
    const ask = (id: number, method: string, params?: unknown) => ({ jsonrpc: '2.0', id, method, params });
    // no handshake came first: an idle worker is stopped, and the client does not know it
    const list = await send(ask(1, 'tools/list'), old);
    expect(list.status).toBe(200);
    expect(Object.keys(list.body.result)).toEqual(['tools']);
    expect(await send(ask(2, 'ping'), old)).toEqual({ status: 200, body: { jsonrpc: '2.0', id: 2, result: {} } });
    // its errors stay JSON-RPC errors in a 200, never an HTTP failure of the transport
    for (const [method, code] of [['nope', -32601], ['tools/call', -32602]] as const) {
      const r = await send(ask(3, method, { name: 'nope' }), old);
      expect([r.status, r.body.error.code]).toEqual([200, code]);
    }
    const init = await send(ask(4, 'initialize', { protocolVersion: LEGACY }), { 'content-type': 'application/json' });
    expect([init.status, init.body.result.protocolVersion]).toEqual([200, LEGACY]);
    // and its handshake opens nothing for a request that names no era
    const plain = await send(ask(5, 'tools/list'), { 'content-type': 'application/json' });
    expect([plain.status, plain.body.error.code]).toEqual([400, -32020]);
  });

  it('gives a modern refusal the status its revision names', async () => {
    const status = async (message: Parameters<typeof headers>[0]) => {
      const res = await serveMcp(serve(), 'post', new Request(`${SCOPE}mcp`, {
        method: 'POST', headers: headers(message), body: JSON.stringify(message),
      }));
      return [res.status, (await res.json()).error?.code];
    };
    expect(await status(request(1, 'tools/call', { name: 'nope' }))).toEqual([200, -32602]);
    expect(await status(request(1, 'ping'))).toEqual([404, -32601]);
    const versioned = request(1, 'tools/list');
    versioned.params._meta[VERSION] = '1900-01-01';
    expect(await status(versioned)).toEqual([400, -32022]);
    for (const wrong of [undefined, null, [], 'x']) {
      const incapable = request(1, 'tools/list');
      incapable.params._meta[CAPABILITIES] = wrong;
      expect(await status(incapable)).toEqual([400, -32602]);
    }
    // half an envelope is a malformed modern request, whatever revision its header names
    const half = { jsonrpc: '2.0', id: 1, method: 'tools/list', params: { _meta: { [CAPABILITIES]: {} } } };
    const res = await serveMcp(serve(), 'post', new Request(`${SCOPE}mcp`, {
      method: 'POST', headers: { 'MCP-Protocol-Version': LEGACY }, body: JSON.stringify(half),
    }));
    expect([res.status, (await res.json()).error.code]).toEqual([400, -32602]);
  });

  it('a lab that does not load is 503; a lab that traps is 500 and forgotten', async () => {
    const offline = serve({ server: async () => { throw new Error('offline'); } });
    const down = await serveMcp(offline, 'post', discover());
    expect(down.status).toBe(503);
    expect((await down.json()).error.message).toContain('offline');
    const o = serve({ server: async () => ({ reply: () => { throw new Error('unreachable'); } }) });
    const trapped = await serveMcp(o, 'post', discover());
    expect(trapped.status).toBe(500);
    expect(o.reset).toHaveBeenCalled();
  });
});

describe('the page\'s client', () => {
  it('POSTs one message and says who answered and how long it took', async () => {
    const fetchFn = vi.fn(async () => new Response('{"id":1}', { status: 200, headers: { [ANSWERED_BY]: 'service-worker; lab=x' } }));
    let t = 10;
    const x = await post(SITE, { id: 1 }, fetchFn as unknown as typeof fetch, () => (t += 5));
    expect(fetchFn).toHaveBeenCalledWith(endpoint(SITE), expect.objectContaining({ method: 'POST', body: '{"id":1}' }));
    expect(x).toEqual({ request: '{"id":1}', status: 200, response: '{"id":1}', answeredBy: 'service-worker; lab=x', ms: 5 });
    expect(ranLocally(x)).toBe(true);
    const none = await post(SITE, {}, (async () => new Response('<html>', { status: 405 })) as unknown as typeof fetch);
    expect([none.answeredBy, ranLocally(none)]).toEqual(['', false]);
  });

  it('waits for the worker to take the page over, or says why not', async () => {
    expect(await controlled(undefined, 10)).toBe('unsupported');
    expect(await controlled({ controller: {} } as never, 10)).toBe('controlled');
    const listeners: (() => void)[] = [];
    const c = { controller: null, addEventListener: (_: string, f: () => void) => listeners.push(f), removeEventListener: vi.fn() };
    const waiting = controlled(c as never, 1000);
    listeners[0]();
    expect(await waiting).toBe('controlled');
    expect(c.removeEventListener).toHaveBeenCalled();
    expect(await controlled({ controller: null, addEventListener: () => {}, removeEventListener: () => {} } as never, 5)).toBe('timeout');
  });
});

describe('the #/mcp route', () => {
  it('is its own view and keeps its query; a deeper path is the collection', () => {
    expect(parseRoute('#/mcp')).toEqual({ view: 'mcp', key: '', id: '', query: '' });
    expect(parseRoute('#/mcp?tool=algoglyph_maze_generate')).toMatchObject({ view: 'mcp', query: 'tool=algoglyph_maze_generate' });
    expect(parseRoute('#/mcp/x').view).toBe('browse');
  });
});
