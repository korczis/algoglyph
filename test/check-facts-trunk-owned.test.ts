// The commit hook's mode of the derived-facts gate (ADR 0035): a dangling link in main's copy of a
// trunk-owned output is left to CI, which derives the output first; every other finding stands.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, expect, it } from 'vitest';

const dir = mkdtempSync(join(tmpdir(), 'algoglyph-owned-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
for (const f of ['docs/CAPABILITY-COVERAGE.md', 'docs/ARCHITECTURE.md']) {
  mkdirSync(dirname(join(dir, f)), { recursive: true });
  writeFileSync(join(dir, f), 'See [the moved entry](../catalogue/entries/no-such-entry.md).\n');
}
const gate = (...args: string[]) => {
  const r = spawnSync('node', ['scripts/check-facts.mjs', '--fixtures', dir, ...args], { encoding: 'utf8' });
  return { status: r.status, out: r.stdout, files: [...r.stderr.matchAll(/^FAIL path +([^:]+):/gm)].map((m) => m[1]) };
};

it('leaves the links of a trunk-owned output alone in the hook, and judges them in CI', () => {
  expect(gate().files.sort()).toEqual(['docs/ARCHITECTURE.md', 'docs/CAPABILITY-COVERAGE.md']);
  const hook = gate('--leave-trunk-owned');
  expect(hook.files).toEqual(['docs/ARCHITECTURE.md']);
  expect(hook.status).toBe(1);
  expect(hook.out).toContain("1 link(s) of main's copy of a trunk-owned output left to CI");
}, 60_000);
