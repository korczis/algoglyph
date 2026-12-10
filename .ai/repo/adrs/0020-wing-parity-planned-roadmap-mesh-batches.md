---
schema: adr/v1
id: adr-0020
kind: adr
title: "Wing parity: every wing within config/catalogue.yaml's bounds, its roadmap planned in the catalogue, built Rhai-backed in mesh batches"
status: accepted
date: 2026-12-09
tags:
  - catalogue
  - delivery
  - mesh
  - rhai
provenance:
  origin: authored
---

# 20. Wing parity: one roadmap in the catalogue, built in mesh batches

## Context

The owner, in session a742f32d-4950-4fbc-8995-2a583ab91390 on 2026-12-09, verbatim:

- "nekde jsme v .ai resili a nedotahlo se to, ze kazda z kategorii … by mela mit ~ stejny pocet
  (~100 - 250) algs, vse top notch quality, rhai backed, splnujici veskre pozadavky"
- "potrebuji zacit tim, ze mi udelas hirarhcicky seznam techto stovek az tisic algoritmu"
- "cilem je aby to mohlo na mesh mohlo bezet in batches of 10-20 without need for human in loop"
- "vse je dokumentovane v .ai"
- "idempotentni derived / inffered / dynamic / generic / wasm / webmcp algorithm"
- "kazdy jeden algorithm musi mit rhai + lean + napojeni derivced/infered/dynamic/generic na
  ide/api/mcp"
- "chci proste jako by union rozsahu toho co jiz mame, at je vse unifikovane, v plnem rozssahu,
  stejna kvalita, data driven, components"

ADR 0004 already let an entry be `planned` and derived the plan from the planned entries; ADR
0006 made every planned entry a live page in reviewed batches; ADR 0015 made an algorithm one
Rhai package served on every interface (Rust, Rhai, HTTP, MCP, WebMCP, WebAssembly, CLI, Smart
Cell). What was missing: the wings had grown unevenly (one wing held most of the collection,
another a handful), nothing bounded a wing's size, the derived issues were one per wing and
engine (far larger than one worker's batch), and nothing derived the work of backing the live
entries with Rhai packages.

## Decision

1. **The shape is data.** `config/catalogue.yaml` holds the bounds of a wing's size (live and
   planned together) and the size of a batch. `npm run catalogue -- --check`, the Vite build and
   every test that loads the catalogue refuse a wing outside the bounds, naming it.
2. **The roadmap is the catalogue.** The hierarchical list of what each wing will hold is its
   planned entries, `catalogue/entries/<id>.md` with `status: planned`, classified by a leaf of
   `catalogue/taxonomy.yaml` (new shelves where a wing lacked coverage). There is no second list:
   `npm run catalogue -- list --under <wing>` prints it, the site shows it (the sidebar's
   live/total per wing, the planned cards, `#/?status=planned`), and the README is derived from it.
   A planned entry names only what is known (title, shelf, engine, tags, a summary and a starting
   reference in its body); its typed sources, claims and article come when it goes live (ADR
   0006 §5, rule `project.no-fake-science`).
3. **One issue is one batch.** `scripts/lib/plan.mjs` derives, per wing with work left, one
   milestone `MC-<wing>` and issues of at most `batch.max` entries, balanced so that every batch
   of a longer list holds at least half of it: `IC-<wing>-<engine>-<nn>` make planned entries live
   with their Rhai package, `IR-<wing>-<nn>` back live entries that have none. Small engine groups
   of a wing are pooled into a mixed batch. Scopes are disjoint, so batches run in parallel.
4. **Backed means Rhai and Lean.** A live entry is finished when `algorithms/<id>/algorithm.rhai`
   names it in `meta().entry` (ADR 0015) and `algorithms/<id>/algorithm.lean` states in Lean 4
   what its `fn check` asserts, proved: the Lean gate (`just lean`, rule `project.lean-proofs`)
   refuses `sorry`, `admit` and axioms, so a statement not yet proved is not committed, the
   batch's evidence names it, and the IDE says "no proof yet" (amended 2026-12-09, when the gate
   landed; the first wording allowed an explicit `sorry`). The IDE (ADR 0019) finds both by
   the entry's id, and the package is served on every interface (MCP, WebMCP, HTTP, CLI,
   WebAssembly). `npm run catalogue -- unbacked` lists the live
   entries missing either, and `stats` counts Rhai and Lean per wing.
5. **No person in the loop.** A mesh worker takes the next ready issue (`majordomus plan next`),
   follows `.ai/repo/workflows/catalogue-batch.md` and lands it through the integration queue.
   The gates decide, not a reviewer's patience: the catalogue check, the algorithm README check,
   the harness tests against an independent reference, the browser gate and `npm run verify`.
6. **Idempotent.** `npm run catalogue -- plan --write` regenerates the same files from the same
   catalogue and keeps the plan state Majordomus recorded; a batch whose entries all went live
   and backed disappears from the plan on the next regeneration.
7. **Stable batches** (amended 2026-12-09, after the first mesh batch IR-sorting-01). A wing's
   batches are cut over its whole entry list, live and planned, in the order engine, shelf, id,
   never over the entries still open: batch `NN` is one set of entries, `IC-<wing>-<engine>-NN`
   lists its planned members and `IR-<wing>-NN` its live members not yet backed. An issue names
   the same entries until they are done, so finishing one batch changes no other issue's id or
   members; an issue may then hold fewer than `batch.min` entries. Adding, removing, re-engining
   or re-shelving an entry, or reordering a wing's shelves, may reshape that wing's batches, and
   only those.

## Consequences

- The sidebar's per-wing fraction is the progress of this ADR, derived, on every deploy.
- A new algorithm is added to a wing as a planned entry first; a wing at its upper bound takes a
  new one only by moving another or by raising the bound in `config/catalogue.yaml` in a reviewed
  change.
- The wings' sizes, the number of batches and the backed count are never typed into prose; they
  are read from `npm run catalogue -- stats` and `majordomus plan`.
