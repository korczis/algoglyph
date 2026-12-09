import type { Plugin } from 'vite';

export function labExamples(exports: WebAssembly.Exports): Record<string, { name: string; input: unknown }[]>;
export function mcpRouteFiles(opts: { lab: Uint8Array; labUrl: string; revision: string; site?: string; css?: string }): Record<string, string>;
export function mcpRoutes(opts: { revision: () => string; site?: string }): Plugin;
