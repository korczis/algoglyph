// Shared by the build, the browser clients and the transport checks. The build compares
// discovery with the native server before it publishes any examples.
export const PROTOCOL = '2026-07-28';
export const LEGACY = '2025-06-18';
export const VERSION = 'io.modelcontextprotocol/protocolVersion';
export const CAPABILITIES = 'io.modelcontextprotocol/clientCapabilities';
export const INFO = 'io.modelcontextprotocol/serverInfo';
const CLIENT = 'io.modelcontextprotocol/clientInfo';

export function request(id, method, params) {
  return {
    jsonrpc: '2.0', id, method,
    params: {
      ...params,
      _meta: {
        ...params?._meta,
        [VERSION]: PROTOCOL,
        [CAPABILITIES]: {},
        [CLIENT]: { name: 'algoglyph', version: '1' },
      },
    },
  };
}

export function discovery(result) {
  const info = result?._meta?.[INFO];
  if (result?.resultType !== 'complete' || !result.supportedVersions?.includes(PROTOCOL) ||
      !result.capabilities?.tools || !info?.name || !info.version) {
    throw new Error('Expected tool discovery for MCP ' + PROTOCOL);
  }
  return { protocolVersion: PROTOCOL, serverInfo: info };
}

function encode(name) {
  if (/^[\x20-\x7e]+$/.test(name) && name.trim() === name &&
      !(name.startsWith('=?base64?') && name.endsWith('?='))) return name;
  return '=?base64?' + btoa(Array.from(new TextEncoder().encode(name),
    byte => String.fromCharCode(byte)).join('')) + '?=';
}

function decode(name) {
  if (name && !/^[\x20-\x7e]+$/.test(name)) return null;
  if (!name?.startsWith('=?base64?') || !name.endsWith('?=')) return name;
  try {
    const encoded = name.slice(9, -2);
    const raw = atob(encoded);
    if (btoa(raw) !== encoded) return null;
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
      Uint8Array.from(raw, c => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

function nameOf(message) {
  // Only unnamed methods may omit Mcp-Name. A missing required body field is invalid.
  if (message.method === 'resources/read') return message.params?.uri ?? null;
  if (['tools/call', 'prompts/get'].includes(message.method)) return message.params?.name ?? null;
}

export function headers(message) {
  const name = nameOf(message);
  return {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'MCP-Protocol-Version': message.params?._meta?.[VERSION] ?? PROTOCOL,
    'Mcp-Method': message.method,
    ...(typeof name === 'string' && { 'Mcp-Name': encode(name) }),
  };
}

const metaOf = (message) => message.params?._meta;

/** Whether a message carries no part of the per-request metadata, as clients before 2026-07-28. */
export function bare(message) {
  const meta = metaOf(message);
  return [VERSION, CAPABILITIES, CLIENT].every((key) => meta?.[key] === undefined);
}

/** The HTTP status of a reply. An error of the call itself stays in a 200, as the older revisions
 *  answer every error and as clients expect; only a request the protocol refuses is a 4xx. */
export function statusOf(code, message, legacy) {
  if (code === undefined) return 200;
  if (code === -32700 || code === -32600) return 400;
  if (legacy) return 200;
  if (code === -32601) return 404;
  const capabilities = metaOf(message)?.[CAPABILITIES];
  const complete = capabilities && typeof capabilities === 'object' && !Array.isArray(capabilities);
  return code === -32602 && complete ? 200 : 400;
}

// Validate the routing envelope only. The runtime validates protocol fields and tool inputs.
// Never serialize a parsed request back to the server (that would change 1.0 into 1).
export function mirrored(message, h) {
  const method = h.get('Mcp-Method');
  const version = h.get('MCP-Protocol-Version');
  const declared = message.params?._meta?.[VERSION];
  if (message.method === 'initialize' && !declared && !method) {
    return !version || version === LEGACY;
  }
  if (version === LEGACY && !method && declared === undefined) return true;
  if (!version || !method || method !== message.method ||
      (declared !== undefined && version !== declared)) return false;
  const name = nameOf(message);
  if (name === undefined) return !h.has('Mcp-Name');
  return typeof name === 'string' && decode(h.get('Mcp-Name')) === name;
}
