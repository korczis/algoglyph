// The build's source maps for the line-coverage gate (scripts/coverage.mjs), kept out of the site.
// The chunks are built with hidden maps (no sourceMappingURL comment, so the JavaScript deployed is
// the JavaScript tested). Once the bundle is written, and before any plugin's closeBundle (the
// offline worker's precache list reads dist then), every .map file is moved out of dist to
// coverage/maps/ (ALGOGLYPH_SOURCEMAPS names another folder), its sources made relative to the
// repository: no map reaches dist, the precache list or Pages. The maps are the final ones, of the
// minified code: a map taken before the bundle is written describes code not yet minified.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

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
    writeBundle(options) {
      const out = options.dir ?? resolve(root, 'dist');
      const maps = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile() && d.name.endsWith('.map'))
        .map((d) => relative(out, join(d.parentPath, d.name)));
      for (const name of maps) {
        const from = join(out, name);
        const { sourcesContent: _, ...map } = JSON.parse(readFileSync(from, 'utf8'));
        const file = resolve(into, name);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, JSON.stringify({ ...map, sources: repoSources(map.sources ?? [], dirname(from), root) }));
        rmSync(from);
      }
    },
  };
}
