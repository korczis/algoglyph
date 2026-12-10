import type { Plugin } from 'vite';
export const CONTRACTS_DIR: string;
export const INDEX_SCHEMA: string;
export function contractFiles(root: string): Record<string, string>;
export function contracts(): Plugin;
