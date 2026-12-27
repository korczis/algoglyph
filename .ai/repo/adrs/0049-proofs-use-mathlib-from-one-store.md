---
schema: adr/v1
id: adr-0049
kind: adr
title: Proofs use Mathlib, from one store and only the modules they import
status: accepted
date: 2026-12-27
tags:
  - lean
  - mathlib
  - ci
provenance:
  origin: authored
---

# 49. Proofs use Mathlib, from one store and only the modules they import

## Context

Until now every proof used core Lean alone. That carries lists, integers and graphs. It does not carry
the physics, numerics, signal and geometry algorithms, whose claims are about real numbers, derivatives
and sums. Those algorithms owe a proof (ADR 0042), and without Mathlib it could only be a shallow one.
The owner asked on 2026-12-27 for Mathlib to be integrated, in CI too, and documented.

Mathlib is large, and this repository is worked on in many worktrees at once. One compiled copy in each
does not fit on a workstation.

## Decision

1. Mathlib is required at the release named after the compiler in `lean-toolchain` (`v4.36.0`), and
   `lake-manifest.json` pins it and its packages to commits.
2. The packages live once per release in `~/.cache/algoglyph-lean/<release>/packages`, and each
   checkout's `.lake/packages` is a link to it. `LEAN_PACKAGE_STORE` moves the store.
3. `scripts/lean.mjs` reads which `Mathlib.…` modules the proofs import and downloads those and what
   they need, already compiled, from Mathlib's own cache. Importing the whole library is refused.
4. CI caches the downloads, keyed on the manifest.

## Consequences

- A proof about real numbers can be a proof. The first check was the derivative of `sin (w * t)`: it
  needed 2191 modules, and the store then held 2.2 GB on the machine that ran it.
- The engine computes in floating point. A theorem over `ℝ` says nothing about rounding, and the header
  of the proof says so under "Not proved".
- `Classical.choice` appears in more proofs. It was already one of the three allowed axioms.
- Lean and Mathlib move together, in one change.
- The first build on a machine needs the network. `node scripts/lean.mjs --check` does not.

## Alternatives

- **Core Lean only.** Rejected: real analysis would have to be rebuilt here.
- **One copy per worktree**, which is Lake's default. Rejected for its size.
- **Compiling Mathlib ourselves.** Rejected: it takes hours and gives the same files.
