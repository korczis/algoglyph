---
schema: feature/v1
id: flow-function-block
kind: feature
title: A function you write in the page is a typed block of a flow
short_title: Function blocks
headline: Write a Rhai function in the flow studio; its typed ports, its controls and its result follow as you type.
summary: A function block's contract (typed inputs, outputs with units, parameters) is derived from its Rhai source and every run is held to it, in Rust compiled to WebAssembly (crates/algoglyph-runtime/src/block.rs, the lab's block and run_block); src/flow/function.ts bounds a contract that came with a document and asks before foreign code runs; the inspector's Code tab edits the source with the site's highlighter, completion and formatter; the block travels whole in a link or a file; what computes a block is a backend behind two functions.
status: beta
weight: 13
domain: gallery
rules: [project.typed-flow, project.lean-proofs]
docs: [docs/ARCHITECTURE.md, docs/FLOWLINK.md, docs/design/flow/README.md]
adrs: [adr-0045]
related: [flow-links, flow-command-line]
tags: [flow, function, rhai, wasm, contract, editor, trust]
---

## What it does

Open `#/flow?preset=function`, or add **Function** from the block library. The block's Code tab holds
its Rhai source. `example()` gives the request: a list of numbers is a series input, a number with
`min` and `max` in `meta()` a slider, one without them a scalar input, a switch and a choice
themselves. Each number and each list of the result is an output. `meta()` names units, and the graph's
validator holds the block to them as it does every other. `check(input, output)` states what must hold
of every result, and a result that breaks it is refused.

A pause in typing derives the contract again. Parameters keep their values where the new contract
accepts them, connections stay where the types still fit, and a removed one is named. One sitting at
the editor is one Undo. A source that does not hold is underlined and explained, and the block runs its
last working version meanwhile.

A livebook's flow cell runs a graph with such a block too, once the reader allowed its code in the
studio; before that the cell says where to read and allow it.

`npm run flow -- function <file.rhai>` prints the same block as a node of a graph document, and
`npm run flow -- run <file> --trust` runs a document that has some.

## What it does not do

It does not run code that came with a link or a file until the reader allows it, and asks again when
that code changes. It has no network, no files and no clock, and a run that takes too many operations
is refused. A function whose request has a field that is no number, list of numbers, switch or choice
is not a block yet. Rhai is the only backend: REST, MCP, dynamic libraries, WebSocket and gRPC are
decided (ADR 0045) and not built.
