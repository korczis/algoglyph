---
id: project.algorithm-folder
version: 1
kind: rule
title: Every algorithm has its own folder, checked against its schema, and the ones not yet moved only decrease
description: A live algorithm lives in algorithms/<id>/ with its entry README, its derived algorithm.toml, its implementation and its tests, as catalogue/schema/algorithm.yaml declares; a new one conforms from its first commit, and the baseline of those not yet moved may only shrink.
statement: Put every live algorithm in algorithms/<id>/ (README.md holding its catalogue entry, algorithm.toml derived by just algo sync, an implementation part, tests/), move a scattered one with just algo migrate <id>, never type a manifest or a part list by hand, never fake a missing part, and keep just algo check green; a live id not in conforming shape is refused unless config/algorithm-folders-baseline.txt lists it, and that list only shrinks.
status: active
class: blocking
depends_on: [project.catalogue-integrity@1, project.derived-facts@1, project.algorithm-package@1, project.no-fake-science@1]
tags: [layout, catalogue, derived, ratchet, tooling]
---

# Rationale

The owner, 2026-12-09, verbatim: "od ted kazdej jeden algorithmus musi mit vlastni slozku, kde
je markdown, implementace, rhai, rust, tests, benchmarks, toml, frontmatter, dodrzuje to schema
popsane, je k tomu tooling, soucasna kvalita je bordel" (ADR 0021). An algorithm scattered by
file type has no edge: nothing says which files are its, nothing refuses a new file elsewhere,
and nothing shows what it lacks. A flag day that moves every algorithm at once collides with
every open branch; a ratchet moves them in batches and lets none slip back.

# Required behaviour

- **The layout is the schema's.** `catalogue/schema/algorithm.yaml` declares the parts (path,
  which status requires it, which are implementations, where each lived before). A file in a
  folder that is not a declared part is refused.
- **The README is the entry.** `algorithms/<id>/README.md` holds the catalogue entry (front
  matter and body); an id lives in `catalogue/entries/` or in its folder, never both. A Rhai
  package's documentation is the derived region `just algorithms readme` writes inside it.
- **The manifest is derived.** `algorithm.toml` is written by `just algo sync` from the README,
  `public/capabilities.json` and the tree, validated by the schema, and refused when stale.
- **Live means conforming.** A live algorithm conforms when its folder has no error, every part
  its status requires is present, one implementation part is in it, and no file of it remains
  at a legacy path. A live algorithm that does not conform is refused unless
  `config/algorithm-folders-baseline.txt` lists it.
- **The baseline only shrinks.** It is derived (`just algo baseline`), seeded once
  (`--seed`), and stale when it lists an id that conforms or is not live; `just algo check`
  prints the counts on every run.
- **Nothing faked.** A missing part is reported missing; a test or bench that asserts nothing,
  or a proof file that proves nothing, is a blocking review finding.

# Failure behaviour

`node scripts/algo.mjs check` (`just algo check`) exits 1 and names each refused id with its
errors, missing parts and scattered files, a stale baseline, a stale manifest or a stale
`docs/ALGORITHM-SCHEMA.md`. It runs in `scripts/verify-all.sh` and in CI's validate job, which
the deploy needs.

# Verification

`test/algo-folders.test.ts` proves each refusal on a fixture tree (a new non-conforming live
id, a stale manifest, a stray file, a stale baseline, an id in two places), the migration's moves
and rewrites, the TOML round trip and the inferred flow block; and runs the check on the
repository. Negative control: a planted folder for a live id outside the baseline makes
`just algo check` exit 1 (recorded in the PR that adopted this rule).
