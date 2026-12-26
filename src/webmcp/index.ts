// WebMCP: the page is an MCP server for a browser agent (ADR 0016, docs/ARCHITECTURE.md "WebMCP").
//
// Every tool `algoglyph capabilities mcp` lists is registered as one in-page tool on
// `document.modelContext`, the WebMCP API (Chrome's origin trial since 149; elsewhere behind
// `--enable-features=WebMCP`). Nothing here describes a tool or answers a call: the lab module
// (crates/algoglyph-lab) runs the native MCP server's own code in a Web Worker
// (src/core/capability-host.ts, ./worker.ts), so a tool's name, title, description, schemas and
// annotations are what `tools/list` gives (the annotations also in WebMCP's terms, below), and a
// call's text is the native `tools/call` text byte for byte. The browser neither validates the
// input nor fills defaults; the kernel does, on the one validation path every interface shares
// (rule project.capability-contract).
//
// The one translation is the annotations: WebMCP's `ToolAnnotations` is not MCP's. The browser
// keeps `readOnlyHint`, `untrustedContentHint`, `consequentialHint` and `debugging` and drops every
// other member, so MCP's `openWorldHint` and `destructiveHint` reach an agent only as their WebMCP
// counterparts (webmcpAnnotations). `title` reaches it on the `Tool` (getTools()); `outputSchema`
// is registered as the server lists it and reaches it from Chrome 159.
import type { McpCallResult, McpTool } from '../core/capability-host';

/** What answers the tools: the native server's list and one call, asynchronously. */
export interface ToolHost {
  tools(): Promise<McpTool[]>;
  call(name: string, args: unknown): Promise<McpCallResult>;
}

/** An MCP `tools/call` result as the native server writes it. */
export interface ToolResult {
  content: { type: 'text'; text: string }[];
  structuredContent?: unknown;
  isError: boolean;
}

/** The part of the WebMCP API this module uses (`document.modelContext`). */
export interface ModelContext {
  registerTool(
    tool: McpTool & { execute: (input: unknown) => Promise<ToolResult> },
    options?: { signal?: AbortSignal },
  ): Promise<void> | void;
}

/** WebMCP's tool annotations (Chrome's imperative API); each defaults to false. */
export interface WebmcpAnnotations {
  readOnlyHint: boolean;
  untrustedContentHint: boolean;
  consequentialHint: boolean;
}

/**
 * An MCP tool's annotations as WebMCP's: MCP's members are kept (the browser ignores the ones it
 * does not know) and the browser's are derived from them with MCP's defaults: a tool that reaches
 * an open world (`openWorldHint`, default true) returns content its author does not vouch for, and
 * one that writes (`readOnlyHint` false) with a destructive effect (`destructiveHint`, default
 * true) is consequential. MCP's `idempotentHint` has no WebMCP member.
 */
export function webmcpAnnotations(
  mcp: Record<string, boolean> = {},
): Record<string, boolean> & WebmcpAnnotations {
  const readOnlyHint = mcp.readOnlyHint ?? false;
  return {
    ...mcp,
    readOnlyHint,
    untrustedContentHint: mcp.openWorldHint ?? true,
    consequentialHint: !readOnlyHint && (mcp.destructiveHint ?? true),
  };
}

/** The page's model context, when the browser offers WebMCP. */
export function modelContext(doc: Document = document): ModelContext | undefined {
  return 'modelContext' in doc ? (doc as Document & { modelContext: ModelContext }).modelContext : undefined;
}

/** The native result of one call: a refusal carries no structured content, as natively. */
export function toolResult(r: McpCallResult): ToolResult {
  const content = [{ type: 'text' as const, text: r.text }];
  return r.isError ? { content, isError: true } : { content, structuredContent: r.structuredContent, isError: false };
}

/**
 * Register every tool of `host` on `context`, in the host's order; aborting `signal` unregisters
 * them all. Returns the names registered.
 */
export async function registerTools(context: ModelContext, host: ToolHost, signal: AbortSignal): Promise<string[]> {
  const tools = await host.tools();
  for (const t of tools) {
    const execute = async (input: unknown) => toolResult(await host.call(t.name, input ?? {}));
    await context.registerTool({ ...t, annotations: webmcpAnnotations(t.annotations), execute }, { signal });
  }
  return tools.map((t) => t.name);
}

/** The tools of the lab module in a Web Worker; a failed worker is replaced on the next call. */
export function workerHost(): ToolHost & { reply(line: string): Promise<string | null> } {
  let worker: Worker | null = null;
  let next = 1;
  const waiting = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  const fail = (message: string) => {
    worker?.terminate();
    worker = null;
    for (const w of waiting.values()) w.reject(new Error(message));
    waiting.clear();
  };
  const ask = (msg: { op: 'tools' } | { op: 'call'; name: string; args: unknown }
    | { op: 'reply'; line: string }): Promise<unknown> => {
    if (!worker) {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (ev: MessageEvent<{ id: number; value?: unknown; failed?: string }>) => {
        const w = waiting.get(ev.data.id);
        waiting.delete(ev.data.id);
        if (ev.data.failed === undefined) w?.resolve(ev.data.value);
        else w?.reject(new Error(ev.data.failed));
      };
      worker.onerror = (ev) => {
        ev.preventDefault();
        fail('the capability worker stopped (out of memory, or a trap); call again');
      };
    }
    const id = next++;
    return new Promise((resolve, reject) => {
      waiting.set(id, { resolve, reject });
      worker!.postMessage({ id, ...msg });
    });
  };
  return {
    reply: (line) => ask({ op: 'reply', line }) as Promise<string | null>,
    tools: () => ask({ op: 'tools' }) as Promise<McpTool[]>,
    call: (name, args) => ask({ op: 'call', name, args }) as Promise<McpCallResult>,
  };
}

/** The tools this page registered, for the MCP Connection screen (src/mcp-routes/page.ts); null until done. */
export let registered: string[] | null = null;

/** The page's registration: every tool, when the browser offers WebMCP; nothing otherwise. */
export async function register(doc: Document = document): Promise<string[]> {
  const context = modelContext(doc);
  if (!context) return [];
  const names = await registerTools(context, workerHost(), new AbortController().signal);
  registered = names;
  // the landing page's WebMCP card and the MCP Connection screen show how many registered
  doc.defaultView?.dispatchEvent(new CustomEvent('webmcp', { detail: names.length }));
  return names;
}
