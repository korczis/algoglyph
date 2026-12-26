// The dynamic MCP route (ADR 0018): `POST <base>/mcp` answered inside the service worker
// (src/sw.ts) by the lab module, the native server's code compiled to wasm. The request body is
// one JSON-RPC message, the response the line `algoglyph capabilities mcp` writes for it, byte for
// byte (Streamable HTTP's JSON response; a notification gets 202 and no body). `GET <base>/mcp`
// gives the server card; a GET that asks for an event stream gets 405, as the transport allows a
// server that opens none. Nothing leaves the browser: GitHub Pages has no server, and this route
// exists only for same-origin requests of a page the worker controls. The browser objects are
// arguments, so test/mcp-routes.test.ts runs the same code in Node.
import { bare, LEGACY, mirrored, statusOf, VERSION } from '../../scripts/lib/mcp.mjs';
import { ANSWERED_BY, MCP_ENDPOINT } from './routes';
import type { LineServer } from './routes';

export type McpRoute = 'post' | 'card' | 'stream' | 'method';

/** Which part of the route a request is, or null when it is not the route at all. */
export function mcpRoute(req: { url: string; method: string; mode?: string; headers?: { get(name: string): string | null } }, scope: string): McpRoute | null {
  const url = new URL(req.url);
  const root = new URL(scope);
  if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return null;
  if (url.pathname.slice(root.pathname.length) !== MCP_ENDPOINT) return null;
  if (req.method === 'POST') return 'post';
  if (req.method === 'GET' || req.method === 'HEAD') {
    // a navigation is the reader's: Pages redirects it to mcp/, the routes for a person
    if (req.mode === 'navigate') return null;
    return (req.headers?.get('accept') ?? '').includes('text/event-stream') ? 'stream' : 'card';
  }
  return 'method';
}

/**
 * One line of the stdio transport from a request body: a JSON text never holds a raw line break
 * inside a string, so a break between tokens becomes a space and the text is otherwise untouched
 * (re-serialising would change what the kernel reads: 1.0 is not 1 to an integer field).
 */
export function bodyLine(body: string): string {
  return body.replace(/[\r\n]/g, ' ');
}

export interface Answer {
  status: number;
  body: string;
  headers: Record<string, string>;
}

/** The answer to one POSTed message, from the server's reply to its line. */
export function answerPost(server: LineServer, body: string, by: string, legacy = false): Answer {
  const reply = server.reply(bodyLine(body), legacy);
  if (reply === null) return { status: 202, body: '', headers: { [ANSWERED_BY]: by } };
  return { status: 200, body: reply, headers: { 'content-type': 'application/json', [ANSWERED_BY]: by } };
}

/** What the worker needs to answer the route. */
export interface McpServe {
  /** The lab module's server; a rejected promise is a lab that could not load. */
  server(): Promise<LineServer>;
  /** The card's response (the precached SERVER_FILE). */
  card(): Promise<Response>;
  /** Forget the server: the module trapped (out of memory) and the next request loads a fresh one. */
  reset(): void;
  /** Who answers, for the header: the worker, the lab file and the revision. */
  by: string;
}

const json = (status: number, value: unknown, by: string, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json', [ANSWERED_BY]: by, ...extra } });

/** The response to a request the route took. */
export async function serveMcp(o: McpServe, route: McpRoute, req: Request): Promise<Response> {
  if (route === 'method') return json(405, { error: `${req.method} ${MCP_ENDPOINT}: use POST or GET` }, o.by, { allow: 'GET, HEAD, POST' });
  if (route === 'stream') return json(405, { error: 'this server opens no event stream; POST a message instead' }, o.by, { allow: 'GET, HEAD, POST' });
  if (route === 'card') {
    const card = await o.card();
    return new Response(req.method === 'HEAD' ? null : await card.text(), {
      status: card.status, headers: { 'content-type': 'application/json', [ANSWERED_BY]: o.by },
    });
  }
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) {
    return json(403, { error: 'Invalid origin' }, o.by);
  }
  const body = await req.text();
  let message;
  try {
    message = JSON.parse(body);
  } catch {
    // Preserve native parse error bytes. Never fold bad multi-line strings into valid JSON.
    if (!body.trim() || /[\r\n]/.test(body)) {
      return json(400, { jsonrpc: '2.0', id: null, error: {
        code: -32700, message: 'Parse error',
      } }, o.by);
    }
  }
  if (message !== undefined && typeof message?.method !== 'string') {
    const id = ['string', 'number'].includes(typeof message?.id) ? message.id : null;
    return json(400, { jsonrpc: '2.0', id, error: {
      code: -32600, message: 'Invalid Request',
    } }, o.by);
  }
  if (message && !mirrored(message, req.headers)) {
    return json(400, { jsonrpc: '2.0', id: message.id ?? null, error: {
      code: -32020, message: 'Missing or inconsistent MCP headers',
    } }, o.by);
  }
  // The worker is stopped when idle and shared by every tab, so the era is the request's own.
  const legacy = message !== undefined && bare(message) &&
    (req.headers.get('MCP-Protocol-Version') === LEGACY || message.method === 'initialize');
  if (message?.id !== undefined && !legacy && !message.params?._meta?.[VERSION]) {
    return json(400, { jsonrpc: '2.0', id: message.id, error: {
      code: -32602, message: 'Missing protocol version in _meta',
    } }, o.by);
  }
  let server: LineServer;
  try {
    server = await o.server();
  } catch (e) {
    return json(503, { jsonrpc: '2.0', id: null, error: { code: -32603, message: `the lab module did not load: ${e instanceof Error ? e.message : String(e)}` } }, o.by);
  }
  let a: Answer;
  try {
    a = answerPost(server, body, o.by, legacy);
  } catch (e) {
    o.reset();
    return json(500, { jsonrpc: '2.0', id: null, error: { code: -32603, message: `the lab module stopped (${e instanceof Error ? e.message : String(e)}); send the request again` } }, o.by);
  }
  if (a.status === 202) return new Response(null, { status: 202, headers: a.headers });
  const code = JSON.parse(a.body).error?.code;
  return new Response(a.body, { status: statusOf(code, message, legacy), headers: a.headers });
}

