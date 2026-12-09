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
