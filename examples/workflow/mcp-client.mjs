#!/usr/bin/env node
// An MCP client that is not ours: the official SDK (@modelcontextprotocol/sdk) starts
// `algoglyph capabilities mcp` over stdio and walks the workflow as Claude Code would: discover
// the tools, search the catalogue, read both prefilled intents, plan each over the sample map,
// and run each plan. The SDK checks every structuredContent against the outputSchema the server
// advertises. The plans and runs must equal the kernel's committed native outputs, which
// test/workflow.test.ts holds the page's wasm build to byte for byte: so the page and MCP give the
// same plan identity, cost and expansions. A negative weight must be refused before any search.
// It prints the reference run and exits 1 on any difference, so CI runs it as a check.
//
//   node examples/workflow/mcp-client.mjs [path/to/algoglyph]   (default: target/debug/algoglyph)
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const FIX = 'crates/algoglyph-kernels/fixtures/workflow';
const TOOLS = ['algoglyph_workflow_search', 'algoglyph_workflow_interpret', 'algoglyph_workflow_plan', 'algoglyph_workflow_run'];
const bin = resolve(process.argv[2] ?? 'target/debug/algoglyph');
const native = (name) => JSON.parse(readFileSync(`${FIX}/${name}.json`, 'utf8')).result;
const problems = [];

const client = new Client({ name: 'algoglyph-workflow-example', version: '1' });
await client.connect(new StdioClientTransport({ command: bin, args: ['capabilities', 'mcp'] }));
const { tools } = await client.listTools();
for (const t of TOOLS) if (!tools.some((x) => x.name === t)) problems.push(`tools/list has no ${t}`);

const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args });
  if (r.isError) throw new Error(`${name}: ${r.content[0].text}`);
  return r.structuredContent;
};

const found = await call('algoglyph_workflow_search', { query: 'shortest path' });
const fixture = found.catalogue.fixtures[0];
const input = { kind: 'fixture', id: fixture.id };
const report = { catalogue_revision: found.catalogue_revision, steps: found.hits.map((h) => h.id), runs: {} };
for (const [name, example] of [['path', found.catalogue.examples[0]], ['compare', found.catalogue.examples[1]]]) {
  const read = await call('algoglyph_workflow_interpret', { text: example.text });
  if (read.status !== 'understood') problems.push(`${example.id}: ${read.message}`);
  const plan = await call('algoglyph_workflow_plan', { intent: read.intent, input });
  if (!isDeepStrictEqual(plan, native(`${name}.plan`))) problems.push(`${name}: the plan differs from the native output`);
  const run = await call('algoglyph_workflow_run', { plan, input });
  if (!isDeepStrictEqual(run, native(`${name}.run`))) problems.push(`${name}: the run differs from the native output`);
  const runs = run.result_type === 'PathResult' ? [run.result] : run.result.runs;
  for (const r of runs) if (r.cost !== fixture.optimal_cost) problems.push(`${name}: ${r.label} cost ${r.cost}, not ${fixture.optimal_cost}`);
  report.runs[name] = {
    intent: example.text,
    plan_identity: plan.identity,
    nodes: plan.nodes.map((n) => n.label),
    bindings: plan.edges.map((e) => `${e.from.node}.${e.from.port}>${e.to.node}.${e.to.port}`),
    results: runs.map((r) => ({ label: r.label, path: r.path.join(' → '), cost: r.cost, expansions: r.expansions })),
  };
}
const refused = await client.callTool({
  name: 'algoglyph_workflow_plan',
  arguments: { intent: { goal: 'shortest_path', start: 'A', target: 'B' }, input: { kind: 'csv', text: 'from,to,cost\nA,B,1\nB,A,-1\n' } },
});
const error = JSON.parse(refused.content[0].text).error;
if (!refused.isError || error.reason !== 'missing_precondition') problems.push(`a negative weight was planned: ${refused.content[0].text}`);
report.negative_weight = `${error.code}/${error.reason}: ${error.message}`;
await client.close();

console.log(JSON.stringify(report, null, 2));
for (const p of problems) console.error(`mcp-client: ${p}`);
process.exit(problems.length ? 1 : 0);
