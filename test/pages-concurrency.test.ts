// The Pages workflow's concurrency, read from the workflow file itself: a merge waits for the
// running deploy instead of cancelling it. With cancel-in-progress, merges arriving faster than
// one run finishes cancel every deploy in turn and production never moves (2026-12-08).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const pages = parse(readFileSync('.github/workflows/pages.yml', 'utf8'));
const fast = parse(readFileSync('.github/workflows/pages-fast.yml', 'utf8'));

describe('pages.yml concurrency', () => {
  it('runs every deploy in one group, so two never race to publish', () => {
    expect(pages.concurrency.group).toBe('pages');
  });

  it('never cancels a running deploy, so frequent merges cannot starve production', () => {
    expect(pages.concurrency['cancel-in-progress']).toBe(false);
  });

  it('deploys on every push to main', () => {
    expect(pages.on.push.branches).toEqual(['main']);
  });
});

describe('pages-fast.yml concurrency', () => {
  it('cancels a superseded build, so a burst of merges holds hosted runners for the newest only', () => {
    expect(fast.jobs.build.concurrency).toEqual({ group: 'pages-fast-build', 'cancel-in-progress': true });
  });

  it('never cancels a running deploy, which keeps its own group', () => {
    expect(fast.jobs.deploy.concurrency.group).toBe('pages-fast-deploy');
    expect(fast.jobs.deploy.concurrency['cancel-in-progress']).toBe(false);
    expect(fast.jobs.deploy.concurrency.group).not.toBe(fast.jobs.build.concurrency.group);
  });
});

// CI's run of a closed pull request: it joins the branch's group and cancels the branch's
// unfinished run, and every job skips on it, so it holds no runner (2026-12-10: #94's and #96's
// browser gates held hosted runners for 1.5-2.5 h after their merge, Pages queued behind them).
const ci = parse(readFileSync('.github/workflows/ci.yml', 'utf8'));

describe('ci.yml on a closed pull request', () => {
  it('runs on closed as well as the three default pull_request types', () => {
    expect(ci.on.pull_request.types).toEqual(['opened', 'synchronize', 'reopened', 'closed']);
  });

  it('shares the branch group and cancels on a pull request ref, so the closed run supersedes', () => {
    expect(ci.concurrency.group).toBe('ci-${{ github.head_ref || github.ref_name }}');
    // a merged pull request's closed run has github.ref refs/heads/main, so it cancels by action
    expect(ci.concurrency['cancel-in-progress'])
      .toBe("${{ github.ref != 'refs/heads/main' || github.event.action == 'closed' }}");
  });

  it('skips every job on closed, so the cancelling run needs no runner', () => {
    const jobs = Object.entries(ci.jobs as Record<string, { if?: string }>);
    expect(jobs.length).toBeGreaterThan(0);
    const unguarded = jobs.filter(([, job]) => job.if !== "github.event.action != 'closed'");
    expect(unguarded.map(([id]) => id)).toEqual([]);
  });
});

// One pull request's browser and doctrine parts hold at most 5 hosted runners, so the account's
// other runs still start (2026-12-25: 20 jobs running, 39 more of this repository's queued).
describe('ci.yml parts on a pull request', () => {
  const bound = (job: string) => String(ci.jobs[job].strategy['max-parallel'])
    .match(/^\$\{\{ github\.event_name == 'pull_request' && (\d+) \|\| (\d+) \}\}$/)
    ?.slice(1).map(Number) ?? [];
  const parts = (job: string) =>
    JSON.parse(String(ci.jobs[job].strategy.matrix.shard).match(/'(\[1, 2[^\]]*\])'/)![1]).length;

  it('bounds every job that has a matrix, to 5 at a time together', () => {
    const matrices = Object.keys(ci.jobs).filter((id) => ci.jobs[id].strategy?.matrix);
    expect(matrices.sort()).toEqual(['browser', 'doctrine']);
    const held = matrices.map((id) => bound(id)[0]);
    expect(held.every((n) => n >= 1)).toBe(true);
    expect(held.reduce((sum, n) => sum + n, 0)).toBeLessThanOrEqual(5);
  });

  it('runs every part at once elsewhere, so a deploy of main is not slowed', () => {
    for (const id of ['browser', 'doctrine']) expect(bound(id)[1]).toBe(parts(id));
  });
});
