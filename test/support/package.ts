// An algorithm package (algorithms/<id>/algorithm.rhai) run as a reader's page runs it: through
// the lab module, the Rust runtime compiled to wasm. The folders' tests (algorithms/*/tests)
// hold its results to oracles of their own; nothing here knows any package.
import { testClient } from './lab';

const lab = testClient();

/** The result of the package `name` on one request; throws the contract's refusal. */
export async function run(name: string, input: unknown): Promise<Record<string, unknown>> {
  const env = await lab.ask({ op: 'invoke', id: `algoglyph.${name}`, input });
  if (!env.ok) throw new Error(`${env.error.reason}: ${env.error.message}`);
  return (env.result as { output: Record<string, unknown> }).output;
}

/** n integers in [0, max), from a seeded linear congruential generator (not a package's code). */
export function ints(n: number, max: number, seed = 1): number[] {
  let x = seed >>> 0;
  return Array.from({ length: n }, () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x % max;
  });
}

/** The keys in ascending order, by the platform's sort. */
export const ascending = (keys: readonly number[]): number[] => [...keys].sort((a, b) => a - b);
