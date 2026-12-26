---
schema: adr/v1
id: adr-0043
kind: adr
title: A package has an optional preview, and a livebook cell references a flow by its digest
status: accepted
date: 2026-12-26
tags:
  - livebook
  - flow
provenance:
  origin: authored
---

# 43. A package has an optional preview, and a cell references a flow by its digest

## Context

Issue #28 had two items left after ADR 0036: a preview of an algorithm package before it is
installed, and a livebook cell that holds a flow workflow. The owner was asked via
AskUserQuestion on 2026-12-26 (session `46cda91b-827c-4aa4-a3be-53b1fa5b0ab8`), in Czech, verbatim:

> Issue #28 (livebook): když někdo instaluje balíček algoritmu do livebooku, má být náhled (název,
> parametry, pohledy, digest z operace `describe`) povinný krok, nebo volitelný?
>
> Options: "Volitelný náhled (Recommended)", "Povinný krok", "Nedělat".

Answer, verbatim: "Volitelný náhled (Recommended)", described as: "Tlačítko Preview vedle Install.
Instalace zůstane na jeden klik; kdo náhled neotevře, neuvidí, co instaluje."

> Issue #28 (livebook): jak má buňka livebooku nést flow workflow z flow studia?
>
> Options: "Odkaz s digestem (Recommended)", "Vložená kopie", "Nedělat teď".

Answer, verbatim: "Odkaz s digestem (Recommended)", described as: "Buňka drží id workflow a jeho
digest, jako u balíčků. Jeden zdroj pravdy, ale sdílený dokument potřebuje workflow přiložit při
exportu."

## Decision

- A package cell has a **Preview** beside **Install**. It asks the lab to `describe` the source:
  title, summary, parameters, views, contract and source digest, or the refusal an install would
  give. It installs nothing, and Install never waits for it. The lab runs a package's own example
  to read it, so in an imported document the preview waits for the reader's trust as every cell does.
- A cell of kind `flow` names a workflow by id and by the SHA-256 of what it computes
  (`identity().workflow`, `src/flow/identity.ts`). It runs in the flow's own runtime
  (`src/flow/runtime.ts`), the one the studio runs, and its value is the workflow's readouts.
- A cell's digest is looked up first among the workflows the document carries, then its id among
  the studio's starting graphs. A workflow whose digest is not the cell's is refused with both digests; it is
  never run in the other's place.
- An exported document carries every workflow its cells name, as FlowLinks, in one comment before
  the lock. Opening it needs nothing from the browser that wrote it.

## Consequences

- A reader who installs without the preview has not seen what the package declares; the install
  itself refuses an unsound package either way.
- A starting graph that changes in a later build blocks a cell pinned to the old one, unless the
  document carries the workflow.
- A flow cell runs on the page's thread, as the studio does, and not in the lab's worker.
