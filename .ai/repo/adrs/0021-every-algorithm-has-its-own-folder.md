---
schema: adr/v1
id: adr-0021
kind: adr
title: "Every algorithm has its own folder: algorithms/<id>/ with its entry, manifest, code, tests and benchmarks"
status: accepted
date: 2026-12-09
tags:
  - catalogue
  - layout
  - tooling
  - flow
  - derived
provenance:
  origin: authored
---

# 21. Every algorithm has its own folder

## Context

The owner, on 2026-12-09 (verbatim): "od ted kazdej jeden algorithmus musi mit vlastni slozku,
kde je markdown, implementace, rhai, rust, tests, benchmarks, toml, frontmatter, dodrzuje to
schema popsane, je k tomu tooling, soucasna kvalita je bordel" (from now on every single
algorithm must have its own folder holding its Markdown, implementation, Rhai, Rust, tests,
benchmarks, TOML and front matter; it follows the described schema, tooling exists for it; the
current quality is a mess).

The same day he extended it (verbatim): "lean4, napojeni na ide, na websockets, interaktivita v
browser, konsistenit top notch quality from now enforced via .ai/ alll tooling available asap,
find all related issues/milestones/.ai/majordmus, dotahuj, neotevirej" and "dry v hlave ty
nahledy workflows nahledy sketches v pngs [moje stazene obrazky], to chceme, asap, komponenty,
datadriven, declarative souvsisi s ^^^" (Lean 4, a connection to the IDE and to WebSockets,
interactivity in the browser, consistent top-notch quality enforced through `.ai` from now on,
all tooling as soon as possible; find the related issues, milestones and records and finish
them, open no new ones; keep the workflow preview sketches in mind, we want them as soon as
possible: components, data-driven, declarative, tied to the above). And (verbatim): "pri praci s
flow managerem & friends bych drzel na zreteli majordomus prompt-manager +
intentet-manger and their ides, at to pak zas sestkrat nepredlavame" (when working on the flow
manager and friends, keep the Majordomus prompt manager and intent manager and their IDEs in
mind, so that it is not rebuilt six times).

What existed: one algorithm was scattered by file type. Its entry in `catalogue/entries/<id>.md`,
a bespoke plate in `src/plates/<id>/`, an engine kernel in `src/kernels/<engine>/<id>.ts`, a Rust
kernel in `crates/algoglyph-kernels`, tests in the flat `test/`, and, for some, a Rhai package in
`algorithms/<id>/` whose README was derived from the script and repeated the entry's title and
summary. Nothing said which files make one algorithm, nothing refused an algorithm that grew a
new file somewhere else, and no reader could see what an algorithm still lacks.

## Decision

1. **One folder per algorithm, `algorithms/<id>/`**, the id the catalogue id. Its parts, which
   status needs each and where each lived before are declared once, in
   `catalogue/schema/algorithm.yaml` (`parts`), and read by every tool; the generated
   `docs/ALGORITHM-SCHEMA.md` is the readable form:

   | Part | Path | Required |
   |---|---|---|
   | entry | `README.md` | always |
   | manifest | `algorithm.toml` | always (derived) |
   | Rhai package | `algorithm.rhai` | one implementation for live |
   | Lean 4 | `algorithm.lean` | optional |
   | TypeScript plate | `plate/` (`plate.ts` and its own modules) | one implementation for live |
   | Rust | `rust/` | one implementation for live |
   | tests | `tests/*.test.ts` | live |
   | benchmarks | `benches/*.bench.ts` | optional |

   A part that does not exist is reported missing (the manifest's `parts` table and
   `just algo check`), never stubbed: no empty test, no placeholder proof, no bench that
   measures nothing (rule `project.no-fake-science`).
2. **`README.md` is the catalogue entry itself**, moved there from `catalogue/entries/<id>.md`
   with `git mv`: its YAML front matter is the entry (`catalogue/schema/entry.yaml`), its body the
   summary and reading notes. One hand-written truth, the page GitHub shows when the folder is
   opened. The catalogue loader reads both places during the migration and refuses an id that
   lives in both. For a Rhai package, `just algorithms readme` no longer writes the whole README:
   it writes only the package's derived region (parameters, the reference result, views, how to
   run it) between two markers, which the loader leaves out of the entry's prose. The title and
   summary the derived README used to copy from the script are gone with it. A planned entry
   needs no folder; it gets one when it goes live.
3. **`algorithm.toml` is derived, declarative and validated.** `just algo sync` writes it from
   the README's front matter, `public/capabilities.json` and the folder's tree; `just algo check`
   refuses a stale one and validates it against the schema's `fields` with
   `scripts/lib/schema.mjs`. It carries the identity (id, title, status, engine, shelf), the
   `parts` table, the `capability` block in the shape of the capability contract (rule
   `project.capability-contract`: id, MCP tool, contract version, kind, source and digests,
   parameters with their ranges, views), and the `flow` block: the typed input and output ports
   (`src/flow/types.ts`) and the parameters a flow block offers, inferred from the contract's
   schemas, or the reason the flow cannot carry it (a graph, a string, a grid). Nothing in it is
   typed by hand, so it cannot disagree with the script, the entry or the tree.
4. **Found, never listed.** `src/registry.ts` finds a bespoke plate at
   `algorithms/<id>/plate/plate.ts` (and still at `src/plates/<id>/plate.ts`); vitest runs
   `algorithms/*/tests/**/*.test.ts`; the catalogue's evidence counts a folder's own tests; the
   IDE (`src/ide/sources.ts`) shows every file of the folder with its role; the flow studio's
   library gains one block per folder whose manifest says `block = true`
   (`src/flow/packages.ts`, reading the manifests through `import.meta.glob`), its ports and
   parameters exactly the manifest's, run by the lab module in a worker.
5. **Tooling: `just algo`** (`scripts/algo.mjs` over `scripts/lib/algo.mjs`, Node because the
   schema machinery and the catalogue loader are Node): `new <id>` scaffolds a conforming folder,
   `check [id]` validates and prints the missing-parts report, `sync` writes the manifests and
   the schema's docs, `migrate <id>` `git mv`s an algorithm's scattered files into its folder and
   rewrites every relative import, every import of them and every repository path written to
   them (`--guard <branch>` refuses when an open branch changes a file it would move, or edits
   one it would rewrite so that git's three-way merge of the two conflicts),
   `baseline` shrinks the ratchet, and `bench <id>` runs a folder's benchmarks. A Rust port in
   `crates/algoglyph-cli` follows the precedent of `algoglyph facts`: a later slice, held to the
   Node tool by an equivalence test.
6. **A ratchet, not a flag day.** The rule `project.algorithm-folder` refuses a live algorithm
   that does not conform unless it is in `config/algorithm-folders-baseline.txt`, the derived list
   of those not yet moved; the list may only shrink (an id that conforms, or leaves, makes it
   stale until `just algo baseline` removes it), and every run prints how many conform. A new
   live algorithm conforms from its first commit. `just algo check` runs in `npm run verify` and
   in CI's validate job, which the deploy needs.
7. **What stays outside for now, and why.** An engine kernel stays in
   `src/kernels/<engine>/<id>.ts`: two dozen engine harness tests and the geometry worker glob
   those directories, and moving kernels waits for one helper they all read. A sidecar's Rust
   kernel stays in `crates/algoglyph-kernels/src/sorting/algorithms/`, which that crate's build
   script globs; `rust/` is found by it in a later slice. Both are reported as "outside its
   folder" for each algorithm, so the ratchet counts them honestly as not yet conforming.

## Consequences

- An algorithm is one directory a reader opens, an agent edits and a reviewer reads; the check
  names what it lacks, and the count of conforming algorithms only grows.
- The manifest's `capability` and `flow` blocks are the data one declarative component layer
  renders: the flow studio's block library, the IDE's inspector, the Tool Contract screen and the
  Types & Components and Workflow Registry views (`docs/design/flow/`), and, by the same contract
  shape, a Majordomus capability, prompt or intent in that project's cockpit and its prompt and
  intent managers. The cross-repository part is not built here; the shape is chosen so that it
  is built once.
- Lean 4: `algorithm.lean` is the file a proof will live in; the IDE already finds it by the
  folder's name, and the folder reports it missing until one exists.
- Branches that add a live algorithm the old way must run `just algo migrate <id>` before they
  merge; branches that edit a migrated algorithm's files rebase onto the moves (git follows a
  rename).
- Later slices: engine kernels into `plate/kernel.ts` behind one loader, Rust kernels into `rust/`
  found by the kernels' build script, Rust tests and `cargo bench` under `tests/` and `benches/`,
  the Rust port of `just algo`, and a manifest-driven inspector component.

## Every live algorithm has its folder (2026-12-26)

The last 371 scattered algorithms moved in one run: 446 files, with every import and written path
that named them. `just algo migrate <id>...` plans all the ids at once and reads the tree once, so
the run takes seconds where one id at a time took half an hour; a test holds that the tree is the same.
It also rewrites a quoted relative path of a moved file, such as a module that a test mocks.

`just algo sync` writes the bench file of a live algorithm that has none. Planned entries stay in
`catalogue/entries/` until they are built. The engine kernels stay where item 7 says, so an
algorithm with neither a Rhai package nor a bespoke plate stays on the baseline.
