---
id: project.capability-coverage
version: 1
kind: rule
title: Every capability is tested, documented, routed, explained, an MCP tool, a JSON API, on the landing and budgeted
description: A derived matrix has one row per capability and lab and eight columns; a column never gets more gaps than its ceiling.
statement: Keep `node scripts/capability-matrix.mjs --check` green: every capability of public/capabilities.json and every lab of catalogue/labs.yaml has a cell for tests, docs, route, ui, mcp, api, landing and perf, each proving one epistemic state (DECLARED, IMPLEMENTED, TESTED, VERIFIED, ENFORCED, DEPLOYED) as a numerator and denominator linked to its evidence, never a percentage; a new gap past a column's ceiling in config/capability-coverage.yaml fails, a ceiling is lowered in the change that closes a gap, and docs/CAPABILITY-COVERAGE.md and public/capability-coverage.json are regenerated, never edited.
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

- Rows and cells are derived; the only typed numbers are the ceilings in `config/coverage.yaml`,
  each with the reason the remaining gaps are open.
- A ceiling only falls. A new capability or lab arrives with every cell, or the ceiling is raised
  in a change that says why (an issue, not silence).
- Rows and columns are data (`rows` and `columns` of the config, each column a `state` and a `source` kind); a new source kind (the contract and proof maturity of the universal algorithm contract) is a kind in the script and a line in the config, not a second matrix.
- Latency is never stored (it depends on load); the performance column holds load-independent measures: the main-thread budget suite covering the row and the bytes its folder ships to the main thread: the plate module and every module it imports from the folder, eager files and the `.rhai`, derived from the site's `import.meta.glob` patterns (`scripts/lib/shipped-bytes.mjs`, `test/shipped-bytes.test.ts`, and a planted oversized plate module in `--negative-control`); README, i18n, tests and lazy JSON data never count.
- `--negative-control` proves a new gap in each column is refused.

# Failure behaviour

The gate exits non-zero; the failing columns and rows are printed. It is fixed by closing the gap.

# Verification

`node scripts/capability-matrix.mjs --check` and `node scripts/capability-matrix.mjs --negative-control`.
