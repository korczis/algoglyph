---
schema: adr/v1
id: adr-0027
kind: adr
title: "The certified MCP tools are live labs on the landing page, one component driven by data, with evidence the build regenerates"
status: accepted
date: 2026-12-10
tags:
  - mcp
  - webmcp
  - landing
  - proof
  - testing
provenance:
  origin: authored
---

# 27. The certified MCP tools are live labs on the landing page

## Context

ADR 0026 made every answer of `algoglyph_graph_dijkstra`, `algoglyph_topological-sort` and
`algoglyph_euclid-gcd` checkable by a certificate. The WebMCP paper showed those labs as
hand-written pages: a graph, a trace, a certificate table, a Lie toggle, a property test with one
SHA-256 per tool, and the numbers of one evidence run typed into the text. A visitor of the home
page saw none of it, and the paper's markup would have been copied once per tool.

## Decision

1. **One component, driven by data.** `config/certified-labs.yaml` lists the labs: the tool (a key
   of `CERTIFIED`), the `kind` that says how its certificate is drawn (`lp-dual`,
   `order-or-cycle`, `division-trace`; one renderer each in `src/landing/labs/model.ts`), the claim,
   the lie the toggle forges first, the evidence chart's measures and bounds, and the presets
   (a capability example, a request, a seed, or an input the kernel must refuse). A new tool is a
   new entry; a new kind of certificate is one renderer. The checker, generator, prediction and
   lies are `CERTIFIED[tool]`; the plate, its IDE page, its algorithm folder, its catalogue entry,
   its comparison labs and its MCP tool file are derived from the capability.
2. **The page's own wasm MCP, visibly.** A lab calls the tool through `POST mcp` when the service
   worker controls the page (ADR 0018), else through the in-page worker (ADR 0016), and shows the
   JSON-RPC request and response in the terminal shell (ADR 0024). The verdict says CERTIFIED or
   REFUSED; the Lie toggle replaces the answer with a mutant and the certificate refuses it with its
   reason; an input the kernel refuses (a negative edge, a zero) says INPUT REFUSED with the
   kernel's reason.
3. **Evidence regenerated, never typed.** `scripts/lab-evidence.mjs` runs every lab over seeds
   1..500 through the lab module (and the native server, with `--native`, which must answer the
   same) and writes `docs/evidence/certified-labs.json`: counts, answer bytes, certified and
   predicted answers, lies refused and one SHA-256 per tool over the answer texts, plus the chart's
   points. `--check` refuses a committed file that is not what the run gives, and the CI job
   `validate` runs it on every commit. Time is never recorded: latency depends on the host's load, so
   the page measures it live in the visitor's browser and says so; it is never checked.
4. **The visitor repeats the run.** The property test replays seeds 1..500 in the page, through the
   same `toolEvidence` function the evidence run uses, and compares its SHA-256 with the committed
   one.
5. **One lab system.** The labs are not an island. A plate page and a comparison lab page
   (`#/lab/<id>`) show a "Certified answers" link for the tools that certify their plates; each
   certified lab links back to the plate, its code and docs, the comparison labs that hold it, its
   catalogue entry, its tool, ADR 0026, this ADR and the rules. The link is derived from the same
   data (`src/landing/labs/links.ts`). The proof section's "Certified labs" card links the first lab.
6. **Published data.** The build writes `certified.json` (schema `algoglyph.certified/v1`): the evidence, the labs and, for every served tool, certified, candidate (with its named certificate) or why none exists. The certificate is not inside the kernel's answer: the native text must stay byte-equal on every transport (ADR 0026), so the checker judges it from outside and the registry's classification is published beside it.
7. **State is the link.** `#/?cert=<lab>&preset=<id>&seed=<n>&lie=1&step=<k>&max=1`; a lab maximizes
   and Escape closes it.

## Consequences

- The browser gate has a `certified` section (`scripts/lib/audit-certified.mjs`) that runs on the
  built site in the gate and on production after every deploy (`--url`): every lab calls, certifies,
  refuses its lie and its refused inputs, restores a deep link, does not scroll the page on a call,
  maximizes and closes on Escape, repeats the property test, and round-trips through its plate.
- The sorting tools join by adding entries once they are in `CERTIFIED` (today they are candidates
  with `SORT_CERTIFICATE`).
- Costs: the labs' code, the checkers and the evidence (about 57 KB) load only when the section
  nears the viewport or a link names a lab.
