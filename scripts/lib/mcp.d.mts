export const PROTOCOL: string;
export const LEGACY: string;
export const VERSION: string;
export const CAPABILITIES: string;
export const INFO: string;
export function request(id: number, method: string, params?: unknown): {
  jsonrpc: '2.0';
  id: number;
  method: string;
  params: Record<string, unknown> & { _meta: Record<string, unknown> };
};
export function discovery(result: unknown): {
  protocolVersion: string;
  serverInfo: { name: string; version: string };
};
export function headers(message: unknown): Record<string, string>;
export function bare(message: unknown): boolean;
export function statusOf(code: number | undefined, message: unknown, legacy: boolean): number;
export function mirrored(message: unknown, h: Headers): boolean;
