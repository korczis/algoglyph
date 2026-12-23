// Every package's own example runs in the IDE. The IDE's worker evaluates the editable script under
// the lab's eval limit, which is lower than the limit a served tool has, so a package whose tool
// works can still refuse its own example there: linear-congruential did, on RANDU's long cycle, and
// only a browser section saw it. Each package is read from its folder; none is named.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rhaiDriver } from '../src/ide/model';
import { example } from './support/package';
import { testClient } from './support/lab';

const lab = testClient();
const source = (id: string) => `algorithms/${id}/algorithm.rhai`;
const PACKAGES = readdirSync('algorithms').filter((id) => existsSync(source(id)));

/** What the IDE's Run gives for a package's script on one input. */
async function runAsTheIde(script: string, input: unknown) {
  const check = /\bfn\s+check\s*\(/.test(script);
  return { check, env: await lab.ask({ op: 'eval', script: `${script}\n${rhaiDriver(check)}`, scope: { input } }) };
}

describe('the IDE runs every package on its example', () => {
  it('finds the packages', () => {
    expect(PACKAGES.length).toBeGreaterThan(50);
  });

  it.each(PACKAGES)('%s', async (id) => {
    const { check, env } = await runAsTheIde(readFileSync(source(id), 'utf8'), await example(id));
    expect(env.ok ? 'ran' : `${env.error.reason}: ${env.error.message}`).toBe('ran');
    if (check) expect((env as { result: { value: { check: unknown } } }).result.value.check).toBe(true);
  });

  it('refuses an example that takes more operations than the IDE gives', async () => {
    const { env } = await runAsTheIde('fn run(i) { let n = 0; while n < i.n { n += 1; } n }', { n: 10_000_000 });
    expect(env.ok ? 'ran' : env.error.reason).toBe('operation_limit');
  });
});
