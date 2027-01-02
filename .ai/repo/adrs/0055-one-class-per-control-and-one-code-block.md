---
schema: adr/v1
id: adr-0055
kind: adr
title: One class per control, one code block, and a finger's size on every page
status: accepted
date: 2026-12-30
tags:
  - ui
  - mobile
  - code
  - accessibility
provenance:
  origin: authored
---

# 55. One class per control, one code block, and a finger's size on every page

## Context

On 2026-12-30 the owner asked why the site is not mobile first, responsive and in line with Flowbite's
guidance on every page, and why formulas and code are not shown as well as in a sibling project, and
had the answer debated in a quorum. Three independent votes agreed on every main point below.

Measured that day on the published site at 390 px: 269 of 544 controls of the home page were under
44 px, 1957 of 3380 on the collection, 32 of 36 in the flow studio, 35 of 39 in the IDE. The shared
classes of `src/styles/app.css` were 44 px high on a phone already. The low controls came from class
lists copied into constants (`BTN`, `INPUT`, `SBTN`) in twelve modules, which never got that height.
The papers had a code block of their own, without a language, without Copy, and outside the test that
allows only one.

## Decision

1. **A control's look is a class.** Every button, field, chip, standing link, breadcrumb and drawer line
   is a role of `src/styles/app.css`, 44 px high below Tailwind's `sm` and unchanged above it. A
   constant may name a role (`BTN = 'btn-secondary'`), never hold a class list
   (`config/doctrine.yaml`, `one-control`).
2. **Where 44 px do not fit, fewer controls show.** On a phone the two lists of tools on the home page
   show their first six and a way to the rest, the flow studio's theme switch moves into its Share
   menu, and a plate's toolbar is one row above the picture: Pause, Step, full screen, the neighbours and
   More, whose menu holds the rest and says whether the plate is an MCP tool. A port of the studio keeps its drawing and gets a larger hit area.
3. **One code block.** `codeBlockHtml` (`src/ui/shell-model.ts`) writes every block: the app's, the
   rendered Markdown's, the papers', the blog's, the tools' index and the landing's install command.
   Copy is part of it, in the page's language, and says what came of it in a `role="status"`. One
   listener answers it (`src/ui/copy.ts`); a page without the bundle carries that function's text.
4. **A browser judges the size.** At 390 px every control is 44 px each way, a field's text is 16 px and
   no page scrolls sideways (`scripts/lib/audit-targets.mjs`, which defines a control). A link within a
   sentence is exempt, by a rule in the code: drawn as text, with words beside it in its block. What
   stays low is listed by kind of page and role, with a reason, and the list only shrinks.
5. **A neutral has one name for both themes.** `src/styles/app.css` declares Flowbite 4's semantic
   neutrals (`text-heading`, `text-body`, `bg-neutral-*`, `border-default-*`) with a light and a dark
   half, and takes the light half back inside a code shell the reader set to light. Flowbite's theme
   file is not imported: it also sets radii, line heights and fonts. The values are Flowbite's, except
   the body text, which stays a step lighter in the dark. A light gray and its dark twin that equal a
   token are written as the token; the `gray-*` classes left are counted per file and only fall
   (`config/raw-gray.yaml`).

## Consequences

- A few looks became one: the small buttons of the IDE, the shell and the JSON view share a size, the
  chosen member of a joined set looks the same everywhere, and a field has one padding.
- The studio's data points stay smaller than 44 px: a point's place is its data, and larger circles
  would cover their neighbours.
- A formula and the Czech of the app's own texts have rules of their own, with their own changes.

## Alternatives

- **A rule for every `button` on a phone.** Rejected: it would stretch controls inside a drawing, and a
  copied class list would still drift on every other width.
- **24 px, as WCAG 2.5.8 asks at least.** Already held (rule project.doctrine-gate); the owner's bar for a
  phone is 44 px.
