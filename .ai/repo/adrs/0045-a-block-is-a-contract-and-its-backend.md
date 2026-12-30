---
schema: adr/v1
id: adr-0045
kind: adr
title: A flow block is a contract, and what computes it is a backend
status: proposed
date: 2026-12-26
tags:
  - flow
  - capability
  - rhai
  - wasm
  - trust
provenance:
  origin: authored
---

# 45. A flow block is a contract, and what computes it is a backend

## Context

The owner asked on 2026-12-26 for Simulink's MATLAB Function block in the flow studio: write a
function with typed inputs and a typed result, and it is a block with typed ports and parameters to
wire into a flow. The same block is to be implementable in several ways that behave the same: Rust,
Rhai, a dynamic library, and a remote call (HTTP, WebSocket, gRPC, OpenAPI, MCP), under one
architecture, derived and generated, with the Rhai source edited in the page.

Every algorithm package already is a typed capability (ADR 0012), but the flow knew only packages of
this build, and a node type had one fixed set of ports. Nothing let a block bring its own.

Three questions were the owner's. Asked and answered in session
e9f82a22-6b25-4e8f-8465-f56946c55e78 on 2026-12-26, verbatim:

| Question | Answer | Not chosen |
| --- | --- | --- |
| "V jakém pořadí mám sjednocené bloky pro algoglyph flow (Rust, Rhai, dynamická knihovna, REST/OpenAPI, MCP, WebSocket, gRPC) stavět?" | "Nejdřív Rhai blok (Recommended)" | "Nejdřív jádro a backendy", "Vše v jednom PR" |
| "Někdo ti pošle odkaz na flow, který obsahuje cizí Rhai kód nebo vzdálený blok (REST, MCP, WebSocket). Co se má stát po otevření?" | "Zeptat se (Recommended)" | "Rhai hned, síť s dotazem", "Jen povolené adresy" |
| "Jak má lokální host spouštět bloky z dynamických knihoven (.so/.dll/.dylib)?" | "V odděleném procesu (Recommended)" | "Přímo v hostu" |

The owner also asked for the block to be Rust compiled to WebAssembly rather than TypeScript wherever
it can be, and for design by contract.

## Decision

1. **The contract is what the graph sees.** `algoglyph_runtime::block::Contract` holds a title, typed
   input and output ports with units, and parameters. It is derived from a capability's description
   and hints (`block::contract`), never written by hand. Two implementations with one description
   are one block.
2. **One checked run.** `block::run` is the only way a block computes. The inputs are the declared
   ports; the capability judges its request; every declared output is present and finite; and the
   function's own `check(input, output)` accepts the result. A breach is refused by the field's name.
3. **Rust derives and runs; the page shows.** Both functions are in the lab's WebAssembly module
   (`block` and `run_block` in `crates/algoglyph-lab`). TypeScript keeps what the page must do before
   a module is loaded or without one: the bounds of a contract read from a document, trust, and the
   editor.
4. **The contract travels in the node's state,** beside the backend's name and the source. The
   document's schema does not change: a node type may leave its ports to its state
   (`NodeDef.surface`), and every reader of a node's ports asks `defOf`. A contract that came with a
   document is a claim; the lab derives it again and refuses a run when they differ.
5. **A backend is two functions,** `describe` and `run`, in the map `BACKENDS`. Rhai is the first.
   Nothing else in the flow names a backend.
6. **Foreign code waits.** A block whose code the reader neither wrote nor allowed does not run, and
   its contract is not derived, since deriving one runs the function's example. What is allowed is
   the SHA-256 of the backend's name and the source, so any change is asked about again.
7. **A new contract keeps what still fits.** `node.redefine` keeps each parameter the new contract
   accepts and each connection its types accept, names what it removed, and is one undo step for one
   sitting at the editor. `proofs/flow-function/proof.lean` proves that the result is valid, invents
   no connection, loses nothing of a graph that is still valid, and refuses each connection it left out.
8. **A number is a kind of value.** Ports carry a `scalar` with its unit, so a function's single
   result wires into another's single input.

## Order of the rest

- Next: REST from an OpenAPI document and MCP from `tools/list`, with a generated conformance suite
  that gives one function to every backend and demands one answer and one refusal. A remote block
  declares that it is not deterministic: the runtime does not reuse its result, and a link through it
  is never called verified. Each remote address is asked about, as foreign code is.
- Then: dynamic libraries, each in a process of its own, WebSocket and gRPC. A page can open neither
  a library nor a gRPC channel nor a local MCP process, so these run through the local host.

## Alternatives rejected

- **A node type for each user function.** The registry would change while the graph is open, and a
  link would name a type its reader does not have.
- **Installing the source in the lab's registry.** Two blocks of one name would collide, and an edit
  would need a new name for each keystroke.
- **Trusting the contract in a link.** It would let a link name units its function does not have.

## Consequences

- A document holds the source, so the 64 KiB limit of a document bounds it; a block's source is at
  most 32 KiB.
- The derivation reads a port's unit from `meta()`. A function that names none has the unit `1`, and
  the validator then refuses to connect it to volts, as it does everywhere else.
- A change of the derivation changes the contracts of links already sent, and they would be refused. So
  the link of the first release is a fixture whose block must still run
  (`test/flow-function.test.ts`); a change that breaks it carries a migration.
- A function whose request has a field that is no number, list of numbers, switch or choice is not a
  block yet, and is told so by the field's name.
