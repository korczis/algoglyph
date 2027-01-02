import Lake
open Lake DSL

/-!
# The Lean 4 proofs of the algorithm packages

Each algorithm folder may hold `algorithms/<id>/algorithm.lean` beside its `algorithm.rhai`
(ADR 0021, rule `project.lean-proofs`). Nothing lists them: the library's one glob,
`Glob.submodules `algorithms`, takes every `.lean` file under `algorithms/` (the module
`algorithms.«euclid-gcd».algorithm` is `algorithms/euclid-gcd/algorithm.lean`), so a new proof joins the build by being written.
A proof about the runtime, which no algorithm owns, is `proofs/<subject>/proof.lean`, found the same way. `lean-toolchain` pins the
compiler; `node scripts/lean.mjs` refuses a different one, any `sorry`, `admit` or `axiom`, and
any axiom a theorem depends on beyond Lean's own three. `proofs/<tool>.lean` holds the proofs about
the repository's own tools, found the same way.
-/

package algoglyph where
  leanOptions := #[⟨`autoImplicit, false⟩, ⟨`relaxedAutoImplicit, false⟩]
  -- a warning (an unused hypothesis, a `sorry` that slipped past the scan) fails the build
  moreLeanArgs := #["-DwarningAsError=true"]

-- the release of Mathlib that names the compiler `lean-toolchain` pins (rule project.lean-proofs)
require mathlib from git
  "https://github.com/leanprover-community/mathlib4" @ "v4.36.0"

@[default_target]
lean_lib Algorithms where
  globs := #[Glob.submodules `algorithms, Glob.submodules `proofs]
