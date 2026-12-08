---
schema: feature/v1
id: flow-links
kind: feature
title: A workflow travels as a link that says what it computes
short_title: Workflow links
headline: Build a typed workflow, copy its link, open it anywhere: the same nodes, connections, parameters and seed, validated again before anything runs.
summary: src/flow/link.ts writes a workflow as a version 2 link whose topology, configuration, seed and card positions are separate canonical parts (src/flow/canon.ts); decoding is bounded, strict and ends in the one graph validator; links written as version 1 stay readable.
status: stable
weight: 12
domain: gallery
rules: [project.typed-flow, project.user-data-stays-local]
docs: [docs/rfc/0002-flowlink-v2.md, docs/ARCHITECTURE.md]
adrs: [adr-0011, adr-0014]
related: [flow-command-line, reproducible-pictures]
tags: [flow, links, sharing, canonical]
---

## What it does

`#/flow?g=ag2.…&p=…&seed=…&ui=…` opens the flow editor on the workflow the link names. The
editor keeps the address bar on the link of what is on screen and Copy link copies it. One
parameter can be changed in the link itself with `set.<node>.<parameter>=<value>`. A link that
is malformed, too large, of an unknown version or not a valid graph is refused with the reason.

## What it does not do

It does not carry a reader's attached table, only the schema they approved. It does not pin the
build: GitHub Pages serves the current one, so a link runs on the code deployed when it is
opened. A parameter out of its range or between two steps of its control is refused, not
clamped or snapped. A refused link runs nothing until the reader acts, and a key the build does
not read is named, not dropped.
