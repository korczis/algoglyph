// The matrix's perf measure (scripts/lib/shipped-bytes.mjs): what an algorithm folder ships to the
// main thread, derived from the site's import.meta.glob patterns, and nothing else.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { folderGlobs, ships, shippedBytes, shippedFiles } from '../scripts/lib/shipped-bytes.mjs';

const ROOT = resolve(__dirname, '..');
const globs = folderGlobs(ROOT);
const dirs: string[] = [];
const fixture = (files: Record<string, string>) => {
  const dir = mkdtempSync(join(tmpdir(), 'shipped-test-'));
  dirs.push(dir);
  for (const [p, t] of Object.entries(files)) {
    mkdirSync(join(dir, p, '..'), { recursive: true });
    writeFileSync(join(dir, p), t);
  }
  return dir;
};
const names = (dir: string) => shippedFiles(dir, globs).map((p) => p.slice(dir.length + 1));
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

describe('the patterns come from the site', () => {
  it('reads the plate loader, the eager manifest and the package source from src/, and lazy JSON does not ship', () => {
    const by = Object.fromEntries(globs.map((g) => [g.suffix, g]));
    expect(ships(by['plate/plate.ts'])).toBe(true);
    expect(by['algorithm.toml'].eager).toBe(true);
    expect(ships(by['algorithm.toml'])).toBe(true);
    expect(ships(by['algorithm.rhai'])).toBe(true);
    expect(ships(by['cases.json'])).toBe(false);
    expect(ships(by['contract.json'])).toBe(false);
  });
});

describe('a folder ships its plate, what the plate imports, the manifest and the package source', () => {
  it('follows the plate\'s relative imports inside the folder, transitively, and nothing outside it', () => {
    const dir = fixture({
      'plate/plate.ts': "import { a } from './a';\nimport x from '../../../src/core/pace';\nexport default a + x;\n",
      'plate/a.ts': "export { b as a } from './sub/b';\n",
      'plate/sub/b.ts': 'export const b = 1;\n',
      'plate/unused.ts': 'export const u = 1;\n',
      'algorithm.toml': 'id = "x"\n', 'algorithm.rhai': 'fn f() { 1 }\n',
      'README.md': 'r', 'i18n/README.cs.md': 'r', 'cases.json': '{}', 'contract.json': '{}', 'tests/x.test.ts': '',
    });
    expect(names(dir)).toEqual(['algorithm.rhai', 'algorithm.toml', 'plate/a.ts', 'plate/plate.ts', 'plate/sub/b.ts']);
  });

  it('counts an oversized plate module and never an oversized README', () => {
    const big = 'a'.repeat(70_000);
    const plate = fixture({ 'plate/plate.ts': `export default '${big}';\n` });
    const readme = fixture({ 'plate/plate.ts': 'export default 1;\n', 'README.md': big, 'i18n/README.cs.md': big });
    expect(shippedBytes(plate, globs)).toBeGreaterThan(65_536);
    expect(shippedBytes(readme, globs)).toBeLessThan(100);
  });

  it('gives a folder with no plate and no package nothing to ship', () => {
    expect(names(fixture({ 'README.md': 'r', 'tests/x.test.ts': '' }))).toEqual([]);
  });

  it('measures the four package folders of #96 under the 64 KiB budget, each counting its .rhai', () => {
    for (const id of ['bin-packing', 'dynamic-time-warping', 'kepler-orbits', 'poisson-grid']) {
      const dir = join(ROOT, 'algorithms', id);
      expect(names(dir), id).toContain('algorithm.rhai');
      expect(shippedBytes(dir, globs), id).toBeLessThan(65_536);
    }
  });
});
