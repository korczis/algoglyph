// MCP routes on the static site (ADR 0018, docs/ARCHITECTURE.md "MCP routes"): what the build
// publishes beside the page so that a client finds the MCP server by URL, reads its tools without
// running anything, and calls them at `POST <base>/mcp`, which the service worker answers with the
// lab module (./serve.ts). Nothing here describes a tool: every file is the native server's own
// answer (algoglyph_runtime::mcp::reply, compiled into the lab module) to a request this module
// writes, so the routes are derived from the registry and change only when it does. Pure: the
// build (scripts/lib/vite-mcp-routes.mjs) and test/mcp-routes.test.ts pass the host in.
import { discovery, request } from '../../scripts/lib/mcp.mjs';
import type { McpTool } from '../core/capability-host';

/** The shape of the server card; a reader refuses any other. */
export const ROUTES_SCHEMA = 'algoglyph.mcp-routes/v1';
/** The dynamic route, relative to the site's base: JSON-RPC over POST, the card over GET. */
export const MCP_ENDPOINT = 'mcp';
/** The server card where a client looks for one. */
export const CARD_FILE = '.well-known/mcp.json';
/** The same card inside the precache (a dot directory is never precached: src/core/offline.ts). */
export const SERVER_FILE = 'mcp/server.json';
/** `tools/list`'s result, byte for byte. */
export const TOOLS_FILE = 'mcp/tools.json';
/** One file per tool: its entry, and each example of its capability as a request and its reply. */
export const TOOLS_DIR = 'mcp/tools';
/** The routes for a person. */
export const INDEX_FILE = 'mcp/index.html';
/** The page that calls the dynamic route from the browser (src/mcp-routes/page.ts). */
export const PAGE_ROUTE = '#/mcp';
/** The response header that names who answered a request at the dynamic route. */
export const ANSWERED_BY = 'x-algoglyph-mcp';
/** The protocol revision the routes ask for; the server answers with its own. */
export { PROTOCOL } from '../../scripts/lib/mcp.mjs';
/** The methods the native server answers (the rest are its JSON-RPC errors). */
export const METHODS: readonly string[] = [
  'server/discover', 'initialize', 'notifications/initialized', 'ping', 'tools/list', 'tools/call',
];
/** Where the architecture says how the routes work. */
export const ROUTES_DOC = 'https://github.com/korczis/algoglyph/blob/main/docs/ARCHITECTURE.md#mcp-routes';

/** The file of one tool. */
export const toolFile = (name: string): string => `${TOOLS_DIR}/${name}.json`;

/** One line of the stdio transport. */
export function rpc(id: number, method: string, params?: unknown): string {
  return JSON.stringify(request(id, method, params));
}

/**
 * The `result` of a reply line as the server wrote it, byte for byte. serde writes an object's
 * keys in order, so a result is the last member: `{"id":…,"jsonrpc":"2.0","result":…}`. Anything
 * else (an error, another id) is refused, naming the line.
 */
export function rawResult(line: string | null, id: number): string {
  const prefix = `{"id":${id},"jsonrpc":"2.0","result":`;
  if (line === null || !line.startsWith(prefix) || !line.endsWith('}')) {
    throw new Error(`mcp-routes: reply ${id} is not a result: ${String(line).slice(0, 300)}`);
  }
  return line.slice(prefix.length, -1);
}

/** What answers one line: the native server (CapabilityHost.reply). */
export interface LineServer {
  /** `legacy` is an HTTP request's own era; without it the handshake of the stdio session decides. */
  reply(line: string, legacy?: boolean): string | null;
}

/** One example of a capability (its manifest's `examples`). */
export interface Example {
  name: string;
  input: unknown;
}

export interface RoutesInput {
  /** The commit the site was built from (revision.txt). */
  revision: string;
  /** The URL the site is published at, with a slash. */
  site: string;
  /** The lab module's file, relative to the base (the one the service worker loads). */
  lab: string;
  /** The line that installs the stdio server (src/mcp/manifest.ts installLine). */
  install: string;
  /** Each tool's examples, by tool name. */
  examples: Readonly<Record<string, readonly Example[]>>;
  /** The site's code block with what answers its Copy, for the human index (scripts/lib/highlight.mjs). */
  code: (text: string, lang?: 'en' | 'cs') => string;
  /** The stylesheet the page uses, relative to the base, for the human index; '' for none. */
  css?: string;
  /** The Czech of a tool's title or description, where it has one. */
  words?: (en: string) => string | undefined;
}

/** The server card: who the server is, how to reach it, and where its tools are. */
export interface ServerCard {
  schema: typeof ROUTES_SCHEMA;
  name: string;
  version: string;
  protocolVersion: string;
  revision: string;
  site: string;
  transports: {
    'streamable-http': { endpoint: string; url: string; methods: string[]; answeredBy: string; reach: string };
    stdio: { install: string; manifest: string };
    webmcp: { page: string };
  };
  tools: { count: number; list: string; each: string; names: string[] };
  lab: string;
  links: { page: string; index: string; capabilities: string; docs: string };
}

/** The tools/list result and the server's identity, as the server gives them. */
export function serverFacts(server: LineServer): { name: string; version: string; protocolVersion: string; toolsRaw: string; tools: McpTool[] } {
  const init = discovery(JSON.parse(rawResult(server.reply(rpc(1, 'server/discover')), 1)));
  const toolsRaw = rawResult(server.reply(rpc(2, 'tools/list')), 2);
  const tools = (JSON.parse(toolsRaw) as { tools: McpTool[] }).tools;
  return { name: init.serverInfo.name, version: init.serverInfo.version, protocolVersion: init.protocolVersion, toolsRaw, tools };
}

export function serverCard(facts: ReturnType<typeof serverFacts>, input: RoutesInput): ServerCard {
  return {
    schema: ROUTES_SCHEMA,
    name: facts.name,
    version: facts.version,
    protocolVersion: facts.protocolVersion,
    revision: input.revision,
    site: input.site,
    transports: {
      'streamable-http': {
        endpoint: MCP_ENDPOINT,
        url: `${input.site}${MCP_ENDPOINT}`,
        methods: [...METHODS],
        answeredBy: 'the site\'s service worker, running the lab module: the native server\'s code compiled to wasm',
        reach: 'same-origin requests from a page the service worker controls; GitHub Pages runs no server, so a client outside the browser installs the stdio server instead',
      },
      stdio: { install: input.install, manifest: 'mcp/manifest.json' },
      webmcp: { page: input.site },
    },
    tools: { count: facts.tools.length, list: TOOLS_FILE, each: `${TOOLS_DIR}/{name}.json`, names: facts.tools.map((t) => t.name) },
    lab: input.lab,
    links: { page: `${input.site}${PAGE_ROUTE}`, index: 'mcp/', capabilities: 'capabilities.json', docs: ROUTES_DOC },
  };
}

/**
 * One tool's file: its `tools/list` entry, then each example as the request line and the reply
 * line the server wrote for it, both embedded verbatim, so the reply is the native bytes.
 */
export function toolDocument(server: LineServer, tool: McpTool, examples: readonly Example[]): string {
  const calls = examples.map((ex, i) => {
    const request = rpc(i + 1, 'tools/call', { name: tool.name, arguments: ex.input });
    const response = server.reply(request);
    if (response === null) throw new Error(`mcp-routes: ${tool.name} example ${ex.name}: no reply`);
    return `{"name":${JSON.stringify(ex.name)},"request":${request},"response":${response}}`;
  });
  return `{"schema":${JSON.stringify(ROUTES_SCHEMA)},"name":${JSON.stringify(tool.name)},"endpoint":${JSON.stringify(MCP_ENDPOINT)},`
    + `"tool":${JSON.stringify(tool)},"examples":[${calls.join(',')}]}\n`;
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The index page's words in each language of the site (rule project.bilingual-site); a tool's title and description in Czech come from its package. */
const INDEX_WORDS = {
  en: { title: 'MCP routes', crumbs: 'Breadcrumb', language: 'Language', live: 'Call a tool live', card: 'server card', how: 'how it works', outside: 'Outside the browser',
    install: 'GitHub Pages runs no server. Claude Code and other stdio clients install the same server, which answers the same bytes:',
    count: (n: number) => `${n} tools`, tool: 'Tool', name: 'Title', description: 'Description',
    lead: (rev: string, n: number, post: string, live: string, file: string) => `built from ${rev}: ${n} tools, each the native server's own answer. In a page of this site, ${post} is answered by the service worker with the lab module; nothing leaves the browser. ${live} · ${file}` },
  cs: { title: 'Cesty MCP', crumbs: 'Drobečková navigace', language: 'Jazyk', live: 'Zavolat nástroj naživo', card: 'karta serveru', how: 'jak to funguje', outside: 'Mimo prohlížeč',
    install: 'GitHub Pages žádný server nespouští. Claude Code a další klienti stdio si nainstalují týž server, který odpovídá stejnými bajty:',
    count: (n: number) => `Nástroje: ${n}`, tool: 'Nástroj', name: 'Název', description: 'Popis',
    lead: (rev: string, n: number, post: string, live: string, file: string) => `sestaveno z ${rev}: nástrojů ${n}, každý s vlastní odpovědí nativního serveru. Ve stránce tohoto webu odpovídá na ${post} service worker modulem laboratoře; nic neopouští prohlížeč. ${live} · ${file}` },
} as const;

/** The routes for a person: the card's facts and every tool, linked to its file. */
export function indexPage(card: ServerCard, tools: readonly McpTool[], { css = '', code, words = () => undefined }: Pick<RoutesInput, 'css' | 'code' | 'words'>, lang: 'en' | 'cs' = 'en'): string {
  const w = INDEX_WORDS[lang];
  const dir = lang === 'en' ? '' : `${lang}/`;
  const up = lang === 'en' ? '../' : '../../';
  // below sm a tool's three cells stand under each other; the roles are written out, because a table laid
  // out as blocks loses its own
  const cell = (en: string) => {
    const to = lang === 'en' ? undefined : words(en);
    return `<td role="cell" class="px-4 max-sm:block max-sm:pt-1 max-sm:break-words sm:py-3"${lang === 'en' || to ? '' : ' lang="en"'}>${esc(to ?? en)}</td>`;
  };
  const alternates = [['en', ''], ['cs', 'cs/'], ['x-default', '']].map(([l, d]) => `<link rel="alternate" hreflang="${l}" href="${esc(card.site)}${d}mcp/">`).join('\n');
  const languages = [['en', ''], ['cs', 'cs/']].map(([l, d]) => `<a class="btn-segment min-h-11" href="${up}${d}mcp/" hreflang="${l}" lang="${l}" data-lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('');
  const rows = tools.map((t) => `<tr role="row" class="max-sm:block max-sm:py-3 max-sm:[&>td:nth-child(2)]:font-medium max-sm:[&>td:nth-child(2)]:text-heading bg-neutral-primary-medium border-b border-default-medium">`
    + `<th scope="row" role="rowheader" class="px-4 font-mono text-xs font-medium text-heading max-sm:block max-sm:break-all sm:py-3 sm:whitespace-nowrap"><a class="link-tap underline" href="${up}mcp/tools/${esc(t.name)}.json">${esc(t.name)}</a></th>`
    + `${cell(t.title)}${cell(t.description)}</tr>`).join('\n');
  return `<!doctype html>
<html lang="${lang}" class="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${w.title} · algoglyph</title>
${alternates}
<link rel="icon" href="${up}favicon.svg" type="image/svg+xml">
${css ? `<link rel="stylesheet" href="${up}${esc(css)}">` : ''}
<link rel="alternate" type="application/json" href="${up}${CARD_FILE}">
<script>try{const s=localStorage.getItem('color-theme');document.documentElement.classList.toggle('dark',s?s==='dark':matchMedia('(prefers-color-scheme: dark)').matches)}catch(e){}</script>
</head>
<body class="bg-neutral-secondary-soft">
<main class="max-w-screen-xl px-4 py-8 mx-auto">
<nav class="flex flex-wrap items-center justify-between gap-x-2 crumbs" aria-label="${w.crumbs}"><ol><li><a class="crumb" href="${up}${dir}">algoglyph</a></li><li aria-current="page">${w.title}</li></ol><span class="btn-group" role="group" aria-label="${w.language}" data-lang-switch>${languages}</span></nav>
<h1 class="mb-2 page-title">${w.title}</h1>
<p class="mb-6 max-w-3xl text-body">${esc(card.name)} ${esc(card.version)}, MCP ${esc(card.protocolVersion)}, ${w.lead(`<code class="font-mono text-sm">${esc(card.revision)}</code>`, card.tools.count, `<code class="font-mono text-sm">POST ${esc(card.transports['streamable-http'].url)}</code>`, `<a class="link" href="${up}${dir}${PAGE_ROUTE}">${w.live}</a>`, `<a class="link" href="${up}${CARD_FILE}">${w.card}</a>`)} · <a class="link" href="${up}${TOOLS_FILE}">tools.json</a> · <a class="link" href="${esc(card.links.docs)}">${w.how}</a></p>
<section class="p-4 mb-6 bg-neutral-primary-medium rounded-lg shadow sm:p-6" aria-labelledby="install-title">
<h2 id="install-title" class="mb-2 text-lg font-semibold text-heading">${w.outside}</h2>
<p class="mb-2 sentence text-body">${w.install}</p>
${code(card.transports.stdio.install, lang)}
</section>
<div class="relative overflow-x-auto bg-neutral-primary-medium rounded-lg shadow">
<table role="table" class="w-full text-sm text-left text-body max-sm:block">
<caption class="max-sm:block p-4 text-lg font-semibold text-left text-heading">${w.count(card.tools.count)}</caption>
<thead role="rowgroup" class="max-sm:sr-only text-xs text-body-strong uppercase bg-neutral-secondary-strong"><tr role="row"><th scope="col" role="columnheader" class="px-4 py-3">${w.tool}</th><th scope="col" role="columnheader" class="px-4 py-3">${w.name}</th><th scope="col" role="columnheader" class="px-4 py-3">${w.description}</th></tr></thead>
<tbody role="rowgroup" class="max-sm:block">
${rows}
</tbody>
</table>
</div>
</main>
</body>
</html>
`;
}

/** Every file the routes publish, as { fileName: text }, from the server and the build's facts. */
export function routeFiles(server: LineServer, input: RoutesInput): Record<string, string> {
  const facts = serverFacts(server);
  const card = serverCard(facts, input);
  const cardText = `${JSON.stringify(card, null, 2)}\n`;
  const files: Record<string, string> = {
    [CARD_FILE]: cardText,
    [SERVER_FILE]: cardText,
    [TOOLS_FILE]: `${facts.toolsRaw}\n`,
    [INDEX_FILE]: indexPage(card, facts.tools, input),
    [`cs/${INDEX_FILE}`]: indexPage(card, facts.tools, input, 'cs'),
  };
  for (const t of facts.tools) files[toolFile(t.name)] = toolDocument(server, t, input.examples[t.name] ?? []);
  return files;
}
