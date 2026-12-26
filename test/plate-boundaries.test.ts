// A plate never imports another plate (rule project.viz-component-layer): code that several
// bespoke plates share lives in src/plates/_shared/<name>/, which has no plate.ts and so is never
// discovered as a plate. A plate is algorithms/<id>/plate/ (ADR 0021). Derived from the tree, so a new plate or a new import is judged at once.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const ALGORITHMS = resolve('algorithms');
const PLATES = resolve('src/plates');
const SHARED = '_shared';

/** The plate a path belongs to: algorithms/<id>/plate/…, src/plates/<id>/… or null outside both. */
function plateOf(path: string): string | null {
  const [id, part] = relative(ALGORITHMS, path).split(sep);
  if (id !== '..' && part === 'plate') return id;
  const old = relative(PLATES, path).split(sep)[0];
  return old === '..' ? null : old;
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx|js|mjs)$/.test(f) ? [p] : [];
  });
}

/** Every relative import of a file, resolved to the plate directory it lands in (or null). */
export function crossings(file: string, text: string): string[] {
  const own = plateOf(file);
  const out: string[] = [];
  for (const m of text.matchAll(/(?:import|export)[^'"`]*?from\s*['"`](\.{1,2}\/[^'"`]+)['"`]|import\(\s*['"`](\.{1,2}\/[^'"`]+)['"`]\s*\)/g)) {
    const spec = m[1] ?? m[2];
    const target = resolve(join(file, '..'), spec);
    const dir = plateOf(target);
    if (dir === null) continue; // no plate: core, engines, kernels
    if (dir !== own && dir !== SHARED) out.push(`${relative(process.cwd(), file)} imports ${spec} (plate ${dir})`);
  }
  return out;
}

describe('plate boundaries', () => {
  it('no plate imports another plate; shared code goes through src/plates/_shared/', () => {
    const dirs = [...readdirSync(PLATES).map((d) => join(PLATES, d)), ...readdirSync(ALGORITHMS).map((d) => join(ALGORITHMS, d, 'plate'))]
      .filter((d) => existsSync(d) && statSync(d).isDirectory());
    expect(dirs.length).toBeGreaterThan(50);
    const found = dirs.flatMap(files).flatMap((f) => crossings(f, readFileSync(f, 'utf8')));
    expect(found).toEqual([]);
  });

  it('the check sees a crossing, a shared import and an import outside the plates', () => {
    const f = join(PLATES, 'a', 'plate.ts');
    expect(crossings(f, "import { x } from '../b/trace';")).toHaveLength(1);
    expect(crossings(f, "const m = import('../b/plate');")).toHaveLength(1);
    expect(crossings(f, "import { x } from '../_shared/trace/trace';")).toEqual([]);
    expect(crossings(f, "import { x } from './local';")).toEqual([]);
    expect(crossings(f, "import { num } from '../../core/plate';")).toEqual([]);
  });
});
