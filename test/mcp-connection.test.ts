// The MCP Connection screen's model (src/mcp-routes/connection.ts, issue #57): one option per
// transport the server card publishes, in its order, each with the state its own source gives.
// The card is the build's own (scripts/lib/vite-mcp-routes.mjs over the lab module), so a
// transport the server stops publishing disappears from the screen. The page in a real browser,
// with and without document.modelContext, is scripts/webmcp-check.mjs.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { installCard } from '../src/mcp/card';
import { installLine } from '../src/mcp/manifest';
import { connectionOptions, type Live } from '../src/mcp-routes/connection';
import { SERVER_FILE } from '../src/mcp-routes/routes';
import { mcpRouteFiles } from '../scripts/lib/vite-mcp-routes.mjs';

const BASE = 'http://127.0.0.1:8790/';
const card = JSON.parse(mcpRouteFiles({ lab: readFileSync('src/wasm/algoglyph_lab.wasm'), labUrl: 'assets/lab.wasm', revision: 'abc123' })[SERVER_FILE]);
const live = (over: Partial<Live> = {}): Live => ({
  base: BASE, install: installCard(BASE), manifest: null, worker: { state: 'waiting' }, webmcp: { present: false, registered: null }, ...over,
});
const option = (id: string, l: Live, transports = card.transports) => connectionOptions(transports, l).find((o) => o.id === id)!;

describe('the connection options', () => {
  it('are the server card\'s transports, in its order', () => {
    expect(connectionOptions(card.transports, live()).map((o) => o.id)).toEqual(Object.keys(card.transports));
    expect(Object.keys(card.transports).sort()).toEqual(['stdio', 'streamable-http', 'webmcp']);
  });

  it('draw no transport the card does not publish, and none it does not know', () => {
    const { webmcp: _, ...rest } = card.transports;
    expect(connectionOptions({ ...rest, sse: {} }, live()).map((o) => o.id)).toEqual(['streamable-http', 'stdio']);
    expect(connectionOptions({}, live())).toEqual([]);
  });
});

describe('stdio', () => {
  it('offers the install line for the site the page came from, with its script and Node', () => {
    const o = option('stdio', live());
    expect(o.line).toBe(installLine(BASE));
    expect(o.facts.find((f) => f.key === 'script')?.value).toBe(`${BASE}install.sh`);
    expect(o.facts.find((f) => f.key === 'node')?.value).toBe(`Node.js ${installCard(BASE).node} or newer`);
  });

  it('says what the manifest gives: loading, served with its tools, or missing', () => {
    expect(option('stdio', live())).toMatchObject({ state: 'loading', tone: 'wait', tools: null });
    const served = option('stdio', live({ manifest: { revision: '0123456789abcdef', tools: ['a', 'b'] } }));
    expect(served).toMatchObject({ state: 'served', tone: 'ok', tools: 2 });
    expect(served.facts.find((f) => f.key === 'manifest')?.value).toBe(`${card.transports.stdio.manifest}: 2 tools, revision 0123456789ab`);
    expect(option('stdio', live({ manifest: 'missing' }))).toMatchObject({ state: 'missing', tone: 'bad', tools: null });
  });
});

describe('streamable HTTP', () => {
  it('names the card\'s endpoint, methods, answerer and reach', () => {
    const o = option('streamable-http', live());
    const t = card.transports['streamable-http'];
    expect(o.facts.find((f) => f.key === 'endpoint')?.value).toBe(`POST ${BASE}${t.endpoint}`);
    expect(o.facts.find((f) => f.key === 'methods')?.value).toBe(t.methods.join(', '));
    expect(o.how).toContain(t.answeredBy);
    expect(o.how).toContain(t.reach);
  });

  it('carries the service worker\'s state, and its tools only once it answered', () => {
    for (const state of ['waiting', 'unsupported', 'timeout', 'failed'] as const) {
      expect(option('streamable-http', live({ worker: { state } }))).toMatchObject({ state, tools: null, tone: state === 'waiting' ? 'wait' : 'bad' });
    }
    expect(option('streamable-http', live({ worker: { state: 'ready', tools: 7 } }))).toMatchObject({ state: 'ready', tone: 'ok', tools: 7 });
  });
});

describe('WebMCP', () => {
  it('is absent where the browser offers no document.modelContext', () => {
    const o = option('webmcp', live());
    expect(o).toMatchObject({ state: 'absent', tone: 'plain', tools: null });
    expect(o.facts.find((f) => f.key === 'model-context')?.value).toBe('absent');
    expect(o.facts.find((f) => f.key === 'page')?.value).toBe(card.transports.webmcp.page);
  });

  it('is registering, then counts the tools registered on it', () => {
    expect(option('webmcp', live({ webmcp: { present: true, registered: null } }))).toMatchObject({ state: 'registering', tone: 'wait', tools: null });
    const o = option('webmcp', live({ webmcp: { present: true, registered: 12 } }));
    expect(o).toMatchObject({ state: 'registered', tone: 'ok', tools: 12, badge: '12 tools registered' });
    expect(o.facts.find((f) => f.key === 'model-context')?.value).toBe('present');
  });
});
