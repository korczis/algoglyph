// The vitest worker cap on a shared self-hosted runner (scripts/lib/test-workers.mjs, ci.yml env).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { testWorkers } from '../scripts/lib/test-workers.mjs';

describe('vitest workers', () => {
  it('keeps the default when unset or empty, as on hosted runners', () => {
    expect(testWorkers({})).toBeUndefined();
    expect(testWorkers({ VITEST_MAX_WORKERS: '' })).toBeUndefined();
  });

  it('caps the workers when a positive integer is given', () => {
    expect(testWorkers({ VITEST_MAX_WORKERS: '2' })).toBe(2);
  });

  it('refuses a value that is not a positive integer', () => {
    for (const bad of ['0', '-1', '1.5', 'two']) expect(() => testWorkers({ VITEST_MAX_WORKERS: bad })).toThrow(/positive integer/);
  });

  it('is set by ci.yml only when a runner is named, and read by the test config', () => {
    const ci = parse(readFileSync('.github/workflows/ci.yml', 'utf8'));
    expect(ci.env.VITEST_MAX_WORKERS).toBe("${{ inputs.runner && '2' || '' }}");
    expect(readFileSync('vite.config.ts', 'utf8')).toMatch(/maxWorkers: testWorkers\(\)/);
  });
});
