# Building a catalogue batch on the mesh

ADR 0020: every wing's roadmap is its planned entries, and the derived plan cuts the work into
issues of one batch each (`config/catalogue.yaml`, `batch`). A mesh worker takes one, builds it to
the full standard, and lands it with no person in the loop: the gates are the review.

| Step | Run |
|---|---|
| 1. the next batch | `majordomus plan next`, then `majordomus plan show <id>` (objective, scope, acceptance) |
| 2. claim it | `majordomus plan start <id>`; `majordomus worktree create feature/batch-<id>` and work in the path it prints; claim the issue's scope on the mesh |
| 3. each entry | read `catalogue/entries/<id>.md` (title, shelf, engine, summary, the reference in its body) |
| 4. its code | a kernel `src/kernels/<engine>/<id>.ts` through the engine's instrumented operations, or a bespoke `src/plates/<id>/plate.ts` when no engine expresses it honestly (ADR 0004) |
| 5. its package | `just algorithms new <id> --entry <id> --title "<title>"`, then `fn example`, `fn run` and an independent `fn check` (rule `project.algorithm-package`); `just algorithms readme`; `just capabilities` |
| 5b. its Lean file | `algorithms/<id>/algorithm.lean`: the Lean 4 statement of what `fn check` asserts, proved, with a header listing what is and is not proved (rule `project.lean-proofs`); `just lean` passes (no `sorry`, `admit` or axiom: a statement not yet proved is left out and named in the evidence); it opens in the IDE's Lean 4 tab (`#/ide/<id>`) |
| 6. its article | typed v2 front matter: real `sources` (added to `catalogue/sources.yaml`), `pedagogy`, `algorithm`, `bounds`, `experiments`, `claims` checked against readouts; reach the `documented` profile (ADR 0006 §4) |
| 7. its tests | the engine harness against an independent reference; the entry's controls and readouts tests; every new line run (owner order, rule `project.new-code-tested` where adopted) |
| 8. the status | `status: live` in each entry; `npm run catalogue -- plan --write` (the batch leaves the plan) |
| 9. the gates | `npm run catalogue -- --check`, `just algorithms readme --check`, `test/budget/<wing>` for any plate change, `npm run verify` |
| 10. land it | `majordomus plan evidence <id> ...`, `majordomus plan done <id>`, then the integration queue onto `main`; production's `revision.txt` names the commit |

Rules that bind every step: `project.catalogue-integrity` (one source, derived plan),
`project.no-fake-science` (a claim is computed or cited, an unknown stays absent),
`project.algorithm-package` (one Rhai file, derived README and card),
`project.capability-contract` (one contract on every interface: MCP, WebMCP, WebAssembly, CLI),
`project.ui-quality-gate` (both themes, both widths, the main-thread budget).

An entry that cannot be built honestly (no source confirms it, or it duplicates another entry)
is not faked: the worker removes it or merges it into the entry it duplicates, adds a planned
entry of the same wing in its place so the wing keeps its bounds, and records why in the batch's
evidence.

`IR-*` issues (Rhai and Lean backfill of a live entry) take steps 1, 2, 5, 5b, 9 and 10: the package's result
on its reference request must agree with the entry's kernel or plate.

A batch ends at a Rhai-backed, Lean-checked package. Bringing that package to the universal
algorithm contract (`contract.json`, `cases.json`, `i18n/cs.md` and `i18n/en.md`, ADR 0032) is
the next path, [`contract-migration.md`](contract-migration.md), taken by the migration ledger.

## Batch ids are stable

`scripts/lib/plan.mjs` cuts each wing's batches over the wing's whole entry list, live and planned,
in the order engine, shelf (its place in `catalogue/taxonomy.yaml`), id, never over the entries
still open. Batch `NN` of a wing is one set of entries: `IC-<wing>-<engine>-NN` lists its planned
members, `IR-<wing>-NN` its live members not yet backed by Rhai and Lean. An issue lists only its
open members, disappears when it has none, and its number never changes, so finishing one batch
changes no other issue's id or members, and plan evidence recorded on an issue stays with it. An
entry of an `IC` batch that goes live without its package moves to the `IR` issue of the same
number. The price: an issue holds fewer than `batch.min` entries when part of its batch is done or
of the other kind; a worker may take several small issues of one wing in one change.

Adding, removing, re-engining or re-shelving an entry of a wing, or reordering its shelves in the
taxonomy, may reshape that wing's batches (and only that wing's). Such a change regenerates the
plan in the same commit, and a worker holding an issue of that wing re-reads
`majordomus plan show <id>` before landing.

## Friction notes (pilot batch IR-sorting-01)

- Rust-kernel entries of the sorting wing map through `catalogue/sorting-sidecar.yaml` to
  `crates/algoglyph-kernels/src/sorting/algorithms/*.rs`; the Rhai package agrees with that kernel.
- A Rhai package runs in a test through the lab module (`test/support/lab.ts`): `op: 'install'`
  with the source, then `op: 'invoke'` with `check: true`. The module is the built
  `src/wasm/algoglyph_lab.wasm`: rebuild it with `scripts/wasm.sh --build` after each `.rhai` edit,
  or the test runs the previous source.
- After a new package, `npm run readme` regenerates the README's derived figures and counts.
- `node scripts/check-facts.mjs` refuses a count spelled out in a package's docs; derive it or
  leave it out.
- Lean 4.36: `if_pos` and `if_neg` are deprecated (use the replacement the warning names), and a
  `set_option ... in` goes before a docstring, not after it.
- A `sorry` in `algorithm.lean` is named in the package README as well as in the batch evidence.
- Machine load is often very high (over 100): run only the tests the batch names, not the suite;
  CI runs the rest.
