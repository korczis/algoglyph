// capability-host: the MCP server the page and the installed Node host share (src/core/
// capability-host.ts) over the lab module, held to what the native server answers. References
// come from outside the code under test: the kernels' committed native outputs (crates/
// algoglyph-kernels/fixtures), the published manifest (public/capabilities.json) and, where it is
// built (CI builds it before this suite), the native `algoglyph capabilities mcp` itself, compared
// line for line, byte for byte.
import { request } from '../scripts/lib/mcp.mjs';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CapabilityHost, labText, LAB_CONTRACT, McpError } from '../src/core/capability-host';
import { SELF_TEST_CAPABILITY, selfTestLines } from '../src/mcp/manifest';

const LAB = readFileSync('src/wasm/algoglyph_lab.wasm');
const fresh = () => new WebAssembly.Instance(new WebAssembly.Module(LAB), {}).exports;
const manifest = JSON.parse(readFileSync('public/capabilities.json', 'utf8'));
const NATIVE = 'target/debug/algoglyph';
const native = (dir: string, name: string) => JSON.parse(readFileSync(`crates/algoglyph-kernels/fixtures/${dir}/${name}.json`, 'utf8'));

/** JSON with every object's keys in byte order, as serde_json's map writes them; numbers are integers here. */
function sorted(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(sorted).join(',')}]`;
  if (v && typeof v === 'object') {
    const keys = Object.keys(v).sort((a, b) => (Buffer.from(a) < Buffer.from(b) ? -1 : 1));
    return `{${keys.map((k) => `${JSON.stringify(k)}:${sorted((v as Record<string, unknown>)[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

const example = (id: string) => manifest.capabilities.find((c: { id: string }) => c.id === id).examples[0].input;

describe('capability host', () => {
  it('lists every capability of the published manifest as the native server names and types it', () => {
    const tools = new CapabilityHost(fresh()).tools();
    expect(tools.map((t) => t.name)).toEqual(manifest.capabilities.map((c: { id: string }) => c.id.replaceAll('.', '_')));
    tools.forEach((t, i) => {
      const c = manifest.capabilities[i];
      expect(t.inputSchema).toEqual(c.input_schema);
      expect(t.outputSchema).toEqual(c.output_schema);
      expect(t.description).toBe(`${c.summary} Capability ${c.id} v${c.contract_version}.`);
      expect(t.annotations).toEqual({ readOnlyHint: true, idempotentHint: true, openWorldHint: false });
    });
  });

  it('answers each reference request with the native output, text for text', () => {
    const host = new CapabilityHost(fresh());
    const want = native('pathfinding', 'reference.summary').result;
    const r = host.call('algoglyph_pathfinding_compare', example('algoglyph.pathfinding.compare'));
    expect(r.isError).toBe(false);
    expect(r.text).toBe(sorted(want));
    expect(r.structuredContent).toEqual(want);
    // fractions too: the filter's output equals its native output value for value
    const euro = host.call('algoglyph_filter_one-euro', example('algoglyph.filter.one-euro'));
    expect(euro.structuredContent).toEqual(native('one-euro', 'reference.result').result);
    // and the radio's: a station received and measured, a low-pass designed, a spectrum taken, aircraft and remotes received, rounded to the steps
    // their contracts name, so the wasm build reads as the native one
    for (const [id, dir] of [['algoglyph.dsp.fm-receive', 'dsp-fm-receive'], ['algoglyph.dsp.fir-design', 'dsp-fir-design'], ['algoglyph.dsp.spectrum', 'dsp-spectrum'], ['algoglyph.dsp.mode-s', 'dsp-mode-s'], ['algoglyph.dsp.ook-bursts', 'dsp-ook-bursts'], ['algoglyph.dsp.modulations', 'dsp-modulations'], ['algoglyph.dsp.modem-symbols', 'dsp-modem-symbols'], ['algoglyph.dsp.modem-audio', 'dsp-modem-audio'], ['algoglyph.dsp.modem-echo', 'dsp-modem-echo']]) {
      const r = host.call(id.replaceAll('.', '_'), example(id));
      expect(r.isError).toBe(false);
      expect(r.structuredContent).toEqual(native(dir, 'reference.result').result);
    }
  });

  it('gives a refusal as the native server does: isError and the error object, keys in order', () => {
    const r = new CapabilityHost(fresh()).call('algoglyph_pathfinding_compare', { grid: { width: 0, height: 1 }, start: [0, 0], goal: [0, 0] });
    expect(r.isError).toBe(true);
    expect(r.structuredContent).toBeUndefined();
    const e = JSON.parse(r.text).error;
    expect(e.reason).toBe('empty_grid');
    expect(r.text).toBe(sorted({ error: e }));
  });

  it('refuses an unknown tool as a JSON-RPC error carrying unknown_capability', () => {
    const host = new CapabilityHost(fresh());
    expect(() => host.call('nope', {})).toThrow(McpError);
    try {
      host.call('nope', {});
    } catch (e) {
      expect((e as McpError).code).toBe(-32602);
      expect(((e as McpError).data as { code: string }).code).toBe('unknown_capability');
    }
  });

  it('answers the transport as serve does: nothing for a blank line or a notification, -32700 for no JSON', () => {
    const host = new CapabilityHost(fresh());
    expect(host.reply('   ')).toBeNull();
    expect(host.reply('{"jsonrpc":"2.0","method":"notifications/initialized"}')).toBeNull();
    const ping = '{"jsonrpc":"2.0","id":9,"method":"ping"}';
    expect(host.reply(ping)).toBe('{"id":9,"jsonrpc":"2.0","result":{}}');
    const list = '{"jsonrpc":"2.0","id":9,"method":"tools/list"}';
    expect(JSON.parse(host.reply(list)!).error.code).toBe(-32602);
    expect(JSON.parse(host.reply(list, true)!).result.tools.length).toBeGreaterThan(0);
    expect(host.discover().protocolVersion).toBe('2026-07-28');
    const bad = JSON.parse(host.reply('{nope') as string);
    expect([bad.id, bad.error.code]).toEqual([null, -32700]);
    const init = host.initialize();
    expect(init.protocolVersion).toBe('2025-06-18');
    expect(host.reply(list)).toBe(host.reply(list, true));
    expect(JSON.parse(host.reply(list, false)!).error.code).toBe(-32602);
    expect(init.serverInfo.name).toBe('algoglyph');
  });

  it('names the lab refusal of a line past the request cap, with the request id', () => {
    const host = new CapabilityHost(fresh());
    const line = JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'x', arguments: { pad: ' '.repeat(1 << 20) } } });
    const r = JSON.parse(host.reply(line) as string);
    expect(r.id).toBe(5);
    expect(r.error.code).toBe(-32600);
    expect(r.error.data.code).toBe('limit_exceeded');
    const notJson = JSON.parse(host.reply(`{${' '.repeat(1 << 20)}`) as string);
    expect(notJson.id).toBeNull();
  });

  it('refuses a lab module of another contract by name', () => {
    const exports = { ...fresh(), ag_lab_contract: () => LAB_CONTRACT + 1 } as unknown as WebAssembly.Exports;
    expect(() => labText(exports)).toThrow(/implements contract 2/);
  });

  it.runIf(existsSync(NATIVE) || process.env.CI)('is the native server byte for byte, line for line, on one session', () => {
    expect(existsSync(NATIVE), `${NATIVE} is built by the Rust step before this suite`).toBe(true);
    const lines = [
      ...selfTestLines(example(SELF_TEST_CAPABILITY)).map((s) => s.line),
      JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'algoglyph_filter_one-euro', arguments: example('algoglyph.filter.one-euro') } }),
      JSON.stringify({ jsonrpc: '2.0', id: 11, method: 'tools/call', params: { name: 'algoglyph_pathfinding_compare', arguments: { grid: { width: 0, height: 1 }, start: [0, 0], goal: [0, 0] } } }),
      JSON.stringify({ jsonrpc: '2.0', id: 12, method: 'tools/call', params: { name: 'nope', arguments: {} } }),
      JSON.stringify({ jsonrpc: '2.0', id: 13, method: 'nope' }),
      '{nope',
      '',
      ...manifest.capabilities.map((c: { id: string; examples: { input: unknown }[] }, i: number) =>
        JSON.stringify(request(100 + i, 'tools/call', {
          name: c.id.replaceAll('.', '_'), arguments: c.examples[0]?.input ?? {},
        }))),
    ];
    const run = spawnSync(NATIVE, ['capabilities', 'mcp'], { input: lines.map((l) => `${l}\n`).join(''), maxBuffer: 1 << 28 });
    expect(run.status).toBe(0);
    const host = new CapabilityHost(fresh());
    const ours = lines.map((l) => host.reply(l)).filter((r) => r !== null).map((r) => `${r}\n`).join('');
    expect(ours).toBe(run.stdout.toString());
  });
});
