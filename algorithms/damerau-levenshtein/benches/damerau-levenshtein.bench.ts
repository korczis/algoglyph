// The damerau-levenshtein package on each of its examples (public/capabilities.json), through the lab module
// as the page runs it, and the plate's kernel on its longest names: `just algo bench damerau-levenshtein`. It
// measures time; no test compares these numbers.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { input } from '../../../src/engines/string/inputs';
import { trace } from '../../../src/engines/string/trace';
import { measure, report } from '../../../test/support/bench';
import { run } from '../../../test/support/package';
import { kernel } from '../plate/string';

const examples: { name: string; input: unknown }[] = JSON.parse(readFileSync('public/capabilities.json', 'utf8'))
  .capabilities.find((c: { id: string }) => c.id === 'algoglyph.damerau-levenshtein').examples;

for (const e of examples) {
  it(`damerau-levenshtein: ${e.name}`, async () => {
    const m = await measure(() => run('damerau-levenshtein', e.input));
    expect(report(`damerau-levenshtein ${e.name}`, m)).toMatch(/median/);
  });
}

it('damerau-levenshtein: the plate on names of 48 characters', async () => {
  const names = input('slips', 48, 'person', 7, { swaps: 4 });
  const m = await measure(() => trace(kernel, names as never, { variant: 'unrestricted' }));
  expect(report('damerau-levenshtein plate', m)).toMatch(/median/);
});
