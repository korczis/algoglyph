// Migrating a kernel of the array, the geometry, the string, the signal or the stochastic engine opts it into the full package contract. Dropping a declared part
// must fail even when each optional gate by itself would just stop discovering this package.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { CERTIFIED } from '../scripts/lib/mcp-certificates-core.mjs';
import { entry } from '../src/core/catalogue';
import { parseToml } from '../src/core/toml';
import { kernelLoader } from '../src/registry';

const folders = import.meta.glob('../algorithms/*/plate/{array,geometry,string,signal,stochastic}.ts');
const read = (file: string) => readFileSync(file, 'utf8');

for (const path of Object.keys(folders)) {
  const id = path.split('/').at(-3)!;
  const engine = path.split('/').at(-1)!.replace('.ts', '');
  const dir = 'algorithms/' + id;
  describe(id, () => {
    it('serves a documented instrumented kernel with checked cases on every surface', async () => {
      const item = entry(id)!;
      expect(item.engine).toBe(engine);
      expect(item.status).toBe('live');
      expect(item.interaction).toBeTruthy();
      expect(item.claims.length).toBeGreaterThan(0);
      expect(item.experiments.length).toBeGreaterThan(0);
      expect(await kernelLoader(item)()).toHaveProperty('run', expect.any(Function));
      const manifest = parseToml(read(dir + '/algorithm.toml'));
      expect(manifest.parts).toMatchObject({
        plate: true, tests: true, benches: true, rhai: true, lean: true, i18n: true,
        cases: true, contract: true, case_theorems: true,
      });
      const cap = 'algoglyph_' + id;
      expect(manifest.capability).toMatchObject({ tool: cap, check: true });
      expect(CERTIFIED[cap]).toBeDefined();
      const fm = parse(read(dir + '/README.md').split('\n---\n')[0]);
      expect(fm.contract.formal.relation_to_rhai).toMatch(/^(model-only|bridged)$/);
      expect(fm.pedagogy.exercises.length).toBeGreaterThan(0);
      for (const locale of ['en', 'cs']) {
        expect(read(dir + '/i18n/README.' + locale + '.md')).toContain(id);
      }
    });
  });
}
