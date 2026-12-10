---
id: project.capability-coverage
version: 1
kind: rule
title: Every capability is tested, documented, routed, explained, an MCP tool, a JSON API and on the landing
description: A derived matrix has one row per capability and lab and seven columns; a column never gets more gaps than its ceiling.
statement: Keep `node scripts/coverage-matrix.mjs --check` green: every capability of public/capabilities.json and every lab of catalogue/labs.yaml has a cell for tests, docs, route, ui, mcp, api and landing, derived from the repository; a new gap past a column's ceiling in config/coverage.yaml fails, a ceiling is lowered in the change that closes a gap, and docs/COVERAGE.md and public/coverage.json are regenerated, never edited.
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
- `--negative-control` proves a new gap in each column is refused.

# Failure behaviour

The gate exits non-zero; the failing columns and rows are printed. It is fixed by closing the gap.

# Verification

`node scripts/coverage-matrix.mjs --check` and `node scripts/coverage-matrix.mjs --negative-control`.
