// The benchmark harness (test/support/bench.ts): its statistics on samples worked out by hand, how
// it samples, and that every live algorithm has something to time.
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ENTRIES } from '../src/core/catalogue';
import { bench, effort, jobs, measure, report, statistics } from './support/bench';

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('the statistics', () => {
  it('are those of the samples', () => {
    const s = statistics([4, 2, 6, 8]);
    expect(s).toMatchObject({ samples: 4, batch: 1, averageMs: 5, ips: 200, medianMs: 5, minMs: 2, maxMs: 8, p99Ms: 8 });
    // the sample variance of 2, 4, 6, 8 is 20 / 3
    expect(s.deviation).toBeCloseTo(Math.sqrt(20 / 3) / 5, 12);
  });
  it('take the nearest rank for the 99th percentile and the middle one for an odd median', () => {
    const s = statistics(Array.from({ length: 201 }, (_, i) => i + 1));
    expect([s.p99Ms, s.medianMs]).toEqual([199, 101]);
  });
  it('divide a sample by the calls it spans', () => {
    expect(statistics([10, 10], 5)).toMatchObject({ averageMs: 2, ips: 500, deviation: 0, batch: 5 });
  });
  it('stand for one sample and for a time of zero, and refuse none', () => {
    expect(statistics([3]).deviation).toBe(0);
    expect(statistics([0, 0])).toMatchObject({ ips: Infinity, deviation: 0 });
    expect(() => statistics([])).toThrow('no sample');
  });
});

describe('the sampling', () => {
  it('warms up once and takes two samples when no time is given', async () => {
    let calls = 0;
    const slow = () => { calls++; const from = performance.now(); while (performance.now() - from < 0.2); };
    const m = await measure(slow, { warmupMs: 0, timeMs: 0 });
    expect(m).toMatchObject({ samples: 2, batch: 1 });
    expect(calls).toBe(3);
    expect(m.minMs).toBeGreaterThanOrEqual(0.19);
  });
  it('spans several calls when one is too short, and waits for a promise', async () => {
    expect((await measure(() => 1, { warmupMs: 5, timeMs: 5 })).batch).toBeGreaterThan(1);
    const m = await measure(() => new Promise((r) => { setTimeout(r, 2); }), { warmupMs: 0, timeMs: 0 });
    expect(m.minMs).toBeGreaterThan(1);
  });
  it('is not misled by a stall in the warm-up: a short call still shares its sample', async () => {
    let calls = 0;
    const stallsOnce = () => {
      if (calls++ > 0) return;
      const from = performance.now();
      while (performance.now() - from < 8);
    };
    expect((await measure(stallsOnce, { warmupMs: 5, timeMs: 5 })).batch).toBeGreaterThan(1);
  });
  it('reads its effort from the environment and refuses what is no time', () => {
    vi.stubEnv('BENCH_WARMUP_MS', '0'); vi.stubEnv('BENCH_TIME_MS', '');
    expect(effort()).toEqual({ warmupMs: 0, timeMs: 400 });
    vi.stubEnv('BENCH_TIME_MS', 'long');
    expect(() => effort()).toThrow('BENCH_TIME_MS');
  });
});

it('the report is one line, and one JSON line in the file asked for', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'bench-')), 'out.json');
  vi.stubEnv('BENCH_JSON', file);
  vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  expect(report('x', statistics([4, 2, 6, 8]))).toBe('bench x: 200.0 ips, average 5.00 ms ±51.6 %, median 5.00 ms, p99 8.00 ms, min 2.00 ms, max 8.00 ms, 4 samples');
  expect(report('y', statistics([0.02], 10))).toContain('average 2.00 µs');
  expect(report('y', statistics([0.02], 10))).toContain('1 samples of 10 calls');
  expect(readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l).what)).toEqual(['x', 'y', 'y']);
});

describe('what is timed', () => {
  it('is something for every live algorithm', () => {
    expect(ENTRIES.filter((e) => e.status === 'live' && !jobs(e.id).length).map((e) => e.id)).toEqual([]);
  });
  it('is the package on its examples and the plate, each ready to be called', async () => {
    const all = jobs('heapsort');
    expect(all.map((j) => j.name)).toEqual(['heapsort, reference', 'heapsort, the plate made and first drawn', 'heapsort, a frame of the plate']);
    for (const j of all) await (await j.prepare())();
  });
  it('refuses an algorithm with nothing to time', () => {
    expect(() => bench('no-such-algorithm')).toThrow('neither a package nor a plate');
  });
});
