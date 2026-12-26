---
schema: adr/v1
id: adr-0041
kind: adr
title: A contracted algorithm is published as a paper and takes a reader's hooks
status: accepted
date: 2026-12-25
tags:
  - papers
  - lean
  - rhai
  - extensibility
provenance:
  origin: authored
---

# 39. A contracted algorithm is published as a paper and takes a reader's hooks

## Context

The Lean proofs were compiled in every build and shown nowhere but as one line in the IDE. The site's
routes are fragments of one document, so nothing about an algorithm could be read without running the
page. A reader could edit an algorithm, but not listen to it: to count an event they had to change
the script that was being judged. The owner asked for all three on 2026-12-25.

## Decision

1. **A paper is a static page derived from the package.** `scripts/lib/papers.mjs` composes it from
   the authored text, the Lean source, the cases, the contract and the catalogue's references;
   `scripts/lib/vite-papers.mjs` writes `papers/<id>/`. No section is typed for the page.
2. **A theorem's statement is read out of the Lean source**, not restated. The header's "Proved" list
   decides which are results and which are lemmas, and its "Not proved" list is the limitations.
3. **A gap is shown and listed.** Packages from before the case theorems lack a section. The page says
   so, and `config/papers.yaml` names it and may only shrink.
4. **Hooks run after the algorithm, on its trace.** The trace is what every contract already names, so
   each package takes hooks with no code of its own, and no hook can disturb the run it observes.
   Only `before` acts earlier, on the request, which the package's preconditions then judge.
5. **The blog is held to the same standard**, from `content/blog/`, with counts filled by the build.

## Rejected

- **Callbacks inside each script** (`emit(event)` calls a reader function while it runs): every package
  would change, and a hook could alter the run that is being judged.
- **Papers as an application route:** a crawler would see the site root again.
- **Refusing the older packages until they are proved:** the gaps would stay hidden instead of listed.

## Consequences

- The papers and the blog are outside the offline precache and are cached when read.
- A new contracted package must prove its reference cases in Lean, or the build refuses its paper.
- A hook cannot pause or steer a run. Changing a decision still means editing the script.
