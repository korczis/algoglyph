import type { Plugin } from 'vite';

export function formulasPlugin(): Plugin;
export function breakable(mathml: string): string;
export function typeset(tex: string): string;
export interface Formula { tex: string; words: string; nested: boolean }
export function formulasOf(md: string): Formula[];
export function documents(root: string): Record<string, string>;
export function formulaTable(docs: Record<string, string>): Record<string, string>;
export function formulaFindings(docs: Record<string, string>, covers: Set<number>): string[];
export function fontCovers(woff2: Buffer): Set<number>;
export const FONT: string;
