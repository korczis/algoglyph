---
id: project.lean-proofs
version: 1
kind: rule
title: A Lean 4 proof is proved by the pinned compiler, says what it does not prove, and is refused otherwise
description: Every algorithms/<id>/algorithm.lean is built by the one Lake library that finds them by a glob, under the compiler lean-toolchain pins, with no admit, declared axiom or native_decide, no sorry outside the open goals config/lean-open-goals.yaml lists (each printed on every run and refused once proved), and no axiom beyond Lean's own three behind any other declaration; its header lists what is proved and what is not; the gate runs in the hook, verify and CI before every deploy, and its negative controls prove it refuses a planted sorry, an open goal taken off the list and a proved theorem put on it.
statement: Write a proof as algorithms/<id>/algorithm.lean beside the package's algorithm.rhai, opening with a module docstring that has a `# Title`, a "Proved" list naming the theorems the file declares and a "Not proved" list that says how algorithm.rhai relates to the Lean definition; never commit `admit`, `axiom` or `native_decide`, and never a `sorry` except as an open goal: a theorem listed with its reason in config/lean-open-goals.yaml, marked `set_option warn.sorry false in` and named in its file's "Not proved" list (the list only shrinks: a proved goal's entry is deleted); never list a proof by hand (lakefile.lean globs algorithms/); and keep `node scripts/lean.mjs` and its `--negative-control` green under the compiler lean-toolchain pins.
status: active
class: blocking
depends_on: [project.no-fake-science@1, project.derived-facts@1, project.algorithm-package@1, project.plate-code-and-docs@1]
tags: [lean, proofs, verification, derived, honesty]
---

# Rationale

The owner asked, on 2026-12-09, for every algorithm to have its own folder with a Lean 4 proof
connected to the IDE, at one quality enforced through `.ai`. A proof fails quietly in ways a
picture does not: a `sorry` or an `axiom` makes any statement "check", a `native_decide` trusts
the compiler, a header can claim a theorem the file no longer has, and a proof about a Lean
definition can be read as a proof about the shipped Rhai script when nothing connects the two.
A compiler other than the one CI uses can accept what CI refuses. Each is named here as a
defect, and each is refused by a check, not by a reviewer's attention.

# Required behaviour

- **One place, found.** A proof is `algorithms/<id>/algorithm.lean`, in the folder of the
  package whose `meta().entry` is `<id>`. `lakefile.lean` builds every `.lean` file under
  `algorithms/` by its one glob (`Glob.submodules `algorithms`); no file lists the proofs, and
  the README's list of them is a derived region (`npm run readme`). An algorithm that still owes its
  Rhai package may be proved first: the header then names, in backticks, the engine file it models
  (`src/…` or `crates/…`), and the gate refuses a header that names none or one that is not there.
- **A proof about the runtime** is `proofs/<subject>/proof.lean`: a property no algorithm owns. The
  same glob, scan, header and axiom audit hold it; its "Not proved" list names the Rust file it
  models instead of `algorithm.rhai`.
- **Proved, not assumed.** No `sorry`, `admit`, `axiom`, `native_decide`, `@[extern]`,
  `@[implemented_by]` or option that weakens the build, outside comments and strings. The build
  treats every warning as an error. Every declaration of every proof module depends on no axiom
  beyond `propext`, `Classical.choice` and `Quot.sound`, as Lean's own `collectAxioms` reports.
- **Open goals, listed and shrinking.** The one exception is an open goal: a theorem stated and
  checked by Lean whose proof is still an explicit `sorry`. It is listed in
  `config/lean-open-goals.yaml` (file, full name, reason), marked in its file by
  `set_option warn.sorry false in` on the line before it (so the build stays warnings-as-errors
  everywhere else), and named in the file's "Not proved" list, never its "Proved" list. The gate
  prints every listed goal on every run; it refuses a `sorry` or the marker anywhere else, any
  other declaration that depends on `sorryAx` (a theorem that uses an open goal is open too), and
  a listed theorem with no `sorry` left (it is proved: delete its entry).
- **Honest headers** (`project.no-fake-science`). The module docstring has a `# Title`, a
  "Proved" list whose cited theorem names the file declares, and a "Not proved" list that says
  how `algorithm.rhai` relates to the Lean definition (a model is not the script) and what else
  the result reports that no theorem covers.
- **One compiler.** `lean-toolchain` names one release (`leanprover/lean4:vX.Y.Z`); the gate
  refuses a running compiler of another version, locally and in CI (the tested build is the
  deployed build).
- **Visible.** The IDE shows each proof under its plate, highlighted as Lean
  (`src/ide/languages.ts`), and says "no proof yet" for a plate without one
  (`project.plate-code-and-docs`).

# Failure behaviour

`node scripts/lean.mjs` exits 1 and names the file and line of each refused token, each header
error, a build error or each declaration with a refused axiom; `--check` (the pre-commit hook
when a `.lean` file or the pin is staged) does the same without building. `npm run verify` and
CI's `Lean 4 proofs` job, which `pages.yml`'s deploy waits for, refuse the change.

# Verification

- `node scripts/lean.mjs` (`just lean`): the pin, the scan, the headers, `lake build` and the
  axiom audit.
- Negative controls: `node scripts/lean.mjs --negative-control` (`just lean control`), in copies
  of the proofs: a `sorry` planted in an unlisted theorem must be refused by the scan, the build
  and the axiom audit; an open goal taken off the list must be refused by the scan (its `sorry`
  and its marker) and the audit (its `sorryAx`) while the strict build passes, so the list is what
  refuses it; and a proved theorem put on the list must be refused as proved. It runs in
  `npm run verify` and in CI.
- `test/lean-gate.test.ts`: each check by a refused and an allowed case (the open-goal list's
  scan, list, header and audit checks included), and the repository's proofs read clean; `test/ide-languages.test.ts` and `test/ide-model.test.ts`: the Lean grammar
  and outline; the browser gate's `ide` section opens each plate's proof and requires it
  highlighted as Lean, byte for byte the repository's.
