import type { Plugin } from 'vite';

/** A chunk map's sources, as paths relative to the repository with / separators. */
export function repoSources(sources: readonly string[], chunkDir: string, root?: string): string[];
/** Moves every written .map out of dist to coverage/maps/ (ALGOGLYPH_SOURCEMAPS), sources made repository-relative. */
export function sourceMaps(opts?: { root?: string }): Plugin;
