---
schema: adr/v1
id: adr-0019
kind: adr
title: "Every plate has its code and docs: a derived bar, rendered Markdown and an IDE over its real sources"
status: accepted
date: 2026-12-09
tags:
  - ui
  - ide
  - docs
  - mcp
  - provenance
provenance:
  origin: authored
---

# 19. Every plate has its code and docs

## Context

The owner, on 2026-12-09 (verbatim): "u kazdyho jednoho plate/algorithm by mel byt proklik na
mcp/docs/markdown + LINK INTERACTIVE RHAI IDE WITH HIGHLIGHTED SOURCE CODE WHERE I CAN SEE
DERIVED/INFERED/DYNAMIC/GENERIC/WASM/LEAN4 if possible code in UI/UX/DX frienldy editore ide"
(every plate should link to its MCP tool, its docs as Markdown, and an interactive Rhai IDE with
highlighted source code showing derived, inferred, dynamic, generic, WASM and Lean 4 code where
possible). And on issue korczis/algoglyph#55: "pridej lepsi markdowns.js redered, prolinkovani,
lepsi ide, vse enforce via .ai/rules doctrines adrds" (better rendered Markdown, interlinking, a
better IDE, all enforced through `.ai` rules and ADRs).

Later the same day (verbatim, 19:50): AlgoGlyph should become "a catalogue of what can actually be
computed, composed and verified", not only of what can be seen; a plate without a callable tool
must say so plainly ("not callable via MCP yet"), never hide the gap.

A plate showed a picture. Which code drew it, which of that code a person wrote and which a
generator wrote, what the wasm module exports, and whether an MCP tool computes the same thing
could only be learned by reading the repository.

## Decision

1. **One manifest, derived at build time.** `scripts/lib/vite-sources.mjs` (with the pure
   `src/ide/sources.ts`) walks each live plate's sources: its plate module and the TypeScript it
   imports, its engine and kernel, its sidecar's compiled kernel, the Rust its wasm calls
   (`use` within a crate, entering another crate only from a start), the exports of the module it
   calls (`ag_<prefix>_*`, read from the module's bytes by `src/ide/wasm-abi.ts`), its Rhai
   package, its README or catalogue entry, and the MCP tool files the build emitted for it. It
   writes `sources/manifest.json`, one `sources/plates/<id>.json` per plate and the repository's
   bytes under `sources/files/`. Nothing is listed by hand.
2. **Provenance is derived, never typed.** A plate's own paths are hand-written; a file shared
   by several plates is generic; a file whose header names its generator is derived by it; an
   MCP tool file is derived by `scripts/lib/vite-mcp-routes.mjs`; a module listing is WASM; the
   plate as the tab runs it is dynamic; a Lean 4 file is shown when one exists, and "no proof
   yet" when none does, never a fake.
3. **A code-and-docs bar on every live plate**, from `virtual:code-docs`
   (`src/ide/links.ts` `codeDocsBar`): one link per MCP tool that computes the plate, or the
   plain statement **Not callable via MCP yet**; the docs (the package README, else the
   catalogue entry), rendered; and the code, `#/ide/<plate>`.
4. **`#/ide/<plate>`**: a full-viewport IDE (`src/ide/page.ts`) in the site's Flowbite Pro
   style: the file tree with provenance badges, tabs, CodeMirror with the site's own grammars
   (`src/ide/languages.ts`: TypeScript, Rust, WAT, YAML, Markdown, and the livebook's Rhai), an
   outline, an inspector whose SHA-256 is checked against the build's record, and a run panel in
   which the plate's Rhai package is editable and runs in the lab module (the native runtime
   compiled to wasm) with its own check, beside the native `just capabilities` command that runs
   the same script. Its file, theme, view and maximised editor live in the URL; Escape leaves.
5. **One Markdown renderer** (`marked`, `src/ide/markdown.ts`): code blocks highlighted by the
   same grammars, heading anchors, raw HTML shown as text, and every plate, tool, capability,
   ADR and rule a document names linked to its page. Mermaid fences are diagrams, drawn by Mermaid
   (`src/ide/diagrams.ts`, loaded only when a document has one, `securityLevel: 'strict'`), and
   the docs show the plate's relations as a derived Mermaid figure whose nodes link to their
   plates (2026-12-15, #55).
6. **Served lazily.** The sources stay out of the service worker's precache (`LAZY` in
   `src/core/offline.ts`): a reader's first visit does not download every plate's code.

## Consequences

- The gap is visible: the bar says which plates no tool computes, and the manifest lists them
  (`tools: []`), so the next stream of work, tools for those plates, starts from data.
- The rule `project.plate-code-and-docs` names the bar, the derivation and the gate. The
  browser gate's `ide` section (`scripts/lib/audit-ide.mjs`) runs in verify and in CI before
  every deploy, and against production with `--url`; its negative control on a planted defect (a
  changed source byte, a missing tool file) is part of the evidence.
- Later slices: editable input editors on livebooks (#55), the bar on
  the catalogue cards (a card is one link today), and Lean 4 proofs when the repository has some.
- ADR 0024 (2026-12-09) makes every code and Markdown surface, this IDE's run output and its
  rendered documents' code blocks included, one reused terminal shell (`src/ui/shell.ts`), with a
  "Try it" shell on every Rhai plate's page and on `#/mcp`; rule
  `project.code-surfaces-use-the-shell`.
- 2026-12-15 (#55): the browser gate judges every document the IDE opens
  (`scripts/lib/audit-docs.mjs`): raw Markdown, an undrawn Mermaid figure or a plate, ADR or rule
  named without its link fails it, and its negative control proves each check refuses a planted
  page. Mermaid is the one diagram library; it is not a second Markdown library (ADR 0024).
  Its chunks, megabytes, are written under `assets/diagrams/` and kept out of the offline
  precache like `sources/` (`scripts/lib/vite-diagrams.mjs`, `LAZY`).
- 2026-12-22 (#55): the `#/mcp` arguments and the `#/workflow` request are edited in the JSON view
  (ADR 0024) with completion and marks derived from the tool's published `inputSchema`
  (`src/ui/schema-editor.ts`). No library was added: CodeMirror's completion was already here, and a
  mark is a decoration of its view. The editor advises and the tool stays the only judge.
- 2026-12-23 (#55): the document judge knows every published MCP tool (`sources/names.json` lists
  them) and refuses a tool or a rule alone in a code span that is no link. A livebook's prose is
  rendered by the one renderer, as a document from anyone, and judged by the same judge; its own
  Markdown parser is gone, and `test/ui-shell-boundary.test.ts` refuses another. The arguments field
  (`src/ui/schema-field.ts`) loads the schema editor when the reader comes to it and is a textarea
  where that code does not load; `#/workflow` plans what the planner takes, marked or not.
