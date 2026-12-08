#!/usr/bin/env node
// An MCP client that is not ours: the official SDK (@modelcontextprotocol/sdk) starts
// `algoglyph capabilities mcp` over stdio, discovers the tool, runs the reference map with the
// Manhattan estimate and with h = 0, and prints a machine-readable conclusion. The SDK checks
// every structuredContent against the outputSchema the server advertises. It exits 1 when the
// results differ from the kernel's committed native outputs, so CI runs it as a check.
//
//   node examples/pathfinding/mcp-client.mjs [path/to/algoglyph]   (default: target/debug/algoglyph)
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const FIX = 'crates/algoglyph-kernels/fixtures/pathfinding';
const TOOL = 'algoglyph_pathfinding_compare';
const bin = resolve(process.argv[2] ?? 'target/debug/algoglyph');
const scenario = JSON.parse(readFileSync(`${FIX}/reference.json`, 'utf8'));
const native = (detail) => JSON.parse(readFileSync(`${FIX}/reference.${detail}.json`, 'utf8')).result;
const problems = [];

const client = new Client({ name: 'algoglyph-example', version: '1' });
await client.connect(new StdioClientTransport({ command: bin, args: ['capabilities', 'mcp'] }));
const { tools } = await client.listTools();
if (!tools.some((t) => t.name === TOOL)) problems.push(`tools/list has no ${TOOL}: ${tools.map((t) => t.name)}`);

const call = async (args) => client.callTool({ name: TOOL, arguments: { ...scenario, ...args } });
const ok = async (args) => {
  const r = await call(args);
  if (r.isError) throw new Error(r.content[0].text);
  return r.structuredContent;
};
const m = await ok({ heuristic: 'manhattan' });
const z = await ok({ heuristic: 'zero' });
const trace = await ok({ detail: 'trace' });
if (!isDeepStrictEqual(m, native('summary'))) problems.push('the summary differs from the native output');
if (!isDeepStrictEqual(trace, native('trace'))) problems.push('the trace differs from the native output');
const refused = await call({ grid: { ...scenario.grid, width: 65 } });
const error = JSON.parse(refused.content[0].text).error;
if (!refused.isError || error.code !== 'limit_exceeded') problems.push(`a 65-wide grid was answered: ${refused.content[0].text}`);
await client.close();

console.log(JSON.stringify({
  capability: m.capability,
  contract_version: m.contract_version,
  cost: { dijkstra: m.dijkstra.cost, astar_manhattan: m.astar.cost, astar_zero: z.astar.cost },
  processed: { dijkstra: m.dijkstra.processed, astar_manhattan: m.astar.processed, astar_zero: z.astar.processed },
  same_cost: m.findings.same_cost === true && z.findings.same_cost === true,
  zero_matches_dijkstra: z.findings.fewer_processed === 'equal',
  cells_saved_by_manhattan: z.astar.processed - m.astar.processed,
  refusal: `${error.code}/${error.reason}`,
}));
for (const p of problems) console.error(`mcp-client: ${p}`);
process.exit(problems.length ? 1 : 0);
