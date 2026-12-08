---
schema: feature/v1
id: flow-links
kind: feature
title: A workflow travels as a link that says what it computes
short_title: Workflow links
headline: Build a typed workflow, copy its link, open it anywhere: the same nodes, connections, parameters and seed, validated again before anything runs.
summary: src/flow/link.ts writes a workflow as a version 2 link whose topology, configuration, seed and card positions are separate canonical parts (src/flow/canon.ts), compressed by a pinned DEFLATE and guarded by a check; decoding is bounded, strict and ends in the one graph validator; src/flow/identity.ts hashes the canonical texts and src/flow/repro.ts derives what a link may promise, verified only by a run; links written as version 1 stay readable.
status: stable
weight: 12
domain: gallery
rules: [project.typed-flow, project.user-data-stays-local]
docs: [docs/FLOWLINK.md, docs/rfc/0002-flowlink-v2.md, docs/flowlink-sizes.md, docs/ARCHITECTURE.md]
adrs: [adr-0011, adr-0014]
related: [flow-command-line, reproducible-pictures]
tags: [flow, links, sharing, canonical, compression, identity, reproducibility]
---

## What it does

`#/flow?g=ag2.…&p=…&seed=…&ui=…` opens the flow editor on the workflow the link names. The
editor keeps the address bar on the link of what is on screen and Copy link copies it. One
parameter can be changed in the link itself with `set.<node>.<parameter>=<value>`. A link that
is malformed, too large, damaged on the way, of an unknown version or not a valid graph is
refused with the reason.

Each part is written by the shorter of two codecs, its JSON or raw DEFLATE; the measured size of
every example in both link versions is `docs/flowlink-sizes.md`. Past the URL budget Copy link
refuses and points to Export JSON.

`npm run flow -- link <encode|decode|inspect|hash|verify>` is the same code headless. `hash`
prints a workflow's content hashes (topology, configuration, workflow, presentation, contract,
execution); `inspect` adds each node's capability and the reproducibility level. A reproducible
run link (`link encode --run`) records the hashes of a finished run; the editor and `link
verify` run the graph again and say "verified" only when the outputs are the same bit for bit.

## What it does not do

It does not carry a reader's attached table, only the schema they approved. It does not pin the
build: GitHub Pages serves the current one, so a link runs on the code deployed when it is
opened; a run link names the build it was made with and the verdict says when this one differs.
A parameter out of its range or between two steps of its control is refused, not
clamped or snapped. A refused link runs nothing until the reader acts, and a key the build does
not read is named, not dropped. A hash identifies a workflow and proves nothing about who wrote
it. There is no shortener and no store. The editor has no share panel yet: identity and levels
are read on the command line.
