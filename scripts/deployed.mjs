#!/usr/bin/env node
// The at-finish gate of .ai/repo/ci/gates.yaml (fleet.done-means-deployed-and-verified):
// `majordomus finish --outcome completed` runs it and refuses unless it exits 0.
//
//   node scripts/deployed.mjs [--head <sha>] [--site <url>] [--repo <owner/name>]
//
// It reads three facts and lets scripts/lib/deployed.mjs judge them:
//   1. on the trunk: HEAD (or --head) is an ancestor of origin/main after a fetch;
//   2. served: production's revision.txt names a commit that contains it;
//   3. verified: on that served commit a Verify production job passed (every run of the commit),
//      and the required checks of the pull request that brought the head to main passed
//      (read from the forge with `gh`).
// Exit 0 done, 10 not yet (the first FAIL line says why), 12 cannot tell.

import { execFileSync } from 'node:child_process';
import { classifyChecks, combineRuns, decide, siteFromRemote, VERIFY_JOB } from './lib/deployed.mjs';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 90_000 }).trim();
const gitOk = (...a) => {
  try {
    execFileSync('git', a, { stdio: 'ignore', timeout: 90_000 });
    return true;
  } catch (e) {
    return e.status === 1 ? false : null;
  }
};
const gh = (...a) => JSON.parse(execFileSync('gh', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 }));

const head = git('rev-parse', opt('--head') ?? 'HEAD');
const remote = siteFromRemote(git('remote', 'get-url', 'origin'));
const site = opt('--site') ?? remote?.site;
const repo = opt('--repo') ?? remote?.repo;

let onTrunk = null;
if (gitOk('fetch', '--quiet', 'origin', 'main') === true) onTrunk = gitOk('merge-base', '--is-ancestor', head, 'origin/main');

let served = null;
if (onTrunk && site) {
  try {
    const res = await fetch(`${site}revision.txt?nocache=${Date.now()}`, { signal: AbortSignal.timeout(20_000) });
    const text = res.ok ? (await res.text()).trim() : '';
    if (/^[0-9a-f]{40}$/.test(text)) served = text;
  } catch {
    served = null;
  }
}

let contained = null;
if (served) {
  if (gitOk('cat-file', '-e', `${served}^{commit}`) !== true) gitOk('fetch', '--quiet', 'origin', served);
  if (gitOk('cat-file', '-e', `${served}^{commit}`) === true) contained = gitOk('merge-base', '--is-ancestor', head, served);
}

let runs = null;
if (contained && repo) {
  try {
    const list = gh('run', 'list', '--repo', repo, '--commit', served, '--limit', '20', '--json', 'databaseId');
    runs = list.map(({ databaseId }) =>
      gh('api', `repos/${repo}/actions/runs/${databaseId}/jobs?per_page=100`).jobs.map((j) => ({
        name: j.name,
        status: j.status,
        conclusion: j.conclusion,
      })),
    );
  } catch {
    runs = null;
  }
}

// The pull request that brought the head to main, and its required checks.
let checks = null;
if (contained && repo) {
  try {
    const pulls = gh('api', `repos/${repo}/commits/${head}/pulls`);
    const pr = pulls.find((p) => p.merged_at && p.base?.ref === 'main');
    checks = pr ? gh('pr', 'checks', String(pr.number), '--repo', repo, '--required', '--json', 'name,bucket') : [];
  } catch {
    checks = null;
  }
}

const verdict = decide({
  head,
  onTrunk,
  served,
  contained,
  verify: combineRuns(runs, VERIFY_JOB),
  tests: classifyChecks(checks),
});
for (const line of verdict.lines) console.log(line);
process.exit(verdict.code);
