// The MCP server of algoglyph's capabilities, wherever JavaScript runs: the browser (WebMCP) and
// Node (the host the site installs, src/mcp/host.ts). It holds no protocol of its own. The lab
// module (crates/algoglyph-lab, the whole capability registry compiled to wasm) answers each line
// of the stdio transport with the line `algoglyph capabilities mcp` writes for it, from the same
// Rust function (algoglyph_runtime::mcp::reply), so a tool's name, schemas and result text are
// the native server's byte for byte (test/capability-host.test.ts holds it to the fixtures and,
// where the binary is built, to the native server itself). Pure: no DOM or Node API.

import { discovery, LEGACY, request } from '../../scripts/lib/mcp.mjs';
/** The lab module's exports: one JSON request in, one envelope out (crates/algoglyph-lab). */
export interface LabExports {
  memory: WebAssembly.Memory;
  ag_lab_input(len: number): number;
  ag_lab_run(len: number): number;
  ag_lab_output(): number;
  ag_lab_contract(): number;
}

/** The lab request protocol this module speaks; the module says which one it implements. */
export const LAB_CONTRACT = 1;

/** A function answering one request's text with the envelope's text, from instantiated exports. */
export function labText(exports: WebAssembly.Exports): (request: string) => string {
  const x = exports as unknown as LabExports;
  const have = x.ag_lab_contract();
  if (have !== LAB_CONTRACT) throw new Error(`the lab module implements contract ${have}; this code speaks ${LAB_CONTRACT}`);
  return (request) => {
    const bytes = new TextEncoder().encode(request);
    // past the request cap the module gives no buffer and refuses the length; nothing is written
    const at = x.ag_lab_input(bytes.length);
    if (at) new Uint8Array(x.memory.buffer, at, bytes.length).set(bytes);
    const len = x.ag_lab_run(bytes.length);
    // a fresh view: the module's memory may have grown and moved during the run
    return new TextDecoder().decode(new Uint8Array(x.memory.buffer, x.ag_lab_output(), len));
  };
}

/** One tool as `tools/list` gives it. */
export interface McpTool {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  annotations: Record<string, boolean>;
}

/** A `tools/call` result: `text` is the content's text exactly as the native server writes it. */
export interface McpCallResult {
  text: string;
  isError: boolean;
  structuredContent?: unknown;
}

/** A JSON-RPC error the server answered with (an unknown tool: -32602, `unknown_capability`). */
export class McpError extends Error {
  constructor(readonly code: number, message: string, readonly data: unknown) {
    super(message);
    this.name = 'McpError';
  }
}

interface Reply {
  id: unknown;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

/** The native MCP server over the lab module: answer lines, list tools, call one. */
export class CapabilityHost {
  private readonly ask: (request: string) => string;
  private next = 1;

  constructor(exports: WebAssembly.Exports) {
    this.ask = labText(exports);
  }

  /**
   * The line the native server writes for one line of the stdio transport, or null when it writes
   * none (a blank line, a notification). A line the lab cannot take (past its request cap) is a
   * JSON-RPC error that names the lab's refusal. `legacy` is the era an HTTP request names for
   * itself; without it the host is one stdio session, which remembers its handshake.
   */
  reply(line: string, legacy?: boolean): string | null {
    const envelope = JSON.parse(this.ask(JSON.stringify({ op: 'mcp', line, legacy })));
    if (envelope.ok) return envelope.result.reply as string | null;
    let id: unknown = null;
    try {
      id = JSON.parse(line)?.id ?? null;
    } catch {
      // not JSON: the id stays null, as the native server's parse error has it
    }
    return JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32600, message: envelope.error.message, data: envelope.error } });
  }

  private request(method: string, params?: unknown): unknown {
    const id = this.next++;
    const text = this.reply(JSON.stringify(request(id, method, params)));
    const r = JSON.parse(text ?? 'null') as Reply;
    if (r.error) throw new McpError(r.error.code, r.error.message, r.error.data);
    return r.result;
  }

  /** Modern discovery. No other request depends on having called this first. */
  discover() {
    return discovery(this.request('server/discover'));
  }

  /** Compatibility handshake for clients that predate per-request metadata. */
  initialize(): { protocolVersion: string; serverInfo: { name: string; version: string } } {
    const line = this.reply(JSON.stringify({
      jsonrpc: '2.0', id: this.next++, method: 'initialize',
      params: {
        protocolVersion: LEGACY, capabilities: {},
        clientInfo: { name: 'algoglyph-host', version: '1' },
      },
    }));
    return JSON.parse(line!).result;
  }

  /** Every tool the registry serves, as `tools/list` gives them. */
  tools(): McpTool[] {
    return (this.request('tools/list') as { tools: McpTool[] }).tools;
  }

  /** Call one tool; a refusal is a result with `isError`, an unknown tool an {@link McpError}. */
  call(name: string, args: unknown): McpCallResult {
    const r = this.request('tools/call', { name, arguments: args }) as {
      content: { type: string; text: string }[];
      isError: boolean;
      structuredContent?: unknown;
    };
    return { text: r.content[0].text, isError: r.isError, structuredContent: r.structuredContent };
  }
}
