---
schema: adr/v1
id: adr-0028
kind: adr
title: "Source inventories: a cited work's algorithms by chapter and section, one entry each, and one Sources page for every work"
status: accepted
date: 2026-12-10
tags:
  - catalogue
  - sources
  - ui
provenance:
  origin: authored
---

# 28. Source inventories and the Sources page

## Context

`catalogue/sources.yaml` declares the works entries cite, and an entry names its part of a work
in `ref`. Nothing said what a work contains as a whole, so a book could not be shown as a
book, and a new book (the owner asked for every algorithm of Murphy's "Machine Learning: A
Probabilistic Perspective" in the UI) would have meant editing hundreds of entries by hand,
or a second, parallel catalogue.

## Decision

1. **An inventory is data.** `catalogue/sources/<source-id>.yaml` lists chapters (number,
   title) and, per chapter, rows of section number, the name the work gives it, and the id of
   the one catalogue entry that holds the algorithm. Chapter and section numbers and names
   only (ADR 0004 section 8).
2. **Citations are derived.** `scripts/lib/source-inventory.mjs` reads the inventories during
   `loadCatalogue`, refuses a row whose entry does not exist (and the other malformations),
   and appends `{id, ref: "Ch. N, §S name", purpose: algorithm-reference}` to each mapped
   entry. No existing entry is edited to cite a work; one algorithm is one entry with many
   citations, and a missing algorithm is a planned entry on the best leaf of the taxonomy.
3. **One Sources view for every work.** `#/sources` lists the cited works with derived
   counts; `#/sources/<id>?chapter=<n>&status=live|planned` shows one work: its chapters with
   live and planned counts, every algorithm linked to its entry, its labs, its MCP tool and
   its related entries, and, per chapter, the labs that hold its entries. A work without an
   inventory is grouped by the part its entries cite. Entry pages link each citation to the
   work, at its chapter. The sidebar shows the page with the derived work count.
4. **Shelves, not a silo.** Murphy's algorithms were placed on the existing leaves where they
   fit; four shelves were added to Evidence and decisions (kernel methods, latent-variable
   models, graphical models, neural networks and deep learning) because none fitted. Wing
   bounds (ADR 0020) stay: some entries went to Numbers, Graphs, Geometry, Dynamics and Signals.

5. **One derivation, four surfaces.** `scripts/lib/sources-api.mjs` derives the works, chapters
   and algorithms (with each entry's title and lifecycle) once. The build ships it as
   `api/sources.json`; `npm run catalogue -- sources --write` writes it to
   `crates/algoglyph-runtime/data/sources.json`, which the runtime's read-only capabilities
   `algoglyph.sources.list` and `algoglyph.sources.get` (MCP tools `algoglyph_sources_list` and
   `algoglyph_sources_get`, CLI, HTTP, the browser's service worker) answer from; `--check`
   refuses a stale file. The landing page's "Works behind the plates" section shows each work's
   chapters' coverage and links into the chapter.
6. **Chapter only when unsure.** A row may omit its section number and then cites the chapter
   alone; a section number nobody has checked is never invented (rule no-fake-science).

## Consequences

A further book needs one inventory file and, where an algorithm is missing, a planned entry.
The browser gate's `sources` section and `test/sources.test.ts` hold the page and every link
it shows; the rule `project.catalogue-integrity` carries the requirement.
