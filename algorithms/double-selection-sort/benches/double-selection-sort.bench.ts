// The double-selection-sort package on each of its examples (public/capabilities.json), through the lab module as
// the page runs it: `just algo bench double-selection-sort`. It measures time; no test compares these numbers.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { measure, report } from '../../../test/support/bench';
import { run } from '../../../test/support/package';

const examples: { name: string; input: unknown }[] = JSON.parse(readFileSync('public/capabilities.json', 'utf8'))
  .capabilities.find((c: { id: string }) => c.id === 'algoglyph.double-selection-sort').examples;

for (const e of examples) {
  it(`double-selection-sort: ${e.name}`, async () => {
    const m = await measure(() => run('double-selection-sort', e.input));
    expect(report(`double-selection-sort ${e.name}`, m)).toMatch(/median/);
  });
}
