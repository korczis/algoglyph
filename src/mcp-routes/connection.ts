// The MCP Connection screen (#/mcp; docs/design/flow/ref-04, issue #57): the ways a client
// reaches the site's MCP server, each with its real state in this browser. The options are the
// server card's transports (./routes.ts serverCard), in the card's order, so a transport the
// server does not publish is never drawn; each one's state comes from its own source: the
// install channel's line and its manifest (src/mcp/card.ts, mcp/manifest.json) for stdio, the
// service worker answering `POST <base>/mcp` (./client.ts) for streamable HTTP, and
// `document.modelContext` with the tools registered on it (src/webmcp) for WebMCP.
// The site runs no server-side MCP session, so nothing here connects: no Connect control is
// drawn, only the line to paste, the route this tab calls, and what the browser offers an agent.
// Pure: the page (./page.ts) passes what it has learnt, and test/mcp-connection.test.ts runs it.
import type { ServerCard } from './routes';

export type Tone = 'ok' | 'bad' | 'wait' | 'plain';

/** The service worker's part: waiting, not there (client.ts Control), failed, or ready with its tools. */
export type WorkerState = { state: 'waiting' | 'unsupported' | 'timeout' | 'failed' } | { state: 'ready'; tools: number };

/** What the page knows about each source, as it learns it. */
export interface Live {
  /** The site's base URL, with a slash. */
  base: string;
  /** The install channel for this site (src/mcp/card.ts installCard). */
  install: { line: string; script: string; node: number };
  /** The install manifest as served: null while it loads, 'missing' when it is not served. */
  manifest: { revision: string; tools: string[] } | null | 'missing';
  worker: WorkerState;
  /** Whether the browser offers `document.modelContext`, and how many tools registered on it. */
  webmcp: { present: boolean; registered: number | null };
}

export interface ConnectionOption {
  /** The transport's key in the server card. */
  id: string;
  title: string;
  /** Who reaches the server this way. */
  client: string;
  /** The state as a stable token (the page's data-conn-state). */
  state: string;
  badge: string;
  tone: Tone;
  /** How it is reached, in one paragraph. */
  how: string;
  facts: { term: string; value: string; key: string }[];
  /** The line to copy, for the option a terminal reaches. */
  line?: string;
  /** The tools this option serves now; null while it serves none. */
  tools: number | null;
}

type Transports = ServerCard['transports'];

const stdio = (t: Transports['stdio'], live: Live): ConnectionOption => {
  const m = live.manifest;
  const served = m !== null && m !== 'missing' ? m : null;
  return {
    id: 'stdio', title: 'stdio: a terminal client', client: 'Claude Code and other MCP clients on your machine',
    state: m === null ? 'loading' : served ? 'served' : 'missing',
    badge: m === null ? 'Reading the manifest' : served ? 'Install line served' : 'Manifest not served',
    tone: m === null ? 'wait' : served ? 'ok' : 'bad',
    how: 'Paste the line into a terminal. It downloads the MCP host and the lab module, checks each file\'s SHA-256 against the manifest, runs a self-test and registers the server with claude mcp add. The client starts the server itself; this page connects nothing.',
    facts: [
      { term: 'Runs', value: live.install.script, key: 'script' },
      { term: 'Needs', value: `Node.js ${live.install.node} or newer`, key: 'node' },
      { term: 'Manifest', value: served ? `${t.manifest}: ${served.tools.length} tools, revision ${served.revision.slice(0, 12)}` : t.manifest, key: 'manifest' },
    ],
    line: live.install.line,
    tools: served ? served.tools.length : null,
  };
};

const WORKER: Record<WorkerState['state'], [string, Tone]> = {
  waiting: ['Waiting for the service worker', 'wait'],
  ready: ['Answered by the service worker', 'ok'],
  unsupported: ['No service worker', 'bad'],
  timeout: ['No service worker', 'bad'],
  failed: ['The route did not answer', 'bad'],
};

const http = (t: Transports['streamable-http'], live: Live): ConnectionOption => {
  const w = live.worker;
  const [badge, tone] = WORKER[w.state];
  return {
    id: 'streamable-http', title: 'Streamable HTTP: POST /mcp', client: 'This tab, and pages the service worker controls',
    state: w.state, badge, tone,
    how: `Answered by ${t.answeredBy}. Reach: ${t.reach}.`,
    facts: [
      { term: 'Endpoint', value: `POST ${live.base}${t.endpoint}`, key: 'endpoint' },
      { term: 'Methods', value: t.methods.join(', '), key: 'methods' },
    ],
    tools: w.state === 'ready' ? w.tools : null,
  };
};

const webmcp = (t: Transports['webmcp'], live: Live): ConnectionOption => {
  const { present, registered } = live.webmcp;
  const state = !present ? 'absent' : registered === null ? 'registering' : 'registered';
  return {
    id: 'webmcp', title: 'WebMCP: in this page', client: 'A browser agent in this tab',
    state,
    badge: state === 'absent' ? 'Not offered by this browser' : state === 'registering' ? 'Registering the tools' : `${registered} tools registered`,
    tone: state === 'absent' ? 'plain' : state === 'registering' ? 'wait' : 'ok',
    how: present
      ? 'The browser offers document.modelContext, and the page registers every tool on it; a call runs the native server\'s code in a Web Worker of this tab.'
      : 'This browser offers no document.modelContext, so no tool is registered. WebMCP is a Chrome origin trial; on your own machine, turn on chrome://flags/#enable-webmcp-testing.',
    facts: [
      { term: 'document.modelContext', value: present ? 'present' : 'absent', key: 'model-context' },
      { term: 'Page', value: t.page, key: 'page' },
    ],
    tools: registered,
  };
};

const BUILD: Record<string, (t: never, live: Live) => ConnectionOption> = { stdio, 'streamable-http': http, webmcp };

/** The connection options: one per transport the server card publishes, in its order. */
export function connectionOptions(transports: Record<string, unknown>, live: Live): ConnectionOption[] {
  return Object.entries(transports).flatMap(([id, t]) => (BUILD[id] ? [BUILD[id](t as never, live)] : []));
}
