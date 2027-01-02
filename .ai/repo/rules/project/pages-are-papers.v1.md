---
id: project.pages-are-papers
version: 1
kind: rule
title: Every contracted algorithm and every post is published as a paper, and its proofs are on the page
description: The build writes one static page per contracted algorithm and per post with an abstract, introduction, definitions, method, complexity, theorems with their Lean statements, evaluation, limitations, reproducibility and references, all derived from the package; a missing section is refused unless a shrink-only list names it.
statement: Derive a paper only from its package (scripts/lib/papers.mjs) and write its text only in the package or in content/blog/; prove at least one theorem about a new algorithm and every reference case of it in Lean; cite every reference of a post by number; never add an entry to config/papers.yaml; and keep `node scripts/papers.mjs`, its `--negative-control` and its `--dist` green before every deploy.
status: active
class: blocking
depends_on: [project.lean-proofs@1, project.algorithm-contract@1, project.derived-facts@1, project.no-fake-science@1, project.site-files@1]
tags: [papers, lean, proofs, references, seo, blog]
---

# Rationale

The owner asked on 2026-12-25 for the Lean results to be shown on the site, styled, and enforced
for all new functionality, and, verbatim: "from now on, each page must be academic paper quality and
must be enforced, old pages port4ed" (ADR 0041).

# Required behaviour

- A theorem is shown with its exact statement, the sentence that explains it and a link to its line.
  An open goal is labelled as open.
- What is not proved is a section of its own, taken from the Lean file's header.
- A gap is said on the page in the section it belongs to, and listed in `config/papers.yaml`. The list
  only shrinks: an entry that is no longer true is refused, and `--write-baseline` adds nothing.
- Every name that has a page (a plate, an MCP tool, an ADR, a project rule) is linked where a block
  first says it, in both languages, never in a heading, in a code block or to the page's own plate
  (korczis/algoglyph#55).
- The plates without a contract have no paper yet. One gets its paper when it is moved to the
  contract (`.ai/repo/workflows/contract-migration.md`); `docs/evidence/migration-ledger.json` counts them.

# Failure behaviour

A paper or a post without one of its sections fails the build itself, so it cannot be deployed. A page
that overflows, fails axe, ignores the theme, links to nothing, leaves a name unlinked or a diagram undrawn fails CI.

# Verification

`node scripts/papers.mjs`, `node scripts/papers.mjs --negative-control`,
`node scripts/papers.mjs --dist dist`, `test/papers.test.ts`.
