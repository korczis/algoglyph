---
schema: adr/v1
id: adr-0036
kind: adr
title: An old livebook says so, and stored results are evicted by size
status: accepted
date: 2026-12-22
tags:
  - livebook
provenance:
  origin: authored
---

# 36. An old livebook says so, and stored results are evicted by size

## Context

Issue #28 left two questions open. A livebook's lock names the lab module it was written against
(`lock.lab`), and nothing compares it with this build's. Results are kept in IndexedDB, in the
same database as drafts, and are never removed. The owner was asked via AskUserQuestion on
2026-12-22 (session `950977e0-c06a-4222-b5df-0a30d753f1e6`), verbatim:

> Livebooks, issue #28: a livebook written against another lab version than this build. What
> should happen?
>
> Options: "Show a notice (Recommended)", "Block until updated".

Answer, verbatim: "Show a notice (Recommended)".

> Livebooks, issue #28: which stored results may the browser delete to save space? (Drafts share
> the same database.)
>
> Options: "Size limit, keep drafts (Recommended)", "Age limit, keep drafts", "Both limits, keep
> drafts".

Answer, verbatim: "Size limit, keep drafts (Recommended)", described as: "Keep results under 50 MB,
least recently used go first; drafts are never deleted."

## Decision

- A document whose `lock.lab` differs from this build's lab digest runs, and shows a notice with
  both digests. A result is already fingerprinted with the lab digest, so none is mistaken for
  another build's.
- Stored results stay under 50 MB. When a write passes that, the least recently used results are
  removed first. A draft is never removed.

## Consequences

- A reader can overlook the notice; no result is wrong when they do.
- A large notebook may compute an old result again.
- The other two items of issue #28 (a preview before install, a cell that holds a flow workflow)
  are not decided here.
