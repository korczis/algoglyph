// The algorithm graph page (#/graph?g=<code>, ADR 0032): a graph of typed algorithm nodes, opened
// from the code a link carries. Every node type is derived from the capability the site serves
// (capabilities.json) and the compiled contract (src/contract/_node.mjs); nothing names an
// algorithm here. The code is checked (digest, types, bounds, bindings, cycles) before anything
// runs, a refusal names the fault, and Run executes each node's own package, unedited, in the lab
// module (the Rust runtime in wasm, in a worker) with upstream outputs bound to downstream inputs.
// Text from a code or a result is set as text, never markup. Flowbite Pro cards and badges.
import { siteBase } from '../mcp/card';
import { workerClient, type LabClient } from '../livebook/client';
import { BTN, BTN_PRIMARY, h, MUTED } from '../ide/ui';
import { checkGraph, decodeGraph, encodeGraph, nodeDescriptor, order } from './_node.mjs';
import { contractIds, loadContract } from './load';
import { invokeCapability } from './run';

const CARD = 'min-w-0 p-4 bg-white border border-gray-200 rounded-lg shadow-sm sm:p-6 dark:bg-gray-800 dark:border-gray-700';
const H2 = 'mb-3 text-lg font-semibold text-gray-900 dark:text-white';
const INPUT = 'bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 font-mono dark:bg-gray-700 dark:border-gray-600 dark:text-white';
const BADGE = 'inline-flex items-center text-xs font-medium px-2.5 py-0.5 rounded-sm';
const OK = 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
const BAD = 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';

interface Graph { schema: string; nodes: { id: string; type: string; params?: Record<string, unknown> }[]; edges: { from: { node: string; port: string }; to: { node: string; port: string } }[]; digest: string }
type Descriptors = Record<string, { type: string; capability: string; inputs: { port: string; type: string }[]; outputs: { port: string; type: string }[]; verification: { oracle: string; lean_level: string | null; relation_to_rhai: string } }>;

export interface GraphPageOptions { query: string; writeLink(query: string): void }
export interface GraphPage { unmount(): void }

/** The node descriptors of every contracted algorithm, from the served capabilities and the compiled contracts. */
async function descriptorsOf(): Promise<Descriptors> {
  const caps = (await (await fetch(new URL('capabilities.json', siteBase()))).json()).capabilities as { id: string; cell?: { origin?: { package?: string } } }[];
  const out: Descriptors = {};
  for (const id of contractIds()) {
    const contract = await loadContract(id);
    const cap = caps.find((c) => c.cell?.origin?.package === id);
    if (contract && cap) { const d = await nodeDescriptor(cap, contract); out[d.type] = d; }
  }
  return out;
}

export function mountGraphPage(host: HTMLElement, opts: GraphPageOptions): GraphPage {
  let lab: LabClient | null = null;
  const input = h('textarea', { id: 'graph-code', rows: '3', class: INPUT, spellcheck: 'false', 'data-graph-code': '', 'aria-label': 'Graph code' });
  const status = h('p', { class: MUTED, 'data-graph-status': '', role: 'status' });
  const body = h('div', { 'data-graph-body': '' });
  const runBtn = h('button', { type: 'button', class: BTN_PRIMARY, 'data-graph-run': '', disabled: true }, 'Run the graph');
  const openBtn = h('button', { type: 'button', class: BTN, 'data-graph-open': '' }, 'Open this code');
  const results = h('div', { 'data-graph-results': '', class: 'mt-3' });
  host.replaceChildren(h('div', { class: CARD, 'data-graph': '' },
    h('h2', { class: H2 }, 'Graph code'),
    h('label', { class: 'block mb-2 text-sm font-medium text-gray-900 dark:text-white', for: 'graph-code' }, 'Paste a code, or open a link that carries one'),
    input,
    h('div', { class: 'flex flex-wrap gap-2 mt-2' }, openBtn, runBtn),
    status, body, results));

  let current: Graph | null = null;
  let descriptors: Descriptors = {};
  const say = (text: string, bad = false) => { status.textContent = text; status.dataset.graphState = bad ? 'refused' : 'ok'; };

  async function open(code: string): Promise<void> {
    current = null;
    runBtn.disabled = true;
    results.replaceChildren();
    body.replaceChildren();
    let g: Graph;
    try { g = await decodeGraph(code.trim()); } catch (e) { say(`The code is refused: ${e instanceof Error ? e.message : e}`, true); return; }
    descriptors = await descriptorsOf();
    const errors = checkGraph(g, descriptors) as string[];
    const rows = g.nodes.map((n) => h('tr', { 'data-graph-node': n.id },
      h('th', { scope: 'row', class: 'px-3 py-2 text-left font-mono' }, n.id),
      h('td', { class: 'px-3 py-2 font-mono' }, n.type),
      h('td', { class: 'px-3 py-2 font-mono' }, JSON.stringify(n.params ?? {})),
      h('td', { class: 'px-3 py-2' }, descriptors[n.type]
        ? h('span', { class: `${BADGE} ${OK}` }, `oracle ${descriptors[n.type].verification.oracle}; Lean: ${descriptors[n.type].verification.lean_level ?? 'none'}; ${descriptors[n.type].verification.relation_to_rhai}`)
        : h('span', { class: `${BADGE} ${BAD}` }, 'unknown node type'))));
    const edges = g.edges.map((e) => h('li', { class: 'font-mono text-sm', 'data-graph-edge': '' }, `${e.from.node}.${e.from.port} → ${e.to.node}.${e.to.port}`));
    body.replaceChildren(
      h('div', { class: 'mt-4 overflow-x-auto' }, h('table', { class: 'w-full text-sm text-gray-900 dark:text-gray-200' },
        h('caption', { class: 'sr-only' }, 'Nodes of the graph'),
        h('thead', {}, h('tr', {}, ...['Node', 'Type', 'Parameters', 'Verification'].map((t) => h('th', { scope: 'col', class: 'px-3 py-2 text-left text-xs uppercase text-gray-700 dark:text-gray-300' }, t)))),
        h('tbody', {}, ...rows))),
      h('ul', { class: 'mt-2 list-disc ps-5' }, ...edges));
    if (errors.length) {
      say(`The graph is refused: ${errors.join('; ')}`, true);
      return;
    }
    current = g;
    runBtn.disabled = false;
    say(`The graph holds: ${g.nodes.length} node(s), ${g.edges.length} edge(s), digest ${g.digest.slice(0, 19)}…`);
    opts.writeLink(`g=${encodeURIComponent(encodeGraph(g))}`);
  }

  async function run(): Promise<void> {
    if (!current) return;
    runBtn.disabled = true;
    results.replaceChildren(h('p', { class: MUTED, 'data-graph-running': '' }, 'Running in the lab module…'));
    lab ??= workerClient();
    const out: Record<string, Record<string, unknown>> = {};
    try {
      for (const id of order(current) as string[]) {
        const n = current.nodes.find((x) => x.id === id)!;
        const request: Record<string, unknown> = { ...(n.params ?? {}) };
        for (const e of current.edges.filter((x) => x.to.node === id)) request[e.to.port] = out[e.from.node][e.from.port];
        out[id] = await invokeCapability(lab, descriptors[n.type].capability, request);
      }
      results.replaceChildren(...current.nodes.map((n) => h('div', { class: 'mb-2', 'data-graph-result': n.id },
        h('span', { class: `${BADGE} ${OK}` }, n.id),
        h('span', { class: 'ms-2 font-mono text-sm text-gray-900 dark:text-gray-200' },
          Object.entries(out[n.id]).filter(([, v]) => typeof v !== 'object').map(([k, v]) => `${k} = ${v}`).join(', ')))));
    } catch (e) {
      results.replaceChildren(h('p', { class: `${BADGE} ${BAD}`, role: 'alert', 'data-graph-error': '' }, e instanceof Error ? e.message : String(e)));
    }
    runBtn.disabled = false;
  }

  openBtn.addEventListener('click', () => { void open(input.value); });
  runBtn.addEventListener('click', () => { void run(); });
  const code = new URLSearchParams(opts.query).get('g');
  if (code) { input.value = code; void open(code); } else say('No code yet. Paste one, or open a link that carries it.');
  return { unmount() { lab?.close(); host.replaceChildren(); } };
}
