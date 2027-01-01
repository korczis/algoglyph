// Mermaid's chunks out of the offline precache (scripts/lib/vite-diagrams.mjs, korczis/algoglyph#55):
// the packages are Mermaid's closure as Node resolves it, a chunk made only of them is named under
// DIAGRAMS_DIR, and a package the site depends on itself is refused.
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { DIAGRAMS_DIR, diagramChunks, diagramPackages } from '../scripts/lib/vite-diagrams.mjs';

const tmp = mkdtempSync(join(tmpdir(), 'ag-diagrams-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const pkg = (dir: string, json: object) => {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'package.json'), JSON.stringify(json));
};

describe('Mermaid\'s chunks are read on demand', () => {
  it('resolves the closure as Node does: a nested copy wins, a missing package is skipped', () => {
    pkg(join(tmp, 'a'), { dependencies: { top: '1' } });
    pkg(join(tmp, 'a/node_modules/top'), { dependencies: { b: '1', gone: '1' }, optionalDependencies: { c: '1' } });
    pkg(join(tmp, 'a/node_modules/top/node_modules/b'), { dependencies: { c: '1' } });
    pkg(join(tmp, 'a/node_modules/c'), {});
    const dirs = diagramPackages(join(tmp, 'a'), 'top').map((d) => d.slice(tmp.length));
    expect(dirs.sort()).toEqual(['/a/node_modules/c', '/a/node_modules/top', '/a/node_modules/top/node_modules/b']);
  });

  it('refuses a package the site depends on itself', () => {
    pkg(join(tmp, 'a'), { dependencies: { top: '1', c: '1' } });
    expect(() => diagramPackages(join(tmp, 'a'), 'top')).toThrow(/shares .*node_modules\/c with the site/);
  });

  it('names a chunk made only of those packages under the lazy folder, any other in assets/', () => {
    pkg(join(tmp, 'a'), { dependencies: { top: '1' } });
    const name = diagramChunks(join(tmp, 'a'), 'top');
    const top = join(tmp, 'a/node_modules/top/index.js');
    expect(name({ moduleIds: [top, join(tmp, 'a/node_modules/c/x.js')] })).toBe(`${DIAGRAMS_DIR}[name]-[hash].js`);
    expect(name({ moduleIds: [top, join(tmp, 'a/src/page.ts')] })).toBe('assets/[name]-[hash].js');
    expect(name({ moduleIds: [] })).toBe('assets/[name]-[hash].js');
  });

  it('knows a package by its real path when node_modules is a link, as in a linked worktree', () => {
    pkg(join(tmp, 'store/top'), {});
    pkg(join(tmp, 'linked'), { dependencies: { top: '1' } });
    symlinkSync(join(tmp, 'store'), join(tmp, 'linked/node_modules'));
    const real = join(realpathSync(join(tmp, 'store/top')), 'index.js');
    expect(diagramChunks(join(tmp, 'linked'), 'top')({ moduleIds: [real] })).toBe(`${DIAGRAMS_DIR}[name]-[hash].js`);
  });

  it('holds for this repository: Mermaid\'s own marked is not the site\'s', () => {
    const dirs = diagramPackages(resolve('.'));
    expect(dirs).toContain(resolve('node_modules/mermaid'));
    expect(dirs).not.toContain(resolve('node_modules/marked'));
  });
});
