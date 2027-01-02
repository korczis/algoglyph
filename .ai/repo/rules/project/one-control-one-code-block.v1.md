---
id: project.one-control-one-code-block
version: 1
kind: rule
title: A control is a shared class a finger can press, and code has one block
description: The look of every button, field, chip and standing link is a class of src/styles/app.css, 44 px high on a phone; every code block is codeBlockHtml with its Copy; a browser at 390 px refuses a lower control, a field under 16 px and a sideways scroll on every page.
statement: Give a button, field, chip, breadcrumb or standing link a role of src/styles/app.css and never keep a class list for one in a constant; write every code block with codeBlockHtml of src/ui/shell-model.ts; at 390 px keep every control at least 44 px each way and every field's text at least 16 px, links within a sentence excepted; keep node scripts/check-doctrine.mjs, test/ui-shell-boundary.test.ts and the targets and doctrine sections of node scripts/audit-ui.mjs green in verify and in CI before every deploy.
status: active
class: blocking
depends_on: [project.doctrine-gate@1, project.ui-quality-gate@1, project.code-surfaces-use-the-shell@1]
tags: [ui, mobile, accessibility, code]
---

# Rationale

The owner, on 2026-12-30, verbatim: "jaktoze neni vse prelozeno do cestiny? bilingual? / taktez jakoze
neni vse mobile first, responsive and following flowbit llm practices? / jaktoze matematicke vzorecky
nemaji komponentu a matematicke vzorecky nejsou stejne hezky vyrenderovane jako v projektu weapon? to
stejne pro embed dehighlighted code, etc <-- prpberte t v quorum".

About half of the home page's controls were under 44 px on a phone although the shared classes were
not: twelve modules kept copies of the class lists, and nothing measured the pages (ADR 0055).

# Required behaviour

- **A role, not a class list.** `src/styles/app.css` says what each role is for. The markup adds layout
  only. A constant may name roles; one that holds a look is refused.
- **44 px and 16 px below `sm`.** Each role brings its own height. Where that does not fit, fewer
  controls show with a way to the rest, or an overflow menu takes them; a control is never made smaller,
  and a toolbar never wraps over the canvas.
- **One code block**, its words in the page's language, its Copy answered on every page that shows one
  and hidden in print and where scripts do not run.
- **A file in the shell is not a block.** `mountShell` shows a file's lines (`codeLinesHtml`, the block's
  own) in its tab, without the block's bar: the tab has one already, with the path, the links and Copy.
- **What is judged** is defined in `scripts/lib/audit-targets.mjs`: what a control is, which box is its
  target and when a link is a word of a sentence. Pages are derived from the site's own links and its
  sitemap, never typed.
- **What remains low** is an entry of `targets.allowed` in `config/doctrine.yaml` (kind of page, role,
  how many, why). An entry that matches nothing is refused, so the list only shrinks.
- **A neutral is a token** of `src/styles/app.css` (`text-heading`, `text-body-strong`, `bg-neutral-*`, `border-default-*`),
  which carries both themes. Raw grays only fall, per file, in `config/raw-gray.yaml`.

# Failure behaviour

A class list in a constant, one more raw gray in a file or a count that fell and was not written down
fails `check-doctrine`. A second code block in `src/`, `scripts/lib` or `index.html` fails the unit
suite. A low control, a small field, a sideways scroll or a page that never settles fails the browser
gate by page, role and size, and the deploy waits for it.

# Verification

- `node scripts/check-doctrine.mjs` and `--negative-control`: each defect planted and refused.
- `test/ui-shell-boundary.test.ts`, `test/ui-shell-model.test.ts`, `test/copy.test.ts`,
  `test/papers.test.ts`, `test/mcp-routes.test.ts`: the one block, its words and its Copy, in the app and
  on the pages without the bundle.
- `test/theme-tokens.test.ts`: every token has both halves, and no class names one the theme lacks.
- `test/targets.test.ts`, `test/alone.test.ts`: the kinds of pages, the verdicts, the list, and the links
  that stand alone in a document.
- `node scripts/audit-ui.mjs --only targets --dist dist`: one page of every kind in both languages with
  all that opens on it, and planted pages that must and must not be refused;
  `--only doctrine`: every route of the site on a phone.
