// The delivery chain (ADR 0025, rule project.delivery-chain): Rust → WebAssembly → derived Pages
// that follow the MCP convention → GitHub Pages. Every public explanation shows these four stages
// in this order, and every fact on a stage is derived from the repository
// (scripts/lib/chain-facts.mjs), never typed. Pure and import-free, so that Node runs it as it is:
// the README's derived region (scripts/build-readme.mjs), the home page (src/main.ts, through the
// build's __ALGOGLYPH_CHAIN__) and the check (checkChain) read one model.

import { PROTOCOL } from '../../scripts/lib/mcp.mjs';
/** Chrome's documentation of WebMCP, the browser API the derived Pages register their tools with. */
export const WEBMCP_DOCS = 'https://developer.chrome.com/docs/ai/webmcp';
/** The MCP revision the server and its routes speak (src/mcp-routes/routes.ts PROTOCOL). */
export const MCP_SPEC = 'https://modelcontextprotocol.io/specification/' + PROTOCOL;
/** Where the architecture says how the chain works. */
export const CHAIN_DOC = 'https://github.com/korczis/algoglyph/blob/main/docs/ARCHITECTURE.md#delivery-chain';

/** What the repository says about each stage (scripts/lib/chain-facts.mjs). */
export interface ChainFacts {
  /** The Rust crates under crates/, by package name. */
  crates: string[];
  /** Capabilities whose kernel is Rust, and those that are Rhai packages the Rust runtime runs. */
  rust: number;
  rhai: number;
  /** The WebAssembly modules scripts/wasm.sh builds, each from a crate above. */
  wasm: string[];
  /** The workflows that deploy to GitHub Pages. */
  deploy: string[];
  /** The local actions those deploys are gated on, with each action's own name. */
  guards: { path: string; name: string }[];
}

/** The MCP files and route the build derives (src/mcp-routes/routes.ts), relative to the site. */
export interface ChainRoutes {
  manifest: string;
  card: string;
  tools: string;
  toolsDir: string;
  endpoint: string;
}

export interface ChainStage {
  key: 'rust' | 'wasm' | 'pages' | 'github';
  step: number;
  title: string;
  value: string;
  detail: string;
  href: string;
}

declare const __ALGOGLYPH_CHAIN__: ChainFacts | undefined;

/** The facts the build read (vite.config.ts), or null outside a build. */
export function builtChain(): ChainFacts | null {
  return typeof __ALGOGLYPH_CHAIN__ === 'object' && __ALGOGLYPH_CHAIN__ !== null ? __ALGOGLYPH_CHAIN__ : null;
}

/** The stage titles, in the one order every explanation shows them. */
export const STAGE_TITLES: readonly string[] = ['Rust', 'WebAssembly', 'Derived Pages (MCP)', 'GitHub Pages'];

const list = (xs: readonly string[]) => (xs.length < 2 ? xs.join('')
  : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const base = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** The four stages, each with its derived facts. `site` is the base a link starts with. */
export function chainStages(f: ChainFacts, r: ChainRoutes, site: string, repo: string): ChainStage[] {
  const tools = f.rust + f.rhai;
  return [
    { key: 'rust', step: 1, title: STAGE_TITLES[0], value: count(f.crates.length, 'crate'),
      detail: `${f.rust} kernels in Rust and ${f.rhai} Rhai packages its runtime runs, each one typed `
        + `contract validated in one place (${list(f.crates)})`, href: `${repo}/tree/main/crates` },
    { key: 'wasm', step: 2, title: STAGE_TITLES[1], value: count(f.wasm.length, 'module'),
      detail: `${list(f.wasm)}, compiled for wasm32-unknown-unknown; the lab module is the native `
        + 'MCP server, answering in the browser byte for byte', href: `${repo}/blob/main/scripts/wasm.sh` },
    { key: 'pages', step: 3, title: STAGE_TITLES[2], value: count(tools, 'tool'),
      detail: `${r.manifest}, ${r.card}, ${r.tools} and ${r.toolsDir}/, WebMCP tools on `
        + `document.modelContext and POST ${r.endpoint} from the service worker, all written by the `
        + 'build from the registry', href: `${site}${r.card}` },
    { key: 'github', step: 4, title: STAGE_TITLES[3], value: count(f.deploy.length, 'workflow'),
      detail: `${list(f.deploy.map(base))} deploy to GitHub Pages`
        + (f.guards.length ? `, gated by ${list(f.guards.map((g) => `${g.name.replace(/^./, (c) => c.toLowerCase())} (${g.path})`))}` : '')
        + '; production serves revision.txt and is verified in a real browser after every deploy',
      href: `${repo}/deployments/github-pages` },
  ];
}

/** The chain as a Mermaid flowchart (GitHub renders it in the README). */
export function chainMermaid(stages: readonly ChainStage[]): string {
  const node = (s: ChainStage) => `  ${s.key}["${s.step}. ${s.title}<br/>${s.value}"]`;
  const links = stages.slice(1).map((s, i) => `  ${stages[i].key} --> ${s.key}`);
  return ['```mermaid', 'flowchart LR', ...stages.map(node), ...links,
    '  webmcp(["WebMCP in Chrome<br/>document.modelContext"])', '  pages -.-> webmcp', '```'].join('\n');
}

/**
 * What a public explanation of the chain misses: each stage title, in order, and the link to
 * Chrome's WebMCP documentation. An empty list is a complete explanation.
 */
export function checkChain(text: string, titles: readonly string[] = STAGE_TITLES): string[] {
  const findings: string[] = [];
  let at = 0;
  titles.forEach((t, k) => {
    const i = text.indexOf(t, at);
    if (i < 0) findings.push(k ? `no stage "${t}" after "${titles[k - 1]}"` : `no stage "${t}"`);
    else at = i + t.length;
  });
  if (!text.includes(WEBMCP_DOCS)) findings.push(`no link to ${WEBMCP_DOCS}`);
  return findings;
}
