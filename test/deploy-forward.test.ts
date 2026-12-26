// Both deploy routes (pages.yml, the deploy of record; pages-fast.yml, hosted) deploy a commit
// only when it is newer than what production serves, through one guard
// (.github/actions/deploys-forward) run here as the shell it is. On 2026-12-09 a fast run of
// 6d49e8f0, queued for an hour, deployed over a3e78245; a first guard (deploy only the head of
// main) then starved production, since every run waited longer for a runner than main stayed
// still. A whole-workflow group had also held 83b5b7df behind a3e78245's production check.
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

type Step = { name?: string; id?: string; if?: string; uses?: string; with?: Record<string, string> };

const read = (path: string) => parse(readFileSync(path, 'utf8'));
const action = read('.github/actions/deploys-forward/action.yml');
const fast = read('.github/workflows/pages-fast.yml');
const record = read('.github/workflows/pages.yml');

const SHA = 'a'.repeat(40);
const SERVED = 'b'.repeat(40);

/**
 * Runs the guard with a stand-in curl: `served` is what revision.txt answers (null: it fails),
 * `status` what the compare API answers (null: it fails). Returns the step's output and the
 * compare URL the guard asked for.
 */
function runGuard(served: string | null, status: string | null): { out: string; asked: string } {
  const dir = mkdtempSync(join(tmpdir(), 'deploys-forward-'));
  const log = join(dir, 'asked');
  writeFileSync(log, '');
  const curl = join(dir, 'curl');
  writeFileSync(curl, [
    '#!/bin/sh',
    'url=""; for a in "$@"; do url="$a"; done',
    `case "$url" in`,
    `  *revision.txt*) ${served === null ? 'exit 22' : `printf '%s\\n' '${served}'`} ;;`,
    `  *compare*) printf '%s\\n' "$url" >> '${log}'; ${status === null ? 'exit 22' : `printf '{"status": "%s", "files": [{"status": "modified"}]}' '${status}'`} ;;`,
    '  *) exit 22 ;;',
    'esac',
    '',
  ].join('\n'));
  chmodSync(curl, 0o755);
  const out = join(dir, 'out');
  writeFileSync(out, '');
  execFileSync('bash', ['-e', '-o', 'pipefail', '-c', action.runs.steps[0].run], {
    // the runner's own environment (HOME and all: a tool on PATH may be a shim that needs it), with
    // GitHub's variables and the stand-in curl first on PATH
    env: {
      ...process.env,
      PATH: `${dir}:${process.env.PATH}`,
      GITHUB_SHA: SHA,
      GITHUB_OUTPUT: out,
      GITHUB_API_URL: 'https://api.github.com',
      GITHUB_REPOSITORY: 'owner/repo',
      GITHUB_REPOSITORY_OWNER: 'owner',
      GH_TOKEN: 'token',
      SITE: '',
    },
    stdio: ['ignore', 'ignore', 'ignore'],
  });
  return { out: readFileSync(out, 'utf8').trim(), asked: readFileSync(log, 'utf8').trim() };
}

describe('the deploys-forward guard', () => {
  it('deploys a commit newer than the served one, even when main has moved on since', () => {
    const { out, asked } = runGuard(SERVED, 'ahead');
    expect(out).toBe('forward=true');
    expect(asked).toBe(`https://api.github.com/repos/owner/repo/compare/${SERVED}...${SHA}`);
  });

  it('deploys nothing when production serves a newer commit, so it is never rolled back', () => {
    expect(runGuard(SERVED, 'behind').out).toBe('forward=false');
  });

  it('deploys nothing when production already serves this commit', () => {
    expect(runGuard(SHA, 'identical').out).toBe('forward=false');
  });

  it('deploys when it cannot judge, rather than leave production behind', () => {
    expect(runGuard(null, null).out).toBe('forward=true');
    expect(runGuard(SERVED, null).out).toBe('forward=true');
    expect(runGuard(SERVED, 'diverged').out).toBe('forward=true');
  });
});

describe.each([
  ['pages-fast.yml', fast],
  ['pages.yml', record],
])('%s deploys only forward', (_name, flow) => {
  const steps: Step[] = flow.jobs.deploy.steps;

  it('checks out the guard alone, then runs it before anything else', () => {
    expect(steps[0].uses).toBe('actions/checkout@v7');
    expect(steps[0].with?.['sparse-checkout']).toBe('.github/actions/deploys-forward');
    expect(steps[1]).toMatchObject({ id: 'forward', uses: './.github/actions/deploys-forward' });
  });

  it('runs every later step only when it moves production forward, and verifies what it deployed', () => {
    for (const step of steps.slice(2)) {
      expect(step.if, step.name).toBe("steps.forward.outputs.forward == 'true'");
    }
    expect(flow.jobs.deploy.outputs.deployed).toBe('${{ steps.forward.outputs.forward }}');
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
