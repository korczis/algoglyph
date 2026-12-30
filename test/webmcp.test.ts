// WebMCP in the page (ADR 0016): what src/webmcp registers is what the native server lists, and
// what each tool answers is the native result, held here to the registry's manifest
// (public/capabilities.json) and the kernels' committed fixtures, independently of the code under
// test. The page itself, in a real browser, is scripts/webmcp-check.mjs (local dist and production).
import { request } from '../scripts/lib/mcp.mjs';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CapabilityHost } from '../src/core/capability-host';
import {
  modelContext, register, registerTools, toolResult, webmcpAnnotations, workerHost, type ModelContext, type ToolHost,
} from '../src/webmcp';
import { loadWebmcp, originTrialTags, TRIAL_PLACEHOLDER, trialText, webmcp } from '../scripts/lib/vite-webmcp.mjs';

const manifest = JSON.parse(readFileSync('public/capabilities.json', 'utf8')) as {
  capabilities: { id: string; title: string; summary: string; contract_version: number; input_schema: unknown; output_schema: unknown }[];
};
const fixture = (path: string) => JSON.parse(readFileSync(`crates/algoglyph-kernels/fixtures/${path}`, 'utf8'));

/** A value printed as serde_json prints a `Value`: compact, every object's keys in byte order. */
function serde(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(serde).join(',')}]`;
  if (v && typeof v === 'object') {
    const keys = Object.keys(v).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${keys.map((k) => `${JSON.stringify(k)}:${serde((v as Record<string, unknown>)[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

const lab = new CapabilityHost((await WebAssembly.instantiate(readFileSync('src/wasm/algoglyph_lab.wasm'), {})).instance.exports);
const host: ToolHost = { tools: async () => lab.tools(), call: async (name, args) => lab.call(name, args) };

type Registered = Parameters<ModelContext['registerTool']>[0];
async function registered(): Promise<{ tools: Map<string, Registered>; names: string[]; signals: (AbortSignal | undefined)[] }> {
  const tools = new Map<string, Registered>();
  const signals: (AbortSignal | undefined)[] = [];
  const context: ModelContext = {
    registerTool: async (tool, options) => {
      tools.set(tool.name, tool);
      signals.push(options?.signal);
    },
  };
  const names = await registerTools(context, host, new AbortController().signal);
  return { tools, names, signals };
}

describe('the tools the page registers', () => {
  it('are one per capability of the manifest, described as the native tools/list describes them', async () => {
    const { tools, names, signals } = await registered();
    expect(names).toEqual(manifest.capabilities.map((c) => c.id.replaceAll('.', '_')));
    for (const c of manifest.capabilities) {
      const t = tools.get(c.id.replaceAll('.', '_'))!;
      expect(t.title).toBe(c.title);
      expect(t.description).toBe(`${c.summary} Capability ${c.id} v${c.contract_version}.`);
      expect(t.inputSchema).toEqual(c.input_schema);
      expect(t.outputSchema).toEqual(c.output_schema);
      // MCP's hints as the server lists them, and WebMCP's derived from them (#62)
      expect(t.annotations).toEqual({
        readOnlyHint: true, idempotentHint: true, openWorldHint: false, untrustedContentHint: false, consequentialHint: false,
      });
    }
    expect(new Set(signals).size).toBe(1);
    expect(signals[0]).toBeInstanceOf(AbortSignal);
  });

  it('answer the reference requests with the fixtures, printed as the native server prints them', async () => {
    const { tools } = await registered();
    const cases: [string, unknown, unknown][] = [
      ['algoglyph_pathfinding_compare', fixture('pathfinding/reference.json'), fixture('pathfinding/reference.summary.json')],
      ['algoglyph_pathfinding_compare', { ...fixture('pathfinding/reference.json'), detail: 'trace' }, fixture('pathfinding/reference.trace.json')],
      ['algoglyph_maze_generate', fixture('maze/reference.json'), fixture('maze/reference.ascii.json')],
    ];
    for (const [name, request, envelope] of cases) {
      const r = await tools.get(name)!.execute(request);
      const want = (envelope as { result: unknown }).result;
      expect(r).toEqual({ content: [{ type: 'text', text: serde(want) }], structuredContent: want, isError: false });
      expect(Object.keys(r)).toEqual(['content', 'structuredContent', 'isError']);
    }
    const euro = await tools.get('algoglyph_filter_one-euro')!.execute(fixture('one-euro/reference.json'));
    expect(euro.isError).toBe(false);
    expect(euro.structuredContent).toEqual(fixture('one-euro/reference.result.json').result);
    expect(euro.content[0].text).toBe(lab.call('algoglyph_filter_one-euro', fixture('one-euro/reference.json')).text);
    // the radio's kernels: a station received and measured, a filter designed, a spectrum taken, aircraft and remotes received, as the native fixtures say
    for (const dir of ['dsp-fm-receive', 'dsp-fir-design', 'dsp-spectrum', 'dsp-mode-s', 'dsp-ook-bursts', 'dsp-modulations', 'dsp-modem-symbols', 'dsp-modem-audio', 'dsp-modem-echo']) {
      const name = `algoglyph_dsp_${dir.slice(4)}`;
      const r = await tools.get(name)!.execute(fixture(`${dir}/reference.json`));
      expect(r.isError).toBe(false);
      expect(r.structuredContent).toEqual(fixture(`${dir}/reference.result.json`).result);
      expect(r.content[0].text).toBe(lab.call(name, fixture(`${dir}/reference.json`)).text);
    }
  });

  it('refuse an invalid request with the kernel refusal, as the native server does', async () => {
    const { tools } = await registered();
    const r = await tools.get('algoglyph_pathfinding_compare')!.execute({ grid: 'x' });
    expect(Object.keys(r)).toEqual(['content', 'isError']);
    expect(r.isError).toBe(true);
    const error = JSON.parse(r.content[0].text).error;
    expect([error.code, error.reason, error.field]).toEqual(['invalid_input', 'malformed_request', null]);
    expect(r.content[0].text).toBe(serde({ error }));
    // a tool called with no input gets the kernel's refusal of an empty request, not a default
    const empty = await tools.get('algoglyph_pathfinding_compare')!.execute(undefined);
    expect(empty.isError).toBe(true);
    expect(empty.content[0].text).toBe(lab.call('algoglyph_pathfinding_compare', {}).text);
  });

  it('carry MCP annotations in WebMCP terms, with MCP defaults for an absent hint', () => {
    // MCP: openWorldHint and destructiveHint default to true, readOnlyHint to false
    expect(webmcpAnnotations()).toEqual({ readOnlyHint: false, untrustedContentHint: true, consequentialHint: true });
    expect(webmcpAnnotations({ readOnlyHint: true })).toEqual({ readOnlyHint: true, untrustedContentHint: true, consequentialHint: false });
    expect(webmcpAnnotations({ destructiveHint: false, openWorldHint: false })).toEqual({
      destructiveHint: false, openWorldHint: false, readOnlyHint: false, untrustedContentHint: false, consequentialHint: false,
    });
    // a read-only tool is never consequential, whatever destructiveHint says (MCP ignores it then)
    expect(webmcpAnnotations({ readOnlyHint: true, destructiveHint: true }).consequentialHint).toBe(false);
  });

  it('turn a host result into the native result shape', () => {
    expect(toolResult({ text: '{"a":1}', isError: false, structuredContent: { a: 1 } }))
      .toEqual({ content: [{ type: 'text', text: '{"a":1}' }], structuredContent: { a: 1 }, isError: false });
    expect(toolResult({ text: '{"error":{}}', isError: true, structuredContent: { ignored: true } }))
      .toEqual({ content: [{ type: 'text', text: '{"error":{}}' }], isError: true });
  });
});

describe('the registration', () => {
  it('finds the model context only where the browser offers one', async () => {
    const context: ModelContext = { registerTool: () => undefined };
    expect(modelContext({ modelContext: context } as unknown as Document)).toBe(context);
    expect(modelContext({} as Document)).toBeUndefined();
    expect(await register({} as Document)).toEqual([]);
  });
});

describe('the worker and its client', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

  it('the worker answers tools/list and tools/call from the lab module, and a failure by name', async () => {
    const posted: { id: number; value?: unknown; failed?: string }[] = [];
    vi.stubGlobal('self', { postMessage: (m: { id: number }) => posted.push(m) });
    await import('../src/webmcp/worker');
    const handle = (globalThis as unknown as { self: { onmessage: (e: { data: unknown }) => Promise<void> } }).self.onmessage;
    await handle({ data: { id: 1, op: 'tools' } });
    await handle({ data: { id: 2, op: 'call', name: 'algoglyph_euclid-gcd', args: { a: 1071, b: 462 } } });
    await handle({ data: { id: 3, op: 'call', name: 'nope', args: {} } });
    const line = JSON.stringify(request(12, 'server/discover'));
    await handle({ data: { id: 4, op: 'reply', line } });
    expect(posted[3]).toEqual({ id: 4, value: lab.reply(line) });
    expect(posted[0]).toEqual({ id: 1, value: lab.tools() });
    expect(posted[1]).toEqual({ id: 2, value: lab.call('algoglyph_euclid-gcd', { a: 1071, b: 462 }) });
    expect(posted[2]).toMatchObject({ id: 3, failed: expect.stringMatching(/nope/) });
  });

  it('the client answers by id, rejects a failure, and starts a fresh worker after one dies', async () => {
    const made: FakeWorker[] = [];
    class FakeWorker {
      onmessage: ((e: { data: unknown }) => void) | null = null;
      onerror: ((e: { preventDefault(): void }) => void) | null = null;
      terminated = false;
      constructor(readonly url: URL, readonly options: object) { made.push(this); }
      postMessage(m: { id: number; op: string; name?: string }) {
        queueMicrotask(() => {
          if (m.op === 'tools') this.onmessage?.({ data: { id: m.id, value: [{ name: 't' }] } });
          else if (m.op === 'reply') this.onmessage?.({ data: { id: m.id, value: 'pong' } });
          else if (m.name === 'ok') this.onmessage?.({ data: { id: m.id, value: { text: '1', isError: false } } });
          else if (m.name === 'bad') this.onmessage?.({ data: { id: m.id, failed: 'no tool bad' } });
        });
      }
      terminate() { this.terminated = true; }
    }
    vi.stubGlobal('Worker', FakeWorker);
    const host = workerHost();
    expect(await host.tools()).toEqual([{ name: 't' }]);
    expect(await host.reply('ping')).toBe('pong');
    expect(await host.call('ok', {})).toEqual({ text: '1', isError: false });
    await expect(host.call('bad', {})).rejects.toThrow('no tool bad');
    expect(made).toHaveLength(1);
    expect(String(made[0].url)).toMatch(/webmcp\/worker\.ts$/);
    expect(made[0].options).toEqual({ type: 'module' });
    const waiting = host.call('silent', {});
    made[0].onerror?.({ preventDefault() {} });
    await expect(waiting).rejects.toThrow(/the capability worker stopped/);
    expect(made[0].terminated).toBe(true);
    expect(await host.call('ok', {})).toEqual({ text: '1', isError: false });
    expect(made).toHaveLength(2);
  });

  it('the page registers every tool through the worker and says how many', async () => {
    vi.stubGlobal('Worker', class {
      onmessage: ((e: { data: unknown }) => void) | null = null;
      onerror: unknown = null;
      postMessage(m: { id: number }) { queueMicrotask(() => this.onmessage?.({ data: { id: m.id, value: lab.tools() } })); }
      terminate() {}
    });
    const names: string[] = [];
    const events: number[] = [];
    const doc = {
      modelContext: { registerTool: (t: { name: string }) => { names.push(t.name); } },
      defaultView: { dispatchEvent: (e: CustomEvent<number>) => events.push(e.detail) },
    } as unknown as Document;
    expect(await register(doc)).toEqual(lab.tools().map((t) => t.name));
    expect(names).toEqual(lab.tools().map((t) => t.name));
    expect(events).toEqual([lab.tools().length]);
  });
});

type Plugin = { configResolved: (c: { root: string }) => void; transformIndexHtml: (html: string) => { html: string; tags: unknown[] } };

describe('the origin-trial token (config/webmcp.yaml)', () => {
  it('is empty in the repository, and an empty token writes no tag', () => {
    expect(loadWebmcp('.')).toMatchObject({ errors: [], token: '' });
    expect(originTrialTags('')).toEqual([]);
    const plugin = webmcp() as unknown as Plugin;
    plugin.configResolved({ root: process.cwd() });
    expect(plugin.transformIndexHtml('').tags).toEqual([]);
  });

  it('names the trial browsers once, and the page says them from there', () => {
    const { trial } = loadWebmcp('.');
    const text = trialText(trial);
    expect(text).toBe(trial.map((t: { browser: string; from: number }) => `${t.browser} ${t.from}+`).join(', '));
    const page = readFileSync('index.html', 'utf8');
    expect(page).toContain(TRIAL_PLACEHOLDER);
    expect(page).not.toContain(text);
    const plugin = webmcp() as unknown as Plugin;
    plugin.configResolved({ root: process.cwd() });
    const out = plugin.transformIndexHtml(page).html;
    expect(out).toContain(`origin trial in <span translate="no">${text}</span>;`);
    expect(out).not.toContain(TRIAL_PLACEHOLDER);
  });

  it('writes one meta tag for a configured token and refuses a malformed file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'webmcp-'));
    try {
      const root = dir;
      mkdirSync(join(dir, 'config'));
      const at = (text: string) => {
        writeFileSync(join(dir, 'config', 'webmcp.yaml'), text);
        return loadWebmcp(root);
      };
      const trial = 'trial:\n  - browser: Chrome\n    from: 1\n';
      expect(at(`version: 1\norigin_trial_token: 'QWJj+/0='\n${trial}`)).toMatchObject({ errors: [], token: 'QWJj+/0=' });
      expect(originTrialTags('QWJj+/0=')).toEqual([
        { tag: 'meta', attrs: { 'http-equiv': 'origin-trial', content: 'QWJj+/0=' }, injectTo: 'head-prepend' },
      ]);
      const plugin = webmcp() as unknown as Plugin;
      plugin.configResolved({ root });
      expect(plugin.transformIndexHtml('in @WEBMCP_TRIAL@.')).toMatchObject({ html: 'in Chrome 1+.', tags: [{ tag: 'meta' }] });
      expect(at('version: 2\norigin_trial_token: 3\n').errors).toEqual([
        'config/webmcp.yaml: version must be 1', 'config/webmcp.yaml: origin_trial_token must be a string',
        'config/webmcp.yaml: trial must list at least one browser',
      ]);
      expect(at("version: 1\ntrial:\n  - browser: ''\n    from: 1.5\n").errors).toEqual([
        'config/webmcp.yaml: trial[0].browser must be a name', 'config/webmcp.yaml: trial[0].from must be a major version',
      ]);
      expect(at(`version: 1\norigin_trial_token: '<script>'\n${trial}`).errors).toEqual(['config/webmcp.yaml: origin_trial_token is not a base64 token']);
      expect(() => plugin.transformIndexHtml('')).toThrow(/webmcp: config\/webmcp.yaml: origin_trial_token is not a base64 token/);
      expect(at('version: [\n')).toMatchObject({ trial: [] });
      expect(at('version: [\n').errors[0]).toMatch(/^config\/webmcp.yaml: /);
      expect(loadWebmcp(join(dir, 'nowhere')).errors[0]).toMatch(/^config\/webmcp.yaml: ENOENT/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
