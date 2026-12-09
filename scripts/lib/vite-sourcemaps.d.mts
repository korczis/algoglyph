import type { Plugin } from 'vite';

/** A chunk map's sources, as paths relative to the repository with / separators. */
export function repoSources(sources: readonly string[], chunkDir: string, root?: string): string[];
/** Writes each chunk's hidden source map to coverage/maps/ (ALGOGLYPH_SOURCEMAPS), never into dist. */
export function sourceMaps(opts?: { root?: string }): Plugin;
