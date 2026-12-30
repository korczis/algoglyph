// The MCP page (#/mcp, ADR 0018): the site's MCP routes, called live from this tab. It lists the
// tools `POST <base>/mcp` gives for `tools/list`, loads a tool's examples from its derived file
// (mcp/tools/<name>.json), and sends `tools/call` with the reader's JSON arguments through fetch,
// the service worker and the lab module, showing the JSON-RPC request and response, the time it
// took and who answered. Nothing names a tool here: every name, schema and example comes from the
// routes. Text from a reply or a reader is only ever set as textContent or a value, never markup.
// Flowbite Pro cards, form controls and badges, as the workflow screen (src/workflow/screen.ts).
// The request and the response are the terminal shell's tabs (src/ui/shell.ts, ADR 0024), and its
// prompt calls the chosen tool with the JSON typed there, its history on the arrow keys.
// Above them, the connection options (./connection.ts, issue #57): every transport the server card
// publishes, each with its live state here; no Connect control, since the site runs no session.
import { discovery, request } from '../../scripts/lib/mcp.mjs';
import { steady } from '../core/offline';
import { copyText, installCard, siteBase } from '../mcp/card';
import { MANIFEST_FILE, MCP_DIR } from '../mcp/manifest';
import { modelContext, registered } from '../webmcp';
import { mountSchemaEditor } from '../ui/schema-editor';
import { mountShell, type Shell } from '../ui/shell';
import { SHELL_PARAM, type RunOutcome } from '../ui/shell-model';
import { controlled, endpoint, post, ranLocally, type Exchange } from './client';
import { connectionOptions, type Live, type Tone, type WorkerState } from './connection';
import { CARD_FILE, INDEX_FILE, SERVER_FILE, TOOLS_FILE, toolFile } from './routes';

type Attrs = Record<string, string | number | boolean | undefined | ((e: Event) => void)>;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') el.addEventListener(k.replace(/^on/, ''), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

const CARD = 'min-w-0 p-4 bg-white border border-gray-200 rounded-lg shadow-sm sm:p-6 dark:bg-gray-800 dark:border-gray-700';
const H2 = 'mb-3 text-lg font-semibold text-gray-900 dark:text-white';
const MUTED = 'text-sm text-gray-600 dark:text-gray-400';
const LABEL = 'block mb-2 text-sm font-medium text-gray-900 dark:text-white';
const INPUT = 'bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:focus:ring-primary-500 dark:focus:border-primary-500';
const BTN = 'inline-flex items-center px-3 py-2 text-sm font-medium text-gray-900 bg-white border border-gray-200 rounded-lg hover:bg-gray-100 hover:text-primary-700 focus:z-10 focus:ring-4 focus:ring-gray-100 disabled:opacity-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:text-white dark:hover:bg-gray-700 dark:focus:ring-gray-700';
const BTN_PRIMARY = 'inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-center text-white rounded-lg bg-primary-700 hover:bg-primary-800 focus:ring-4 focus:ring-primary-300 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-primary-700 dark:hover:bg-primary-800 dark:focus:ring-primary-800';
const BADGE = 'inline-flex items-center text-xs font-medium px-2.5 py-0.5 rounded-sm';
const OK = 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
const BAD = 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
const WAIT = 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
const PLAIN = 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
const LINK = 'font-medium underline text-primary-700 hover:no-underline dark:text-primary-400';
const TONE: Record<Tone, string> = { ok: OK, bad: BAD, wait: WAIT, plain: PLAIN };

/** How long the page waits for the service worker to take it over on a first visit. */
export const CONTROL_MS = 60_000;

interface Tool { name: string; title: string; description: string; inputSchema?: unknown }
interface ToolFile { examples: { name: string; request: { params: { arguments: unknown } } }[] }

export interface PageOptions {
  query: string;
  writeLink(query: string): void;
}

export interface McpPage { unmount(): void }

export function mountPage(host: HTMLElement, opts: PageOptions): McpPage {
  const base = siteBase();
  const alive = new AbortController();
  let next = 1;
  let tools: Tool[] = [];
  let examples: ToolFile['examples'] = [];

  const status = h('span', { class: `${BADGE} ${WAIT}`, 'data-mcp-status': 'waiting' }, 'Waiting for the service worker');
  const facts = h('dl', { class: 'grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3', 'data-mcp-server': '' });
  const fact = (term: string, value: Node | string, key: string) => facts.append(h('div', {},
    h('dt', { class: 'font-medium text-gray-900 dark:text-white' }, term),
    h('dd', { class: 'font-mono text-xs break-all text-gray-600 dark:text-gray-300', [`data-mcp-fact`]: key }, value)));
  const routeLink = (file: string, label: string) => h('a', { href: `${base}${file}`, class: LINK, 'data-mcp-route': file }, label);
  const select = h('select', { id: 'mcp-tool', class: INPUT, 'data-mcp-tool': '', disabled: true, onchange: () => void choose(select.value, 0) });
  const exampleBar = h('div', { class: 'flex flex-wrap gap-2 mb-3', 'data-mcp-examples': '' });
  // the arguments are an editable JSON view that completes and checks them by the chosen tool's own
  // input schema (src/ui/schema-editor.ts): Compact and Pretty reformat them, Ctrl/Cmd-Enter calls
  const argsHost = h('div', { class: 'min-w-0', 'data-mcp-args-view': '' });
  const args = mountSchemaEditor(argsHost, { text: '{}', title: 'Arguments', contentAttrs: { 'data-mcp-args': '' }, onRun: () => void call() });
  const describe = h('p', { class: `${MUTED} mb-3`, 'data-mcp-description': '' });
  const callBtn = h('button', { type: 'button', class: BTN_PRIMARY, 'data-mcp-call': '', disabled: true, onclick: () => void call() }, 'Call through POST /mcp');
  const notice = h('div', { class: 'hidden p-4 mb-4 text-sm text-red-800 rounded-lg bg-red-50 dark:bg-gray-800 dark:text-red-400', role: 'alert', 'data-mcp-error': '' });
  const meta = h('div', { class: 'flex flex-wrap items-center gap-2 mb-3', 'data-mcp-meta': '' });
  const exchange = h('div', { class: 'min-w-0', 'data-mcp-exchange': '' });
  let shellState = new URLSearchParams(opts.query).get(SHELL_PARAM) ?? '';
  const toolRoute = h('span', { 'data-mcp-tool-route': '' });

  // the connection options: the server card's transports, each with what this browser shows of it
  const install = installCard(base);
  const live: Live = {
    base, install, manifest: null, worker: { state: 'waiting' },
    webmcp: { present: modelContext() !== undefined, registered: registered?.length ?? null },
  };
  // the server card's transports; null until it loads, and if it does not
  let transports: Record<string, unknown> | null = null;
  const options = h('div', { class: 'grid gap-4 md:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0', 'data-conn-options': '' });
  const lineInput = h('input', { id: 'mcp-install-line', type: 'text', readonly: true, value: install.line, 'aria-label': 'Install line', class: `${INPUT} font-mono pe-24`, 'data-conn-line': '' });
  const lineCopy = h('button', { type: 'button', class: `${BTN} absolute end-1.5 top-1/2 -translate-y-1/2 py-1`, 'data-conn-copy': '',
    onclick: async () => {
      const ok = await copyText(install.line);
      if (!ok) lineInput.select();
      lineCopy.textContent = ok ? 'Copied' : 'Select and copy';
    } }, 'Copy');
  const lineBox = h('div', { class: 'relative mb-3' }, lineInput, lineCopy);
  const renderOptions = () => transports && options.replaceChildren(...connectionOptions(transports, live).map((o) => h('article', {
    class: `${CARD} flex flex-col`, 'aria-labelledby': `mcp-conn-${o.id}`, 'data-conn': o.id, 'data-conn-state': o.state, 'data-conn-tools': o.tools ?? '',
  },
  h('div', { class: 'flex flex-wrap items-center justify-between gap-2 mb-1' },
    h('h3', { id: `mcp-conn-${o.id}`, class: 'text-base font-semibold text-gray-900 dark:text-white' }, o.title),
    h('span', { class: `${BADGE} ${TONE[o.tone]}`, 'data-conn-badge': '' }, o.badge)),
  h('p', { class: `${MUTED} mb-3` }, o.client),
  h('p', { class: 'mb-3 text-sm text-gray-700 dark:text-gray-300', 'data-conn-how': '' }, o.how),
  o.line ? lineBox : null,
  h('dl', { class: 'grid gap-2 mt-auto text-sm' }, ...o.facts.map((f) => h('div', {},
    h('dt', { class: 'font-medium text-gray-900 dark:text-white' }, f.term),
    h('dd', { class: 'font-mono text-xs break-all text-gray-600 dark:text-gray-300', 'data-conn-fact': f.key }, f.value)))))));
  window.addEventListener('webmcp', (e) => { live.webmcp.registered = (e as CustomEvent<number>).detail; renderOptions(); }, { signal: alive.signal });
  void (async () => {
    // both decide whether the screen is drawn at all, so a busy host is asked again
    const get = (file: string) => steady((s) => fetch(`${base}${file}`, { signal: AbortSignal.any([s, alive.signal]) })).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [card, manifest] = await Promise.all([get(SERVER_FILE), get(`${MCP_DIR}/${MANIFEST_FILE}`)]);
    if (alive.signal.aborted) return;
    transports = card?.transports ?? null;
    live.manifest = manifest ? { revision: manifest.revision, tools: manifest.tools } : 'missing';
    if (!card) options.replaceChildren(h('p', { class: `${BADGE} ${BAD}`, role: 'alert', 'data-conn-error': '' }, `The server card (${SERVER_FILE}) did not load, so the connection options are unknown.`));
    else renderOptions();
  })();

  const fail = (text: string) => {
    notice.textContent = text;
    notice.classList.remove('hidden');
  };
  const setStatus = (text: string, tone: string, key: string) => {
    status.className = `${BADGE} ${tone}`;
    status.textContent = text;
    status.dataset.mcpStatus = key;
    // the streamable HTTP option carries the same state (./connection.ts)
    live.worker = key === 'ready' ? { state: 'ready', tools: tools.length } : { state: key as Exclude<WorkerState['state'], 'ready'> };
    renderOptions();
  };

  host.replaceChildren(
    h('div', { class: 'grid min-w-0 gap-4 [&>*]:min-w-0' },
      h('section', { 'aria-labelledby': 'mcp-conn-title', 'data-conn-section': '' },
        h('h2', { id: 'mcp-conn-title', class: H2 }, 'Connection options'),
        h('p', { class: `${MUTED} mb-4 max-w-3xl` }, 'Every transport the server card publishes, each with what this browser shows of it now. The site runs no MCP server of its own to hold a session, so there is nothing to connect to here and no Connect button: a terminal client starts the server from the install line, this tab calls the route, and a browser agent finds the tools on the page. A tool\'s contract opens at #/mcp?tool=<name>.'),
        options),
      h('section', { class: CARD, 'aria-labelledby': 'mcp-server-title' },
        h('div', { class: 'flex flex-wrap items-center justify-between gap-2 mb-3' },
          h('h2', { id: 'mcp-server-title', class: 'min-w-0 text-lg font-semibold text-gray-900 break-words dark:text-white' }, 'The server, at ', h('code', { class: 'font-mono text-base break-all' }, `POST ${endpoint(base)}`)),
          status),
        h('p', { class: `${MUTED} mb-4` }, 'This tab sends JSON-RPC to the route; the site\'s service worker answers it with the lab module, the native server\'s code compiled to wasm. GitHub Pages runs no server, so nothing leaves the browser. Every file below is derived from the same server when the site is built.'),
        facts,
        h('p', { class: 'flex flex-wrap gap-x-4 gap-y-1 mt-4 text-sm', 'data-mcp-routes': '' },
          routeLink(CARD_FILE, 'Server card'), routeLink(TOOLS_FILE, 'tools.json'), routeLink(INDEX_FILE.replace(/index\.html$/, ''), 'Every tool'), toolRoute)),
      h('section', { class: CARD, 'aria-labelledby': 'mcp-call-title' },
        h('h2', { id: 'mcp-call-title', class: H2 }, 'Call a tool'),
        notice,
        h('label', { for: 'mcp-tool', class: LABEL }, 'Tool'),
        select,
        describe,
        h('p', { class: `${MUTED} mb-2` }, 'Examples of its capability:'),
        exampleBar,
        h('span', { class: LABEL }, 'Arguments (JSON)'),
        argsHost,
        h('div', { class: 'mt-3' }, callBtn)),
      h('section', { class: CARD, 'aria-labelledby': 'mcp-exchange-title' },
        h('h2', { id: 'mcp-exchange-title', class: H2 }, 'Request and response'),
        meta,
        exchange)));

  const link = () => {
    const q = new URLSearchParams();
    if (select.value) q.set('tool', select.value);
    if (shellState) q.set(SHELL_PARAM, shellState);
    opts.writeLink(q.toString());
  };
  // the exchange: the last request and response as tabs, and a prompt that calls the chosen tool
  const shell: Shell = mountShell(exchange, {
    id: 'mcp', title: 'POST /mcp · tools/call', tab: 'response', height: 'h-96',
    files: [
      { id: 'request', label: 'request.json', lang: 'json', text: '', attrs: { 'data-mcp-request': '', 'aria-label': 'JSON-RPC request' } },
      { id: 'response', label: 'response.json', lang: 'json', text: '', attrs: { 'data-mcp-response': '', 'aria-label': 'JSON-RPC response' } },
    ],
    runner: {
      prompt: () => select.value || 'mcp',
      examples: async () => examples.map((ex) => ({ name: ex.name, input: ex.request.params.arguments })),
      run: async (input) => {
        const started = performance.now();
        if (select.disabled) return { ok: false, error: { reason: 'no_server', message: 'no service worker answers the route yet' }, ms: 0 };
        args.set(input);
        const x = (await rpc('tools/call', { name: select.value, arguments: input })).x;
        show(x);
        return outcomeOf(x, performance.now() - started);
      },
    },
    state: shellState,
    onState: (v) => { shellState = v; link(); },
    greeting: ['Type the tool\'s arguments as JSON, example, examples or help; the call goes through POST /mcp.'],
  });

  const show = (x: Exchange) => {
    // the bytes as sent and received: Compact shows them as they are, Pretty and Tree read them
    shell.setFile('request', x.request);
    shell.setFile('response', x.response || `(${x.status}: no body)`);
    let isError = false;
    try {
      const r = JSON.parse(x.response);
      isError = !!r.error || !!r.result?.isError;
    } catch { /* not JSON: the status says it */ }
    meta.replaceChildren(
      h('span', { class: `${BADGE} ${x.status === 200 && !isError ? OK : BAD}`, 'data-mcp-http': String(x.status) }, `HTTP ${x.status}${isError ? ', an error' : ''}`),
      h('span', { class: `${BADGE} ${PLAIN}`, 'data-mcp-latency': x.ms.toFixed(1) }, `${x.ms.toFixed(1)} ms`),
      h('span', { class: `${BADGE} ${ranLocally(x) ? OK : BAD}`, 'data-mcp-local': String(ranLocally(x)) },
        ranLocally(x) ? 'Ran locally in this browser' : 'Not answered by the service worker'),
      h('span', { class: 'font-mono text-xs break-all text-gray-600 dark:text-gray-400', 'data-mcp-answered-by': x.answeredBy }, x.answeredBy || 'no x-algoglyph-mcp header'));
  };

  /** A call's outcome for the terminal: the tool's result, or what went wrong. */
  const outcomeOf = (x: Exchange, ms: number): RunOutcome => {
    let body: { result?: { isError?: boolean; structuredContent?: unknown; content?: { text?: string }[] }; error?: { message: string } } = {};
    try { body = JSON.parse(x.response || 'null') ?? {}; } catch { /* the status says it */ }
    if (x.status !== 200 || body.error) return { ok: false, error: { reason: body.error ? 'rpc_error' : `http_${x.status}`, message: body.error?.message ?? `HTTP ${x.status}` }, ms };
    const r = body.result ?? {};
    let output: unknown = r.structuredContent;
    if (output === undefined) { try { output = JSON.parse(r.content?.[0]?.text ?? 'null'); } catch { output = r.content?.[0]?.text ?? null; } }
    if (r.isError) return { ok: false, error: { reason: 'tool_error', message: typeof output === 'string' ? output : JSON.stringify(output) }, ms };
    return { ok: true, output, check: null, ms };
  };

  const rpc = async (method: string, params?: unknown): Promise<{ x: Exchange; body: { result?: unknown; error?: { message: string } } }> => {
    const x = await post(base, request(next++, method, params));
    return { x, body: JSON.parse(x.response || 'null') ?? {} };
  };

  async function choose(name: string, example: number): Promise<void> {
    const t = tools.find((x) => x.name === name);
    if (!t) return;
    select.value = name;
    describe.textContent = t.description;
    args.setSchema(t.inputSchema, name);
    toolRoute.replaceChildren(routeLink(toolFile(name), `${name}.json`));
    link();
    // the last tool's examples are not this one's, and a reply that comes after another choice is dropped
    exampleBar.replaceChildren();
    let found: ToolFile['examples'] = [];
    try {
      const res = await fetch(`${base}${toolFile(name)}`, { signal: alive.signal });
      if (res.ok) found = ((await res.json()) as ToolFile).examples;
    } catch { /* no examples: the page says none */ }
    if (alive.signal.aborted || select.value !== name) return;
    examples = found;
    exampleBar.replaceChildren(...examples.map((ex) => h('button', {
      type: 'button', class: BTN, 'data-mcp-example': ex.name, onclick: () => args.set(ex.request.params.arguments),
    }, ex.name)));
    if (!examples.length) exampleBar.append(h('span', { class: MUTED }, 'none'));
    args.set(examples[example]?.request.params.arguments ?? {});
  }

  async function call(): Promise<void> {
    notice.classList.add('hidden');
    let input: unknown;
    try {
      input = JSON.parse(args.text());
    } catch (e) {
      fail(`The arguments are not JSON: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    callBtn.disabled = true;
    try {
      show((await rpc('tools/call', { name: select.value, arguments: input })).x);
    } catch (e) {
      fail(`The request failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      callBtn.disabled = false;
    }
  }

  void (async () => {
    const control = await controlled(navigator.serviceWorker, CONTROL_MS);
    if (alive.signal.aborted) return;
    if (control !== 'controlled') {
      setStatus('No service worker', BAD, control);
      fail(control === 'unsupported'
        ? 'This browser offers no service worker, so nothing answers the route here. The routes\' files still describe every tool.'
        : 'No service worker controls this page yet (a development server has none, and a forced reload bypasses it). Reload the page to let it answer the route.');
      return;
    }
    try {
      const init = await rpc('server/discover');
      if (!ranLocally(init.x)) throw new Error(`HTTP ${init.x.status} without the service worker's header`);
      const info = discovery(init.body.result);
      const list = await rpc('tools/list');
      tools = (list.body.result as { tools: Tool[] }).tools;
      if (alive.signal.aborted) return;
      setStatus('Answered by the service worker', OK, 'ready');
      fact('Server', `${info.serverInfo.name} ${info.serverInfo.version}`, 'server');
      fact('Protocol', info.protocolVersion, 'protocol');
      fact('Tools', String(tools.length), 'tools');
      fact('Answered by', init.x.answeredBy, 'answered-by');
      fact('tools/list', `${list.x.ms.toFixed(1)} ms, ${list.x.response.length} bytes`, 'list');
      select.replaceChildren(...tools.map((t) => h('option', { value: t.name }, `${t.name} — ${t.title}`)));
      select.disabled = false;
      callBtn.disabled = false;
      show(list.x);
      const want = new URLSearchParams(opts.query).get('tool') ?? '';
      await choose(tools.some((t) => t.name === want) ? want : tools[0]?.name ?? '', 0);
    } catch (e) {
      if (alive.signal.aborted) return;
      setStatus('The route did not answer', BAD, 'failed');
      fail(`The route did not answer: ${e instanceof Error ? e.message : String(e)}`);
    }
  })();

  return {
    unmount() {
      alive.abort();
      args.destroy();
      shell.destroy();
      host.replaceChildren();
    },
  };
}
