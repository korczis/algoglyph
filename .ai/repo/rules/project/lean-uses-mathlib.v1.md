---
id: project.lean-uses-mathlib
version: 1
kind: rule
title: Proofs may use Mathlib, at the one release that matches the compiler
description: Mathlib is pinned to the release named after the Lean version in lean-toolchain, every checkout on a machine shares one copy, and only the compiled modules the proofs import are downloaded.
statement: Import the Mathlib modules a proof uses and never the whole library, keep the release in lakefile.lean and lake-manifest.json equal to the version in lean-toolchain and move all three in one change, prove a claim about real numbers over the reals and say in "Not proved" that the engine computes in floating point, and prepare Mathlib only through `node scripts/lean.mjs`.
status: active
class: blocking
depends_on: [project.lean-proofs@1, project.no-fake-science@1]
tags: [lean, mathlib, proofs, ci]
---

# Rationale

The physics, numerics and signal algorithms compute with real numbers, which Lean's core library does
not have. Without Mathlib their proofs could only be shallow (ADR 0049). The owner, 2026-12-27: "tak ten
mathlib musime vsude integrovat vcetne ci/cd, dokyemtnovat to".

# Required behaviour

- **One release.** Mathlib tags a release for each Lean release. `lean-toolchain` says `v4.36.0`, so does
  the `require` in `lakefile.lean`, and `lake-manifest.json` pins it and its packages to commits.
- **One copy.** `.lake/packages` is a link to `~/.cache/algoglyph-lean/<release>/packages`
  (`LEAN_PACKAGE_STORE` moves it). A compiled Mathlib is several GB, too much for one per worktree.
- **Only what is imported.** The gate reads the `import Mathlib.…` lines and asks Mathlib's cache tool for
  those modules, compiled. A bare `import Mathlib` is refused.
- **Core first.** A proof about lists, numbers or graphs that core Lean carries needs no import.
- **Reals are not floats.** A theorem over `ℝ` says nothing about rounding, and the header says so.

# Verification

`node scripts/lean.mjs --check` (pin and imports, in the hook), `node scripts/lean.mjs` (download, build,
axiom audit), `test/lean-mathlib.test.ts`; the CI job "Lean 4 proofs", which caches the downloads.
