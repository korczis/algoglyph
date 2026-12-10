---
schema: adr/v1
id: adr-0032
kind: adr
title: "Universal algorithm contract: a derived inventory and ledger first, then golden packages, then the surfaces"
status: accepted
date: 2026-12-10
tags: [contract, inventory, ledger, migration, lean, i18n]
provenance:
  origin: authored
---

# 32. Universal algorithm contract: evolution and migration path

## Context

The owner's mission (2026-12-10): every algorithm a self-contained, bilingual, testable, verifiable
package; one contract, many derived surfaces; "a working contract and its enforcement before mass
content generation". ADR 0031 built the contract for one algorithm (binary-search); ADR 0015 made a
package a capability; ADR 0021 (PR #63) moves entries into `algorithms/<id>/`. Measured at the
baseline (`docs/evidence/inventory-baseline.json`): 2100 catalogue entries, 35 Rhai packages, 412
live entries with no package, 1653 planned. Of the packages: 1 has a contract, 1 an independent
oracle, 0 a CS document, 20 a Lean file, 4 tests named for them.

## Decision

1. **No new contract version and no second source.** The contract stays `algoglyph.contract/v1`
   compiled from the catalogue entry's `contract` block (ADR 0031). The mission's
   `algoglyph.algorithm/v1` is that compiled contract extended additively; it is not a parallel
   `contract.yaml`. A separate file exists only when it holds independent authored content
   (`cases.json`, locale files).
2. **Measure before migrating.** `scripts/inventory.mjs` derives, from files only, 14 independent
   dimensions per entity, classes `package`, `legacy-live`, `legacy-planned`. The result is
   committed as `docs/evidence/inventory.json`, the per-package `migration-ledger.json` and the
   frozen `inventory-baseline.json`; a gate refuses a stale file and a status without a reason
   (rule `project.algorithm-inventory`). Dimensions are never summed.
3. **Lean maturity is five levels, computed, never a boolean** (second mission, 2026-12-10): 1 none,
   2 definition, 3 compiled property proofs, 4 verified output correspondence on a stated domain,
   5 established implementation correspondence under documented assumptions. Levels 2 and 3 follow
   from the Lean file and the Lean gate; 4 requires cases the Rhai output is replayed against the
   formal definition; 5 requires a `rhai_refines_model` theorem plus a Rhai-to-Lean translation,
   which does not exist yet. Until then `relation_to_rhai: model-only` is the only honest value,
   and the inventory reports Lean structurally (it never claims a file compiles).
3c. **One proof vocabulary.** ADR 0031's `relation_to_rhai` (`model-only`, `bridged`) and the five
   levels coexist as two axes of one claim: `model-only` caps the level at 3; levels 4 and 5 need
   `bridged` or a stated-domain correspondence record. The inventory's `lean` dimension counts
   packages with an `algorithm.lean` file (22 on main, of which two carry open goals listed in
   `config/lean-open-goals.yaml`); it is never a count of proofs.
3d. **Cross-package oracles are data.** A contract may name another capability as its independent
   oracle (quicksort checked against counting-sort or heapsort, binary-search against a linear
   scan), run through the same capability runtime; composed invariants run through the flow/DAG.
3e. **Generalisation owed before the second contracted package** (found reading #79): the IDE
   contract panel picks its preview by trace adapter id; the browser audit takes its planted
   mutation, expected violations and exercise id from each contract's data; the negative controls
   plant into a package chosen by data, not the alphabetically first one.
3a. **Epistemic states are never merged**: DECLARED, IMPLEMENTED, TESTED, VERIFIED (against an
   independent oracle), ENFORCED (a gate blocks the violation), DEPLOYED (in the verified published
   revision). Reports and the dashboard carry them per dimension; the inventory's `real` means
   IMPLEMENTED or better and names its evidence, and the dashboard slice adds the other states.
3b. **Strict schema**: an unknown contract key fails validation unless a versioned extension
   (`extensions.<name>/vN`) permits it. Per-algorithm registry entries live in
   `src/contract/<id>.mjs` and are discovered, not listed.
4. **Order of work** (each a vertical slice, its own PR): A inventory, ledger, this ADR; contract
   consolidation with negative controls over every contracted package; B euclid-gcd first, whole
   path (Rhai, independent checker, Lean, CS/EN, browser edit-and-run, Smart Cell, MCP invocation,
   typed DAG node with round-trip serialization, evidence); only then quicksort, dijkstra (own
   slice) and a numerical or stochastic package; C generators with
   freshness checks; D the trace-driven plate; E repository-wide migration by the ledger; F
   publication. No mass content before the golden packages pass.
5. **Extension points are data.** The compiler's registry (validators, oracles, properties, trace
   adapters) takes ids; independent checkers such as a dual-certificate oracle and locale
   fingerprints plug in as registry entries and declared fields, not compiler forks.

## Consequences

Debt is visible: 0 of 35 packages are `migrated` at the baseline, 412 live entries wait for a
package. A package moves to `migrated` only when its ledger blockers are empty. GitHub Pages stays
static; MCP execution is local or remote through the real runtime (ADR 0015).

## Limitation recorded

Measured 2026-12-10 through GraphQL: algoglyph has no branch protection rule and no ruleset on any
branch, so no check is required before merge; the gates run in CI and `npm run verify` only.
The repository settings are the owner's to change and were not changed.
