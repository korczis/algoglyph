// The workflow capabilities as the browser calls them: the Rust kernel compiled to wasm32
// (crates/algoglyph-kernels/src/workflow), through src/core/capability.ts, with the same JSON in
// and the same envelope out as the MCP server's tools (algoglyph capabilities mcp). Nothing here
// plans, validates or searches: the types below are the fields the page reads, and
// test/workflow.test.ts holds them to the schemas the runtime derives (public/capabilities.json).
import { respond, type Envelope } from '../core/capability';

export type Op = 'search' | 'interpret' | 'plan' | 'run';

/** The wasm prefix of each capability (crates/algoglyph-kernels/src/workflow/abi.rs). */
export const PREFIX: Record<Op, string> = { search: 'wfsearch', interpret: 'wfinterp', plan: 'wfplan', run: 'wfrun' };

/** The MCP tool that is the same capability. */
export const toolOf = (op: Op): string => `algoglyph_workflow_${op}`;

export type Mode = 'auto' | 'shortest_path' | 'compare_expansions';
export type Heuristic = 'auto' | 'zero' | 'informed';

export interface Intent {
  goal: string;
  start: string;
  target: string;
  compare_expansions: boolean;
  heuristic: Heuristic;
}

export type InputSource =
  | { kind: 'fixture'; id: string }
  | { kind: 'csv'; text: string }
  | { kind: 'graph'; graph: { edges: { from: string; to: string; cost: number }[] } };

export interface FieldDecl { key: string; label: string; unit: string | null }
export interface TypeDecl { id: string; label: string; summary: string; renderer: string | null; fields: FieldDecl[] }
export interface PortDecl { id: string; label: string; type: string; many: boolean; min: number }
export interface OptionDecl { id: string; label: string; informed: boolean; requires: string[]; needs: string }
export interface ParamDecl { id: string; label: string; kind: string; options: OptionDecl[] }
export interface StepDecl {
  id: string; version: number; label: string; summary: string; executor: string;
  inputs: PortDecl[]; outputs: PortDecl[]; params: ParamDecl[];
  preconditions: string[]; guarantees: string[]; plate: string | null; tags: string[];
}
export interface Catalogue {
  schema: string;
  types: TypeDecl[];
  metrics: { id: string; label: string; unit: string; definition: string }[];
  goals: { id: string; label: string; summary: string; result: string }[];
  steps: StepDecl[];
  fixtures: { id: string; label: string; file: string; sha256: string; start: string; target: string; optimal_cost: number; note: string }[];
  examples: { id: string; label: string; lang: string; text: string; fixture: string }[];
  vocabulary: { means: string; phrases: string[] }[];
  endpoints: { lang: string; start: string; target: string }[];
}

export interface SearchResult {
  capability: string;
  contract_version: number;
  catalogue_revision: string;
  rules_version: number;
  rules: [string, string][];
  hits: { id: string; label: string; score: number }[];
  catalogue: Catalogue;
  fixtures: { id: string; csv: string }[];
}

export interface Interpretation {
  status: 'understood' | 'ambiguous' | 'incomplete';
  intent: Intent | null;
  matched: { text: string; means: string }[];
  missing: string[];
  options: { mode: Mode; label: string }[];
  message: string;
}

export interface PortRef { node: string; port: string }
export interface Binding { from: PortRef; to: PortRef; type: string }
export interface PlanNode { id: string; step: string; version: number; label: string; params: Record<string, string> }
export interface Decision { node: string | null; code: string; text: string; facts: string[] }

export interface Plan {
  schema: string;
  rules_version: number;
  catalogue_revision: string;
  intent: Intent;
  input: { kind: string; fixture: string | null; sha256: string; type: string; facts: string[]; vertices: number; edges: number };
  nodes: PlanNode[];
  edges: Binding[];
  order: string[];
  result: PortRef;
  decisions: Decision[];
  identity: string;
}

export interface PathResult {
  step: string; label: string; status: 'found' | 'no_path'; start: string; target: string;
  path: string[]; cost: number | null; expansions: number; stale_skipped: number; pushed: number;
  heuristic: string | null; graph: string;
}

export interface Comparison {
  metric: string; start: string; target: string;
  runs: { node: string; step: string; label: string; status: string; path: string[]; cost: number | null; expansions: number; heuristic: string | null; valid: boolean }[];
  same_input: boolean; all_valid: boolean; same_cost: boolean | null; fewest_expansions: string[]; expansion_spread: number;
}

export interface RunResult {
  capability: string;
  contract_version: number;
  plan_identity: string;
  input: { kind: string; sha256: string; type: string; edges: number };
  nodes: { id: string; step: string; status: string; outputs: Record<string, unknown> }[];
  result_type: string;
  result: unknown;
}

export interface Requests {
  search: { query?: string };
  interpret: { text: string; mode?: Mode; start?: string; target?: string };
  plan: { intent: Intent; input: InputSource };
  run: { plan: Plan; input: InputSource };
}

export interface Results {
  search: SearchResult;
  interpret: Interpretation;
  plan: Plan;
  run: RunResult;
}

/** Answer one request in the kernel, text for text as every native client gets it. */
export function call<O extends Op>(op: O, request: Requests[O]): Envelope<Results[O]> {
  return JSON.parse(respond(PREFIX[op], JSON.stringify(request))) as Envelope<Results[O]>;
}
