import type { Plugin } from 'vite';

/** Every file under `dir`, relative to it, with / separators. */
export function distFiles(dir: string): string[];
/** Builds src/sw.ts after the site with the precache list derived from the build output. */
export function offline(opts: { revision: () => string; entry?: string }): Plugin;
