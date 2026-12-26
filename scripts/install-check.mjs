#!/usr/bin/env node
// The install channel, checked as a person meets it (docs/ARCHITECTURE.md, "Install channel"):
// the one line a page shows, run in a fresh HOME with a stand-in `claude` that records what it is
// asked and connects to the registered server as Claude Code does, then the installed host driven
// by the official MCP SDK through the repository's own clients (examples/*/mcp-client.mjs), whose
// plans, runs and results must equal the kernels' committed native outputs. Then the same line
// again (the update leaves one revision), and --uninstall. Exit 1 on any difference.
//
//   node scripts/install-check.mjs --base <site URL> [--revision <sha>] [--real-claude]
//
// --base is where install.sh and the files are served (production: the Pages URL; a test: a local
// server). --revision is the commit the manifest must name (production: the deployed sha).
// --real-claude uses the claude command on PATH instead of the stand-in, still in the fresh HOME,
// so the person's own configuration (~/.claude.json) is never read or written.
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const base = (opt('--base') ?? '').replace(/\/?$/, '/');
const want = opt('--revision');
const real = args.includes('--real-claude');
if (base === '/') {
  console.error('install-check: --base <site URL> is required');
  process.exit(2);
}

const problems = [];
const check = (ok, what) => { if (!ok) problems.push(what); };
const log = (msg) => console.log(`install-check: ${msg}`);

// A fresh HOME, and a PATH that holds node, the system's tools and (unless --real-claude) the
// stand-in claude, never the person's own: the install must work from what a new machine has.
const tmp = mkdtempSync(join(tmpdir(), 'algoglyph-install-'));
const home = join(tmp, 'home');
const bin = join(tmp, 'bin');
mkdirSync(home);
mkdirSync(bin);
symlinkSync(process.execPath, join(bin, 'node'));
const calls = join(tmp, 'claude.log');
if (real) {
  const claude = spawnSync('sh', ['-c', 'command -v claude'], { encoding: 'utf8' }).stdout.trim();
  if (!claude) { console.error('install-check: --real-claude: no claude on PATH'); process.exit(2); }
  symlinkSync(claude, join(bin, 'claude'));
} else {
  // records each call; `mcp add` keeps the server, `mcp get` starts it, asks it to initialize and
  // to list its tools, as Claude Code's health check does, and gives the list as long as it does
  // (5 s, measured on 2.x: a server that needed 5.3 s was "Connected · tools fetch failed")
  writeFileSync(join(bin, 'claude'), `#!${process.execPath}
const fs = require('fs'), cp = require('child_process');
const a = process.argv.slice(2), store = ${JSON.stringify(join(tmp, 'claude.json'))};
fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(a) + '\\n');
const servers = fs.existsSync(store) ? JSON.parse(fs.readFileSync(store, 'utf8')) : {};
const save = () => fs.writeFileSync(store, JSON.stringify(servers));
if (a[0] !== 'mcp') process.exit(1);
if (a[1] === 'remove') { const had = a[2] in servers; delete servers[a[2]]; save(); process.exit(had ? 0 : 1); }
if (a[1] === 'add') { const k = a.indexOf('--'); servers[a[k - 1]] = { command: a[k + 1], args: a.slice(k + 2) }; save(); process.exit(0); }
if (a[1] === 'get') {
  const s = servers[a[2]];
  if (!s) { console.log('No MCP server found with name: ' + a[2]); process.exit(1); }
  const r = cp.spawnSync(s.command, s.args, { input: '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"stand-in","version":"1"}}}\\n{"jsonrpc":"2.0","id":2,"method":"tools/list"}\\n', encoding: 'utf8', timeout: 5000, maxBuffer: 1 << 26 });
  const ok = /"result":\\{"capabilities"/.test(r.stdout || '');
  const listed = /"result":\\{"tools":\\[\\{/.test(r.stdout || '');
  console.log(a[2] + ':\\n  Status: ' + (!ok ? '✘ Failed to connect' : listed ? '✓ Connected' : '! Connected · tools fetch failed'));
  process.exit(0);
}
process.exit(1);
`);
  chmodSync(join(bin, 'claude'), 0o755);
}
const env = {
  HOME: home,
  PATH: `${bin}:/usr/bin:/bin`,
  ALGOGLYPH_INSTALL_BASE: base,
  LANG: 'C.UTF-8',
};
const data = join(home, '.local/share/algoglyph');
const line = `curl -fsSL ${base}install.sh | sh`;
const run = (cmd) => {
  const r = spawnSync('/bin/sh', ['-c', cmd], { env, cwd: home, encoding: 'utf8' });
  process.stdout.write(r.stdout.replace(/^(?=.)/gm, '  | '));
  process.stderr.write(r.stderr.replace(/^(?=.)/gm, '  | '));
  return r;
};
const claudeCalls = () => (existsSync(calls) ? readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

try {
  log(`${line}   (HOME=${home})`);
  const first = run(line);
  check(first.status === 0, `the install exited ${first.status}`);
  const manifest = JSON.parse(readFileSync(join(data, 'current', 'manifest.json'), 'utf8'));
  const revision = readlinkSync(join(data, 'current'));
  check(revision === manifest.revision, `current links ${revision}, the manifest names ${manifest.revision}`);
  if (want) check(manifest.revision === want, `the site installs ${manifest.revision}, not ${want}`);
  const host = join(data, 'current', 'algoglyph-mcp.mjs');
  check(/restart Claude Code/.test(first.stdout), 'the install does not tell the person to restart Claude Code');
  if (real) {
    const list = spawnSync('claude', ['mcp', 'list'], { env, cwd: home, encoding: 'utf8' });
    log(`claude mcp list (real claude, HOME=${home}):\n${list.stdout}`);
    check(/algoglyph: .*algoglyph-mcp\.mjs.*Connected\s*$/m.test(list.stdout), 'the real claude does not list algoglyph as connected with its tools');
  } else {
    const c = claudeCalls();
    check(JSON.stringify(c[0]) === JSON.stringify(['mcp', 'remove', 'algoglyph', '-s', 'user']), `first claude call: ${JSON.stringify(c[0])}`);
    check(JSON.stringify(c[1]) === JSON.stringify(['mcp', 'add', '-s', 'user', 'algoglyph', '--', join(bin, 'node'), host]), `second claude call: ${JSON.stringify(c[1])}`);
    check(JSON.stringify(c[2]) === JSON.stringify(['mcp', 'get', 'algoglyph']), `third claude call: ${JSON.stringify(c[2])}`);
    check(/algoglyph is connected/.test(first.stdout), 'the install does not report the server connected');
  }

  // the installed host, as `algoglyph capabilities mcp` would be called by the repository's clients
  const shim = join(tmp, 'algoglyph');
  writeFileSync(shim, `#!/bin/sh\nexec ${JSON.stringify(process.execPath)} ${JSON.stringify(host)}\n`);
  chmodSync(shim, 0o755);
  for (const client of ['examples/pathfinding/mcp-client.mjs', 'examples/workflow/mcp-client.mjs']) {
    const r = spawnSync(process.execPath, [join(ROOT, client), shim], { cwd: ROOT, encoding: 'utf8' });
    check(r.status === 0, `${client} against the installed host: ${r.stderr.trim() || `exit ${r.status}`}`);
    if (r.status === 0) log(`${client}: the MCP SDK's answers from the installed host equal the native fixtures`);
  }
  const report = JSON.parse(spawnSync(process.execPath, [join(ROOT, 'examples/workflow/mcp-client.mjs'), shim], { cwd: ROOT, encoding: 'utf8' }).stdout || '{}');
  if (report.runs) log(`plan ids: ${Object.entries(report.runs).map(([k, v]) => `${k} ${v.plan_identity}`).join(', ')}`);

  // the same line again is the update: still one revision, still registered
  const again = run(line);
  check(again.status === 0, `the second install exited ${again.status}`);
  const kept = readdirSync(data).filter((d) => !d.startsWith('.'));
  check(JSON.stringify(kept.sort()) === JSON.stringify(['current', manifest.revision].sort()), `after the update ${data} holds ${kept.join(', ')}`);

  const gone = run(`${line.replace('| sh', '| sh -s -- --uninstall')}`);
  check(gone.status === 0, `the uninstall exited ${gone.status}`);
  check(!existsSync(data), `${data} is still there after --uninstall`);
  if (!real) check(JSON.stringify(claudeCalls().at(-1)) === JSON.stringify(['mcp', 'remove', 'algoglyph', '-s', 'user']), 'the uninstall did not remove the registration');
} catch (e) {
  problems.push(e instanceof Error ? e.message : String(e));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

for (const p of problems) console.error(`install-check: ${p}`);
if (!problems.length) log(`ok: ${line} installs, verifies, registers, serves the native answers, updates and uninstalls`);
process.exit(problems.length ? 1 : 0);
