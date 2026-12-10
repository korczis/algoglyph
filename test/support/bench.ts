// The folders' benchmark harness (ADR 0021, `just algo bench <id>`): a fixed number of runs of
// one call, timed with the monotonic clock, reported as their median and minimum. It measures;
// nothing compares its numbers, and a result's own counts (comparisons, probes) are what a test
// checks, never a time.
import { performance } from 'node:perf_hooks';

export interface Measured { runs: number; medianMs: number; minMs: number }

/** Time `fn` `runs` times after one untimed warm-up call. */
export async function measure(fn: () => unknown, runs = 20): Promise<Measured> {
  await fn();
  const t: number[] = [];
  for (let i = 0; i < runs; i++) {
    const a = performance.now();
    await fn();
    t.push(performance.now() - a);
  }
  t.sort((x, y) => x - y);
  return { runs, medianMs: t[runs >> 1], minMs: t[0] };
}

/** One line per measurement, on standard output, for a reader and a log. */
export function report(what: string, m: Measured): string {
  const line = `bench ${what}: median ${m.medianMs.toFixed(3)} ms, min ${m.minMs.toFixed(3)} ms over ${m.runs} runs`;
  process.stdout.write(`${line}\n`);
  return line;
}
