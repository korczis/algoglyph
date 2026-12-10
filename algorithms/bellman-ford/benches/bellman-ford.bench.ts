// The bellman-ford package on each of its examples (public/capabilities.json), through the lab module as
// the page runs it: `just algo bench bellman-ford`. It measures time; no test compares these numbers.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { measure, report } from '../../../test/support/bench';
import { run } from '../../../test/support/package';

const examples: { name: string; input: unknown }[] = JSON.parse(readFileSync('public/capabilities.json', 'utf8'))
  .capabilities.find((c: { id: string }) => c.id === 'algoglyph.bellman-ford').examples;

for (const e of examples) {
  it(`bellman-ford: ${e.name}`, async () => {
    const m = await measure(() => run('bellman-ford', e.input));
    expect(report(`bellman-ford ${e.name}`, m)).toMatch(/median/);
  });
}
