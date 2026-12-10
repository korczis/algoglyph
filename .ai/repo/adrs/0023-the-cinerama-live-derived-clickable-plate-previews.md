---
schema: adr/v1
id: adr-0023
kind: adr
title: "The cinerama: live, derived, clickable plate previews on one curved strip"
status: superseded
date: 2026-12-09
superseded_by: adr-0029
tags:
  - ui
  - landing
  - live
  - derived
provenance:
  origin: authored
---

# 23. The cinerama

## Context

The owner, on 2026-12-09 (Czech, verbatim): "karty v carousel nejsou live / klikatelne / derived
/ inferred / dynamic / generic" (the carousel's cards are not live, clickable, derived, inferred,
dynamic or generic); "at jsou tam cinerama like nahledy" (make them Cinerama-like previews); "co
neni live a pokryto playwright testy neexistuje" (what is not live and covered by Playwright tests
does not exist).

The landing's carousel showed one slide at a time, each a still thumbnail (a data URL rendered
once by the gallery's queue); only the picture was a link, the slide said nothing of its wing's
progress, and no other page reused it. Production (revision c8a1f4fc, observed 2026-12-09) served
an older landing still: a mosaic of nine still thumbnails, none of them a link.

## Decision

1. **One component, `src/ui/cinerama.ts`.** A wide strip of screens on a concave curve: the
   centre one large and flat, its neighbours (two a side from 640 px, one on a phone) turned
   about the vertical axis with their outer edge towards the reader, under a perspective of about
   two strip widths, like the side panels of a Cinerama screen. Its pure parts (`strip`, `spanFor`,
   `centreWidth`, `pose`, `transform`) are unit tested; it builds its own markup, adapted from the
   Pro carousel and Pro cards, so the landing and every node page share it, and Alpine drives only
   `sync` and `close` (`Alpine.data('cinerama')` in `src/main.ts`), never proxying the instance.
2. **Live within the budget.** Only the centre screen runs, on the stage (`src/core/stage.ts`, the
   one place a p5 instance is made), mounted `SETTLE_MS` after the strip rests on it, with
   `fit`, density 1 and no pointer input; the stage pauses it off screen, mounts it paused under
   reduced motion, and every move destroys it before the next mounts, so the strip adds at most
   one plate at its defaults to the main thread, which `test/budget/` already proves for every
   live plate. The side screens are the gallery's thumbnails, rendered one at a time by the page's
   queue. When a plate's page hides the collection (`view !== 'browse'`), the strip sleeps: its
   plate is destroyed, its clock stops and its full view closes.
3. **Clickable.** Every screen is a link to `#/p/<id>`; the caption links the wing (`#/c/<wing>`),
   the plate, its code (`#/ide/<id>`) and each MCP tool that covers it (`#/mcp?tool=`, from
   `virtual:code-docs`), or says "Not callable via MCP yet". Arrow keys move, Enter opens the
   centre plate, a full view fills the viewport and Escape leaves it.
4. **Derived.** `src/landing/carousel.ts` derives the slides: `showcase` one live plate per wing
   in the taxonomy's order, `nodeStrip` every live plate under a node in catalogue order; each
   slide carries its wing's live and total counts from the catalogue model, drawn as a fraction
   and a bar. Nothing is listed by hand (rule `project.derived-facts`).
5. **Proven in a browser.** `scripts/lib/audit-cinerama.mjs`, run by the gate's `landing` section
   and by its `wings` section on the first wing, in both themes at 390 and 1440 px: the slides
   equal the catalogue's derivation, every screen links its plate, the side screens are turned,
   the centre canvas's pixels change between two frames, keys, full view, Escape, a click and
   Enter open the plate and nothing keeps running behind it, and under reduced motion the strip
   neither plays nor runs.

## Alternatives rejected

- **Every screen live.** Three to five p5 instances (and WebGL contexts) at once on the landing
  is the running wall's cost (`src/core/wall.ts`) on the page every visitor opens first; the side
  screens are angled and small, so their thumbnails lose nothing a reader can see.
- **Markup in `index.html` twice.** Two copies of the strip would drift; the component builds its
  own markup instead, from the same Pro classes.
- **A 3D library for the curve.** CSS `perspective` and `rotateY` give the curve with no new
  dependency and no extra WebGL context.

## Consequences

- The landing's previous carousel markup and `nearby` are gone; the browser gate's landing checks
  moved from `[data-carousel-landing]` to `[data-cinerama="landing"]`.
- Every node page (`#/c/<key>`) opens with a cinerama of its live plates above its shelves.
- Later: the strip's position and full view are not yet in the URL (the plate's own page is the
  deep link); a node with many plates shows a counter instead of a dot per slide (`MAX_DOTS`).
