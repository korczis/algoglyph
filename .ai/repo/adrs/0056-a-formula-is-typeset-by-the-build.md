---
schema: adr/v1
id: adr-0056
kind: adr
title: A display formula is TeX in the source and MathML on the page, typeset by the build
status: accepted
date: 2026-12-30
tags:
  - formulas
  - papers
  - accessibility
provenance:
  origin: authored
---

# 56. A display formula is TeX in the source and MathML on the page, typeset by the build

## Context

No page showed a typeset formula: a bound or an equation was plain Unicode text, in bold or between code
marks. On 2026-12-30 the owner asked why formulas have no component of their own and look worse than in a
sibling project. A quorum of three votes agreed on what follows.

## Decision

1. **The source is TeX in a ` ```math ` fence** of the package's text (`algorithms/<id>/i18n/<locale>.md`), of a
   document or of a post. GitHub shows the same fence typeset.
2. **The paragraph after the fence says it in words**, in the language of the text. The TeX is the same in
   every language; the sentence is translated.
3. **Temml typesets it to MathML when the site is built** (`scripts/lib/formulas.mjs`). No page loads a
   typesetter. The papers hold the MathML; the app's documents read it from a chunk of its own,
   loaded when a document has a formula.
4. **One block shows it** (`src/ui/formula.ts`): ruled, numbered through the page, with an anchor. It
   scrolls on its own, by touch and by keyboard, and the page never does. On a narrow screen it first
   breaks: between two statements, then before a relation, a plus or a minus, never inside brackets. What
   is still wider fades at each edge that hides more of it. The build marks the places
   (`breakable`), since neither MathML in browsers nor Temml in display mode breaks a line.
5. **The font is STIX Two Math**, a subset served from `public/fonts/`. A page without a formula does not
   ask for it, and a first visit does not install it.
6. **A bound in a line of text stays Unicode**, such as O(E log V), in the class `bound`.

The packages that stood before this decision move in batches, by subject. Only what a text already writes or
spells out as an equation is typeset, checked against the script and the Lean statements; none is added for
its looks, so a package may have no formula, and no list of those is kept.

## Consequences

- A screen reader reads the formula's structure and then the sentence; a copy of the formula is its TeX.
- A formula in a livebook a reader imports stays its TeX: the build never saw it.
- Browsers that do not lay out a MathML row as a flex box keep the formula on one line, which scrolls. A
  browser without scroll timelines draws a shadow at the edge in place of the fade.
- A new sign may not be in the subset. The gate names it, and the font is cut again:
  `hb-subset` with the code points and the features `ssty`, `dtls` and `flac`, then compressed to WOFF2.

## Alternatives

- **KaTeX.** Its HTML needs a stylesheet and a family of fonts on each page. It stays the fallback, also at
  build time, if a real phone shows MathML badly.
- **Unicode in a maths font**, as the sibling project does. Fractions, roots and limits have no place in a
  line of text.
