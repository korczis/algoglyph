---
schema: adr/v1
id: adr-0033
kind: adr
title: Done means deployed: majordomus finish asks production through an at-finish gate
status: proposed
date: 2026-12-10
tags:
  - completion
  - deployment
  - production
  - evidence
provenance:
  origin: authored
---

# 33. Done means deployed: majordomus finish asks production through an at-finish gate

## Context

The owner's order of 2026-12-03: what is not on main, deployed to the web and verified there with
Playwright and tests does not exist. The fleet rule `fleet.done-means-deployed-and-verified` (fleet
pack v2) carries it, and Majordomus already ships the mechanism: `majordomus.publication-currency`
runs every gate the CI model marks `at-finish` when a task finishes and refuses `completed` unless
it exits 0.

This repository had none of it on 2026-12-10: it vendored fleet pack v1, its policy did not list
`publication_current`, and it declared no CI model. That day `majordomus finish --outcome completed`
closed the task of PR #87 with "not in verification.finish_requires", while CI's Verify production
job for the served commit was still queued.

Two facts about this repository shape the gate:

- CI runs on pull requests only, and the fast Pages workflow builds without gates. So the CI jobs
  on the commit production serves are usually cancelled or absent: the full Pages run of f0892202
  was cancelled, and the four before it failed. The tests that guard main are the four required
  checks of the pull request, and GitHub records them per pull request.
- Two Pages workflows deploy, each with its own production job ("Verify production / Verify
  production" and "Verify / Verify production"), and a later deploy serves an earlier commit too.

## Decision

`.ai/repo/ci/gates.yaml` declares one gate, `deployed`, with `at-finish: true`, and the policy lists
`publication_current` in `verification.finish_requires`. The gate is `node scripts/deployed.mjs`. It
reads three facts and lets the pure `scripts/lib/deployed.mjs` judge them:

1. On the trunk: the head is an ancestor of `origin/main` after a fetch.
2. Served: production's `revision.txt` names a commit that contains the head (containment, not
   equality).
3. Verified: a Verify production job of either Pages workflow passed on that served commit (one
   successful run is enough; a cancelled run is no verdict), and the required checks of the merged
   pull request that brought the head to main passed (`gh pr checks --required`).

It exits 0 when all three hold, 10 when one does not (the first `FAIL:` line says which), and 12
when a fact cannot be read (no network, a served commit this clone cannot fetch, the forge
unreadable). 12 is never a pass.

The fleet pack moves to v4 in a commit of its own (`majordomus rules vendor update`), apart from the
gate.

## Alternatives rejected

- **The CI jobs on the served commit as the tests.** They are cancelled or absent on most served
  commits here, so the gate would never answer 0.
- **Equality between the head and the served commit.** A later landing serves the earlier one, so
  equality refuses work that is live. A test mutant proves the table catches it.
- **Trusting branch protection without reading the checks.** An admin can bypass protection, and
  the rule asks for checks that were read, not assumed.
- **Reading the forge's deployment badge.** Production's own `revision.txt` is what a reader meets.

## Consequences

- `majordomus finish --outcome completed` in this repository now waits for production. A task
  finishes `completed` only after its pull request is merged, deployed, and CI's Verify production
  has passed on the served build. Until then `partial` or `blocked` is the honest outcome.
- Finishing needs the network and an authenticated `gh`. Without them the answer is 12 and
  `completed` is refused.
- `test/deployed.test.ts` proves every branch offline: the decision table, four mutants it must
  refuse, and the script end to end against a bare local remote, a local HTTP server standing in
  for production, and a fake `gh`.
- Whichever lands second of this change and PR #76, which also creates `.ai/repo/ci/gates.yaml`,
  merges both sets of gates into one file.
