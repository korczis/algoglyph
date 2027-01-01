// The offline service worker (docs/ARCHITECTURE.md#offline), built after the site: the precache
// list is every file of the build output (src/core/offline.ts precacheList) and the install's part
// of it is what the document itself loads (shellList), neither typed by hand; the cache is named by
// the build's revision. An install heavier than config/offline.yaml allows fails the build.
// Production builds only; dev never sees it.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { build } from 'vite';
import { parse } from 'yaml';
import { installTooHeavy, precacheList, shellList, SW_FILE } from '../../src/core/offline.ts';
import { SERVER_FILE } from '../../src/mcp-routes/routes.ts';

/** Every file under `dir`, relative to it, with / separators. */
export function distFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => relative(dir, join(d.parentPath, d.name)).split('\\').join('/'));
}

/**
 * What the document loads by itself: each entry chunk, the chunks it imports statically, and the
 * styles, fonts and pictures of those. A chunk behind import() is not in it.
 */
export function documentFiles(bundle) {
  const files = new Set();
  const walk = (name) => {
    if (files.has(name)) return;
    files.add(name);
    const c = bundle[name];
    if (c?.type !== 'chunk') return;
    for (const f of [...(c.viteMetadata?.importedCss ?? []), ...(c.viteMetadata?.importedAssets ?? [])]) files.add(f);
    c.imports.forEach(walk);
  };
  for (const c of Object.values(bundle)) if (c.type === 'chunk' && c.isEntry) walk(c.fileName);
  return [...files].filter((f) => bundle[f]).sort();
}

/**
 * @param {{ revision: () => string, entry?: string }} opts
 *   revision: the build's revision, the same one the revision plugin writes to revision.txt
 */
export function offline({ revision, entry = 'src/sw.ts' }) {
  let root = process.cwd();
  let outDir = 'dist';
  let document = [];
  return {
    name: 'algoglyph-offline',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    writeBundle(_, bundle) {
      document = documentFiles(bundle);
    },
    async closeBundle() {
      // revision.txt is written in this same phase by the revision plugin: named, not raced
      const files = precacheList([...distFiles(outDir), 'revision.txt']);
      const lab = files.filter((f) => /(^|\/)algoglyph_lab[^/]*\.wasm$/.test(f));
      const shell = shellList(files, document, [...lab, SERVER_FILE]);
      const bytes = shell.filter((f) => f !== 'revision.txt').reduce((n, f) => n + statSync(join(outDir, f)).size, 0);
      const heavy = installTooHeavy(shell.length, bytes, parse(readFileSync(resolve(root, 'config/offline.yaml'), 'utf8')).install);
      if (heavy) throw new Error(heavy);
      const rev = revision();
      await build({
        configFile: false,
        root,
        mode: 'production',
        logLevel: 'warn',
        publicDir: false,
        define: {
          __PRECACHE__: JSON.stringify(files),
          __SHELL__: JSON.stringify(shell),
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
      console.log(`offline: ${SW_FILE} installs ${shell.length} files (${bytes} bytes) and keeps ${files.length} for ${rev}`);
    },
  };
}
