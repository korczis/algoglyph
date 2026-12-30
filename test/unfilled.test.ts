// A template left unfilled in a text (scripts/lib/unfilled.mjs): refused, while a formula's braces are read.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain module without types
import { unfilled, unfilledIn } from '../scripts/lib/unfilled.mjs';

describe('a text a template left unfilled', () => {
  it('is found by the piece itself', () => {
    expect(unfilled('which the column enforces. {verts(300)} The source is')).toEqual(['{verts(300)}']);
    expect(unfilled('at most ${max} keys and ${fmt(n)}')).toEqual(['${max}', '${fmt(n)}']);
  });

  it('is not a formula, a hole of the tables or quoted code', () => {
    for (const t of ['\\frac{\\log(x)}{2}', 'e^{exp(t)}', 'p_{pos(k)}', '\\frac{p(x)}{q(x)}', 'e^{i(kx − ωt)}', '{f(E)}', '{0} of {1}', '{x, y, dir?}',
      'installs into `${HOME}/bin`', '```sh\necho ${HOME}\n```']) expect(unfilled(t), t).toEqual([]);
  });

  it('is named with its file and line, in the prose only', () => {
    const root = mkdtempSync(join(tmpdir(), 'unfilled-'));
    try {
      mkdirSync(join(root, 'algorithms/a'), { recursive: true });
      writeFileSync(join(root, 'README.md'), 'clean\n');
      writeFileSync(join(root, 'algorithms/a/README.md'), 'one\ntwo {verts(300)}\nthree {verts(300)}\n');
      writeFileSync(join(root, 'algorithms/a/a.ts'), 'const s = `${n}`;\n');
      expect(unfilledIn(root)).toEqual([{ file: 'algorithms/a/README.md', line: 2, piece: '{verts(300)}' }]);
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});
