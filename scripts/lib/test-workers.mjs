// How many vitest workers a run may use. A self-hosted runner is shared with other repositories'
// builds (lundra at load 35 on 8 cores and 89% swap on 2026-12-10, about eight vitest workers of
// this repository the largest share), so CI caps it through VITEST_MAX_WORKERS, set in ci.yml only
// when a runner is named. Unset or empty leaves vitest's own default, as on hosted runners and here.
export function testWorkers(env = process.env) {
  const raw = (env.VITEST_MAX_WORKERS ?? '').trim();
  if (raw === '') return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new Error(`VITEST_MAX_WORKERS must be a positive integer, got "${raw}"`);
  return n;
}
