import { describe, expect, it, vi } from 'vitest';
import {
  CAPABILITIES, discovery, headers, INFO, LEGACY, mirrored, PROTOCOL, request, VERSION,
} from '../scripts/lib/mcp.mjs';
import { serveMcp } from '../src/mcp-routes/serve';
import { MCP_SPEC } from '../src/landing/chain';
import { readFileSync } from 'node:fs';

describe('the algorithm tool protocol', () => {
  it('pins the native server, discovery, documentation and clients to one revision', () => {
    const source = readFileSync('crates/algoglyph-runtime/src/mcp.rs', 'utf8');
    expect(PROTOCOL).toBe('2026-07-28');
    expect(source).toContain('PROTOCOL_VERSION: &str = "' + PROTOCOL + '"');
    expect(MCP_SPEC).toBe('https://modelcontextprotocol.io/specification/' + PROTOCOL);
    const serverInfo = { name: 'algoglyph', version: '1' };
    const result = {
      resultType: 'complete', supportedVersions: [PROTOCOL], capabilities: { tools: {} },
      _meta: { [INFO]: serverInfo },
    };
    expect(discovery(result)).toEqual({ serverInfo, protocolVersion: PROTOCOL });
    for (const bad of [null, { ...result, supportedVersions: [LEGACY] },
      { ...result, _meta: {} }, { ...result, capabilities: {} }]) {
      expect(() => discovery(bad)).toThrow(/discovery/);
    }
    const a = request(1, 'tools/list', { _meta: { progressToken: 7 } });
    expect(a.params._meta).toMatchObject({
      [VERSION]: PROTOCOL, [CAPABILITIES]: {}, progressToken: 7,
    });
  });

  it('compares the decoded header with the exact body value', () => {
    for (const name of ['algoglyph_x', ' padded ', '=?base64?Zg==?=', 'číslo', '\ufeffa', 'x\ny']) {
      const m = request(1, 'tools/call', { name });
      const h = new Headers(headers(m));
      expect(mirrored(m, h)).toBe(true);
      for (const wrong of ['=?base64?%?=', '=?base64?YQ?=', '=?base64?/w==?=', 'other']) {
        h.set('Mcp-Name', wrong);
        expect(mirrored(m, h)).toBe(false);
      }
    }
    const latin = request(1, 'tools/call', { name: '\u00e9' });
    const raw = new Headers({ ...headers(latin), 'Mcp-Name': '\u00e9' });
    expect(raw.get('Mcp-Name')).toBe('\u00e9');
    expect(mirrored(latin, raw)).toBe(false);
    for (const method of ['tools/call', 'resources/read', 'prompts/get']) {
      const missing = request(1, method);
      expect(mirrored(missing, new Headers(headers(missing)))).toBe(false);
    }
    const read = request(1, 'resources/read', { uri: 'urn:test' });
    expect(headers(read)['Mcp-Name']).toBe('urn:test');
    expect(mirrored(read, new Headers(headers(read)))).toBe(true);
    expect(mirrored({ method: 'initialize' }, new Headers())).toBe(true);
    expect(mirrored({ method: 'ping' }, new Headers({ 'MCP-Protocol-Version': LEGACY }))).toBe(true);
  });

  it('rejects broken envelopes before executing an algorithm', async () => {
    const reply = vi.fn(() => JSON.stringify({
      jsonrpc: '2.0', id: 8, error: { code: -32601, message: 'Method not found' },
    }));
    const server = vi.fn(async () => ({ reply }));
    const opts = { server, reset: vi.fn(), by: 'sw', card: vi.fn() };
    const msg = request(8, 'tools/call', { name: 'algoglyph_x' });
    const good = headers(msg);
    const send = async (h: Record<string, string>, body = JSON.stringify(msg)) =>
      serveMcp(opts, 'post', new Request('https://example.com/mcp', { method: 'POST', headers: h, body }));
    for (const key of ['Mcp-Name', 'Mcp-Method', 'MCP-Protocol-Version']) {
      const omit = { ...good };
      delete omit[key];
      for (const h of [omit, { ...good, [key]: 'different' }]) {
        const res = await send(h);
        expect(res.status).toBe(400);
        expect(await res.json()).toMatchObject({ id: 8, error: { code: -32020 } });
      }
    }
    const missing = await send(good, JSON.stringify({
      jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'algoglyph_x' },
    }));
    expect((await missing.json()).error.code).toBe(-32602);
    expect((await send({ ...good, origin: 'https://other.example' })).status).toBe(403);
    for (const body of [' ', '{\n', 'null', '[]']) expect((await send(good, body)).status).toBe(400);
    const unnamed = await send(good, '{"jsonrpc":"2.0","id":8}');
    expect(await unnamed.json()).toMatchObject({ id: 8, error: { code: -32600 } });
    expect(server).not.toHaveBeenCalled();
    const unknown = request(8, 'unknown');
    expect((await send(headers(unknown), JSON.stringify(unknown))).status).toBe(404);
    expect(reply).toHaveBeenCalledExactlyOnceWith(JSON.stringify(unknown), false);
  });
});
