---
id: project.capability-coverage
version: 1
kind: rule
title: Every capability is tested, documented, routed, explained, an MCP tool, a JSON API, on the landing and budgeted, and every algorithm folder can be tried over MCP
description: A derived matrix has one row per capability, lab and algorithm folder and a column per item of the done list; a column never gets more gaps than its ceiling, and a column that does not apply to a row kind says why.
statement: Keep `node scripts/capability-matrix.mjs --check` green (the landing cell of a tool with a live entry is held by the derived facet try-mcp, from: served-tools, never by a tag): every capability of public/capabilities.json and every lab of catalogue/labs.yaml has a cell for tests, docs, route, ui, mcp, api, landing and perf, every folder under algorithms/ has an mcp-tool cell that holds when a served capability names it (a Rhai cell.origin.path, a Rust catalogue; never a similar name) or carries its one-line reason in config/algorithm-mcp-reasons.txt (a missing or stale reason fails), a column that does not apply to a row kind is a not-applicable cell whose reason the config holds, each proving one epistemic state (DECLARED, IMPLEMENTED, TESTED, VERIFIED, ENFORCED, DEPLOYED) as a numerator and denominator linked to its evidence, never a percentage; a new gap past a column's ceiling in config/capability-coverage.yaml fails, a ceiling is lowered in the change that closes a gap, and docs/CAPABILITY-COVERAGE.md, docs/capability-coverage.svg and public/capability-coverage.json are regenerated, never edited, and trunk-owned (rule project.trunk-derived, ADR 0035): every CI build writes them before this gate, so the gate judges the derivation of the tree it builds, a package pull request never carries them, and a derive pull request refreshes main's copies.
status: active
class: blocking
depends_on: [project.derived-facts@1]
tags: [coverage, derived, testing]
---

# Rationale

The owner's done list (tested, documented, on Pages, covered, explained in the UI, an MCP tool, an
API, on the landing) was a sentence. A sentence is not measured, so capabilities shipped with a
cell missing and nobody could say how many (review 2026-12-10).

# Required behaviour

- Rows and cells are derived; the only typed numbers are the ceilings in `config/capability-coverage.yaml`,
  each with the reason the remaining gaps are open.
- A ceiling only falls. A new capability or lab arrives with every cell, or the ceiling is raised
  in a change that says why (an issue, not silence).
- Rows and columns are data (`rows` and `columns` of the config, each column a `state` and a `source` kind); a new source kind (the contract and proof maturity of the universal algorithm contract) is a kind in the script and a line in the config, not a second matrix.
- The matrix also counts every live plate without an `interaction`, with or without a capability, against the ceiling `plates.interaction`; what each plate takes is derived for all of them (rule `project.catalogue-integrity`).
- Latency is never stored (it depends on load); the performance column holds load-independent measures: the main-thread budget suite covering the row and the bytes its folder ships to the main thread: the plate module and every module it imports from the folder, eager files and the `.rhai`, derived from the site's `import.meta.glob` patterns (`scripts/lib/shipped-bytes.mjs`, `test/shipped-bytes.test.ts`, and a planted oversized plate module in `--negative-control`); README, i18n, tests and lazy JSON data never count.
- **Every algorithm folder can be tried over MCP, or says why not.** The `algorithms` row source
  has one row per folder (ADR 0021). Its `mcp-tool` cell holds when a served capability belongs to
  the folder, read from data the registry owns: a Rhai package's `cell.origin.path`
  (`algorithms/<folder>/algorithm.rhai`), a Rust kernel's `catalogue` (its origin names only the
  crate). When a folder's README names its capability in front matter, the registry must agree.
  A folder without a tool has one line in `config/algorithm-mcp-reasons.txt` (`<folder>: <reason>`) or owes its package in `config/algorithm-completeness.yaml`,
  printed on every run; a folder with neither, and a reason for a folder that has a tool or no
  longer exists, fail. The ceiling is the count of those lines and only falls (issue #92).
- **Every tool belongs to an entry, or says why not** (issue #92). A tool's entries are those the
  registry names, by the same link: a Rhai `cell.origin.path`, a Rust `catalogue`. An entry whose
  plate does not call the tool lists it in `also_served`, so the link is checked from both sides. The
  last segment of a capability's id is never a link. A tool that names no entry has one line in
  `config/tool-entry-reasons.txt` (`<capability>: <reason>`), printed on every run. The reason of
  a tool that runs a whole lab is derived, with the count of the lab's entries that have no tool of
  their own, and may not be written. A tool with
  neither, and a reason for a tool that names an entry or is not served, are refused.
- **Every comparison lab can be called, or says why not** (issue #68, ADR 0038). A lab's `mcp` and
  `api` cells hold when a served capability's `cell.origin.lab` names it. Any other lab has one line
  in `config/lab-mcp-reasons.txt`, `<lab>: TypeScript only: <entries>. <why>`, whose entries are
  exactly the live ones with neither a package nor a compiled kernel (`scripts/lib/lab-tools.mjs`).
- **The landing column is held by a derived facet, never by tags.** A capability reaches the
  landing page through the facet **Try it over MCP** (`try-mcp` in `catalogue/facets.yaml`,
  `from: served-tools`, issue #98): its members are computed by `loadFacets`
  (`scripts/lib/catalogue.mjs`) from the same link as the `mcp-tool` column (`entryTools` in
  `scripts/lib/algorithm-tools.mjs`: a Rhai `cell.origin.path`, a Rust `catalogue`), restricted to
  live entries, and each card links its plate (`#/p/<id>`) and its tool (`#/mcp?tool=<name>`).
  A new tool with a live entry therefore holds its landing cell with no edit; the `landing`
  ceiling counts only the capabilities that link no live entry, and falls when one gains a plate.
- **"Callable N of M" has one source and never falls** (issue #56). M is the live entries; N is
  those whose own computation a served tool answers: the members of the `served-tools` facet, so a
  lab's tool that also runs an entry does not count. The landing's card (`src/core/facts.ts`), the
  README's `counts` region and `docs/CAPABILITY-COVERAGE.md` read that facet.
  `node scripts/capability-matrix.mjs --callable` compares N with the same link read from the commit
  the change starts from (`scripts/lib/callable.mjs`; no typed floor) and fails, naming the lost
  entries, when N is lower; a base it cannot read is exit 2, never a pass.
- **The matrix is read where it is shown.** `public/capability-coverage.json` (with each column's
  ceiling and its reason) is the one source of the site's `#/coverage` page (`src/capability-coverage/`,
  issue #75: a table per row kind, the gaps of a column as a filter, each cell's evidence in a modal
  that Escape closes, all in the URL; linked from the sidebar and the landing's WebMCP section) and of
  the README's `capability-coverage` region (`scripts/build-readme.mjs`: `docs/capability-coverage.svg`
  and one line per column, refused when stale by `--check`). Neither types a count.
- **Not applicable is a reason.** `not_applicable` in the config pairs row kinds with the columns
  that do not judge them and says why; such a cell is neither a hold nor a gap, and every run
  prints the reasons.
- `--negative-control` proves a new gap in each column is refused; that a lab with neither a tool nor
  a reason, a stale reason and a reason listing other entries than the measured ones are refused; and that a folder with no tool
  and no reason, a stale reason (a folder with a tool, a folder gone) and a README naming a
  capability that does not name its folder are refused; that a tool with no entry and no reason, a tool
  that only has the name of an entry, and a stale reason of a tool are refused; and that without the derived facets the
  `landing` column exceeds its ceiling, so the facet is what holds those cells.

# Failure behaviour

The gate exits non-zero; the failing columns and rows are printed. It is fixed by closing the gap.

# Verification

`node scripts/capability-matrix.mjs --check`, `--callable` and `--negative-control`; `test/callable.test.ts` proves
the callable gate on a fixture repository (a fall, a rise, a retired entry, an unreadable base);
`test/capability-coverage-page.test.ts` proves the page's route, state and counts and the README region, the browser gate's `coverage` section (`scripts/lib/audit-capability-coverage.mjs`) drives the page; `test/capability-matrix-algorithms.test.ts` proves the folder links and each refusal on fixtures, and
runs both on the repository; `test/lab-tools.test.ts` does the same for the labs; `test/facets.test.ts` proves the derived facet's members and each
refusal of `loadFacets`, and the browser gate's `facets` section opens the facet on the landing
page, in the sidebar and at `#/try-mcp`, and every member's plate and `#/mcp` link.
