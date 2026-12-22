#!/usr/bin/env node
// An MCP client that is not ours checks every answer against the outputSchema the server
// advertises: the official SDK (@modelcontextprotocol/sdk) validates each structuredContent with
// Ajv before it returns it. A Rhai package's outputSchema is inferred from its examples' outputs
// (crates/algoglyph-runtime/src/script.rs, describe()): a leaf is nullable only where one of them
// holds null. These answers carry a null where the reference output has a number, which a schema
// inferred from the reference output alone refused:
//   - algoglyph_bellman-ford with an unreachable vertex: its dist is null there;
//   - algoglyph_graph_dijkstra with no path: its cost is null.
// Each must reach the client validated, with the null in place. The schema still means something:
// a homogeneous answer with no null (algoglyph_binary-search's) validates, and the same answer with
// a string, or a null no answer has, where the schema says integer is refused by the SDK's own
// validator. Exits 1 on any difference, so CI runs it as a check.
//
//   node examples/output-schema/mcp-client.mjs [path/to/algoglyph]   (default: target/debug/algoglyph)
import { resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv';

const bin = resolve(process.argv[2] ?? 'target/debug/algoglyph');
const problems = [];
const client = new Client({ name: 'algoglyph-output-schema-example', version: '1' });
await client.connect(new StdioClientTransport({ command: bin, args: ['capabilities', 'mcp'] }));
const { tools } = await client.listTools();

const cases = [
  {
    tool: 'algoglyph_bellman-ford',
    args: { vertices: 3, source: 0, edges: [[0, 1, 4]] },
    holds: (r) => r.status === 'ok' && r.dist[0] === 0 && r.dist[1] === 4 && r.dist[2] === null,
    what: 'dist [0, 4, null]: vertex 2 is unreached',
  },
  {
    tool: 'algoglyph_graph_dijkstra',
    args: { input: { kind: 'graph', graph: { edges: [{ from: 'A', to: 'B', cost: 1 }, { from: 'C', to: 'A', cost: 1 }] } }, params: { start: 'A', target: 'C' } },
    holds: (r) => r.status === 'no_path' && r.cost === null && r.path.length === 0,
    what: 'no_path with cost null: C has no edge in',
  },
];

for (const c of cases) {
  if (!tools.some((t) => t.name === c.tool && t.outputSchema)) { problems.push(`${c.tool}: not served with an outputSchema`); continue; }
  try {
    const r = await client.callTool({ name: c.tool, arguments: c.args });
    if (r.isError) problems.push(`${c.tool}: refused: ${r.content[0].text}`);
    else if (!c.holds(r.structuredContent)) problems.push(`${c.tool}: expected ${c.what}, got ${JSON.stringify(r.structuredContent).slice(0, 200)}`);
    else console.log(`output-schema: ${c.tool} validated against its outputSchema: ${c.what}`);
  } catch (e) {
    problems.push(`${c.tool}: the SDK refused the answer: ${e.message}`);
  }
}
// the schema still refuses a wrong type: the SDK's validator on the served outputSchema
const search = tools.find((t) => t.name === 'algoglyph_binary-search');
try {
  const keys = [2, 3, 5, 7, 11];
  const r = await client.callTool({ name: 'algoglyph_binary-search', arguments: { keys, key: 7 } });
  if (r.isError || r.structuredContent.found !== true || r.structuredContent.index !== 3) problems.push(`algoglyph_binary-search: ${JSON.stringify(r.structuredContent ?? r.content).slice(0, 200)}`);
  else console.log('output-schema: algoglyph_binary-search, a homogeneous answer with no null, validated');
  const validate = new AjvJsonSchemaValidator().getValidator(search.outputSchema);
  for (const [what, index] of [['a string', 'three'], ['a null', null]]) {
    const v = validate({ ...r.structuredContent, index });
    if (v.valid) problems.push(`algoglyph_binary-search: ${what} where the schema says integer was accepted`);
    else console.log(`output-schema: ${what} for index is refused: ${v.errorMessage}`);
  }
  if (!validate(r.structuredContent).valid) problems.push('algoglyph_binary-search: the served answer does not validate');
} catch (e) {
  problems.push(`algoglyph_binary-search: ${e.message}`);
}
await client.close();
for (const p of problems) console.error(`output-schema: ${p}`);
process.exit(problems.length ? 1 : 0);
