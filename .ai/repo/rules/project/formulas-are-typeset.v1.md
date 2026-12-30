---
id: project.formulas-are-typeset
version: 1
kind: rule
title: A display formula is one typeset block with its sentence in words
description: A display formula is TeX in a math fence followed by a sentence in words, typeset to MathML by the build in the one formula block, the same in both languages and drawn whole by the served font.
statement: Write a display formula as TeX in a ```math fence with a paragraph after it that says it in words, the same TeX in every language; show it only through src/ui/formula.ts, typeset by scripts/lib/formulas.mjs; load no typesetter in a page; keep node scripts/papers.mjs, its --negative-control and its --dist run, test/formulas.test.ts and test/ui-shell-boundary.test.ts green in verify and in CI before every deploy.
status: active
class: blocking
depends_on: [project.pages-are-papers@1, project.one-control-one-code-block@1]
tags: [formulas, papers, i18n, accessibility]
---

# Rationale

The owner, on 2026-12-30, verbatim: "jaktoze matematicke vzorecky nemaji komponentu a matematicke
vzorecky nejsou stejne hezky vyrenderovane jako v projektu weapon?" (ADR 0056).

# Required behaviour

- **In the source:** a ` ```math ` fence at the top level of the text, then one paragraph in words. A bound in a
  line of text stays Unicode, in the class `bound` where the page writes it.
- **On the page:** one block, numbered through the page, with an anchor, that scrolls on its own; the page
  never scrolls sideways. A formula wider than its block breaks where the build allows it, and what is
  still wider fades at each edge that hides more, only while there is more.
- **In both languages** the TeX is the same, and only the sentence is translated.
- **Nothing extra to load:** no typesetter in the browser, and the font only where a formula stands.
- **No formula for its looks.** Only what the text writes or spells out as an equation is typeset, and the
  script or a Lean statement holds it. A new package comes with its formulas.

# Failure behaviour

The build and `scripts/papers.mjs` refuse a formula without words, one Temml does not understand, one inside
a list, one with a sign the font does not draw, and one that differs between the languages. The browser run
refuses a formula that is not typeset or has no height, one more or less than the sources hold, and the font
loaded on a page without a formula, and a formula cut at an edge without a fade; it widens a formula on
purpose to prove that. A second typesetter fails the unit suite.

# Verification

- `node scripts/papers.mjs`, `--negative-control` (each defect planted) and `--dist dist` (each paper and
  post at 390 and 1280 px, in both themes, with axe).
- `test/formulas.test.ts`: the block, the typesetting, the numbering, the app's documents, the font.
- `test/ui-shell-boundary.test.ts`: no other module typesets a formula.
