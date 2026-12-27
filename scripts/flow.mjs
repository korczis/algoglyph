#!/usr/bin/env node
// The flow from a terminal or an agent: the editor's registry, validator and runtime, headless,
// answering in JSON (src/flow/cli.ts). Vite loads the TypeScript so the catalogue and kernel
// globs resolve exactly as in the site; nothing is built and nothing leaves the machine.
//
//   npm run flow -- nodes                  every node type: ports, parameters, derived or declared
//   npm run flow -- coverage [--level L]   every live catalogue entry at its level (declared|derived|inferred)
//   npm run flow -- preset [id]            the example ids, or one example as a graph document
//   npm run flow -- check <file|->         parse and check a graph document (exit 1 when refused)
//   npm run flow -- run <file|-> [--side <node>=<csv file>]... [--trust]   run it; each node's status and summarised outputs (exit 1 on a failed node); --side attaches a csv node's table, --trust runs the code of its function blocks, which you read
//   npm run flow -- function <file|->     a Rhai source as a function block: the graph document's node, its typed ports and controls derived (exit 1 when it is no block)
//   npm run flow -- kernel <id> <file|-> [--trace]   one catalogue kernel on your data (graph: {n, edges, s, t, side?, params?}; any other: its data form, e.g. knapsack {weights, values, capacity}, simplex {A, b, c})
//   npm run flow -- kernels                the kernels `kernel` reads caller data for, with the shape each reads
//   npm run flow -- link <encode|decode|inspect|hash|verify> <file|-|url> [--no-ui] [--pinned] [--codec j|d] [--run] [--trust] [--base <url>]   a workflow link (docs/rfc/0002-flowlink-v2.md): encode a document, decode a link, inspect or hash either, verify a link by running it (exit 1 when refused or not reproduced)
//   npm run flow -- sizes [--markdown|--timings]   every example's size as a version 1 and a version 2 link, measured by the encoders (--timings adds this machine's encode, decode and hash times)
//   npm run flow -- serve                  one long-lived process: a JSON request per stdin line, a JSON answer per stdout line
//   npm run flow -- help
//
// A graph is the editor's document (schema algoglyph.graph/v1, its "Export JSON"); `-` reads it
// from standard input, so an agent can pipe a proposal straight into `check`.
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [cmd = 'help', ...rest] = process.argv.slice(2);
const opt = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };
async function input(arg) {
  if (!arg) throw new Error(`${cmd} needs a graph file, or - for standard input`);
  // a link is its own input: a whole URL or a #/flow query, never a path
  if (cmd === 'link' && /#\/flow\?|^g=/.test(arg)) return arg;
  if (arg !== '-') return readFileSync(resolve(process.cwd(), arg), 'utf8');
  let text = '';
  for await (const chunk of process.stdin) text += chunk;
  return text;
}
/**
 * One process for many requests (a planner that replans): each stdin line is a JSON request
 * {id?, cmd, ...}, answered by one stdout line {id, ...answer}. cmd is one of: kernel (kernel,
 * input, trace?), kernels, check (graph), run (graph, side? {node: csv text}, trust?), function (source), nodes, coverage (level?), preset (preset?),
 * link (sub, input, options?), sizes (base?).
 * A request that fails is answered {id, ok: false, errors}; the process keeps serving until stdin closes.
 */
async function serve(cli) {
  const answer = async (q) => {
    const text = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
    switch (q.cmd) {
      case 'kernel': return cli.runKernel(String(q.kernel), text(q.input ?? {}), { trace: Boolean(q.trace) });
      case 'kernels': return { ok: true, kernels: await cli.runnable() };
      case 'check': return cli.validate(text(q.graph));
      case 'run': if (q.trust === true) cli.allow(text(q.graph)); return cli.run(text(q.graph), cli.sideTables(q.side ?? {}));
      case 'function': return cli.functionBlock(String(q.source ?? ''));
      case 'nodes': return { ok: true, nodes: cli.nodes() };
      case 'coverage': return { ok: true, ...cli.entries(q.level) };
      case 'preset': return { ok: true, preset: cli.preset(q.preset) };
      case 'link': return cli.link(String(q.sub), text(q.input ?? ''), q.options ?? {});
      case 'sizes': return { ok: true, sizes: cli.linkSizes(q.base) };
      default: return { ok: false, errors: [`unknown cmd ${q.cmd}; one of kernel, kernels, check, run, function, nodes, coverage, preset, link, sizes`] };
    }
  };
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.trim()) continue;
    let q;
    try { q = JSON.parse(line); } catch (e) { process.stdout.write(`${JSON.stringify({ ok: false, errors: [`not JSON: ${e.message}`] })}\n`); continue; }
    let a;
    try { a = await answer(q); } catch (e) { a = { ok: false, errors: [e instanceof Error ? e.message : String(e)] }; }
    process.stdout.write(`${JSON.stringify({ id: q.id ?? null, ...a })}\n`);
  }
  return 0;
}

const print = (v) => process.stdout.write(`${typeof v === 'string' ? v : JSON.stringify(v, null, 2)}\n`);

// The process ends by itself once its output is written: process.exit() would drop what a pipe has
// not read yet, cutting any answer past the pipe's buffer (64 KiB) mid-JSON, so the exit status is
// set with process.exitCode and the event loop is left to drain.
if (cmd === 'help' || cmd === '--help') {
  print(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).slice(0, 19).map((l) => l.slice(3)).join('\n'));
} else {
const vite = await createServer({ root: ROOT, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
let code = 0;
try {
  const cli = await vite.ssrLoadModule('/src/flow/cli.ts');
  // ALGOGLYPH_LAB: the lab module of a built site, where src/wasm was never built (the browser gate)
  cli.labFrom(() => new WebAssembly.Module(readFileSync(resolve(ROOT, process.env.ALGOGLYPH_LAB || 'src/wasm/algoglyph_lab.wasm'))));
  switch (cmd) {
    case 'nodes': print(cli.nodes()); break;
    case 'coverage': print(cli.entries(opt('--level'))); break;
    case 'preset': print(cli.preset(rest[0])); break;
    case 'check': { const r = cli.validate(await input(rest[0])); print(r); code = r.ok ? 0 : 1; break; }
    case 'kernel': { const r = await cli.runKernel(rest[0], await input(rest[1]), { trace: rest.includes('--trace') }); print(r); code = r.ok ? 0 : 1; break; }
    case 'kernels': print(await cli.runnable()); break;
    case 'serve': code = await serve(cli); break;
    case 'link': {
      const r = await cli.link(rest[0] ?? '', await input(rest[1]), {
        ui: !rest.includes('--no-ui'), pinned: rest.includes('--pinned'), run: rest.includes('--run'), trust: rest.includes('--trust'), codec: opt('--codec'), base: opt('--base'),
      });
      print(r); code = r.ok ? 0 : 1; break;
    }
    case 'sizes': print(rest.includes('--markdown') ? cli.sizesMarkdown() : cli.linkSizes(opt('--base'), undefined, rest.includes('--timings'))); break;
    case 'run': {
      // --side <node>=<file>, repeated: the table each csv node reads, as the page attaches it
      const side = Object.fromEntries(rest.flatMap((a, i) => (a === '--side' ? [rest[i + 1] ?? ''] : [])).map((pair) => {
        const at = pair.indexOf('=');
        if (at < 1) throw new Error(`--side takes <node>=<csv file>, not ${pair || 'nothing'}`);
        return [pair.slice(0, at), readFileSync(resolve(process.cwd(), pair.slice(at + 1)), 'utf8')];
      }));
      const graph = await input(rest[0]);
      if (rest.includes('--trust')) cli.allow(graph);
      const r = await cli.run(graph, cli.sideTables(side)); print(r); code = r.ok ? 0 : 1; break;
    }
    case 'function': { const r = await cli.functionBlock(await input(rest[0])); print(r); code = r.ok ? 0 : 1; break; }
    default: throw new Error(`unknown command ${cmd}; try: npm run flow -- help`);
  }
} catch (e) {
  process.stderr.write(`flow: ${e instanceof Error ? e.message : String(e)}\n`);
  code = 2;
} finally {
  await vite.close();
}
process.exitCode = code;
}
