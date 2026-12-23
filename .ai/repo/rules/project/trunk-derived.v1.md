---
id: project.trunk-derived
version: 1
kind: rule
title: Outputs that aggregate the whole collection are derived by every build and refreshed on main, never carried by a package pull request
description: The coverage matrix, the inventory and ledger, and the README's derived regions change with every package; a package pull request that carries them conflicts with every other one. Every CI build regenerates them before its gates, a derive pull request refreshes main's copies, and the trunk check refuses a stale main.
statement: Never commit a trunk-owned output of config/trunk-derived.yaml (or a README derived region) on a package branch; every CI build runs `node scripts/trunk-derived.mjs --write` before its gates and its site build, a pull request runs `node scripts/trunk-derived.mjs --carried` against its base, main's copies are refreshed only by a pull request from a `derive/` branch that carries nothing else (`npm run derive`), and `node scripts/trunk-derived.mjs --check` on main fails when a committed copy is not its derivation.
status: active
class: blocking
depends_on: [project.derived-facts@1, project.capability-coverage@1, project.algorithm-inventory@1]
tags: [derived, ci, merge-queue, throughput]
---

# Rationale

ADR 0035. Every package changed the same aggregate files (the coverage matrix and its figure, the
inventory and ledger, the README's counts and lists), so two package pull requests always
conflicted: PR #119 re-derived six times in 24 hours, each push restarting a CI of about three
hours, while main itself went stale between merges and failed its own Pages gate. A file every
package changes cannot be part of every package's change.

# Required behaviour

- `config/trunk-derived.yaml` is the one list: each generator, its write and check commands, its
  output files and, for the README, the markers of its derived regions. A package keeps carrying
  what is its own (its folder, `public/capabilities.json`, its contract module, its certified-lab
  evidence JSON); those are inputs of the build.
- **Every build derives them.** The `Validate and build` job runs `--write` before the derived-facts,
  coverage, inventory and README gates and before the site build, on a pull request, in the merge
  queue and on main; the fast Pages build does the same. Each gate's content judgement (ceilings,
  reasons, statuses, the README's facts) therefore runs on the derivation of the tree it builds,
  and the site serves it.
- **A pull request does not carry them.** `--carried --base <base>` refuses a branch outside the
  `derive/` prefix that changes an output or a README derived region (its authored text stays
  free), and a `derive/` branch that changes anything else. `--restore` puts the base's outputs
  and regions back into a work tree, keeping authored edits.
- **Main is refreshed in waves.** `npm run derive` on a `derive/<date>` branch, one pull request,
  through the merge queue like any other. The trunk check (`.github/workflows/trunk-derive.yml`)
  runs `--check` after every push to main (a warning and the regenerated files as an artifact)
  and every night (a failure while main is stale).
- `--negative-control` proves each refusal: a package branch carrying an output or a region, a
  derive branch carrying code or authored text, and, in a throwaway worktree, that fresh outputs
  pass the trunk check and a planted byte in each generator's output is refused.

# Failure behaviour

`--carried` exits 1 naming each carried path or region; `--check` exits 1 naming each stale
generator; both are fixed as they say (restore, or land a derive pull request).
ENFORCED by `scripts/trunk-derived.mjs`.

# Verification

`node scripts/trunk-derived.mjs --negative-control` in CI and `npm run verify`;
`npx vitest run test/trunk-derived.test.ts` runs every mode on a fixture repository.
