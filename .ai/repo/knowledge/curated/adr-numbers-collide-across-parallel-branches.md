---
schema: knowledge/v1
id: adr-numbers-collide-across-parallel-branches
kind: knowledge
class: lesson
title: "Two parallel lanes took ADR 0021 on the same evening: the doctor's identity check sees only committed refs, so a number is claimed on the board before the file is written"
description: "Before choosing the number of a new ADR in this repository, while other sessions work in parallel."
status: verified
epistemics: observed
date: 2026-12-09
tags:
  - adr
  - mesh
  - records
about: ".ai/repo/adrs"
route: project
provenance:
  origin: authored
---

# Claim the ADR number before writing it

On 2026-12-09 the delivery-chain lane committed ADR 0021 on `feature/delivery-chain`. The
one-folder-per-algorithm lane had already announced 0021 on the mesh board and recorded it in its
notes, but had not committed the file yet. `majordomus doctor` reports "identity added here — no
other ref claims them", which is true of committed refs only, so it passed. The collision surfaced
only through a peer's message. The delivery chain was renumbered to 0025, every reference with it.
0022, 0023 and 0024 had been taken by other lanes in the meantime.

Before numbering an ADR:

1. List the numbers on every branch:
   `for b in $(git for-each-ref --format='%(refname:short)' refs/heads refs/remotes/origin); do git ls-tree --name-only "$b" .ai/repo/adrs/; done | sort -u`.
2. Read the board (`majordomus_peers`) for numbers announced but not committed.
3. Announce the number in your own claim before writing the file.
