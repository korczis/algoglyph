import type { Plugin, Rollup } from 'vite';

/** Every file under `dir`, relative to it, with / separators. */
export function distFiles(dir: string): string[];
/** What the document loads by itself: the entry chunks, their static imports, styles and assets. */
export function documentFiles(bundle: Rollup.OutputBundle): string[];
/** Builds src/sw.ts after the site with the precache list derived from the build output. */
export function offline(opts: { revision: () => string; entry?: string }): Plugin;
