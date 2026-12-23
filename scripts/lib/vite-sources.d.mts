import type { Plugin } from 'vite';
import type { Built, Manifest, Tree } from '../../src/ide/sources.ts';

export const NAMES_FILE: string;
export interface Names {
  adrs: { n: string; title: string; path: string }[];
  rules: { id: string; title: string; path: string }[];
}
export function trackedFiles(root: string): string[];
export function repoTree(root: string, files?: string[]): Tree;
export function names(root: string, files?: string[]): Names;
export function sourcesBuild(opts: { root: string; revision: string; wasm: Record<string, Uint8Array>; tools: ReadonlySet<string> }): Built & { tree: Tree; names: Names; labs: CodeDocs['labs'] };
type CodeDocs = import('../../src/ide/links.ts').CodeDocsFacts;
export function codeDocsFacts(built: { manifest: Manifest; labs?: CodeDocs['labs'] }): CodeDocs;
export function codeDocsModule(built: { manifest: Manifest; labs?: CodeDocs['labs'] }): string;
export function sources(opts: { revision: () => string }): Plugin;
