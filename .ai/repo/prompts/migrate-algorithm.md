---
name: migrate-algorithm
description: bring the next algorithm package to the universal contract, chosen by the migration ledger
---

# Bring the next algorithm package to the universal contract

One algorithm, one folder, one contract, every surface derived (ADR 0021, 0031, 0032). Your
job is to close one package's blockers in the migration ledger, end to end, with evidence. You
do not design anything new: the contract, the registry, the generators and the gates exist.

{{CONTEXT}}

## 0. Prepare a fresh worktree

A new worktree has none of the build products the gates read. Before the first test:
`npm ci`, `npm run wasm -- --build` (the lab the package tests evaluate in), `npm run build`
(`dist/` for the browser gate) and `cargo build -p algoglyph-cli` (`target/debug/algoglyph`
for the MCP gate).

## 1. Choose the package from data, not from taste

Read `docs/evidence/migration-ledger.json`. Unless the task above names a package, take the
`migrating` package with the fewest blockers whose algorithm family already has a contracted
package to learn from: `ls algorithms/*/contract.json` lists the contracted packages, and
each one's `taxonomy` in the front matter of its `README.md` names its family. Read them from
the tree each time; a list written here would go stale with the next landed package.
Before you start, check that no open pull request or worktree already holds that id
(`gh pr list`, `git worktree list`). Write its blockers down: they are your whole scope.

## 2. Read the template, then the rules it obeys

Read `algorithms/euclid-gcd/` whole (the golden package) and the contracted package of the
same family, including its `src/contract/<id>.mjs`. Then read the statements of the rules you
will touch, in `.ai/repo/rules/project/`: `algorithm-contract`, `algorithm-folder`,
`algorithm-package`, `algorithm-inventory`, `bilingual-algorithm-docs`, `lean-proofs`,
`mcp-answers-certified`, `no-fake-science`. A rule's statement outranks this prompt; if a rule
and the code disagree, say so in the report rather than following either blindly.

## 3. Close each blocker at its source

What each ledger dimension needs, and where it lives:

- **contract**: the `contract` block in the front matter of `algorithms/<id>/README.md` (that
  front matter is the catalogue entry, ADR 0021), naming only ids some `src/contract/*.mjs`
  implements, with a mandatory `walk` (the compiler refuses a contract without one);
  `npm run contract` compiles `contract.json` and `src/contract/modules.generated.mjs`. Never
  write either by hand.
- **runtime-checker**: an independent oracle in a per-package `src/contract/<id>.mjs`
  (discovered, never listed; `src/contract/registry.mjs` only merges the modules) that computes
  the answer by a different method or checks a certificate. Ids are global across modules and a
  duplicate is a hard error: give a package-specific precondition its own id, and reuse another
  package's property by importing that module's `PROPERTIES` into your judge table. The
  editable `check()` in `algorithm.rhai` is never the judge: a reader can rewrite it to `true`.
  The line gate (`node scripts/coverage.mjs`) refuses an oracle line the browser never runs, so
  a `contradict()` only the Node negative control calls is refused: reuse one the browser walks.
- **tests**: `algorithms/<id>/cases.json` holds reference vectors (empty, single, duplicates,
  worst case at the input limit), and only inputs that satisfy the preconditions: the compiler
  refuses a case that breaks one, so refusals belong in the package test. The test under
  `algorithms/<id>/tests/` must evaluate the script read from disk (as `evaluate(lab, contract,
  source, ...)` does), not the package built into the wasm, or a mutation planted in
  `algorithm.rhai` cannot fail it. Plant one and watch it fail. The ledger's `tests` column
  turns real from the contract alone, so it does not prove your test is strong: you do.
- **trace**: typed trace events the package emits from what it actually executed, declared in
  the contract and checked by the adapter, plus a view `src/contract/views/<adapter>.ts`: the
  browser walk requires the step caption to contain `<stepWord> 2`, which the generic fallback
  never shows. Never reconstruct steps from the final output.
- **pedagogy**: `pedagogy.exercises` in the entry, each answerable by running the package, at
  least one mutating `fn check(` (the browser's lying variant). Each mutation's `find` must
  occur exactly once in the whole script, `check()` included.
- **doc-cs**: `algorithms/<id>/i18n/en.md` and `cs.md`, one `## <semantic-id>` per unit; `en.md`
  names every objective and misconception as `objective.<id>` / `misconception.<id>` with the
  entry's exact text; each Czech unit pins the English fingerprint it translates, computed with
  `fp()` from `scripts/lib/i18n.mjs` (no command writes the pins). `npm run i18n` renders
  `README.<locale>.md`. Agent-written text is `review: draft`, never `reviewed`.
- **lean**: `algorithms/<id>/algorithm.lean` with its Proved and Not proved lists, no `admit`,
  `axiom` or `native_decide`; an unfinished goal only as a listed open goal in
  `config/lean-open-goals.yaml`. The honest relation is `model-only` until a theorem
  `rhai_refines_model` exists. If a proof is out of reach in this change, leave the blocker
  open and say why; never write a theorem that only exists to turn the column green.

A new MCP tool gets its certification decision in `scripts/lib/mcp-certificates-core.mjs` in
the same change; contracting a tool that is already served does not by itself change its
certification, and the report says which state it is in.

## 4. Regenerate, then prove

Write: `npm run contract`, `just algorithms readme`, `npm run i18n`, `just algo sync <id>`
(the `[parts]` of `algorithm.toml`; `just algo check` does not catch a stale one for an id in
its baseline), `node scripts/capability-matrix.mjs` (it writes `public/capability-coverage.json`,
`docs/CAPABILITY-COVERAGE.md` and its svg: widen the task scope for them), `npm run inventory`.

Then prove on a clean tree, by the checking forms: `node scripts/contract.mjs --check` and
`--negative-control`, `node scripts/i18n.mjs` and `node scripts/inventory.mjs` with no argument
(they check by default and refuse `--check`), `node scripts/i18n.mjs --self-test`,
`node scripts/capability-matrix.mjs --check`, `node scripts/lean.mjs` (if you touched Lean),
the package test and `test/contract-packages.test.ts` under `npx vitest run`,
`node scripts/audit-ui.mjs --dist dist --only contract` (edit the Rhai in the browser, run the
changed code, the oracle names the broken property), `node scripts/coverage.mjs`, and
`just mcp-contract`. Judge the browser gate on your package's lines: packages without a view
for their adapter fail it on `main` already, and those failures are not yours to hide or to
claim. `just verify` runs everything (the full browser gate is long on a loaded machine): run it
when the machine allows, and report it as not run, never as passed, when it does not finish.

Commit the regenerated files with their sources; the ledger entry must lose exactly the
blockers you closed, and no other entry may gain one.

## 5. Report and close

Report, per blocker: closed or still open, with the command and its output as evidence, and
the epistemic state you reached (IMPLEMENTED, TESTED, VERIFIED against the oracle, ENFORCED by
a named gate, DEPLOYED). Do not round up. Open the pull request. If the task stops at the pull
request, leave the Majordomus task open and say so. The work is done only when it is on `main`,
production serves it and the deploy's verification passed on it
(`majordomus finish --outcome completed`), not when the pull request is green.
