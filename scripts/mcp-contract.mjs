#!/usr/bin/env node
// Every contracted algorithm through a real MCP client (rule project.algorithm-contract, ADR 0032):
// the official SDK starts `algoglyph capabilities mcp` over stdio, finds the tool of each contract,
// runs every reference case of its cases.json, and requires that
//   - the structured result passes the contract's independent oracle (all its properties) and
//     matches the case's expectation,
//   - the result equals what the CLI's `capabilities invoke` answers for the same request (two
//     surfaces, one runtime), and
//   - an input outside the declared bounds is refused with a stable error, not answered.
// Exit 1 on any finding. Nothing is mocked: a missing binary or tool is a failure.
//
//   node scripts/mcp-contract.mjs [path/to/algoglyph]   (default: target/debug/algoglyph)
//   node scripts/mcp-contract.mjs --negative-control     a doctored expectation is refused (no server)
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { ORACLES, VALIDATORS } from '../src/contract/registry.mjs';
import { contractedIds } from './lib/contract.mjs';

// --negative-control: no server needed. The judge this script applies must refuse a doctored answer
// (every contract's expectation flipped by its own oracle's contradict()).
if (process.argv.includes('--negative-control')) {
  let bad = 0;
  for (const id of contractedIds(new URL('..', import.meta.url).pathname)) {
    const root = new URL('..', import.meta.url).pathname;
    const contract = JSON.parse(readFileSync(`${root}/algorithms/${id}/contract.json`, 'utf8'));
    const c = JSON.parse(readFileSync(`${root}/algorithms/${id}/cases.json`, 'utf8')).cases[0];
    const oracle = ORACLES[contract.registry.oracle];
    // the oracle's own judgement first: an expectation is not a whole answer, and matchesCase may need one
    const lie = oracle.contradict(c);
    const refused = oracle.caseError(lie) !== null || oracle.matchesCase(lie, structuredClone(c.expect)) !== null;
    console.log(`mcp-contract: ${refused ? 'refused' : 'NOT REFUSED'}: a doctored expectation for ${id}`);
    if (!refused) bad++;
  }
  process.exit(bad ? 1 : 0);
}

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const bin = resolve(process.argv.find((a, i) => i > 1 && !a.startsWith('--')) ?? 'target/debug/algoglyph');
const findings = [];
const fail = (m) => findings.push(m);

const client = new Client({ name: 'algoglyph-contract-proof', version: '1' });
await client.connect(new StdioClientTransport({ command: bin, args: ['capabilities', 'mcp'] }));
const { tools } = await client.listTools();
let calls = 0;

// The CLI loads and proves every package at each start, so its runs go side by side, one per
// processor; every case still gets its own run, and the server is asked one request at a time.
const free = Array.from({ length: availableParallelism() }, () => Promise.resolve());
const parity = [];
const invokeCli = (id, input) => new Promise((done, broken) => {
  const child = execFile(bin, ['capabilities', 'invoke', `algoglyph.${id}`, '-'], { encoding: 'utf8', maxBuffer: 2 ** 28 }, (e, stdout) => (e ? broken(e) : done(JSON.parse(stdout))));
  child.stdin.on('error', () => undefined); // a child that ended early reports through its exit
  child.stdin.end(JSON.stringify(input));
});
async function sameFromCli(id, c, out) {
  try {
    const cli = await invokeCli(id, c.input);
    if (!isDeepStrictEqual(out, cli.result ?? cli.output ?? cli)) fail(`${id}/${c.id}: the MCP answer differs from the CLI's`);
  } catch (e) { fail(`${id}/${c.id}: the CLI gave no answer: ${e.message.split('\n')[0]}`); }
}

for (const id of contractedIds(ROOT)) {
  const contract = JSON.parse(readFileSync(`${ROOT}/algorithms/${id}/contract.json`, 'utf8'));
  const cases = JSON.parse(readFileSync(`${ROOT}/algorithms/${id}/cases.json`, 'utf8')).cases;
  const tool = `algoglyph_${id}`;
  if (!tools.some((t) => t.name === tool)) { fail(`${id}: tools/list has no ${tool}`); continue; }
  const oracle = ORACLES[contract.registry.oracle];
  for (const c of cases) {
    const r = await client.callTool({ name: tool, arguments: c.input });
    calls++;
    if (r.isError) { fail(`${id}/${c.id}: refused: ${r.content?.[0]?.text}`); continue; }
    const out = r.structuredContent;
    // an oracle that calls another package does so through this same MCP server
    const invoke = async (capability, request) => (await client.callTool({ name: capability.replaceAll('.', '_'), arguments: request })).structuredContent;
    calls++;
    const verdict = oracle.judgeAsync ? await oracle.judgeAsync(c.input, out, contract.registry.properties, { invoke }) : oracle.judge(c.input, out, contract.registry.properties);
    if (!verdict.ok) fail(`${id}/${c.id}: the oracle refuses the MCP answer: ${verdict.violations.map((v) => `${v.property}: ${v.message}`).join('; ')}`);
    const why = oracle.matchesCase(c, out);
    if (why) fail(`${id}/${c.id}: ${why}`);
    const slot = parity.length % free.length;
    free[slot] = free[slot].then(() => sameFromCli(id, c, out));
    parity.push(free[slot]);
  }
  // an input a contract validator refuses (a number set out of range, or a field removed) must be refused too
  const first = cases[0].input;
  const candidates = Object.keys(first).flatMap((k) => [
    { ...first, [k]: 0 }, { ...first, [k]: -1 }, { ...first, [k]: 10 ** 15 },
    Object.fromEntries(Object.entries(first).filter(([f]) => f !== k)),
  ]);
  const bad = candidates.find((x) => contract.registry.validators.some((v) => VALIDATORS[v].check(x)));
  if (!bad) { fail(`${id}: no request that a contract validator refuses was found to probe`); continue; }
  const refused = await client.callTool({ name: tool, arguments: bad });
  calls++;
  if (refused.isError !== true) fail(`${id}: ${JSON.stringify(bad)} breaks a precondition but was answered, not refused`);
}
await client.close();
await Promise.all(parity);
if (findings.length) { for (const f of findings) console.error(`mcp-contract: ${f}`); process.exit(1); }
console.log(`mcp-contract: ${calls} MCP call(s) over ${contractedIds(ROOT).length} contracted algorithm(s), ${parity.length} CLI run(s): oracle, CLI parity and refusal hold`);
