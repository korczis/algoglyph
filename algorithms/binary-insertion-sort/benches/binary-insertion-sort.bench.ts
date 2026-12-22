// The binary-insertion-sort package on each of its examples (public/capabilities.json), through the lab module as
// the page runs it: `just algo bench binary-insertion-sort`. It measures time; no test compares these numbers.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { measure, report } from '../../../test/support/bench';
import { run } from '../../../test/support/package';

const examples: { name: string; input: unknown }[] = JSON.parse(readFileSync('public/capabilities.json', 'utf8'))
  .capabilities.find((c: { id: string }) => c.id === 'algoglyph.binary-insertion-sort').examples;

for (const e of examples) {
  it(`binary-insertion-sort: ${e.name}`, async () => {
    const m = await measure(() => run('binary-insertion-sort', e.input));
    expect(report(`binary-insertion-sort ${e.name}`, m)).toMatch(/median/);
  });
}
