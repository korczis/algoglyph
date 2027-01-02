// The browser gate's parts (scripts/audit-ui.mjs --shard k/n, scripts/lib/shard-plan.mjs): every
// section that runs once per pass is placed in exactly one part, the parts carry about the same
// measured seconds, and every such section audit-ui gates is measured in config/budgets.yaml, so
// none runs in no part at all.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
// @ts-expect-error -- plain ESM shared with the node tooling
import { contractSample } from '../scripts/lib/audit-contract.mjs';
import { deal, placeSolo, unmeasured } from '../scripts/lib/shard-plan.mjs';

const passes = ['dark 390px', 'dark 1440px', 'light 390px', 'light 1440px'];
const source = readFileSync('scripts/audit-ui.mjs', 'utf8');
const solo = JSON.parse((/^const SOLO = (\[[^\]]*\]);/m.exec(source)?.[1] ?? '[]').replaceAll("'", '"')) as string[];
const browser = parse(readFileSync('config/budgets.yaml', 'utf8')).browser as { solo_s: Record<string, number[]>; dealt_s: number; cases_s: number; slow: number };
const seconds = browser.solo_s;

describe('deal', () => {
  it('gives every contracted algorithm to exactly one part, in parts of about one size', () => {
    const ids: string[] = contractSample();
    expect(ids.length).toBeGreaterThan(0);
    for (const n of [1, 4, 8, 12]) {
      const parts = Array.from({ length: n }, (_, i) => deal(ids, i + 1, n));
      expect(parts.flat().sort()).toEqual([...ids].sort());
      expect(Math.max(...parts.map((p) => p.length)) - Math.min(...parts.map((p) => p.length))).toBeLessThanOrEqual(1);
    }
  });

  it('is how the gate deals the contract section, which no one part could walk in its time', () => {
    expect(source).toMatch(/ids: share\(contractSample\(\)\)/);
    expect(solo).not.toContain('contract');
  });

  it('is how the gate deals the bilingual packages, which crashed the one tab that walked them all', () => {
    expect(source).toMatch(/ids: share\(optedIn\(process\.cwd\(\)\)\)/);
    expect(solo).not.toContain('i18n');
  });
});

describe('placeSolo', () => {
  it('places every (section, pass) in exactly one part, for every part count', () => {
    for (let n = 1; n <= 12; n++) {
      const { part, load } = placeSolo({ passes, sections: solo, seconds, n });
      expect(part.size).toBe(passes.length * solo.length);
      for (const j of part.values()) expect(j >= 0 && j < n).toBe(true);
      const total = passes.reduce((t, _, i) => t + solo.reduce((u, s) => u + seconds[s][i], 0), 0);
      expect(load.reduce((a, b) => a + b, 0)).toBeCloseTo(total);
    }
  });

  it('keeps the parts within one unit of each other (heaviest first to the lightest part)', () => {
    const heaviest = Math.max(...solo.flatMap((s) => seconds[s]));
    for (const n of [2, 4, 8, 12]) {
      const { load } = placeSolo({ passes, sections: solo, seconds, n });
      expect(Math.max(...load) - Math.min(...load)).toBeLessThanOrEqual(heaviest);
    }
  });

  it('places the same unit in the same part on every call (each part derives it alone)', () => {
    const a = placeSolo({ passes, sections: solo, seconds, n: 8 }).part;
    const b = placeSolo({ passes, sections: solo, seconds, n: 8 }).part;
    expect([...a]).toEqual([...b]);
  });

  it('puts everything in the one part of an unsharded run', () => {
    const { part } = placeSolo({ passes, sections: solo, seconds, n: 1 });
    expect(new Set(part.values())).toEqual(new Set([0]));
  });
});

describe('the parts CI runs', () => {
  interface Job { 'timeout-minutes': number; strategy: { matrix: { shard: string } }; steps: { name?: string; if?: string }[] }
  const job = parse(readFileSync('.github/workflows/ci.yml', 'utf8')).jobs.browser as Job;
  const parts = JSON.parse(/'(\[1, 2[^']*\])'/.exec(job.strategy.matrix.shard)?.[1] ?? '[]') as number[];
  /** Minutes of each of `n` parts on the slowest runner seen, the last part's own step included. */
  const minutes = (n: number) => placeSolo({ passes, sections: solo, seconds, n }).load
    .map((s: number, i: number) => ((s + browser.dealt_s / n + (i === n - 1 ? browser.cases_s : 0)) * browser.slow) / 60);

  it('leave a slow runner a tenth of the job\'s time', () => {
    expect(parts).toEqual(parts.map((_, i) => i + 1));
    expect(Math.max(...minutes(parts.length))).toBeLessThan(0.9 * job['timeout-minutes']);
    expect(Math.max(...minutes(8)), 'eight parts, which were cut').toBeGreaterThan(0.9 * job['timeout-minutes']);
  });

  it('run the reference cases in the last part, away from the longest section', () => {
    const cases = job.steps.filter((s) => /^Reference cases/.test(s.name ?? ''));
    expect(cases.map((s) => s.if)).toEqual(['matrix.shard == strategy.job-total']);
    expect(placeSolo({ passes, sections: solo, seconds, n: parts.length }).part.get('dark 1440px|ide')).toBe(0);
  });
});

describe('the once-per-pass sections', () => {
  it('are exactly the sections audit-ui gates with alone()', () => {
    const gated = new Set([...source.matchAll(/alone\('(\w+)', label\)/g)].map((m) => m[1]));
    expect(solo.length).toBeGreaterThan(0);
    expect([...gated].sort()).toEqual([...solo].sort());
  });

  it('are each measured, one number of seconds per pass', () => {
    expect(unmeasured({ passes, sections: solo, seconds })).toEqual([]);
    expect(Object.keys(seconds).sort()).toEqual([...solo].sort());
  });

  it('refuses a section with a missing or malformed measurement', () => {
    expect(unmeasured({ passes, sections: ['a', 'b', 'c', 'd'], seconds: { a: [1, 2, 3, 4], b: [1, 2, 3], c: [1, 2, 3, -1] } }))
      .toEqual(['b', 'c', 'd']);
  });
});
