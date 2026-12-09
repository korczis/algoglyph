// The MCP server the site installs (docs/ARCHITECTURE.md, "Install channel"): Node over stdio,
// nothing to install but this file and the lab module beside it. Every line of standard input is
// answered by the lab (crates/algoglyph-lab) with the line `algoglyph capabilities mcp` writes for
// it (src/core/capability-host.ts), so the tools are the native server's byte for byte.
//
//   node algoglyph-mcp.mjs                       serve MCP over stdio until standard input closes
//   node algoglyph-mcp.mjs --self-test [file]    start this file as a server, as a client would,
//                                                and compare its answers with the install
//                                                manifest's (default: manifest.json beside it)
//   node algoglyph-mcp.mjs --version             the revision this host was built from
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { CapabilityHost } from '../core/capability-host';
import { LAB_FILE, MANIFEST_FILE, selfTestSession, type InstallManifest } from './manifest';

declare const __ALGOGLYPH_REVISION__: string;

/** The directory of the running file: the bundle's, where the install put the lab beside it. */
const here = (): string => dirname(fileURLToPath(import.meta.url));

/** The host over the lab module in `dir` (where the install put both). */
export function hostIn(dir: string): CapabilityHost {
  const module = new WebAssembly.Module(readFileSync(join(dir, LAB_FILE)));
  return new CapabilityHost(new WebAssembly.Instance(module, {}).exports);
}

/** Serve lines from `input` to `output` until `input` closes. */
export async function serve(host: CapabilityHost, input: NodeJS.ReadableStream, output: NodeJS.WritableStream): Promise<void> {
  for await (const line of createInterface({ input, crlfDelay: Infinity })) {
    const reply = host.reply(line);
    if (reply !== null) output.write(`${reply}\n`);
  }
}

/**
 * Start `script` as an MCP server over stdio (`node script`), send the manifest's self-test
 * session and compare every reply with the one the manifest expects. Resolves to the problems
 * found; an empty list is a pass.
 */
export function selfTest(script: string, manifest: InstallManifest): Promise<string[]> {
  const session = selfTestSession(manifest);
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script], { stdio: ['pipe', 'pipe', 'inherit'] });
    const replies: string[] = [];
    const timer = setTimeout(() => child.kill(), 60_000);
    createInterface({ input: child.stdout, crlfDelay: Infinity }).on('line', (l) => replies.push(l));
    child.on('close', () => {
      clearTimeout(timer);
      const problems: string[] = [];
      if (replies.length !== session.expected.length) {
        problems.push(`the server answered ${replies.length} of ${session.expected.length} requests`);
      }
      session.expected.forEach((want, i) => {
        const got = replies[i];
        if (got !== undefined && createHash('sha256').update(got).digest('hex') !== want.sha256) {
          problems.push(`${want.what}: the reply differs from the manifest's`);
        }
      });
      resolve(problems);
    });
    child.stdin.end(session.lines.map((l) => `${l}\n`).join(''));
  });
}

/** The program: serve, `--self-test [manifest]` or `--version`; resolves to the exit code. */
export async function main(argv: string[]): Promise<number> {
  if (argv[0] === '--version') {
    console.log(__ALGOGLYPH_REVISION__);
    return 0;
  }
  if (argv[0] === '--self-test') {
    const manifest = JSON.parse(readFileSync(argv[1] ?? join(here(), MANIFEST_FILE), 'utf8')) as InstallManifest;
    const problems = await selfTest(fileURLToPath(import.meta.url), manifest);
    for (const p of problems) console.error(`algoglyph-mcp: self-test: ${p}`);
    if (!problems.length) console.log(`algoglyph-mcp: self-test passed (${manifest.tools.length} tools, ${manifest.revision})`);
    return problems.length ? 1 : 0;
  }
  if (argv.length) {
    console.error(`algoglyph-mcp: unknown argument '${argv[0]}'; use --self-test or --version`);
    return 2;
  }
  await serve(hostIn(here()), process.stdin, process.stdout);
  return 0;
}
