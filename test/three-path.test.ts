// The stage's three.js path (rule project.viz-component-layer): one module makes a WebGLRenderer,
// and every plate drawn with three.js gives its renderer back. Derived from the tree, so a new
// plate or a stray renderer is judged at once.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadPlate } from '../src/registry';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx|js|mjs)$/.test(f) ? [p] : [];
  });
}

describe('the three.js path', () => {
  const plates = readdirSync('algorithms').map((id) => join('algorithms', id, 'plate')).filter((d) => existsSync(d));
  const sources = [...files('src'), ...plates.flatMap(files)].map((f) => ({ file: relative('.', f), text: readFileSync(f, 'utf8') }));

  it('makes a WebGLRenderer in src/core/three-view.ts alone', () => {
    expect(sources.filter((s) => /new\s+WebGLRenderer\b/.test(s.text)).map((s) => s.file)).toEqual(['src/core/three-view.ts']);
  });

  it('is taken only by plates of mode three, and each of them lets go of its renderer', async () => {
    const takers = sources.filter((s) => /^(src\/plates|algorithms)\//.test(s.file) && /core\/three-view/.test(s.text));
    expect(takers.length).toBeGreaterThan(0);
    for (const t of takers) {
      const id = t.file.replace(/^(src\/plates|algorithms)\//, '').split('/')[0];
      const plate = await loadPlate(id);
      expect(plate?.mode, id).toBe('three');
      expect(t.text, `${id} implements dispose`).toMatch(/\bdispose\(\)\s*\{[\s\S]*?view\?\.dispose\(\)/);
    }
  });
});
