---
id: project.lean-proofs
version: 1
kind: rule
title: A Lean 4 proof is proved by the pinned compiler, says what it does not prove, and is refused otherwise
description: Every algorithms/<id>/algorithm.lean is built by the one Lake library that finds them by a glob, under the compiler lean-toolchain pins, with no sorry, admit, declared axiom or native_decide and no axiom beyond Lean's own three behind any declaration; its header lists what is proved and what is not; the gate runs in the hook, verify and CI before every deploy, and its negative control proves it refuses a planted sorry.
statement: Write a proof as algorithms/<id>/algorithm.lean beside the package's algorithm.rhai, opening with a module docstring that has a `# Title`, a "Proved" list naming the theorems the file declares and a "Not proved" list that says how algorithm.rhai relates to the Lean definition; never commit `sorry`, `admit`, `axiom` or `native_decide` (a statement not yet proved is not committed, and the IDE says "no proof yet"); never list a proof by hand (lakefile.lean globs algorithms/); and keep `node scripts/lean.mjs` and its `--negative-control` green under the compiler lean-toolchain pins.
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
  the README's list of them is a derived region (`npm run readme`).
- **Proved, not assumed.** No `sorry`, `admit`, `axiom`, `native_decide`, `@[extern]`,
  `@[implemented_by]` or option that weakens the build, outside comments and strings. The build
  treats every warning as an error. Every declaration of every proof module depends on no axiom
  beyond `propext`, `Classical.choice` and `Quot.sound`, as Lean's own `collectAxioms` reports.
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
- Negative control: `node scripts/lean.mjs --negative-control` (`just lean control`) plants a
  `sorry` in a copy of the proofs and passes only when the scan, the build and the axiom audit
  each refuse it; it runs in `npm run verify` and in CI.
- `test/lean-gate.test.ts`: each check by a refused and an allowed case, and the repository's
  proofs read clean; `test/ide-languages.test.ts` and `test/ide-model.test.ts`: the Lean grammar
  and outline; the browser gate's `ide` section opens each plate's proof and requires it
  highlighted as Lean, byte for byte the repository's.
