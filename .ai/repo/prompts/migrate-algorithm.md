---
name: migrate-algorithm
description: bring the next algorithm package to the universal contract, chosen by the migration ledger
---

# Bring the next algorithm package to the universal contract

One algorithm, one folder, one contract, every surface derived (ADR 0021, 0031, 0032). Your
job is to close one package's blockers in the migration ledger, end to end, with evidence. You
do not design anything new: the contract, the registry, the generators and the gates exist.

{{CONTEXT}}

## 1. Choose the package from data, not from taste

Read `docs/evidence/migration-ledger.json`. Unless the task above names a package, take the
`migrating` package with the fewest blockers whose algorithm family already has a contracted
package to learn from (`ls algorithms/*/contract.json`): sorting has
quicksort, search binary-search, number theory euclid-gcd, inference bayes-update, packing
bin-packing, signals dynamic-time-warping, orbits kepler-orbits, sampling poisson-grid.
Before you start, check that no open pull request or worktree already holds that id
(`gh pr list`, `git worktree list`). Write its blockers down: they are your whole scope.

## 2. Read the template, then the rules it obeys

Read `algorithms/euclid-gcd/` whole (the golden package) and the contracted package of the
same family. Then read the statements of the rules you will touch, in
`.ai/repo/rules/project/`: `algorithm-contract`, `algorithm-folder`, `algorithm-package`,
`algorithm-inventory`, `bilingual-algorithm-docs`, `lean-proofs`, `mcp-answers-certified`,
`no-fake-science`. A rule's statement outranks this prompt.

## 3. Close each blocker at its source

What each ledger dimension needs, and where it lives:

- **contract**: the `contract` block of the catalogue entry (the front matter of
  `algorithms/<id>/README.md`, ADR 0021), naming only ids `src/contract/registry.mjs`
  implements; `npm run contract` compiles `contract.json`. Never write `contract.json`.
- **runtime-checker**: an independent oracle registered in `src/contract/registry.mjs` (or a
  per-package `src/contract/<id>.mjs`, discovered, never listed) that computes the answer by a
  different method or checks a certificate. The editable `check()` in `algorithm.rhai` is
  never the judge: a reader can rewrite it to `true`.
- **tests**: `algorithms/<id>/cases.json` (reference vectors with edge cases: empty, single,
  duplicates, worst case, the refusals) and a test under `algorithms/<id>/tests/` that runs
  the package against them and against the oracle. A test the oracle would pass with a broken
  `run()` is not a test: plant a mutation and watch it fail.
- **trace**: typed trace events the package emits from what it actually executed, declared in
  the contract and checked by the adapter. Never reconstruct steps from the final output.
- **pedagogy**: `pedagogy.exercises` in the entry, each answerable by running the package.
- **doc-cs**: `algorithms/<id>/i18n/en.md` and `cs.md`, one `## <semantic-id>` per unit, each
  Czech unit pinning the English fingerprint it translates; `npm run i18n` renders
  `README.<locale>.md`. Agent-written text is `review: draft`, never `reviewed`.
- **lean**: `algorithms/<id>/algorithm.lean` with its Proved and Not proved lists, no `admit`,
  `axiom` or `native_decide`; an unfinished goal only as a listed open goal in
  `config/lean-open-goals.yaml`. The honest relation is `model-only` until a theorem
  `rhai_refines_model` exists. If a proof is out of reach in this change, leave the blocker
  open and say why; never write a theorem that only exists to turn the column green.

A new MCP tool gets its certification decision in `scripts/lib/mcp-certificates-core.mjs` in
the same change.

## 4. Regenerate, then prove

Run, and keep every one green: `npm run contract`, `just algorithms readme`, `npm run i18n`,
`npm run inventory`, `node scripts/lean.mjs` (if you touched Lean),
`node scripts/audit-ui.mjs --only contract` (edit the Rhai in the browser, run the changed
code, the oracle names the broken property), and `just mcp-contract` against a built
`target/debug/algoglyph`. Finish with `just verify`. The `npm run` forms write; to prove
nothing is stale on a clean tree, run the checking forms: `node scripts/contract.mjs --check`,
and `node scripts/i18n.mjs` and `node scripts/inventory.mjs` with no argument (they check by
default and refuse `--check`); `node scripts/i18n.mjs --self-test` shows the i18n gate still
refuses its planted defects. Commit the regenerated files with their sources; the ledger entry must lose exactly the blockers you closed, and no other entry may
gain one.

## 5. Report and close

Report, per blocker: closed or still open, with the command and its output as evidence, and
the epistemic state you reached (IMPLEMENTED, TESTED, VERIFIED against the oracle, ENFORCED by
a named gate, DEPLOYED). Do not round up. Open the pull request; the work is done when it is
on `main`, production serves it and the deploy's verification passed on it
(`majordomus finish --outcome completed`), not when the pull request is green.
