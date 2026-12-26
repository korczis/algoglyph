// The benchmark harness (`just algo bench`): one call timed again and again for a fixed time after
// a warm-up, and reported the way Elixir's Benchee does: calls per second, average, deviation,
// median, 99th percentile, extremes and the sample size. `bench(id)` derives what there is to time
// in an algorithm from the repository: its package on each example the capability ships with
// (public/capabilities.json), and its plate, made and drawn at its defaults. A folder's own bench
// file adds what only it knows. It measures; nothing compares the numbers, and what a result
// counts (comparisons, probes) is judged by a test, never a time.
import { appendFileSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GROUNDS, palette } from '../../src/core/palette';
import { defaults, type Plate, type PlateContext } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from './p5-stub';
import { run } from './package';

export interface Statistics {
  /** Timed samples, and the calls each one spans (more than one when a call is too short to time). */
  samples: number; batch: number;
  /** Calls per second: the inverse of the average. */
  ips: number;
  averageMs: number;
  /** The samples' standard deviation as a share of the average. */
  deviation: number;
  medianMs: number; p99Ms: number; minMs: number; maxMs: number;
}
export interface Effort { warmupMs: number; timeMs: number }

const asked = (name: string, otherwise: number) => {
  const v = process.env[name];
  if (v === undefined || v === '') return otherwise;
  const n = Number(v);
  if (!(n >= 0)) throw new Error(`${name} is a number of milliseconds, not ${v}`);
  return n;
};
/** The time given to one job, from BENCH_WARMUP_MS and BENCH_TIME_MS. */
export const effort = (): Effort => ({ warmupMs: asked('BENCH_WARMUP_MS', 100), timeMs: asked('BENCH_TIME_MS', 400) });

/** A sample shorter than this is mostly the clock's own cost, so several calls share one. */
const SHORTEST_MS = 0.02;
const now = () => Number(process.hrtime.bigint()) / 1e6;

/** The statistics of samples, each the time in milliseconds of `batch` calls. */
export function statistics(samples: readonly number[], batch = 1): Statistics {
  if (!samples.length) throw new Error('no sample was taken');
  const t = samples.map((s) => s / batch).sort((a, b) => a - b);
  const averageMs = t.reduce((a, b) => a + b, 0) / t.length;
  const variance = t.length > 1 ? t.reduce((a, b) => a + (b - averageMs) ** 2, 0) / (t.length - 1) : 0;
  const mid = t.length >> 1;
  return {
    samples: t.length, batch,
    ips: averageMs > 0 ? 1000 / averageMs : Infinity,
    averageMs,
    deviation: averageMs > 0 ? Math.sqrt(variance) / averageMs : 0,
    medianMs: t.length % 2 ? t[mid] : (t[mid - 1] + t[mid]) / 2,
    // the nearest rank: the smallest sample that 99 % of them do not exceed
    p99Ms: t[Math.ceil(0.99 * t.length) - 1],
    minMs: t[0], maxMs: t[t.length - 1],
  };
}

/** The warm-up makes at least this many calls, so that one stall of the machine is not taken for the call's own length. */
const WARMUP_CALLS = 3;

/** Time `fn`: call it for the warm-up, then sample it for the time given, at least twice. */
export async function measure(fn: () => unknown, { warmupMs, timeMs } = effort()): Promise<Statistics> {
  let calls = 0;
  let each = Infinity;
  const from = now();
  do {
    const a = now();
    await fn();
    each = Math.min(each, now() - a);
    calls++;
  } while (now() - from < warmupMs || (warmupMs > 0 && calls < WARMUP_CALLS));
  const batch = Math.max(1, Math.ceil(SHORTEST_MS / Math.max(each, 1e-6)));
  const samples: number[] = [];
  const start = now();
  do {
    const a = now();
    for (let i = 0; i < batch; i++) {
      const r = fn();
      if (r instanceof Promise) await r;
    }
    samples.push(now() - a);
  } while (samples.length < 2 || now() - start < timeMs);
  return statistics(samples, batch);
}

const ms = (v: number) => (v >= 1 ? `${v.toFixed(2)} ms` : `${(v * 1000).toFixed(2)} µs`);

/** One line per measurement on standard output, and one JSON line in the file BENCH_JSON names. */
export function report(what: string, m: Statistics): string {
  const line = `bench ${what}: ${m.ips.toPrecision(4)} ips, average ${ms(m.averageMs)} ±${(m.deviation * 100).toFixed(1)} %, `
    + `median ${ms(m.medianMs)}, p99 ${ms(m.p99Ms)}, min ${ms(m.minMs)}, max ${ms(m.maxMs)}, `
    + `${m.samples} samples${m.batch > 1 ? ` of ${m.batch} calls` : ''}`;
  process.stdout.write(`${line}\n`);
  if (process.env.BENCH_JSON) appendFileSync(process.env.BENCH_JSON, `${JSON.stringify({ what, ...m })}\n`);
  return line;
}

export interface Job { name: string; prepare(): Promise<() => unknown> }
interface Capability { id: string; examples?: { name: string; input: unknown }[] }
let registry: Map<string, Capability> | undefined;
const capability = (id: string) => (registry ??= new Map(
  (JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities as Capability[]).map((c) => [c.id, c]),
)).get(`algoglyph.${id}`);

function mounted(plate: Plate) {
  installBrowserStubs();
  const width = 800;
  const params = defaults(plate);
  const ctx: PlateContext = {
    width, height: Math.round(width / plate.aspect), params, seed: 4242, rnd: mulberry32(4242),
    theme: 'dark', ...GROUNDS.dark, thumbnail: false,
    palette: () => palette(String(params.palette ?? 'ember')), stats() {}, chart() {},
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  sim.draw();
  return sim;
}

/** What there is to time in an algorithm, read from the registry and the catalogue. */
export function jobs(id: string): Job[] {
  const out: Job[] = (capability(id)?.examples ?? []).map((e) => ({
    name: `${id}, ${e.name}`,
    prepare: async () => () => run(id, e.input),
  }));
  const plate = loadPlate(id);
  if (plate) {
    out.push({ name: `${id}, the plate made and first drawn`, prepare: async () => { const p = await plate; return () => mounted(p); } });
    out.push({ name: `${id}, a frame of the plate`, prepare: async () => { const sim = mounted(await plate); return () => sim.draw(); } });
  }
  return out;
}

/** Register the benchmarks of an algorithm; one with nothing to time is refused. */
export function bench(id: string): void {
  const all = jobs(id);
  if (!all.length) throw new Error(`${id} has neither a package nor a plate to time`);
  for (const job of all) {
    it(job.name, async () => {
      const m = await measure(await job.prepare());
      expect(m.averageMs).toBeGreaterThan(0);
      report(job.name, m);
    });
  }
}
