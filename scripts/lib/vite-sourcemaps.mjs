// The build's source maps for the line-coverage gate (scripts/coverage.mjs), kept out of the site.
// The chunks are built with hidden maps (no sourceMappingURL comment, so the JavaScript deployed is
// the JavaScript tested); each chunk's map, its sources made relative to the repository, is
// written to coverage/maps/<chunk>.map (ALGOGLYPH_SOURCEMAPS names another folder), and no .map
// file reaches dist, the offline worker's precache list or Pages.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';

/** A chunk map's sources, as paths relative to the repository with / separators. */
export function repoSources(sources, chunkDir, root = process.cwd()) {
  return sources.map((s) => relative(root, resolve(chunkDir, s)).split(sep).join('/'));
}

export function sourceMaps({ root = process.cwd() } = {}) {
  const into = resolve(root, process.env.ALGOGLYPH_SOURCEMAPS ?? 'coverage/maps');
  return {
    name: 'algoglyph-sourcemaps',
    apply: 'build',
    buildStart() { rmSync(into, { recursive: true, force: true }); },
    generateBundle(options, bundle) {
      const out = options.dir ?? resolve(root, 'dist');
      for (const [name, item] of Object.entries(bundle)) {
        if (name.endsWith('.map')) { delete bundle[name]; continue; }
        if (item.type !== 'chunk' || !item.map) continue;
        const file = resolve(into, `${name}.map`);
        mkdirSync(dirname(file), { recursive: true });
        const { sourcesContent: _, ...map } = item.map;
        writeFileSync(file, JSON.stringify({ ...map, sources: repoSources(item.map.sources, dirname(resolve(out, name)), root) }));
      }
    },
  };
}
