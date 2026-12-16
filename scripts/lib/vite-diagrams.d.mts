// Types for scripts/lib/vite-diagrams.mjs, for vite.config.ts and the tests.
export const DIAGRAMS_DIR: string;
export function diagramPackages(root: string, top?: string): string[];
export function diagramChunks(root: string, top?: string): (chunk: { moduleIds: readonly string[] }) => string;
