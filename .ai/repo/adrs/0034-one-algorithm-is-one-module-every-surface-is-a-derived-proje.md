---
schema: adr/v1
id: adr-0034
kind: adr
title: One algorithm is one module: every surface is a derived projection of its folder
status: proposed
date: 2026-12-10
tags:
  - catalogue
  - layout
  - derived
  - rust
  - mcp
provenance:
  origin: authored
---

# 34. One algorithm is one module: every surface is a derived projection of its folder

## Context

The owner, on 2026-12-10 (verbatim): "ja bych chtel aby kazdy jeden algorithmus byla jedna slozka,
s manifestem, markdownem, rhaimem, meta, testem, leanem, rust implemnetaci, rust matte, aby vse pak
slouzilo k tomu aby bylo derived/infered/dynamic/generic napojene do ui/markdowns/ui/ux/dx/just/github/pages
- aby to bylo napojene na flow/intents/wasm/intents/ide/majordomus/lean", processed "po deseti",
and then: "nebylo by dobre mit kazdy jeden algoritmus jako ^^^^ splnujici moduk, one mcp tool,
oneendpoint, etc, ..." (every algorithm one folder with its manifest, Markdown, Rhai, meta, tests,
Lean, a Rust implementation and a Rust check; everything derived into the UI, docs, just, GitHub and
Pages, and wired to the flow, intents, wasm, the IDE, Majordomus and Lean; ten at a time; and each
algorithm one module meeting all of that, with one MCP tool, one endpoint, and so on).

ADR 0021 gave every algorithm its folder and listed its parts, with Rust as one of three alternative
implementations. Measured on main (fe33e41d): 99 folders, 35 with Rhai, 4 with a contract
(bayes-update, binary-search, euclid-gcd, quicksort), 22 with Lean, 65 with a plate, none with
`rust/`; 447 live algorithms, of which 382 are not yet in folders (config/algorithm-folders-baseline.txt);
136 sorting kernels in `crates/algoglyph-kernels/src/sorting/algorithms/`. Several surfaces are
already derived from a folder: the Rhai package (crates/algoglyph-runtime/build.rs), the Lean
modules (lakefile.lean, `Glob.submodules`), the flow block (src/flow/packages.ts), the IDE file set
(src/ide/sources.ts), the plate route (src/registry.ts) and the MCP tool (`Registry::builtin`).
Others are missing: a Rust module, a JSON endpoint and OpenAPI on Pages (`openapi.json` answers 404
on production; only `mcp/tools/<name>.json` is published), a link to an intent, and a per-folder
view of what a module still lacks (PR #94 adds the first column of it, an MCP tool per folder).

## Decision

1. **The module contract.** One folder `algorithms/<id>/` is one algorithm module. Each of its
   surfaces is a projection derived from the folder, exactly one of each, and none comes from a
   hand-written list:

   | Projection | Derived by |
   |---|---|
   | README | the authored entry plus its derived region (ADR 0021 §2) |
   | manifest | `just algo sync` |
   | contract, cases, oracle | `scripts/contract.mjs`, `src/contract/<id>.mjs` (ADR 0031, 0032) |
   | Rhai package | the runtime's build.rs |
   | Rust module | a new build.rs scanning `algorithms/*/rust/lib.rs` (point 2) |
   | Lean | the lake glob, plus `cases.lean` from the contract |
   | one MCP tool `algoglyph_<id>` | the runtime registry: stdio, WebMCP, `POST /mcp` |
   | one JSON endpoint with its OpenAPI path | the lab's `openapi` op, emitted into Pages (point 4) |
   | one flow block | the manifests' glob in src/flow/packages.ts |
   | one IDE file set | src/ide/sources.ts |
   | one route `#/p/<id>` | src/registry.ts |
   | one row of the coverage matrix | scripts/capability-matrix.mjs (PR #94's `algorithms` rows) |

2. **The Rust part.** One new crate, `crates/algoglyph-algorithms`, whose build.rs scans
   `algorithms/*/rust/lib.rs` and writes `OUT_DIR/folders.rs`: one `#[path]`-mounted module per
   folder and a static table of id, entry point, schemas and embedded `cases.json`. Nothing is
   committed, so nothing goes stale; no workspace member per folder (about 450 would multiply CI
   cost). A folder's Rust exports `run(Input) -> Result<Output, Refusal>` over serde types whose
   JSON Schema a runtime test requires to equal the capability's `input_schema` and
   `output_schema`, with the same refusal codes. The schema's `rust` part counts `lib.rs` only.
   The runtime registers the table with one line; a folder keeps one capability id whose
   implementations sit inside it, served by the Rhai while one exists (the IDE's editable source
   and the certified behaviour do not move) and by Rust otherwise; the lab's invoke request gains
   an `implementation` choice for parity runs. Everything reaches the browser through the lab
   module; no new wasm export.

3. **The Rust check.** The contract's independent oracle (ADR 0031) judges the Rust output over the
   folder's `cases.json`, and the Rust answer must equal the Rhai answer where both exist: two
   implementations, one contract. It runs in `cargo test -p algoglyph-algorithms` (every case's
   expectation, with a doctored case as negative control) and in `scripts/mcp-contract.mjs` with a
   Rust output doctored by the oracle's `contradict`. A folder with no contract can show only that
   Rust agrees with Rhai: TESTED, never VERIFIED (ADR 0032).

4. **One endpoint on Pages.** The runtime's OpenAPI document moves out of the native-only HTTP
   server into a lab op; the Pages build emits `openapi.json`, and the service worker answers
   `POST api/<id>` beside `POST /mcp`, with the native server's bytes.

5. **Gaps are data and only shrink.** `config/algorithm-module-gaps.yaml` maps each projection to
   the folders that lack it, each with its reason, generalising PR #94's reasons file. An unlisted
   gap is refused, a listed folder that now holds the projection makes the file stale, and
   `just algo check <id>` prints the module's row, one line per projection. A new live algorithm is
   never added to the gaps file: it carries every projection from its first commit (owner answer,
   below); the file lists only the folders that existed when it was seeded. Rust and Lean are not
   added to `required: [live]`: that would push the folders that conform today out of the folder
   ratchet; the gaps file carries them instead. A missing part is reported, never stubbed (rule
   `project.no-fake-science`); a tool may write the derived binding `rust/contract.rs`, never
   `lib.rs`.

6. **Intents.** A folder may name the intent it serves (`intent: <id>` in its front matter,
   carried into the manifest with a derived `[majordomus]` block naming its paths and its tool);
   the supervision job validates the name against `majordomus intents`.

7. **Builds and batches.** Rust is built only in CI or through `majordomus offload`, never on a
   developer machine; no build host is named in this repository. The work lands in batches: the
   crate with euclid-gcd first, then the other contracted folders, then Rhai folders by ten, then
   the sorting kernels by twenty to thirty, then plate-only folders, each after its `cases.json`.
   `scripts/algo.mjs` gains `scaffold-rust`, `next <projection> [--batch N]` and `parity <id>`.

## Alternatives rejected

- **A workspace member per folder.** About 450 crates, each with its own build and test target:
  CI time and lockfile churn far beyond the value.
- **Growing algoglyph-kernels.** It builds `algoglyph_kernels.wasm` for the plates with its own
  sorting build.rs; mixing the module table into it couples two release surfaces.
- **Rust and Lean required for live at once.** It would fail every conforming folder the same day;
  the gaps file reaches the same end one batch at a time and shows the distance.
- **Rust serving the tool where Rhai exists.** It would change certified answers and detach the
  IDE's editable source from what the tool runs.

## Consequences

- Every new live algorithm is born with its row: each projection it lacks is a listed gap with a
  reason, visible in the matrix and in `just algo check`.
- The certification decision for about 450 tools must be derived from the contract's oracle rather
  than written by hand in `mcp-certificates-core.mjs`.
- The lab module grows with every Rust folder; `wasm.sh` gains a byte ceiling.
- Deep equality between implementations needs a declared comparison for floats and for traces that
  may legitimately differ; the contract states it.
- `public/capabilities.json` is regenerated off the developer machine for every Rust change.
- Both questions this record left to the owner are answered (see "Owner answers" below): Rhai
  serves where both exist, and a new live algorithm carries every projection from its first commit.

## Owner answers

Asked in session 562812bc-4597-441a-bc4d-bd500185d7f9 on 2026-12-10: (1) where a folder holds
both a Rhai and a Rust implementation, which one serves its tool; (2) must a new live algorithm
carry every projection from its first commit. Answered by the owner in that session on
2026-12-10, about 19:55 CET, verbatim: "Rhai serves, every projection from first commit".
Point 2 (Rhai serves while one exists) and point 5 (a new live algorithm is never added to the
gaps file) record these answers. The record's status stays proposed until the owner sets it.
