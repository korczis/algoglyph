// install-channel: the copyable line, end to end (docs/ARCHITECTURE.md, "Install channel"). The
// build's own functions (scripts/lib/vite-install.mjs) make the channel's files from this tree's
// lab module and host; a local server serves them as Pages would; scripts/install-check.mjs runs
// the line in a fresh HOME with a stand-in claude and drives the installed host with the official
// MCP SDK against the kernels' native fixtures. Then what must fail does: a file that does not
// match the manifest, and a host that fails its self-test, leave nothing installed or registered.
import { spawn, spawnSync, type SpawnOptions } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bundleHost, channelFiles, labReference, installChannel, INSTALL_TEMPLATE } from '../scripts/lib/vite-install.mjs';
import { SITE } from '../src/core/site';
import {
  HOST_FILE, installLine, LAB_FILE, MANIFEST_SCHEMA, NODE_MAJOR, SELF_TEST_CAPABILITY, selfTestSession, SERVER_NAME,
  uninstallLine, type InstallManifest,
} from '../src/mcp/manifest';
import { selfTest } from '../src/mcp/host';

const REVISION = 'feedc0de'.repeat(5);
const LAB = readFileSync('src/wasm/algoglyph_lab.wasm');
const LAB_URL = 'assets/algoglyph_lab-test.wasm';
const capabilities = JSON.parse(readFileSync('public/capabilities.json', 'utf8'));
const sha256 = (b: Buffer) => createHash('sha256').update(b).digest('hex');

let files: Record<string, Buffer>;
let host: Buffer;
let manifest: InstallManifest;
const tmp = mkdtempSync(join(tmpdir(), 'algoglyph-channel-'));

/** Serve `site` (fileName -> bytes) on a free local port; resolves to its base URL. */
async function serve(site: Record<string, Buffer>): Promise<{ base: string; server: Server }> {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname.slice(1));
    const body = site[path];
    res.writeHead(body ? 200 : 404).end(body);
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const { port } = server.address() as { port: number };
  return { base: `http://127.0.0.1:${port}/`, server };
}

const servers: Server[] = [];

/** A process run while this one keeps serving: the site's server lives in this process. */
function run(cmd: string, args: string[], opts: SpawnOptions = {}): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((done) => {
    const child = spawn(cmd, args, { ...opts, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (d) => { stdout += d; });
    child.stderr?.on('data', (d) => { stderr += d; });
    child.on('close', (status) => done({ status, stdout, stderr }));
  });
}

beforeAll(async () => {
  host = await bundleHost({ root: process.cwd(), revision: REVISION });
  files = channelFiles({
    revision: REVISION, site: SITE, host, lab: LAB, labUrl: LAB_URL,
    template: readFileSync(INSTALL_TEMPLATE, 'utf8'), reference: labReference(LAB),
  });
  manifest = JSON.parse(files['mcp/manifest.json'].toString());
}, 120_000);

afterAll(() => {
  for (const s of servers) s.close();
  rmSync(tmp, { recursive: true, force: true });
});

describe('install channel: what the build publishes', () => {
  it('names every file with its digest and size, the tools of the registry and the revision', () => {
    expect(manifest.schema).toBe(MANIFEST_SCHEMA);
    expect(manifest.revision).toBe(REVISION);
    expect(manifest.server).toBe(SERVER_NAME);
    expect(manifest.node.min_major).toBe(NODE_MAJOR);
    expect(manifest.files).toEqual([
      { name: HOST_FILE, url: `mcp/${HOST_FILE}`, sha256: sha256(host), size: host.length },
      { name: LAB_FILE, url: LAB_URL, sha256: sha256(LAB), size: LAB.length },
    ]);
    expect(manifest.tools).toEqual(capabilities.capabilities.map((c: { id: string }) => c.id.replaceAll('.', '_')));
    expect(manifest.self_test.map((s) => s.what)).toEqual([
      'server/discover', 'tools/list', `tools/call ${SELF_TEST_CAPABILITY.replaceAll('.', '_')}`,
      'initialize', 'notifications/initialized',
    ]);
    expect(manifest.self_test[4].reply).toBeNull();
    expect(selfTestSession(manifest).expected).toHaveLength(4);
  });

  it('writes install.sh from the template with every value derived and none left over', () => {
    const script = files['install.sh'].toString();
    expect(script).not.toMatch(/@[A-Z_]+@/);
    expect(script).toContain(`SITE='${SITE}'`);
    expect(script).toContain(installLine(SITE));
    expect(script).toContain(REVISION);
    expect(spawnSync('sh', ['-n'], { input: script }).status).toBe(0);
    expect(() => channelFiles({ revision: REVISION, site: SITE, host, lab: LAB, labUrl: LAB_URL, template: '@NOPE@', reference: {} }))
      .toThrow(/names @NOPE@/);
  });

  it('gives the lines a page shows', () => {
    expect(installLine('https://x.test/a/')).toBe('curl -fsSL https://x.test/a/install.sh | sh');
    expect(uninstallLine('https://x.test/a/')).toBe('curl -fsSL https://x.test/a/install.sh | sh -s -- --uninstall');
  });

  it('is a plugin of the site build that refuses a build without exactly one lab module', async () => {
    type Hooks = { configResolved(c: { root: string }): void; generateBundle(this: unknown, o: unknown, b: unknown): Promise<void> };
    const plugin = installChannel({ revision: () => REVISION }) as unknown as Hooks;
    const ctx = { error: (m: string) => { throw new Error(m); }, emitFile: () => '', info: () => {} };
    await expect(plugin.generateBundle.call(ctx, {}, {})).rejects.toThrow(/emits \d+ lab modules; the channel needs exactly one/);
    const emitted: { fileName: string; source: Buffer }[] = [];
    plugin.configResolved({ root: process.cwd() });
    await plugin.generateBundle.call({ ...ctx, emitFile: (f: { fileName: string; source: Buffer }) => emitted.push(f) }, {},
      { lab: { type: 'asset', fileName: LAB_URL, source: LAB } });
    expect(emitted.map((f) => f.fileName).sort()).toEqual(['install.sh', 'mcp/algoglyph-mcp.mjs', 'mcp/manifest.json']);
  }, 120_000);
});

describe('install channel: the host on its own', () => {
  const dir = join(tmp, 'host');

  beforeAll(() => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, HOST_FILE), host);
    writeFileSync(join(dir, LAB_FILE), LAB);
    writeFileSync(join(dir, 'manifest.json'), files['mcp/manifest.json']);
  });

  it('passes its self-test as a separate process, and says its revision', () => {
    const ok = spawnSync(process.execPath, [join(dir, HOST_FILE), '--self-test'], { encoding: 'utf8' });
    expect(ok.stdout).toContain(`self-test passed (${manifest.tools.length} tools, ${REVISION})`);
    expect(ok.status).toBe(0);
    expect(spawnSync(process.execPath, [join(dir, HOST_FILE), '--version'], { encoding: 'utf8' }).stdout.trim()).toBe(REVISION);
    const bad = spawnSync(process.execPath, [join(dir, HOST_FILE), '--nope'], { encoding: 'utf8' });
    expect([bad.status, bad.stderr]).toEqual([2, expect.stringContaining("unknown argument '--nope'")]);
  });

  it('fails its self-test when an answer differs from the manifest or a reply is missing', async () => {
    const wrong = structuredClone(manifest);
    const call = wrong.self_test.find((item) => item.what.startsWith('tools/call '))!;
    call.reply = { sha256: '0'.repeat(64), bytes: 1 };
    expect(await selfTest(join(dir, HOST_FILE), wrong)).toEqual([
      `${call.what}: the reply differs from the manifest's`,
    ]);
    const more = structuredClone(manifest);
    more.self_test.push({ what: 'ping', line: '', reply: { sha256: '0'.repeat(64), bytes: 1 } });
    expect(await selfTest(join(dir, HOST_FILE), more)).toEqual([
      'the server answered 4 of 5 requests',
    ]);
    const failing = spawnSync(process.execPath, [join(dir, HOST_FILE), '--self-test', join(dir, 'wrong.json')], { encoding: 'utf8' });
    expect(failing.status).not.toBe(0);
    writeFileSync(join(dir, 'wrong.json'), JSON.stringify(wrong));
    const refused = spawnSync(process.execPath, [join(dir, HOST_FILE), '--self-test', join(dir, 'wrong.json')], { encoding: 'utf8' });
    expect([refused.status, refused.stderr]).toEqual([1, expect.stringContaining('self-test: tools/call')]);
  });
});

describe('install channel: the line, end to end', () => {
  it('installs, verifies, registers, serves the native answers, updates and uninstalls', async () => {
    const { base, server } = await serve({ ...files, [LAB_URL]: LAB });
    servers.push(server);
    const r = await run(process.execPath, ['scripts/install-check.mjs', '--base', base, '--revision', REVISION]);
    expect(r.stderr).toBe('');
    expect(r.stdout).toContain('install-check: ok');
    expect(r.status).toBe(0);
  }, 240_000);

  it('is refused when the server answers the handshake and lists its tools too late', async () => {
    const reply = 'const reply = host.reply(line);';
    const text = host.toString();
    expect(text.split(reply)).toHaveLength(2);
    // past the 5 s the stand-in claude gives, inside the self-test's minute: only the client refuses it
    const slow = Buffer.from(text.replace(reply, `if (line.includes('tools/list')) await new Promise((r) => setTimeout(r, 7000));\n${reply}`));
    const site = channelFiles({
      revision: REVISION, site: SITE, host: slow, lab: LAB, labUrl: LAB_URL,
      template: readFileSync(INSTALL_TEMPLATE, 'utf8'), reference: labReference(LAB),
    });
    const { base, server } = await serve({ ...site, [LAB_URL]: LAB });
    servers.push(server);
    const r = await run(process.execPath, ['scripts/install-check.mjs', '--base', base, '--revision', REVISION]);
    expect(r.stderr).toContain('could not fetch the tools of algoglyph');
    expect(r.stderr).toContain('install-check: the install does not report the server connected');
    expect(r.status).toBe(1);
  }, 240_000);

  /** Run the line against `site` in a fresh HOME; `claude` true puts a recording stand-in on PATH. */
  async function attempt(site: Record<string, Buffer>, claude: boolean, extra = '', binDir = 'bin', status = '✘ Failed to connect') {
    const { base, server } = await serve(site);
    servers.push(server);
    const home = mkdtempSync(join(tmp, 'home-'));
    const bin = join(home, binDir);
    mkdirSync(bin);
    symlinkSync(process.execPath, join(bin, 'node'));
    const log = join(home, 'claude.log');
    if (claude) {
      writeFileSync(join(bin, 'claude'), `#!/bin/sh\necho "$*" >> ${log}\n[ "$2" = get ] && echo "Status: ${status}"\nexit 0\n`);
      chmodSync(join(bin, 'claude'), 0o755);
    }
    const r = await run('/bin/sh', ['-c', `curl -fsSL ${base}install.sh | sh${extra}`], {
      env: { HOME: home, PATH: `${bin}:/usr/bin:/bin`, ALGOGLYPH_INSTALL_BASE: base },
    });
    return { run: r, home, calls: existsSync(log) ? readFileSync(log, 'utf8') : '', data: join(home, '.local/share/algoglyph') };
  }

  it('installs nothing and registers nothing when a file does not match the manifest', async () => {
    const tampered = Buffer.from(LAB);
    tampered[tampered.length - 1] ^= 1;
    const { run, calls, data } = await attempt({ ...files, [LAB_URL]: tampered }, true);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`${LAB_FILE}: sha256`);
    expect(run.stderr).toContain('nothing was installed');
    expect(calls).toBe('');
    expect(existsSync(join(data, 'current'))).toBe(false);
  });

  it('registers nothing when the installed host fails its self-test', async () => {
    const wrong = structuredClone(manifest);
    const list = wrong.self_test.find((item) => item.what === 'tools/list')!;
    list.reply = { sha256: '0'.repeat(64), bytes: 1 };
    const { run, calls } = await attempt({ ...files, 'mcp/manifest.json': Buffer.from(JSON.stringify(wrong)), [LAB_URL]: LAB }, true);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('failed its self-test');
    expect(calls).toBe('');
  });

  it('refuses a manifest of another schema or without a revision, and a site that serves none', async () => {
    const other = await attempt({ ...files, 'mcp/manifest.json': Buffer.from(JSON.stringify({ ...manifest, schema: 'x/v9' })), [LAB_URL]: LAB }, true);
    expect([other.run.status, other.run.stderr]).toEqual([1, expect.stringContaining('the manifest is x/v9')]);
    const norev = await attempt({ ...files, 'mcp/manifest.json': Buffer.from(JSON.stringify({ ...manifest, revision: '' })), [LAB_URL]: LAB }, true);
    expect([norev.run.status, norev.run.stderr]).toEqual([1, expect.stringContaining('names no revision')]);
    const none = await attempt({ 'install.sh': files['install.sh'] }, true);
    expect([none.run.status, none.run.stderr]).toEqual([1, expect.stringContaining('could not download')]);
  });

  it('says so when Claude Code does not report the server connected', async () => {
    const { run, calls } = await attempt({ ...files, [LAB_URL]: LAB }, true);
    expect(calls).toContain('mcp add -s user algoglyph --');
    expect([run.status, run.stderr]).toEqual([1, expect.stringContaining('does not report algoglyph as connected')]);
  });

  it('does not call a server connected whose tools Claude Code could not fetch', async () => {
    const { run } = await attempt({ ...files, [LAB_URL]: LAB }, true, '', 'bin', '! Connected · tools fetch failed');
    expect([run.status, run.stderr]).toEqual([1, expect.stringContaining('could not fetch the tools of algoglyph')]);
    expect(run.stderr).toContain('Status: ! Connected · tools fetch failed');
    expect(run.stdout).not.toContain('is connected');
  });

  it('registers from a folder Claude Code does not trust, and does not say it is connected', async () => {
    const { run, calls } = await attempt({ ...files, [LAB_URL]: LAB }, true, '', 'bin', '- Not checked (folder not trusted)');
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
    expect(calls).toContain('mcp add -s user algoglyph --');
    expect(run.stdout).toContain('passed its self-test');
    expect(run.stdout).toContain('claude mcp get algoglyph');
    expect(run.stdout).not.toContain('is connected');
  });

  it('prints the configuration to add by hand when there is no claude command', async () => {
    const { run, data } = await attempt({ ...files, [LAB_URL]: LAB }, false);
    expect(run.status).toBe(0);
    const json = JSON.parse(run.stdout.slice(run.stdout.indexOf('{'), run.stdout.lastIndexOf('}') + 1));
    expect(json.mcpServers.algoglyph).toEqual({ type: 'stdio', command: expect.stringMatching(/\/node$/), args: [join(data, 'current', HOST_FILE)] });
  });

  it("registers the node a version manager's shim resolves to, not the shim", async () => {
    const { run } = await attempt({ ...files, [LAB_URL]: LAB }, false, '', 'shims');
    const json = JSON.parse(run.stdout.slice(run.stdout.indexOf('{'), run.stdout.lastIndexOf('}') + 1));
    expect(json.mcpServers.algoglyph.command).toBe(process.execPath);
  });

  it('answers --help and refuses an unknown option, and needs Node', async () => {
    const help = await attempt({ ...files, [LAB_URL]: LAB }, false, ' -s -- --help');
    expect(help.run.stdout).toContain(uninstallLine(SITE));
    const odd = await attempt({ ...files, [LAB_URL]: LAB }, false, ' -s -- --odd');
    expect([odd.run.status, odd.run.stderr]).toEqual([1, expect.stringContaining("unknown option '--odd'")]);
    const { base, server } = await serve(files);
    servers.push(server);
    // a PATH with the downloader and the shell only: no node, whatever the runner has in /usr/bin
    const home = mkdtempSync(join(tmp, 'home-'));
    const bare = join(home, 'bin');
    mkdirSync(bare);
    for (const tool of ['curl', 'sh']) {
      symlinkSync(spawnSync('/bin/sh', ['-c', `command -v ${tool}`], { encoding: 'utf8' }).stdout.trim(), join(bare, tool));
    }
    const nonode = await run('/bin/sh', ['-c', `curl -fsSL ${base}install.sh | sh`], { env: { HOME: home, PATH: bare } });
    expect([nonode.status, nonode.stderr]).toEqual([1, expect.stringContaining(`Node.js >= ${NODE_MAJOR} is required`)]);
    expect(dirname(home)).toBe(tmp);
  });
});
