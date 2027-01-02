---
id: project.catalogue-integrity
version: 1
kind: rule
title: The catalogue is the single source of the collection
description: Everything a person reads about the collection — titles, prose, classification, status, numbering, counts, the README, the derived plan — comes from catalogue/, validated against the code on every change.
statement: Describe an algorithm only in its catalogue entry (catalogue/entries/<id>.md) and classify it only by a leaf of catalogue/taxonomy.yaml; keep `status` true to the code, cite sources without copying them, name no private repository, path or organisation, and regenerate every derived file (README regions, .ai/repo/project MC-*/IC-*/IR-* plan), keep every wing within config/catalogue.yaml's bounds, so that `npm run catalogue -- --check` and `node scripts/build-readme.mjs --check` pass.
status: active
class: blocking
depends_on: [project.viz-component-layer@2, project.no-fake-science@1]
tags: [catalogue, single-source, derived, privacy]
---

# Rationale

A collection that keeps growing survives only if nothing about it is written twice
(ADR 0004). A count typed into prose, a title kept in code next to a title in a catalogue, a
plan issue written by hand for something the catalogue already lists: each drifts the first
time one half changes. The tree is public, so the same check that keeps the catalogue honest
keeps private names and locators out of it.

# Required behaviour

- One entry per algorithm, its file name its `id`, its keys only those
  `scripts/lib/catalogue.mjs` declares; the body opens with a summary, and a live entry has
  reading notes.
- `status: live` exactly when the kernel or plate the entry's engine implies exists.
- A source is cited by the id of `catalogue/sources.yaml` and, where useful, its part; no text
  or code is copied from a cited work.
- No entry names a private repository, organisation or filesystem location; the check refuses
  home-directory paths and source-file locators, and an untracked deny-list
  (`~/.config/algoglyph/private-terms`, or `$ALGOGLYPH_PRIVATE_TERMS`) adds names locally.
- A bespoke plate's drawing mode is read from its `plate.ts`, never authored in its entry; an
  entry that states another mode is refused.
- What a plate takes from its reader is derived, never authored: `npm run inputs` runs every live
  plate and writes `catalogue/inputs.json` (its controls, and each input that changes the run: a
  press, a drag, an orbit, a passing pointer, the keys, a gamepad, the microphone, a camera frame),
  and whether it publishes a chart, which decides whether its page keeps a column for one.
  A plate that takes otherwise than its record, handles a gesture that changes nothing, or declares
  a control none of its code reads is refused by its file. An entry's `interaction` says what a
  reader sees change; it is written after reading the plate, never from a template, and one that
  disagrees with the record is refused. The live plates still without a sentence are counted against
  a ceiling that only falls (`plates` in `config/capability-coverage.yaml`).
- A section across the wings is a facet of `catalogue/facets.yaml` (id, title, summary, and
  either a tag with an optional mode, or `from:` a derived source; a facet with neither or both is
  refused): a tag facet's members are the entries carrying its tag, never a list, and a derived
  facet's are computed (`served-tools`, **Try it over MCP**: every live entry a served MCP tool
  belongs to, each linked to its tool on `#/mcp`; rule `project.capability-coverage`); its id takes no
  route of the site; a facet with a `mode` refuses a plate drawn in that mode without its tag,
  so a new WebGL plate cannot miss the 3D section (`#/3d`). The site routes it at `#/<id>`,
  links it from the sidebar and shows it on the landing page, and the README lists it.
- A cited work may carry an inventory, `catalogue/sources/<source-id>.yaml` (ADR 0028): its
  algorithms by chapter and section, each row the id of the one entry that holds it. A row that
  names no entry, a section outside its chapter, a repeated row or chapter, or an inventory of
  an undeclared work is refused; an entry's citation of the work ("Ch. 11, §11.4.2 …") is
  derived from the rows, never authored beside them, and the Sources page (`#/sources`, its
  counts, labs and links) is derived from the same rows, so one algorithm stays one entry with
  many citations. The same rows are the API: `api/sources.json` and the runtime's
  `algoglyph.sources.list`/`.get` tools answer from one derivation, and
  `crates/algoglyph-runtime/data/sources.json` is held current by `--check`. A row whose section
  number is not certain cites the chapter only. Chapter and section numbers and names only; no
  text of the work.
- Every wing holds between `wing.min` and `wing.max` entries of `config/catalogue.yaml`, live
  and planned together (ADR 0020); its roadmap is its planned entries, never a second list.
- The milestones `MC-*` and issues `IC-*` (planned entries made live) and `IR-*` (live entries
  given their Rhai package and Lean 4 file) of `.ai/repo/project` are derived by
  `npm run catalogue -- plan --write`, one issue per batch of at most `batch.max` entries;
  Majordomus keeps their plan state, nothing else edits their derived keys.

# Failure behaviour

A catalogue error fails the Vite build and the dev server; `npm run catalogue -- --check`
exits 1 on an error or a stale derived plan file; `node scripts/build-readme.mjs --check`
exits 1 on stale README regions. Each blocks `npm run verify` and CI.

# Verification

`npm run catalogue -- --check` and `node scripts/build-readme.mjs --check`, both in
`scripts/verify-all.sh` and `.github/workflows/ci.yml`; `test/registry.test.ts` checks
numbering, the taxonomy roll-up and that every live entry loads; `test/sources.test.ts` holds the inventory refusals, the derived citations and that every link of the Sources view resolves, the runtime's own tests (`cargo test -p algoglyph-runtime`, including a `tools/call` over MCP) hold the tools, and the browser gate's `sources` section (`scripts/audit-ui.mjs`) proves the landing section, the API file, the page, its filters and the entry pages' citation links; `test/catalogue-shape.test.ts` holds the wing bounds and the batch plan; `test/inputs.test.ts` holds each plate's record of its inputs and the refusals of a sentence that disagrees, and the browser gate's `inputs` section (`scripts/lib/audit-inputs.mjs`) makes each input in a real page; `test/facets.test.ts` holds
the facet refusals, the derived mode and the `#/3d` route, and the browser gate's `facets`
section (`scripts/audit-ui.mjs`) proves each facet's sidebar link, landing section and page.
