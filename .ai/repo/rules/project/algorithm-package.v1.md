---
id: project.algorithm-package
version: 1
kind: rule
title: An algorithm is one Rhai package; its README, card and documents are derived and refused when stale
description: A scripted algorithm is one algorithm.rhai under algorithms/<name>/ with a reference request and a run function; its README, manifest entry and Smart Cell card are derived from it, never written; the shipped livebooks parse, run on the real lab module and pin the contracts this build has.
statement: Write a scripted algorithm as algorithms/<name>/algorithm.rhai with a leading //! title and summary, fn example() and fn run(input), and fn check(input, output) wherever an invariant can be computed apart from run; put only what cannot be inferred in fn meta(); never write its README, its manifest entry, its parameters or its views by hand (just algorithms readme, just capabilities); keep every shipped document in livebooks/ canonical and pinned to this build's contracts (just livebooks); and never let a document, an import or a runbook gain a power a cell does not have.
status: active
class: blocking
depends_on: [project.capability-contract@1, project.derived-facts@1, project.user-data-stays-local@1]
tags: [runtime, capabilities, rhai, wasm, livebook, derived]
---

# Rationale

ADR 0015 makes an algorithm one file: the registry, the README, the Smart Cell and every
interface follow from `algorithms/<name>/algorithm.rhai`. That holds only while nothing beside the
file says what the file already says. A README edited by hand, a parameter list typed into the
page, a manifest regenerated on one machine and not committed, a livebook whose lock names a
contract the build no longer has: each is a second truth that drifts, and a reader trusts the
wrong one. Live documents add a second hazard: a document that could approve its own steps, or a
result shown as current after its input changed, is evidence that is not.

# Required behaviour

- One file per package: `algorithms/<name>/algorithm.rhai`, `<name>` lowercase words joined by
  hyphens. The leading `//!` block gives `# Title`, the summary paragraph and the notes;
  `fn example()` returns the reference request, `fn run(input)` the result; `fn check(input,
  output)` states an invariant computed apart from `run` where one exists (the load refuses a
  package whose example fails it). `fn meta()` holds only `entry`, `version`, parameter hints
  (`min`, `max`, `step`, `unit`, `label`, `options`, `max_items`, `type`, `help`), `examples` (at most `MAX_EXAMPLES`, 8:
  each runs and is checked at every load) and `views`; any other key is refused.
- Found, never listed: the runtime's build script finds the packages by path; no registry,
  page or test names a package to make it exist.
- Derived, never written: `algorithms/<name>/README.md` comes from `just algorithms readme` and
  `just algorithms readme --check` refuses a stale one; each package's manifest entry and its
  `cell` card (origin, contract digest, parameters, views) come from `just capabilities` and
  `capabilities export --check` refuses a stale manifest. A change to a package's contract is a
  new `version` in `meta()`. Both are written only by the Rust CLI; a machine that cannot afford
  a cargo build takes them from CI: a failed validate job uploads their change as the artifact
  `cargo-derived`, and `node scripts/cargo-derived.mjs fetch <run id>` applies it (the patch is
  limited to the paths those two writers own; `test/cargo-derived.test.ts`).
- Deterministic and bounded: a package reads only its request; it has no clock, no randomness, no
  modules and no I/O, and runs within the engine's operation and depth limits. A result that
  could differ by platform (a transcendental function in floating point) is not compared by its
  bits in a test.
- Shipped documents are canonical: every `livebooks/<id>.livemd` parses with
  `src/livebook/format.ts`, its id is its file name, its text is what the serializer writes, and
  its lock names the contract and source digests this build has (`just livebooks` rewrites it).
  `test/livebook.test.ts` refuses any of these, and runs the documents on the real lab module.
- No document gains power: a cell calls a capability the site ships, a package the document
  installs, or Rhai in the bounded engine. An imported document runs nothing until its reader
  trusts it in the tab; a link to a gist pins its revision and the digest of its text and is
  refused when the text differs; a runbook approval exists only in the tab and is never read from
  a document. A result is labelled computed or cached, and a stale result is never counted as
  evidence.

# Verification

`cargo test -p algoglyph-runtime -p algoglyph-lab -p algoglyph-cli`,
`just algorithms readme --check`, `algoglyph capabilities export --check`,
`npx vitest run test/livebook.test.ts test/livebook-editor.test.ts` and the browser gate's
`book` section (`node scripts/audit-ui.mjs --only book`), in `npm run verify` and in CI before
every deploy.
