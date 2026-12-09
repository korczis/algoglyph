// The offline service worker (docs/ARCHITECTURE.md#offline), built after the site: the precache
// list is every file of the build output (src/core/offline.ts precacheList), never typed by hand,
// and the cache is named by the build's revision. Production builds only; dev never sees it.
import { readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { build } from 'vite';
import { precacheList, SW_FILE } from '../../src/core/offline.ts';

/** Every file under `dir`, relative to it, with / separators. */
export function distFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => relative(dir, join(d.parentPath, d.name)).split('\\').join('/'));
}

/**
 * @param {{ revision: () => string, entry?: string }} opts
 *   revision: the build's revision, the same one the revision plugin writes to revision.txt
 */
export function offline({ revision, entry = 'src/sw.ts' }) {
  let root = process.cwd();
  let outDir = 'dist';
  return {
    name: 'algoglyph-offline',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      // revision.txt is written in this same phase by the revision plugin: named, not raced
      const files = precacheList([...distFiles(outDir), 'revision.txt']);
      const rev = revision();
      await build({
        configFile: false,
        root,
        mode: 'production',
        logLevel: 'warn',
        publicDir: false,
        define: {
          __PRECACHE__: JSON.stringify(files),
          __REVISION__: JSON.stringify(rev),
        },
        build: {
          outDir,
          emptyOutDir: false,
          copyPublicDir: false,
          target: 'es2022',
          reportCompressedSize: false,
          lib: {
            entry: resolve(root, entry),
            formats: ['iife'],
            name: 'algoglyphOffline',
            fileName: () => SW_FILE,
          },
        },
      });
      console.log(`offline: ${SW_FILE} precaches ${files.length} files for ${rev}`);
    },
  };
}
