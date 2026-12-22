// What the workflow screen shows, derived from the catalogue, the plan and the run and from
// nothing else: the DAG's layers and bindings, a node's real inputs and outputs, the result's
// view chosen by its type's renderer, the export, the active example, and which answer may still
// be shown. Pure: no DOM, no network, no storage; test/workflow.test.ts runs every function here.
import type { Binding, Catalogue, InputSource, Intent, Plan, Requests, RunResult, StepDecl, TypeDecl } from './api';

export const EXPORT_FORMAT = 'algoglyph.workflow-export/v1';
export const INPUT_NODE = 'input';

export const bindingKey = (b: Binding): string => `${b.from.node}.${b.from.port}>${b.to.node}.${b.to.port}`;

export interface GraphNode {
  id: string;
  label: string;
  /** 0 for the input; 1 + the deepest node it reads from otherwise. */
  layer: number;
  step: StepDecl | null;
  /** What it reads, as `port ← node.port`. */
  reads: { port: string; from: string; type: string }[];
}

export interface GraphModel {
  layers: GraphNode[][];
  edges: { key: string; from: string; to: string; type: string }[];
  /** Nodes that compute: the plan's nodes, without its input. */
  steps: number;
}

/** The plan's DAG in layers by dependency, read from its real output→input bindings. */
export function graphModel(plan: Plan, cat: Catalogue): GraphModel {
  const layer = new Map<string, number>([[INPUT_NODE, 0]]);
  for (const id of plan.order) {
    const from = plan.edges.filter((e) => e.to.node === id).map((e) => layer.get(e.from.node) ?? 0);
    layer.set(id, 1 + Math.max(0, ...from));
  }
  const inputLabel = plan.input.fixture
    ? cat.fixtures.find((f) => f.id === plan.input.fixture)?.label ?? plan.input.fixture
    : `${typeLabel(cat, plan.input.type)} (${plan.input.kind === 'csv' ? 'your CSV' : 'your graph'})`;
  const nodes: GraphNode[] = [
    { id: INPUT_NODE, label: inputLabel, layer: 0, step: null, reads: [] },
    ...plan.order.map((id) => {
      const n = plan.nodes.find((x) => x.id === id) as Plan['nodes'][number];
      return {
        id,
        label: n.label,
        layer: layer.get(id) ?? 1,
        step: cat.steps.find((s) => s.id === n.step) ?? null,
        reads: plan.edges.filter((e) => e.to.node === id).map((e) => ({ port: e.to.port, from: `${e.from.node}.${e.from.port}`, type: e.type })),
      };
    }),
  ];
  const depth = Math.max(...nodes.map((n) => n.layer));
  const layers = Array.from({ length: depth + 1 }, (_, i) => nodes.filter((n) => n.layer === i));
  return {
    layers,
    edges: plan.edges.map((e) => ({ key: bindingKey(e), from: e.from.node, to: e.to.node, type: e.type })),
    steps: plan.nodes.length,
  };
}

export const typeLabel = (cat: Catalogue, id: string): string => cat.types.find((t) => t.id === id)?.label ?? id;

/** A node's reasons: the planner's decisions about it. */
export const reasons = (plan: Plan, node: string) => plan.decisions.filter((d) => d.node === node);

/** What a node read and wrote in a run, and its parameters, for the inspector. */
export function inspect(plan: Plan, run: RunResult | null, id: string) {
  const node = plan.nodes.find((n) => n.id === id);
  const outputs = run?.nodes.find((n) => n.id === id)?.outputs ?? null;
  const inputs = plan.edges.filter((e) => e.to.node === id).map((e) => ({
    port: e.to.port,
    from: `${e.from.node}.${e.from.port}`,
    type: e.type,
    value: e.from.node === INPUT_NODE ? run?.input ?? null : run?.nodes.find((n) => n.id === e.from.node)?.outputs[e.from.port] ?? null,
  }));
  return { node, params: node?.params ?? {}, inputs, outputs, reasons: reasons(plan, id) };
}

export type ResultView =
  | { renderer: 'path'; label: string; path: string[]; status: string; fields: { key: string; label: string; unit: string | null; value: string }[] }
  | { renderer: 'comparison'; label: string; columns: { key: string; label: string; unit: string | null }[];
    rows: { node: string; cells: string[]; valid: boolean; fewest: boolean; path: string[] }[];
    path: string[]; summary: string }
  | { renderer: 'generic'; label: string; fields: { key: string; label: string; unit: string | null; value: string }[] };

const show = (v: unknown): string => {
  if (v === null || v === undefined) return '—';
  if (Array.isArray(v)) return v.join(' → ');
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(12)));
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
};

/**
 * The view of a result, chosen by its type's renderer in the catalogue; a type with an unknown
 * renderer is drawn by its declared fields. Labels and units are the catalogue's.
 */
export function resultView(cat: Catalogue, type: string, value: unknown): ResultView {
  const t: TypeDecl = cat.types.find((x) => x.id === type) ?? { id: type, label: type, summary: '', renderer: null, fields: [] };
  const v = (value ?? {}) as Record<string, unknown>;
  const fields = t.fields.map((f) => ({ ...f, value: show(v[f.key]) }));
  if (t.renderer === 'path') {
    return { renderer: 'path', label: t.label, path: (v.path as string[]) ?? [], status: String(v.status ?? ''), fields: fields.filter((f) => f.key !== 'path') };
  }
  if (t.renderer === 'comparison') {
    const runs = (v.runs as Record<string, unknown>[]) ?? [];
    const fewest = new Set((v.fewest_expansions as string[]) ?? []);
    const best = runs.find((r) => r.cost !== null && r.valid) ?? runs[0];
    const same = v.same_cost === true ? 'Every search found a path of the same cost' : v.same_cost === false ? 'The searches disagree on the cost' : 'No search found a path';
    return {
      renderer: 'comparison',
      label: t.label,
      columns: t.fields.map(({ key, label, unit }) => ({ key, label, unit })),
      rows: runs.map((r) => ({
        node: String(r.node),
        cells: t.fields.map((f) => show(r[f.key])),
        valid: r.valid === true,
        fewest: fewest.has(String(r.node)),
        path: (r.path as string[]) ?? [],
      })),
      path: (best?.path as string[]) ?? [],
      summary: `${same}; every path ${v.all_valid ? 'checked against the graph' : 'NOT valid on the graph'}; ${v.same_input ? 'all on the same graph, start and target' : 'inputs differ'}; spread ${show(v.expansion_spread)} expansions.`,
    };
  }
  return { renderer: 'generic', label: t.label, fields };
}

/** The input select's value while the input comes from the request's JSON, as the form has no field for it. */
export const REQUEST_INPUT = 'request';

/**
 * The planner's request a reader wrote as JSON (algoglyph_workflow_plan's arguments), what the
 * intent may leave out filled as the planner fills it; null when it has no intent or no input.
 */
export function requestOf(v: unknown): Requests['plan'] | null {
  const { intent, input } = (v ?? {}) as Partial<Requests['plan']>;
  if (!intent || typeof intent !== 'object' || !input || typeof input !== 'object') return null;
  return { intent: { ...intent, compare_expansions: intent.compare_expansions ?? false, heuristic: intent.heuristic ?? 'auto' }, input };
}

/** Which of the form's inputs a request's input is: a fixture it lists, the CSV box, or neither. */
export const formInput = (input: InputSource, cat: Catalogue): string => (input.kind === 'csv' ? 'csv'
  : input.kind === 'fixture' && cat.fixtures.some((f) => f.id === input.id) ? input.id : REQUEST_INPUT);

/** The input as an export carries it: a fixture by reference, a reader's CSV or graph embedded or not. */
export function exportInput(input: InputSource, plan: Plan, embed: boolean): unknown {
  if (input.kind === 'fixture' || embed) return input;
  const csv = input.kind === 'csv';
  return {
    kind: 'reference',
    sha256: plan.input.sha256,
    edges: plan.input.edges,
    note: csv
      ? 'the CSV is not embedded. Its SHA-256 is of the text without a leading byte-order mark and with CRLF as LF. To reproduce, replace this input with {"kind":"csv","text":<the same file>}.'
      : 'the graph is not embedded. Its SHA-256 is of its JSON. To reproduce, replace this input with {"kind":"graph","graph":<the same graph>}.',
  };
}

export interface RunMeta { run_id: string; started_at: string; duration_ms: number; where: string }

/**
 * The export: the run request (plan and input; the MCP tool algoglyph_workflow_run accepts it as
 * it is, unless a reader's CSV was left out and only its digest stands for it), the run's
 * metadata, and its output. The output reports every intermediate graph by digest and counts.
 */
export function exportDoc(plan: Plan, input: InputSource, run: RunResult, meta: RunMeta, embed: boolean) {
  const reference = input.kind !== 'fixture' && !embed;
  return {
    format: EXPORT_FORMAT,
    reproduce: reference
      ? `call algoglyph.workflow.run with \`request\`, its input replaced by ${input.kind === 'csv' ? '{"kind":"csv","text":<the same file>}' : '{"kind":"graph","graph":<the same graph>}'}`
      : 'call algoglyph.workflow.run with `request` (the MCP tool algoglyph_workflow_run, or the page)',
    request: { plan, input: exportInput(input, plan, embed) },
    run: meta,
    output: run,
  };
}

/** The example whose intent the current one is: derived from the text, never stored. */
export function activeExample(intent: Intent | null, examples: { id: string; intent: Intent | null }[]): string | null {
  if (!intent) return null;
  const same = (a: Intent, b: Intent) => a.goal === b.goal && a.start === b.start && a.target === b.target
    && a.compare_expansions === b.compare_expansions && a.heuristic === b.heuristic;
  return examples.find((x) => x.intent && same(x.intent, intent))?.id ?? null;
}

/**
 * Which answer may still be shown. Every change of the inputs opens a new generation; a plan
 * or a run answers for the generation it was asked in, and a run for the plan identity it ran,
 * so a late answer never overwrites a newer state.
 */
export class Tickets {
  private gen = 0;
  private runId = 0;
  private running: { id: number; identity: string; gen: number } | null = null;

  /** A new input: every answer asked before is stale. */
  change(): number { return ++this.gen; }
  get generation(): number { return this.gen; }
  current(gen: number): boolean { return gen === this.gen; }

  startRun(identity: string): number {
    this.running = { id: ++this.runId, identity, gen: this.gen };
    return this.runId;
  }

  /** Whether a run's answer is for the run asked last, on the plan still shown. */
  acceptRun(id: number, identity: string): boolean {
    const r = this.running;
    return !!r && r.id === id && r.identity === identity && r.gen === this.gen;
  }
}

/** The query a link carries: the intent text, the mode, the endpoints and a fixture; never a CSV. */
/**
 * The link of the screen's state. Over a reader's own CSV or graph it carries only the mode and that the
 * input is the reader's: the intent text and the endpoints name the reader's vertices, and a URL
 * travels (history, referrers, shared links), so none of them is written (project.user-data-stays-local).
 */
export function linkQuery(s: { text: string; mode: string; start: string; target: string; input: string }): string {
  const q = new URLSearchParams();
  const own = s.input === 'csv' || s.input === REQUEST_INPUT;
  if (!own) q.set('text', s.text);
  if (s.mode !== 'auto') q.set('mode', s.mode);
  if (!own && s.start) q.set('start', s.start);
  if (!own && s.target) q.set('target', s.target);
  q.set('input', s.input);
  return q.toString();
}

export function readQuery(query: string): { text?: string; mode?: string; start?: string; target?: string; input?: string; example?: string } {
  const q = new URLSearchParams(query);
  const get = (k: string) => q.get(k) ?? undefined;
  return { text: get('text'), mode: get('mode'), start: get('start'), target: get('target'), input: get('input'), example: get('example') };
}
