// scripts/install-chromium.sh with stand-ins for sudo, npx and sleep: other vendors' package lists
// are put aside before the first attempt, a failed attempt is repeated twice, and the script runs
// nowhere but on a runner GitHub hosts.
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const made: string[] = [];
afterEach(() => { for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true }); });

/** Runs the script where the first `failures` installations fail. */
function run(failures: number, env: Record<string, string> = { RUNNER_ENVIRONMENT: 'github-hosted' }) {
  const dir = mkdtempSync(join(tmpdir(), 'install-chromium-'));
  made.push(dir);
  const [bin, lists, log] = [join(dir, 'bin'), join(dir, 'lists'), join(dir, 'log')];
  mkdirSync(bin);
  mkdirSync(lists);
  for (const f of ['ubuntu.sources', 'microsoft-prod.list']) writeFileSync(join(lists, f), '');
  const stub = (name: string, body: string) => {
    writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`);
    chmodSync(join(bin, name), 0o755);
  };
  stub('sudo', 'exec "$@"');
  stub('sleep', `echo "sleep $1" >> '${log}'`);
  stub('npx', `ls '${lists}' | tr '\\n' ' ' >> '${log}'; echo "npx $*" >> '${log}'; [ "$(grep -c npx '${log}')" -gt ${failures} ]`);
  const r = spawnSync('bash', ['scripts/install-chromium.sh'], {
    env: { PATH: `${bin}:/usr/bin:/bin`, APT_LISTS: lists, ...env }, encoding: 'utf8',
  });
  return { status: r.status, lists, log: existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : [] };
}

describe('scripts/install-chromium.sh', () => {
  it('puts other vendors\' lists aside, keeps Ubuntu\'s own and installs once', () => {
    const r = run(0);
    expect(r.status).toBe(0);
    expect(r.log).toEqual(['microsoft-prod.list.disabled ubuntu.sources npx playwright-core install --with-deps chromium']);
  });

  it('repeats a failed installation twice, and fails when the third one does', () => {
    expect(run(2).status).toBe(0);
    const r = run(3);
    expect(r.status).toBe(1);
    expect(r.log.filter((l) => l.startsWith('sleep'))).toEqual(['sleep 10', 'sleep 20', 'sleep 30']);
  });

  it('refuses to touch the package lists of any other machine', () => {
    const r = run(0, {});
    expect(r.status).toBe(2);
    expect(r.log).toEqual([]);
    expect(existsSync(join(r.lists, 'microsoft-prod.list'))).toBe(true);
  });
});
