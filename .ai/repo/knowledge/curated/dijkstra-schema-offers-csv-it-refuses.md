---
schema: knowledge/v1
id: dijkstra-schema-offers-csv-it-refuses
kind: knowledge
class: lesson
title: "Resolved by 36166e21 (#60): algoglyph_graph_dijkstra's input schema offered input.kind \"csv\", and the tool refuses it with port_type_mismatch: a CSV is an EdgeTable and goes through algoglyph_graph_import-csv first"
description: "When an agent reports that a schema-valid call was refused, or before narrowing a step's schema: how #60 was found and fixed."
status: verified
epistemics: observed
date: 2026-12-09
tags:
  - mcp
  - capabilities
  - schema
  - graph
about: "crates/algoglyph-runtime"
route: project
provenance:
  origin: authored
  derived_from:
    - commit:c8a1f4fc3439c56f9dfebd2f8e616edcd868b275
---

# A schema-valid CSV call to Dijkstra is refused

The tool's `inputSchema` is the shared `StepRequest`, whose `input` is a `oneOf` of `fixture`,
`csv` and `graph`. Dijkstra's first port reads a `WeightedDigraph`, and a CSV is an `EdgeTable`, so
the call

```json
{ "input": { "kind": "csv", "text": "from,to,cost\nA,B,1\nB,C,2\n" }, "params": { "start": "A", "target": "C" } }
```

is refused with `invalid_input`, field `input`, reason `port_type_mismatch`, message "Dijkstra reads
a WeightedDigraph; this input is a EdgeTable". Reproduced on 2026-12-09 through WebMCP on production
`c8a1f4fc` and again through the installed stdio host (Claude Code's `algoglyph` server).

The refusal is the contract working: the kernel checks ports on the one validation path, and the
typed flow (`algoglyph_graph_import-csv`, then the search) is how a CSV becomes a graph. The schema
is what misleads: an agent that trusts it makes this call. Two small defects live here: the article
("a EdgeTable"), and a per-step schema that offers only the source kinds the step's port accepts.
Until a step's schema narrows `input`, a demonstration or a guide passes `kind: "graph"`.

## Resolved

36166e21 (`fix(workflow): a step's schema offers only the input kinds its port reads`, issue #60)
narrows each step's `inputSchema`: Dijkstra and A* no longer offer `csv`, so a call that passes
schema validation is a call the port accepts. The refusal message and the typed path
(`algoglyph_graph_import-csv`, then the search) are unchanged.
