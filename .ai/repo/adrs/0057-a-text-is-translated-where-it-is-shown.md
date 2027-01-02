---
schema: adr/v1
id: adr-0057
kind: adr
title: A text of the code is translated where it is shown, and every page has its twin
status: accepted
date: 2026-12-30
tags:
  - i18n
  - pages
  - papers
provenance:
  origin: authored
---

# 57. A text of the code is translated where it is shown, and every page has its twin

## Context

ADR 0051 put the page, its head and the catalogue's titles into Czech. Everything TypeScript declares
stayed English: about 8 900 texts in the plates, the flow studio, the IDE, the livebooks and the
canvases. The papers, the blog and the MCP index had no Czech page. The owner asked on 2026-12-30:
"jaktoze neni vse prelozeno do cestiny? bilingual?" and "bilingual s prepinami jazyky".

A label is not only words. Tests, links, URL parameters, certified readouts and the claims of an entry
name a control or a readout by its English label, so a plate that declared Czech would break them.

## Decision

1. **The lookup is at the sinks.** On a page that is not English, one module (`src/core/say-page.ts`)
   observes the document and wraps the canvas's and p5's text calls. Each text is looked up by its
   English and replaced where it is shown. A plate, an engine or a screen declares its texts as before
   and calls nothing, with one exception: a text cut to fit its box goes through `cut()`, because the
   beginning of a sentence is no key. An English page never loads the module.
2. **A key is a whole text, its values are holes.** `{0} of {1} rows` matches what the code filled in;
   the translation places the values, writes numbers the Czech way and picks one of the plural forms.
   A word with two translations gets a context, `Input@port`, from `data-say` on an ancestor.
3. **What must be translated is read from the syntax tree** (`scripts/lib/say.mjs`), never from a list
   somebody keeps. A new text fails the gate until it has its Czech. What only data says (a capability's
   title, a relation's name) has its Czech in `shown-<area>.yaml` and ships with that area.
4. **A table travels with what needs it.** The build derives from the declaring file which algorithm or
   screen a text belongs to; the shared words come with the page, the rest when a route opens. An
   algorithm has one small file (`scripts/lib/plate-texts.mjs`): what its modules and the ones they
   import declare, what its entry says, the phases of its kernel and its package's own Czech. A route
   is shown once its words are here, so no text stands in English first; until then the page says that
   it loads and the arrows count from the plate that is coming. After 10 s it is shown without them, and
   a table the server failed to give is asked for again. Without a network a table never read before is not
   asked for: the page shows itself after 1 s and its words come once the network is back. The names of all algorithms come at the start; their summaries only with a page that
   lists or searches them (`summaries.json`), and a plate's own with its file. A comparison lab has a file too (`l/<id>.json`): what the modules of its algorithms say, without their prose. A whole wing's table was 62 to 664 kB on one page; the limit is `PLATE_TEXTS_MAX`.
5. **What is owed is listed and only shrinks**: by text for the code, by entry and field for the
   catalogue's prose, by shape for what a page shows and nothing declares. The lists are compared with
   the merge base, so a branch cannot add to them.
6. **A page exists in both languages.** Papers take the Czech of their package, posts have a
   translation under `content/blog/cs/`, the MCP index has its own words. The check of the build
   refuses a page without a counterpart unless a reason is written.

## Consequences

- Untranslated text is shown in English and marked `lang="en"`, so a screen reader reads it as English
  and the browser gate can count it.
- The observer costs work on a Czech page only. A text that changes every frame is matched by its
  shape, and the caches are bounded. A shape only narrows the search: whether a pattern fits depends on
  the values, so each text is judged itself, never by the one before it.
- A sentence with inline code is shown in pieces, so its catalogue text cannot be looked up as a whole.
  It stays owed until the document it comes from is translated.
- The browser gate knows English in the document by its function words and by the English twin. On a
  canvas it reads the lookup's record of missing texts, where a short label counts as much as a sentence.
  A name or a code from the input is no text of the site: it is drawn inside `verbatim` (a part of the
  string board says `data: true`), so it stays as it is and is not missing.
- What an `Error` says is not read by the static gate; the browser gate meets it where a page shows it.
- The browser gate reads one plate of every wing, one lab and one page of every kind, not every plate.

## Alternatives

- **A `t()` call at each text**: thousands of edits in every plate, and a label would stop being the
  identifier the tests and the links use.
- **Czech beside the English in each plate**: ships both languages to every reader and mixes the
  translation into packages that others are writing.
- **A machine translation in the browser**: no check could hold it, and the terms would change with it.
