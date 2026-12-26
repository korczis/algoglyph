#!/usr/bin/env node
// The certified labs' evidence (ADR 0027, rule project.certified-labs-on-landing): every lab of
// config/certified-labs.yaml run over seeds 1..500 through the lab module (the one the page runs),
// each answer judged by its certificate, predicted by the documented strategy, every lie refused,
// one SHA-256 per tool over the answer texts. Only load-independent facts are written; time never.
//
//   node scripts/lab-evidence.mjs                 write docs/evidence/certified-labs.json
//   node scripts/lab-evidence.mjs --check         refuse a committed file that is not what the run gives
//   --native <bin>                                also run the native server (`<bin> capabilities mcp`)
//                                                 and refuse any difference from the lab module
//   --wasm <file>                                 the lab module (default src/wasm/algoglyph_lab.wasm)
// Exit 1 on any finding.
import { request } from './lib/mcp.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createInterface } from 'node:readline';
import { buildEvidence, checkEvidence } from './lib/certified-labs.mjs';
import { EVIDENCE, loadLabs, sha256 } from './lib/certified-labs-data.mjs';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i < 0 ? dflt : args[i + 1]; };
const CHECK = args.includes('--check');
const native = opt('--native');
const wasm = opt('--wasm', 'src/wasm/algoglyph_lab.wasm');

const exports = new WebAssembly.Instance(new WebAssembly.Module(readFileSync(wasm)), {}).exports;
/** One request to the lab module ({"op":…} → its envelope), as src/core/capability-host.ts asks it. */
const ask = (request) => {
  const bytes = new TextEncoder().encode(request);
  const at = exports.ag_lab_input(bytes.length);
  if (at) new Uint8Array(exports.memory.buffer, at, bytes.length).set(bytes);
  const len = exports.ag_lab_run(bytes.length);
  return new TextDecoder().decode(new Uint8Array(exports.memory.buffer, exports.ag_lab_output(), len));
};
let id = 0;
const line = (tool, a) => JSON.stringify(request(++id, 'tools/call', { name: tool, arguments: a }));
const result = (reply) => { const r = JSON.parse(reply).result; return { text: r.content[0].text, isError: r.isError }; };
const viaLab = (tool, a) => {
  const e = JSON.parse(ask(JSON.stringify({ op: 'mcp', line: line(tool, a) })));
  if (!e.ok) throw new Error(`the lab refused a request: ${e.error.message}`);
  return result(e.result.reply);
};

const { labs, evidence: committed } = loadLabs();
const findings = [];
const fresh = await buildEvidence(labs, viaLab, sha256);

if (native) {
  const child = spawn(native, ['capabilities', 'mcp'], { stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const viaNative = async (tool, a) => { child.stdin.write(`${line(tool, a)}\n`); return result((await lines.next()).value); };
  const theirs = await buildEvidence(labs, viaNative, sha256);
  child.stdin.end();
  for (const l of labs) {
    if (JSON.stringify(theirs.tools[l.id]) !== JSON.stringify(fresh.tools[l.id])) findings.push(`${l.id}: the native server and the lab module answer differently`);
  }
}

if (CHECK) findings.push(...checkEvidence(committed, fresh, labs));
else {
  mkdirSync(dirname(EVIDENCE), { recursive: true });
  writeFileSync(EVIDENCE, `${JSON.stringify(fresh, null, 1)}\n`);
  findings.push(...checkEvidence(fresh, fresh, labs));
}
for (const [k, t] of Object.entries(fresh.tools)) {
  console.log(`${k}: ${t.certified}/${t.answered} certified, ${t.mutants.refused}/${t.mutants.tried} lies refused, ${t.bytes} bytes, ${t.sha256.slice(0, 12)}`);
}
if (findings.length) { for (const f of findings) console.error(`lab-evidence: ${f}`); process.exit(1); }
console.log(CHECK ? 'lab-evidence: the committed evidence is current' : `lab-evidence: wrote ${EVIDENCE}`);
