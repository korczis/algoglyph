# Bringing a package to the universal algorithm contract

ADR 0032, phase E: every package in `algorithms/<id>/` reaches the contract the golden
packages already meet, by the migration ledger, one batch at a time. This is the path for an
existing package; a new catalogue entry follows [`catalogue-batch.md`](catalogue-batch.md)
and then this list. Nothing here adds a second contract, registry or runtime: the contract is
`algoglyph.contract/v1` compiled from the catalogue entry (ADR 0031), and every other surface
is derived from it.

**Phase gate.** ADR 0032 allows no migration before the golden packages pass. Before taking
a batch, confirm on `main` that each golden package named in ADR 0032 (Euclid GCD, quicksort,
a graph algorithm, a numerical or stochastic one) carries `contract.json`, `cases.json`,
`i18n/cs.md` and `i18n/en.md`, and that the gates below pass for it. If one is still on a
branch, stop and say which; do not migrate around it.

| Step | Run |
|---|---|
| 1. the batch | `just inventory`, then read `docs/evidence/migration-ledger.json`: take the next packages of one wing whose ledger row lists missing dimensions, never a free choice |
| 2. claim it | `majordomus plan next` / `plan start <id>` when the plan has the batch; `majordomus worktree create feature/contract-batch-<wing>-<n>`; claim exactly the package folders, their `src/contract/<id>.mjs` and their catalogue entries on the mesh; a claim that meets another means the next batch |
| 3. the template | read `algorithms/euclid-gcd/` and `src/contract/euclid-gcd.mjs`: the shape every step below reproduces |
| 4. the Rhai | `fn example`, `fn run` and an independent `fn check` in `algorithm.rhai` (rule `project.algorithm-package`); a package without one gets it only from a confirmed source |
| 5. the contract | the `contract` block in the catalogue entry, then `npm run contract` (`node scripts/contract.mjs --write`) compiles `contract.json`, never written by hand; `cases.json` with reference vectors, edge cases and refused inputs; the oracle may be another capability (ADR 0032 §3d) |
| 6. the registry entry | `src/contract/<id>.mjs`, discovered by `--write`, never listed by hand |
| 7. the Lean file | `algorithm.lean`: the statement of what `fn check` asserts, proved, with a header listing what is and is not proved (rule `project.lean-proofs`); its level is computed (ADR 0032 §3), `relation_to_rhai: model-only` unless a real bridge exists; a proof not finished is an open goal in `config/lean-open-goals.yaml`, never a weaker theorem |
| 8. the two locales | `i18n/cs.md` and `i18n/en.md` (schema `algoglyph.i18n/v1`): authored explanation, motivation, steps, complexity, misconceptions, exercises, accessibility, keyed by stable section ids with the source fingerprints `translates` records; `provenance.review: draft` until a person reviews it; `node scripts/i18n.mjs --write` renders `README.<locale>.md` (rule `project.bilingual-algorithm-docs`) |
| 9. the derived surfaces | `just algorithms readme`, `npm run contract`, `just inventory`: README, registry, MCP tool, Smart Cell and DAG node follow; a generated file is never edited |
| 10. the tests | the package's tests run every new line; a planted wrong output is refused by `fn check` and by the contract gate (`node scripts/contract.mjs --negative-control`) |
| 11. the gates | `node scripts/contract.mjs`, `node scripts/inventory.mjs`, `node scripts/i18n.mjs`, `just algorithms readme --check`, `just lean`, `node scripts/capability-matrix.mjs --check`, then `npm run verify`; a failure is fixed at its source, never excluded |
| 12. land it | `majordomus check`; one commit per package (`feat(contract): <id> to the universal contract`); PR; `majordomus plan evidence` with the regenerated ledger; done is merged, deployed (production `revision.txt` names the commit) and verified, then `majordomus finish --outcome completed` |

The batch report gives, per ledger dimension, the numerator and denominator before and after
(never summed into one percentage), each package's Lean level, and every package left behind
with its blocker recorded in the ledger.

Rules that bind every step: `project.algorithm-contract`, `project.algorithm-folder`,
`project.algorithm-inventory`, `project.algorithm-package`, `project.bilingual-algorithm-docs`,
`project.lean-proofs`, `project.capability-contract`, `project.no-fake-science`,
`project.catalogue-integrity`.
