---
id: project.plate-code-and-docs
version: 1
kind: rule
title: Every live plate has a code-and-docs bar whose links resolve, and every source it shows has a derived provenance
description: Each live plate's page links its MCP tools (or says plainly that none computes it yet), its rendered docs and its IDE; the IDE shows the plate's real sources, byte for byte the repository's, each with the provenance the build derived; and the browser gate proves it on every Rhai plate and one plate per wing.
statement: Derive each live plate's sources, provenance, docs and tools at build time (scripts/lib/vite-sources.mjs, src/ide/sources.ts), never from a hand-kept list; show on every live plate the bar src/ide/links.ts codeDocsBar derives (an MCP link per emitted tool, or "Not callable via MCP yet", the docs and #/ide/<plate>); serve each source's bytes as the repository holds them and refuse a build whose plate names a tool it did not emit; and keep the unit tests and the browser gate's ide section green in verify, in CI before every deploy and against production.
status: active
class: blocking
depends_on: [project.derived-facts@1, project.ui-quality-gate@1, project.capability-contract@1]
tags: [ui, ide, docs, mcp, provenance]
---

# Rationale

The owner asked, on 2026-12-09, for every plate to lead to its MCP tool, its docs and an IDE
with its highlighted source, showing which code is derived, dynamic, generic, WASM or Lean 4
(ADR 0019; korczis/algoglyph#55), and for the gap to be shown: a plate no tool computes says
so. A bar or an IDE fails quietly: a link to a tool file the build never wrote, a
"hand-written" badge on a generated file, a source that differs from the repository, a docs
link to nothing. Each is named here as a defect.

# Required behaviour

- **Derived.** Which files a plate shows, their provenance, its docs file and its tools come
  from the build's walk of the repository (`sourcesBuild`), the registry
  (`public/capabilities.json`) and the bundle's own `mcp/tools/*.json`. No list of plates,
  files or tools is typed by hand.
- **The bar.** Every live plate's page shows `[data-code-docs]` with one `mcp` link per tool
  in its record, or one `mcp-none` statement reading "Not callable via MCP yet" when it has
  none; a `docs` link to `#/ide/<plate>?file=<docs>` and a `ide` link to `#/ide/<plate>`. On a
  phone the toolbar's More menu holds the bar, and the page links each tool under the picture.
- **The bytes.** Every file under `sources/files/` is the repository's file byte for byte, and
  its SHA-256 is in the plate's record; the IDE checks it and its Copy button copies it.
- **Provenance.** Hand-written, generic, derived (by the generator its header names), WASM,
  dynamic and Lean 4 ("no proof yet" when there is none) are decided by the derivation alone.
- **No dangling tool.** The build fails when a plate's record names a tool whose file it did
  not emit.
- **Rendered, drawn and linked** (korczis/algoglyph#55). A document the IDE shows, and a livebook's
  prose, is HTML from the one renderer: no heading, fence, link or strong span left as Markdown text; every Mermaid
  fence, and the plate's relations as a derived figure, drawn by Mermaid (`src/ide/diagrams.ts`,
  `securityLevel: 'strict'`), a related plate's node a link to its page, a diagram that does not
  parse kept as its source with a note; and every plate, MCP tool, ADR and rule the prose names
  linked to its page at least once.
- **The repository's documents are pages** (korczis/algoglyph#55). Every ADR, every project rule and every
  Markdown file of `docs/` has a page in both languages, found in the tracked tree and rendered by the one
  renderer inside the papers' frame (`scripts/lib/records.mjs`), with its address from one function
  (`src/ide/records.ts` `recordHref`), its canonical address, its entry in the sitemap and its place in
  `docs/`. An ADR, a rule or a document named or linked anywhere leads to that page, not to GitHub. The
  text stays in English, and its Czech page says so. A document names a machine, an account or a private
  repository by its role; the build refuses one that holds a private address, a home folder or a service's
  unit (`scripts/lib/private-text.mjs`, `test/records.test.ts`).

# Failure behaviour

A missing bar, a bar link that does not resolve, a tool file not served, docs that render no
heading, a source not highlighted, an integrity other than `match`, a copied text that differs
from the repository's, a Rhai package whose run differs from its tool's reference, or an axe
violation or overflow in the IDE fails the browser gate, and the deploy waits for it. So does
a document with raw Markdown, an undrawn Mermaid figure or a name without its link
(`scripts/lib/audit-docs.mjs` `judgeDoc`), in the IDE, in a livebook and on a page of `docs/`.

# Verification

- `test/ide-sources.test.ts`, `test/ide-wasm-abi.test.ts`, `test/ide-languages.test.ts`,
  `test/ide-links.test.ts`, `test/ide-model.test.ts`: the derivation on a fixture tree and on
  the repository, the wasm reader, the grammars, the bar, the linker, the renderer.
- `test/records.test.ts`: which file has a page, its head, its links from where it lies, and that the app,
  the papers and the judge name the same address; `node scripts/papers.mjs --dist dist`: every page of
  `docs/` opened in a browser, with a link taken away from one of them refused.
- `node scripts/audit-ui.mjs --only ide` (in the whole gate of `scripts/verify-all.sh` and CI's
  sharded browser gate; `--url https://korczis.github.io/algoglyph/` after a deploy): every
  Rhai plate and one plate per wing, as `scripts/lib/audit-ide.mjs` describes.
- Negative control: the same section on a copy of `dist/` with one source byte changed and one
  tool file removed fails on both (`--dist <copy> --ide-sample quicksort,heapsort`).
- Negative control of the document judge, on every run of the dark desktop pass
  (`scripts/lib/audit-docs.mjs` `negativeControl`): planted pages with raw Markdown, one with an
  undrawn diagram, one naming a plate and one naming a tool in code without a link are each refused by their check, and a
  clean page by none; in the IDE a planted diagram that does not parse is reported as unparsed,
  and the theme toggle draws the figures again in each theme.
