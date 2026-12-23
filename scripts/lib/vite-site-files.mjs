// Writes robots.txt, sitemap.xml, llms.txt and 404.html (scripts/lib/site-files.mjs, issue #159) from
// the files Vite has just written. In writeBundle, which ends before any closeBundle starts, so the
// offline worker's precache list (scripts/lib/vite-offline.mjs) holds them. Production builds only.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadCatalogue } from './catalogue.mjs';
import { siteFiles } from './site-files.mjs';
import { distFiles } from './vite-offline.mjs';

/**
 * @param {{ later: string[] }} opts  later: the files other plugins write in closeBundle, after this
 *   one has listed the output; scripts/site-files-check.mjs refuses a build that lacks one
 */
export function siteFilesPlugin({ later }) {
  let root = process.cwd();
  let outDir = 'dist';
  return {
    name: 'algoglyph-site-files',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    writeBundle: {
      order: 'post',
      sequential: true,
      handler() {
        const { errors, model } = loadCatalogue(root);
        if (errors.length) this.error(`site-files: the catalogue has ${errors.length} error(s)`);
        const written = siteFiles({ files: [...distFiles(outDir), ...later], model, html: readFileSync(join(outDir, 'index.html'), 'utf8') });
        for (const [name, text] of Object.entries(written)) writeFileSync(join(outDir, name), text);
      },
    },
  };
}
