---
schema: adr/v1
id: adr-0015
kind: adr
title: "Livebook-first executable knowledge: algorithm packages, Smart Cells and live documents"
status: accepted
date: 2026-12-08
tags:
  - runtime
  - capabilities
  - wasm
  - rhai
  - livebook
provenance:
  origin: authored
---

# 15. Livebook-first executable knowledge

## Context

On 2026-12-08 the owner asked for AlgoGlyph to become a computational laboratory in the manner of
Elixir Livebook, not Jupyter: documents a reader can read as Markdown and run in the page, Smart
Cells derived from real capabilities rather than hand-built per algorithm, reactive evaluation
with honest stale state, branching sections, runbooks with checkpoints and approvals, and sharing
through GitHub Gists. It had to stay a static GitHub Pages site: no backend, no Elixir runtime, no
arbitrary Python or JavaScript execution. The owner also asked for a convention: every algorithm
is one Rhai file that becomes a capability, runs in Rust and in the browser through WebAssembly,
and gets its README, its visualisation and its place in the UI by derivation.

What existed: ADR 0013's capability contract (`Capability` trait, `Registry`, HTTP, MCP and Rhai
transports, `public/capabilities.json`), two Rust capabilities (`algoglyph.pathfinding.compare`,
`algoglyph.filter.one-euro`), the typed flow editor (ADR 0011) and browser persistence for a
reader's own data (ADR 0010). There was no way to add a capability without writing Rust, and no
document that runs.

## Decision

1. **An algorithm package is one Rhai file.** `algorithms/<name>/algorithm.rhai` is a capability
   with id `algoglyph.<name>`; nothing lists the packages, the runtime's build script finds them by
   that path (`crates/algoglyph-runtime/build.rs`). The script carries:
   - a leading `//!` block: `# Title`, then the summary paragraph, then reading notes;
   - `fn example()` (required): the reference request; the input schema, the parameters and their
     defaults are inferred from it;
   - `fn run(input)` (required): one map in, one map out;
   - `fn check(input, output)` (optional): an invariant computed apart from `run`; a package whose
     own example fails it is refused at load;
   - `fn meta()` (optional): what cannot be inferred: `entry` (the catalogue entry), `version`,
     per-parameter hints (`min`, `max`, `step`, `unit`, `label`, `options`, `max_items`, `type`,
     `help`; any other key is refused as a typo), more `examples`, `views`.

   `ScriptCapability` (`crates/algoglyph-runtime/src/script.rs`) checks every request against the
   inferred schema before the script sees it, with the same refusal classes on every transport,
   and runs the script in a bounded engine (operation and depth limits, no clock, no randomness,
   no modules, no I/O), so a package is deterministic and cannot reach outside its request. The
   registry holds packages beside the Rust capabilities; HTTP, MCP, Rhai and the CLI serve them
   unchanged. A package installed at run time takes the id `user.<name>`; `Registry::install`
   refuses an unsound package (`invalid_package`) or a taken name (`name_in_use`) and is
   idempotent for the same source digest.
2. **Everything else is derived from the file.** `just algorithms readme` writes
   `algorithms/<name>/README.md`: front matter (id, title, summary, entry, contract digest,
   source digest, parameters, views), the parameters table, the result of the reference request,
   the views and how to run it on every interface. `--check` refuses a stale README in CI.
   `just algorithms new <name> --entry <id> --title <t>` scaffolds a package.
3. **A Smart Cell card per capability.** `cell::card` (`crates/algoglyph-runtime/src/cell.rs`)
   derives, for every capability, Rust or Rhai alike: its origin (Rust crate and version, or the
   package path, source digest and whether it has a check), `contract_digest` (SHA-256 of the
   canonical descriptor), its parameters (from the schema, the reference request and the hints,
   points and enumerations included) and its views, inferred from the shape of the reference
   result (`compare`, `readouts`, `chart`, `points`, `grid`, `table`, `list`, `value`). The card is
   embedded as `cell` in each entry of `public/capabilities.json`. The page builds a cell's
   controls and output from the card and nothing else: no algorithm has its own UI code.
4. **One lab module in the browser.** `crates/algoglyph-lab` compiles the registry (both Rust
   capabilities and every package) with the Rhai engine to `src/wasm/algoglyph_lab.wasm`, which
   imports nothing. Its ABI is one JSON request in, one envelope out (`ag_lab_input`, `ag_lab_run`,
   `ag_lab_output`, `ag_lab_contract`), with the operations `manifest`, `invoke` (with the
   capability's own check), `eval` (a Rhai cell with the values it reads in scope, its prints and
   its inferred views), `describe`, `install` and `views`. `scripts/wasm.sh` writes its SHA-256
   beside it; that digest is the execution environment every result records. A cell is bounded
   by the engine's operation limit and by a memory cap with a worker restart: the module is
   linked with a 1 GiB maximum memory, a script that grows a value without end traps there, and
   the worker that trapped ends and is replaced, never reused. Rhai's own string, array and map
   size limits are deliberately not set: with any of them set the engine measures the whole value
   on every write, which made ordinary scripts quadratic.
5. **AlgoGlyph Live Markdown.** A document is Markdown, readable in any editor and diff
   (`livebooks/<id>.livemd`, schema `algoglyph.livebook/v1`):
   - a header comment names the schema, id and kind (`livebook` or `runbook`); `#` is the title;
     `##` headings are sections;
   - a cell is a comment `<!-- algoglyph:{"cell":"<id>","kind":…} -->` followed by one fenced
     source; ids are stable lowercase identifiers;
   - a comment before a section makes it a branch (`{"branch":"<parent section>"}`) or a runbook
     step (`{"step":{"approval":…,"retries":…}}`);
   - the lock comes last (`<!-- algoglyph:lock {…} -->`): each capability's version, contract
     digest and source digest, and on export the lab digest.

   `src/livebook/format.ts` is the one parser and the canonical serializer; every shipped document
   is canonical, byte for byte. An Elixir Livebook file opens read-only: its sections, branches
   and prose are kept, and its Elixir cells become `foreign` cells that do not run here. That is
   the whole of the compatibility; AlgoGlyph files are not Elixir Livebook files.
6. **Cell kinds.** `input` (JSON values), `smart` (a capability call; `bind` maps request fields to
   other cells' values), `rhai`, `assert` (Rhai returning a boolean or a map of booleans),
   `package` (an algorithm package installed in this session as `user.<id>`), `notebook` (a
   runbook action that runs a shipped livebook whole) and `foreign`.
7. **Dependencies are inferred and checked.** A Rhai cell reads the cells it names (identifiers
   outside strings and comments), a Smart Cell the cells its bindings name and the package of a
   `user.*` capability; `uses` adds a name inference cannot see. A cell may read only an earlier
   cell, in its own section's line or in its own branch; a branch starts from its parent section
   and nothing outside it reads its cells. `src/livebook/graph.ts` refuses a later cell, a missing
   cell, a cell inside another branch, a branch of a branch, each with a message naming both ends.
8. **Fingerprints decide what is current.** A cell's fingerprint is the SHA-256 of its definition
   (kind, source, capability, version, bindings), its capability pin (contract version, contract
   digest, source digest), the lab digest and the fingerprints of what it reads. A result belongs
   to one fingerprint. A cell is `not_evaluated`, `ready`, `running`, `evaluated`, `stale` (a
   result for another fingerprint: shown, labelled, never evidence), `blocked` (a diagnostic, a pin
   mismatch, an untrusted import, an approval not given, or a cell it reads failed), `failed` or
   `cancelled`. Changing a cell makes exactly it and what reads it stale; evaluating runs only what
   has no result for its fingerprint, unless the reader asks to re-evaluate. Every result says
   whether it was computed now or read from this browser's cache.
9. **A worker per lane.** The main line and each branch run in their own Web Worker with their own
   lab instance (`src/livebook/worker.ts`, `client.ts`): a branch runs beside the main line, a
   failure inside it stays inside it, and the page's thread never runs a computation. Cancelling
   ends the worker; the next evaluation starts a fresh one and installs the session's packages
   into it again.
10. **Document, session, evidence.** The document says what should run and travels; the session
    (`src/livebook/session.ts`) holds what did run, in this tab; the evidence
    (`algoglyph.evidence/v1`) records every cell's status, origin, capability and version,
    contract and source digests, input and output digests, own check and assertions, timing and
    the lab digest. Results are kept in IndexedDB by fingerprint and drafts by document
    (`src/livebook/store.ts`); reopening a document shows as cached exactly the results whose
    fingerprints still match. A shared document never carries a session or a result. Stored
    results are bounded and drafts are not, and a lock of another lab build shows a notice
    (ADR 0036).
11. **Gists, pinned and previewed.** Importing a public gist needs no account: the page reads one
    revision from GitHub's API and the link pins that revision and the SHA-256 of the text
    (`#/book/gist/<id>/<revision>?digest=sha256:…`); a link whose text differs is refused. An
    imported document is a preview: every cell is blocked until the reader trusts it in that tab.
    Publishing is manual (copy or download, create the gist, paste its address back for the pinned
    link); the page never asks for or keeps a token.
12. **Runbooks have no more power than livebooks.** A runbook's sections are steps run in order:
    preconditions (assert cells with role `pre`), actions, postconditions (role `post`). Every
    action is a side-effect-free computation in the tab, so a step is idempotent by construction
    and needs no rollback; `retries` (0 to 5) repeat a step whose action or postcondition did not
    hold. A step with an `approval` waits until the reader approves it in the tab; an approval is
    never read from or written to a document, so an imported runbook cannot approve itself.
    `src/livebook/runbook.ts` returns a report (`algoglyph.runbook-report/v1`: outcome, each step's
    status, attempts and reason, and the session's evidence), downloadable as Markdown.
13. **The demonstration.** `livebooks/pathfinding-laboratory.livemd` computes Dijkstra against A*
    with `algoglyph.pathfinding.compare` on a map cell, replays both searches' traces, measures
    what the heuristic saves, checks both answers against breadth-first search (a package written
    apart from the kernel), closes the opening in a branch and runs h = 0 in another.
    `livebooks/pathfinding-verification.livemd` is the runbook that runs it whole behind an
    approval and reports.

## Differences from Elixir Livebook

- No arbitrary code: a cell calls a capability the site ships, a package the document installs,
  or Rhai in a bounded engine. There is no Elixir runtime and no access outside the tab.
- Branches are workers over one lab module, not BEAM processes; they share no memory with the
  main line, and their values cross by copy.
- No runtime memory survives a reload: what is restored is results by fingerprint. A computation
  whose result was not kept runs again.
- No collaborative editing and no server: a session belongs to one tab.

## Limits

- Notebook evaluation has its own cell graph and session (`src/livebook/graph.ts`,
  `session.ts`); it does not run on the flow editor's `FlowStore` and typed DAG
  (`src/flow/`). Both reach the same capabilities through the same registry, but a livebook cell
  that contains or references a flow workflow does not exist yet; it is the next step, and until
  it lands the two are siblings over one registry, not one engine.
- Lifted: a service worker (`src/sw.ts`, docs/ARCHITECTURE.md#offline) precaches the whole build,
  the lab module included, so a cold reload of `#/book` works offline (the browser gate's
  `offline` section reloads it with the network off).
- The lab module is about 3.6 MB (about 0.9 MB gzipped). It is loaded only on `#/book` routes,
  never with the catalogue.

## Alternatives rejected

- **Jupyter and `.ipynb`.** JSON documents are unreadable in a diff, and their kernels need a
  server or a Python runtime in the page.
- **Pyodide or another in-page interpreter.** Tens of megabytes, arbitrary code, and a second
  implementation of every algorithm beside the Rust and Rhai ones.
- **An Elixir or Phoenix backend running real Livebook.** The site is static on GitHub Pages
  (ADR 0002); a hosted runtime would execute strangers' code and cost a service to operate.
- **A UI per algorithm.** It would drift from the contract; the card derives controls and views
  from the contract and the reference result instead.

## Consequences

- Adding an algorithm that needs no Rust is one Rhai file; its README, manifest entry, Smart Cell
  (`#/book/cell/algoglyph.<name>`) and its CLI, HTTP, MCP and Rhai interfaces follow.
- The runtime takes the kernels with `default-features = false` and the schemas feature; a new
  Rust kernel must be added to that feature to reach the registry.
- Rule `project.algorithm-package` enforces the package convention and the derived artefacts;
  `test/livebook.test.ts` runs the shipped documents on the real lab module in Node, and the
  browser gate's `book` section (`scripts/audit-ui.mjs --only book`) runs them in Chromium.
