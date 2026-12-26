// The install channel's names and its manifest (docs/ARCHITECTURE.md, "Install channel"): what
// the build publishes beside the site, what install.sh downloads and checks, and the self-test the
// installed host must pass before Claude Code is told about it. Every value is derived at build
// time (scripts/lib/vite-install.mjs); nothing in the manifest is typed by hand.

import { LEGACY, request } from '../../scripts/lib/mcp.mjs';
/** The shape of the manifest; install.sh and the host refuse any other. */
export const MANIFEST_SCHEMA = 'algoglyph.install/v1';
/** Where each file is served, relative to the site's base. */
export const INSTALL_SCRIPT = 'install.sh';
export const MCP_DIR = 'mcp';
export const MANIFEST_FILE = 'manifest.json';
/** The names the files take in the install directory. */
export const HOST_FILE = 'algoglyph-mcp.mjs';
export const LAB_FILE = 'algoglyph_lab.wasm';
/** The server's name in Claude Code (`claude mcp add -s user algoglyph …`). */
export const SERVER_NAME = 'algoglyph';
/** The oldest Node the host runs on: WebAssembly, readline's async iterator, fetch-free. */
export const NODE_MAJOR = 18;
/** The capability the self-test calls with its reference example (the fixture every interface runs). */
export const SELF_TEST_CAPABILITY = 'algoglyph.pathfinding.compare';

/** One file of an install: its name there, where it is served, its digest and size. */
export interface InstallFile {
  name: string;
  /** Relative to the site's base. */
  url: string;
  sha256: string;
  size: number;
}

/** One request of the self-test and the digest of the line the host must answer it with. */
export interface SelfTestStep {
  what: string;
  line: string;
  /** Null when the host answers nothing (a notification). */
  reply: { sha256: string; bytes: number } | null;
}

export interface InstallManifest {
  schema: typeof MANIFEST_SCHEMA;
  /** The commit the site and every file were built from (the site's revision.txt). */
  revision: string;
  /** The server's name in Claude Code. */
  server: string;
  node: { min_major: number };
  files: InstallFile[];
  /** Every tool the host serves, by name, as `tools/list` gives them. */
  tools: string[];
  self_test: SelfTestStep[];
}

/** The line a person pastes into a terminal: install from `base` (the site's URL, with a slash). */
export function installLine(base: string): string {
  return `curl -fsSL ${base}${INSTALL_SCRIPT} | sh`;
}

/** The same line with `--uninstall`: removes the registration and the files. */
export function uninstallLine(base: string): string {
  return `curl -fsSL ${base}${INSTALL_SCRIPT} | sh -s -- --uninstall`;
}

/** The self-test's requests, one stdio line each: discovery, an independent list and a call. */
export function selfTestLines(reference: unknown): { what: string; line: string }[] {
  const tool = SELF_TEST_CAPABILITY.replaceAll('.', '_');
  return [
    { what: 'server/discover', line: JSON.stringify(request(1, 'server/discover')) },
    { what: 'tools/list', line: JSON.stringify(request(2, 'tools/list')) },
    {
      what: 'tools/call ' + tool,
      line: JSON.stringify(request(3, 'tools/call', { name: tool, arguments: reference })),
    },
    {
      what: 'initialize',
      line: JSON.stringify({
        jsonrpc: '2.0', id: 4, method: 'initialize',
        params: {
          protocolVersion: LEGACY, capabilities: {},
          clientInfo: { name: 'algoglyph-install', version: '1' },
        },
      }),
    },
    {
      what: 'notifications/initialized',
      line: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    },
  ];
}

/** The lines to send and, in order, the replies the manifest expects (notifications have none). */
export function selfTestSession(m: InstallManifest): { lines: string[]; expected: { what: string; sha256: string; bytes: number }[] } {
  return {
    lines: m.self_test.map((s) => s.line),
    expected: m.self_test.flatMap((s) => (s.reply ? [{ what: s.what, ...s.reply }] : [])),
  };
}
