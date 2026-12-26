---
schema: adr/v1
id: adr-0035
kind: adr
title: Outputs every package changes leave package pull requests; packages land through a merge queue; post-merge jobs may run on a self-hosted runner
status: accepted
date: 2026-12-16
tags:
  - ci
  - derived
  - merge-queue
  - throughput
provenance:
  origin: authored
---

# 35. Outputs every package changes leave package pull requests; packages land through a merge queue; post-merge jobs may run on a self-hosted runner

## Context

The owner wants finished algorithm packages to land continuously, each live on Pages soon after it
is ready. Several agents build packages side by side, one small pull request each. What stopped
them was not the packages but the files every package changes:

- `public/capability-coverage.json`, `docs/CAPABILITY-COVERAGE.md` and
  `docs/capability-coverage.svg` (the coverage matrix: counts and bars over the whole collection);
- `docs/evidence/inventory.json` and `docs/evidence/migration-ledger.json` (the inventory: per-class
  totals);
- the README's derived regions (tool counts and lists, the facet lines, the catalogue grid) and
  `docs/evidence/certified-labs.svg`.

All four open package pull requests measured on 2026-12-16 (#85, #105, #119, #120) carried the
first five, and two carried the README. Each merge made every other package pull request
conflict on them, and the fix (re-derive, push) restarted a CI of about three hours: PR #119
re-derived six times in 24 hours. Main itself went stale between merges (on 2026-12-16 its
committed inventory and README were not their derivation), so its own Pages validation failed.
`src/contract/modules.generated.mjs` named each module by its position, so adding one package
renamed every binding after it.

Two LLM advisors (codex, deepseek), asked the same question independently, ranked the same
remedies: take derived outputs off the pull request surface, land through a merge queue with a
deploy per merge, select the browser shards a package affects, preview per pull request, and use
an idle ARM machine for post-merge jobs only.

The owner answered on 2026-12-16 (AskUserQuestion, session 50d31860, recorded with
`majordomus decision`):

> Q1: "To get algoglyph algorithms to production faster, the advisors recommend landing small PRs
> in batches through GitHub's merge queue on main (merges are serialised, and after each one the
> derived files are regenerated and Pages is deployed). Should I turn on the merge queue rule for
> main in korczis/algoglyph?"
> A1: "Yes, turn it on (Recommended)"

> Q2: "[an idle ARM board] (4 ARM cores, idle, 768 GiB free) can be registered as a self-hosted
> GitHub runner for algoglyph. It would run only jobs after a merge to main (trunk checks,
> nightly), never code from PRs, because the repo is public. Should I register it?"
> A2: "Yes, post-merge only (Recommended)"

(The machine's name is replaced here; the verbatim record is the local decision log.)

## Decision

1. **Trunk-owned outputs.** `config/trunk-derived.yaml` lists every output that aggregates the
   collection, with its generator. Rule `project.trunk-derived`:
   - Every CI build (pull request, merge queue, main, the fast Pages build) runs
     `node scripts/trunk-derived.mjs --write` before its gates and its site build. The gates that
     read these files (derived facts, coverage ceilings and reasons, inventory statuses, the
     README's facts) judge the derivation of the tree they build, and the site serves it.
   - A pull request does not carry them: `--carried` refuses a branch outside `derive/` that
     changes an output or a README derived region, and a `derive/` branch that changes anything
     else. A package's own outputs (`public/capabilities.json`, its folder, its contract module,
     its certified-lab evidence JSON) stay in its pull request: the build reads them as inputs.
   - Main's committed copies are refreshed in waves by a pull request from a `derive/` branch
     (`npm run derive`), landed through the queue like any other.
   - The trunk check (`.github/workflows/trunk-derive.yml`, main's code only) runs `--check` after
     every push to main (a warning, with the regenerated files as a patch artifact) and every
     night (a failure while main is stale).
2. **Name-keyed contract modules.** `src/contract/modules.generated.mjs` binds each module by its
   file name, one line each, so two package pull requests that add modules merge cleanly.
3. **Merge queue.** CI runs on `merge_group` with every job it runs on a pull request; main's
   ruleset requires the same four checks and merges through the queue with merge commits, so
   packages land in waves and each wave deploys (`pages.yml`, `pages-fast.yml` on every push to
   main).
4. **Post-merge runner.** A self-hosted runner may take jobs of workflows that run only main's own
   code (push to main, schedule, dispatch on main): never a `pull_request` or `merge_group` job,
   since the repository is public and a pull request's code would run on a persistent machine.
   **No runner is registered yet.** The machine measured on 2026-12-16 runs a C library older
   than 2.28, so neither Node 20 (which the runner needs for JavaScript actions) nor the
   repository's Node 22 starts there; it has no Lean toolchain and no wasm32 Rust target either.
   The post-merge runner waits for a host with a current C library; until then
   `.github/workflows/trunk-derive.yml` runs on a hosted runner.

### Where each gate went (none disappeared)

| Gate | Before | Now |
| --- | --- | --- |
| A committed output equals its derivation | every pull request (`--check` of each generator) | main: the trunk check, nightly failure; every build regenerates before judging |
| Coverage ceilings, folder reasons, inventory statuses, README facts | every pull request | every pull request, merge group and main build, on the fresh derivation |
| Nobody hand-edits an output | the staleness check | `--carried` on every pull request; the trunk check on main |
| Each refusal is real | each generator's negative control | the same, plus `trunk-derived.mjs --negative-control` (a carried output, a carried region, a derive branch carrying code or authored text, and a planted byte in each generator's output in a throwaway worktree) |

## Alternatives rejected

- **A bot commit on main after each merge.** It needs a bypass of main's rules for the Actions
  token, a push by that token starts no workflow, and every push outside the queue invalidates the
  queue's running groups, each about three hours of CI.
- **A bot pull request per merge.** Actions may not open pull requests in this repository, and
  turning that on is a setting the owner did not decide; the derive pull request is one per wave
  and opened by whoever lands the wave.
- **Staleness checked in the merge queue.** A group built from pull requests that carry no
  outputs is stale by construction, so every group would fail.
- **Removing the outputs from git.** The README is the repository's front page and must stay a
  file; the other outputs are linked from documents and read by tests. Deriving them in every
  build gives the same freshness without breaking those links.
- **Affected-shard selection in this change.** Five open pull requests (#107, #122, #123, #130,
  #135) rewrite `scripts/audit-ui.mjs` and the shard matrix; selection lands after them. Until
  then the browser and doctrine shards are not required checks, so they do not hold the queue.
- **A per-pull-request preview deploy.** Pages serves one site; every CI run already uploads the
  built site as the artifact `site` (`gh run download <run> -n site`, then `npx vite preview`).

## Consequences

- A package pull request changes only its package's files and conflicts with another only where
  both touch the same source line.
- Main's committed coverage, inventory and README trail its tree until the next derive pull
  request; the site never does, because every build derives them.
- A local `npm run verify` regenerates the outputs in place; `node scripts/trunk-derived.mjs
  --restore` puts main's copies back before a package commit.
- A branch cut before this change that carries an output is refused until it restores them
  (`--restore --base origin/main`).
- A branch that moves files leaves main's copy of an output linking to where they were. The commit
  hook runs `check-facts.mjs --leave-trunk-owned`, which leaves those links alone and nothing else;
  CI derives the outputs first and judges them whole.
