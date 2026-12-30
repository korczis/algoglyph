// Mermaid's chunks out of the offline precache (src/core/offline.ts LAZY, korczis/algoglyph#55):
// Mermaid and what it needs are megabytes that only a document with a diagram reads
// (src/ide/diagrams.ts imports it on demand), so the build writes every chunk made only of those
// packages under DIAGRAMS_DIR, which the worker caches when first read, never at install. The
// packages are Mermaid's dependency closure as Node resolves it from the installed tree, never a
// list kept here; a package the site itself depends on is refused, since a chunk of it could be
// imported by the page and must stay precached.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';

/** Where the diagram chunks go; src/core/offline.ts LAZY names the same folder. */
export const DIAGRAMS_DIR = 'assets/diagrams/';

const manifest = (dir) => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));

/** The install folder of `top` and of every package it needs, resolved from `root` as Node does. */
export function diagramPackages(root, top = 'mermaid') {
  const dirs = new Set();
  const visit = (name, from) => {
    for (let d = from; ; d = dirname(d)) {
      const p = join(d, 'node_modules', name);
      if (existsSync(join(p, 'package.json'))) {
        if (dirs.has(p)) return;
        dirs.add(p);
        const pkg = manifest(p);
        for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) visit(dep, p);
        return;
      }
      if (dirname(d) === d) return;
    }
  };
  visit(top, root);
  const own = Object.keys(manifest(root).dependencies ?? {}).filter((n) => n !== top).map((n) => join(root, 'node_modules', n));
  const shared = own.filter((d) => dirs.has(d));
  if (shared.length) throw new Error(`vite-diagrams: ${top} shares ${shared.join(', ')} with the site, whose chunks must stay precached`);
  return [...dirs];
}

/** The chunk file name: under DIAGRAMS_DIR when every module of the chunk is one of the packages. */
export function diagramChunks(root, top = 'mermaid') {
  // a linked worktree's node_modules is a link, and the bundler names a module by its real path
  const dirs = diagramPackages(root, top).flatMap((d) => [d, realpathSync(d)]).map((d) => d + sep);
  const inside = (id) => dirs.some((d) => id.startsWith(d));
  return (chunk) => (chunk.moduleIds.length && chunk.moduleIds.every(inside) ? `${DIAGRAMS_DIR}[name]-[hash].js` : 'assets/[name]-[hash].js');
}
