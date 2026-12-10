// The decision of the at-finish gate (fleet.done-means-deployed-and-verified): work is done
// only when its head is on the trunk, production serves a build that contains it, and the
// production checks and the tests passed on that build. Pure: scripts/deployed.mjs reads the
// facts (git, the served revision.txt, the forge's jobs) and this module judges them, so every
// branch is proven offline by test/deployed.test.ts.
//
// Exit codes are majordomus.publication-currency's: 0 done, 10 not yet (the reason is the first
// line that starts with FAIL), 12 cannot tell (a fact could not be read; never a pass).

export const EXIT = { DONE: 0, NOT_YET: 10, CANNOT_TELL: 12 };

// The deploy's production job: "Verify production / Verify production" (pages-fast.yml) and
// "Verify / Verify production" (pages.yml). The tests are the required checks of the pull request
// that brought the head to main: CI runs on pull requests only, and the fast deploy runs none, so
// a CI job on the served commit is usually cancelled or absent while the PR's checks are not.
export const VERIFY_JOB = /(^|\/ )Verify production$/;

const short = (sha) => (sha ? String(sha).slice(0, 8) : '?');

/** How one run's jobs that match `pattern` stand: none, pending, failed or success. */
export function classifyRun(jobs, pattern) {
  const mine = jobs.filter((j) => pattern.test(j.name));
  if (mine.length === 0) return 'none';
  if (mine.some((j) => j.status !== 'completed')) return 'pending';
  return mine.every((j) => j.conclusion === 'success') ? 'success' : 'failed';
}

/**
 * The required checks of a pull request (`gh pr checks --required --json bucket`): success when
 * every one passed or was skipped, pending while one runs, failed for a failure or a cancel (a
 * cancelled check is no verdict), none when the PR has no required check or there is no PR.
 * `null` (the forge could not be read) stays `null`.
 */
export function classifyChecks(checks) {
  if (checks === null) return null;
  if (checks.length === 0) return 'none';
  if (checks.some((c) => c.bucket === 'fail' || c.bucket === 'cancel')) return 'failed';
  if (checks.some((c) => c.bucket !== 'pass' && c.bucket !== 'skipping')) return 'pending';
  return 'success';
}

/**
 * Every run of the served commit, combined. One run whose matching jobs all succeeded is
 * enough; otherwise a run still going means "not yet", and only failed or cancelled runs (a
 * cancelled check is no verdict) or no run at all remain. `null` (the forge could not be read)
 * stays `null`.
 */
export function combineRuns(runs, pattern) {
  if (runs === null) return null;
  const states = runs.map((jobs) => classifyRun(jobs, pattern));
  if (states.includes('success')) return 'success';
  if (states.includes('pending')) return 'pending';
  if (states.includes('failed')) return 'failed';
  return 'none';
}

const WHAT = {
  pending: 'is still queued or running',
  failed: 'failed or was cancelled (a cancelled check is no verdict)',
  none: 'has no run',
};
const TESTS = {
  pending: 'are still running',
  failed: 'failed or were cancelled (a cancelled check is no verdict)',
  none: 'are missing: no merged pull request with required checks brought it there',
};

/**
 * facts: { head, onTrunk: boolean|null, served: sha|null, contained: boolean|null,
 *          verify: state|null, tests: state|null }
 * returns { code, lines } where lines are what the gate prints, verdict first.
 */
export function decide(facts) {
  const { head, onTrunk, served, contained, verify, tests } = facts;
  const h = short(head);
  if (onTrunk === null || onTrunk === undefined) {
    return { code: EXIT.CANNOT_TELL, lines: [`cannot tell: whether ${h} is on origin/main could not be read (fetch failed?)`] };
  }
  if (!onTrunk) {
    return { code: EXIT.NOT_YET, lines: [`FAIL: ${h} is not on origin/main yet; merge it first`] };
  }
  if (!served) {
    return { code: EXIT.CANNOT_TELL, lines: [`cannot tell: production's revision.txt could not be read`] };
  }
  if (contained === null || contained === undefined) {
    return { code: EXIT.CANNOT_TELL, lines: [`cannot tell: production serves ${short(served)}, a commit this clone does not have`] };
  }
  if (!contained) {
    return { code: EXIT.NOT_YET, lines: [`FAIL: production serves ${short(served)}, which does not contain ${h}; wait for the deploy`] };
  }
  if (verify === null || verify === undefined || tests === null || tests === undefined) {
    return { code: EXIT.CANNOT_TELL, lines: [`cannot tell: the forge's jobs for ${short(served)} could not be read`] };
  }
  const lines = [];
  if (verify !== 'success') lines.push(`FAIL: Verify production on ${short(served)} ${WHAT[verify] ?? verify}`);
  if (tests !== 'success') lines.push(`FAIL: the required checks of the pull request that brought ${h} to main ${TESTS[tests] ?? tests}`);
  if (lines.length) return { code: EXIT.NOT_YET, lines };
  return {
    code: EXIT.DONE,
    lines: [`ok: ${h} is on origin/main, production serves ${short(served)} which contains it, and Verify production passed on it; the required checks of its pull request passed`],
  };
}

/** https://<owner>.github.io/<repo>/ from a GitHub remote URL, or null. */
export function siteFromRemote(url) {
  const m = /github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(String(url).trim());
  if (!m) return null;
  return { repo: `${m[1]}/${m[2]}`, site: `https://${m[1].toLowerCase()}.github.io/${m[2]}/` };
}
