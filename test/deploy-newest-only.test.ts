// Both deploy routes (pages.yml, the deploy of record; pages-fast.yml, hosted) deploy only the
// newest commit on main, through one guard (.github/actions/newest-on-main) run here as the shell
// it is. On 2026-12-09 a fast run of 6d49e8f0, queued for an hour, deployed over a3e78245, and
// the owner had to cancel a second stale run by hand; a whole-workflow group had held 83b5b7df
// behind a3e78245's production check.
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

type Step = { name?: string; id?: string; if?: string; uses?: string; with?: Record<string, string> };

const read = (path: string) => parse(readFileSync(path, 'utf8'));
const action = read('.github/actions/newest-on-main/action.yml');
const fast = read('.github/workflows/pages-fast.yml');
const record = read('.github/workflows/pages.yml');

// Runs the guard with a stand-in curl answering `head` (or failing), as GitHub would run it.
function runGuard(head: string | null, sha = 'a'.repeat(40)): string {
  const dir = mkdtempSync(join(tmpdir(), 'newest-on-main-'));
  const curl = join(dir, 'curl');
  writeFileSync(curl, head === null ? '#!/bin/sh\nexit 22\n' : `#!/bin/sh\nprintf '%s' '${head}'\n`);
  chmodSync(curl, 0o755);
  const out = join(dir, 'out');
  writeFileSync(out, '');
  execFileSync('bash', ['-e', '-c', action.runs.steps[0].run], {
    env: {
      PATH: `${dir}:${process.env.PATH}`,
      GITHUB_SHA: sha,
      GITHUB_OUTPUT: out,
      GITHUB_API_URL: 'https://api.github.com',
      GITHUB_REPOSITORY: 'owner/repo',
      GH_TOKEN: 'token',
    },
    stdio: ['ignore', 'ignore', 'ignore'],
  });
  return readFileSync(out, 'utf8').trim();
}

describe('the newest-on-main guard', () => {
  it('deploys when its commit is the head of main', () => {
    expect(runGuard('a'.repeat(40))).toBe('newest=true');
  });

  it('deploys nothing when main has moved on, so production is never rolled back', () => {
    expect(runGuard('b'.repeat(40))).toBe('newest=false');
  });

  it('deploys when the head cannot be read, rather than leave production behind', () => {
    expect(runGuard(null)).toBe('newest=true');
  });
});

describe.each([
  ['pages-fast.yml', fast],
  ['pages.yml', record],
])('%s deploys only the newest commit', (_name, flow) => {
  const steps: Step[] = flow.jobs.deploy.steps;

  it('checks out the guard alone, then runs it before anything else', () => {
    expect(steps[0].uses).toBe('actions/checkout@v7');
    expect(steps[0].with?.['sparse-checkout']).toBe('.github/actions/newest-on-main');
    expect(steps[1]).toMatchObject({ id: 'newest', uses: './.github/actions/newest-on-main' });
  });

  it('runs every later step only for the newest commit, and verifies only what it deployed', () => {
    for (const step of steps.slice(2)) {
      expect(step.if, step.name).toBe("steps.newest.outputs.newest == 'true'");
    }
    expect(flow.jobs.deploy.outputs.deployed).toBe('${{ steps.newest.outputs.newest }}');
    expect(flow.jobs.verify.if).toBe("needs.deploy.outputs.deployed == 'true'");
  });
});

describe('pages-fast.yml concurrency', () => {
  it('holds no group over the whole workflow, so a verify never blocks the next deploy', () => {
    expect(fast.concurrency).toBeUndefined();
    expect(fast.jobs.verify.concurrency).toBeUndefined();
  });

  it('runs one deploy at a time and never cancels a running one', () => {
    expect(fast.jobs.deploy.concurrency.group).toBe('pages-fast-deploy');
    expect(fast.jobs.deploy.concurrency['cancel-in-progress']).toBe(false);
  });
});
