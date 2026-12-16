// An algorithm package (algorithms/<id>/algorithm.rhai) run as a reader's page runs it: through
// the lab module, the Rust runtime compiled to wasm. The folders' tests (algorithms/*/tests)
// hold its results to oracles of their own; nothing here knows any package.
import { readFileSync } from 'node:fs';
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

/**
 * algorithms/<name>/algorithm.rhai installed from its file into the lab module, so a test runs
 * the source in the tree even when the built module carries an older copy (or none), then run on
 * one request with its own `fn check`, whose verdict comes back beside the result.
 */
export async function runFile(name: string, input: unknown): Promise<{ output: Record<string, unknown>; check: boolean | null }> {
  const source = readFileSync(`algorithms/${name}/algorithm.rhai`, 'utf8');
  const loaded = await lab.ask({ op: 'install', name: `file-${name}`, source });
  if (!loaded.ok) throw new Error(`${loaded.error.reason}: ${loaded.error.message}`);
  const env = await lab.ask({ op: 'invoke', id: `user.file-${name}`, input, check: true });
  if (!env.ok) throw new Error(`${env.error.reason}: ${env.error.message}`);
  return env.result as { output: Record<string, unknown>; check: boolean | null };
}

/** The package's own `fn check` on a result it did not compute (a planted lie, say). */
export async function checkFile(name: string, request: unknown, output: unknown): Promise<boolean> {
  const source = readFileSync(`algorithms/${name}/algorithm.rhai`, 'utf8');
  const scope = { request, output } as Record<string, unknown>;
  const env = await lab.ask({ op: 'eval', script: `${source}\ncheck(request, output)`, scope });
  if (!env.ok) throw new Error(`${env.error.reason}: ${env.error.message}`);
  return (env.result as { value: boolean }).value;
}
