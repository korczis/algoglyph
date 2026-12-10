---
schema: adr/v1
id: adr-0029
kind: adr
title: "The landing's wing gallery replaces the cinerama: every wing at once, nothing moves unprompted"
status: accepted
date: 2026-12-10
supersedes: [adr-0023]
tags:
  - ui
  - landing
  - accessibility
  - live
  - derived
provenance:
  origin: authored
---

# 29. The wing gallery

## Context

The owner, on 2026-12-10: the carousel on the landing is "pretty ugly, it breaks probably every
rule: rules, LLM, UI, UX". The cinerama of ADR 0023 had these defects, all measured on production:

- a 3D cover flow (`rotateY`, perspective): side screens tilted, overlapping and cropped by the
  frame and the viewport; a data plot perspective-distorted, which the visualization rules forbid;
  the previous and next arrows sat on the plot;
- it advanced by itself every six seconds (a Pause button does not excuse motion that starts
  unprompted; WCAG 2.2.2) and was not tied to `prefers-reduced-motion` until the reader pressed Play;
- 14 dot buttons wrapped onto two rows at 390 px, with targets under 24 px (WCAG 2.5.8);
- the summary ended in an ellipsis on a phone, and a paragraph of instructions sat under the strip;
- it hid 13 of the 14 wings at any moment; the landing is for showing the wings;
- "Not callable via MCP yet" was a dead end; the page was 17,825 px tall at 390 px.

The owner added: whatever can be interactive, live and driven in real time must be, and everything
must be unified in one card, not a parallel component.

## Decision

1. **A grid, not a strip.** The landing shows a Flowbite card for every wing (14 today, derived
   from the taxonomy by `src/landing/wings.ts`, never listed by hand), directly under the hero. A
   card carries the wing's title linking `#/c/<wing>`, its live/total count and progress bar from
   the catalogue model, the featured plate's picture linking `#/p/<id>`, Run, Expand and "All N".
   On a phone the card is a row (picture left) so the 14 cards stay compact (the page was 17,825 px
   tall at 390 px with the cinerama). Nothing is clamped or truncated.
2. **One card pattern.** The picture is the gallery card's own (`data-thumb`, the page's thumbnail
   queue, `src/core/thumbs.ts`); the live plate is mounted by the same `Stage` the running wall
   and the plate page use. The cinerama's component, its clock (`Autoplay`), its pose maths, its
   tests and its browser checks are deleted, as is `ThumbQueue.add`'s `first` argument, which only
   it used.
3. **Live, and driven by the reader.** A card's plate runs its own code on that card only when the
   reader points at it, focuses it or presses Run; leaving stops it and destroys the stage. One
   card runs at a time (within the main-thread budget). On the picture: arrows, Home and End move
   between cards, Space runs or pauses that card, "." steps it, Enter opens the plate. Under
   `prefers-reduced-motion` a card mounts paused (its first frame) until Run or Space.
4. **A full view that is a modal and an address.** Expand opens a native `<dialog>` (Flowbite
   modal markup), so Escape closes it, focus stays in it and the page behind is inert. It runs the
   plate with Play/Pause, Step, Reseed, Defaults and the plate's own parameter controls, and links
   the wing, the plate, its code and each MCP tool (or the list of MCP tools: never a dead end).
   The state is the address `#/?wing=<key>`: a reload and a shared link reopen it, Escape and the
   close button return `#/`. Opening is the reader's action, so it plays unless reduced motion.
5. **Node pages lose the strip.** A wing's page opens with its title, shelves and plate cards, which
   already show every live plate with its picture; a second copy above them added nothing and cost
   a plate's frames.
6. **Camera.** No plate reads a camera today (nothing calls `getUserMedia`). When one does, its
   full view offers "Use your camera" behind a click and the browser's permission prompt, and the
   gate runs it on Chromium's fake device. Nothing asks for a camera without a click.
7. **Enforced.** Rule `project.nothing-moves-unprompted` and `test/ui-doctrine.test.ts` refuse
   auto-advancing content and CSS perspective or yaw on page UI; the gate's `landing` section
   (`scripts/lib/audit-wing-gallery.mjs`) proves, in both themes at 390 and 1440 px and under
   reduced motion: all wings visible and linked as derived, no canvas or timer before an action,
   focus, arrows, Space, pointer, Run, Expand, Escape, the deep link, axe and no overflow.

## Alternatives rejected

- **Fix the cinerama** (no autoplay, bigger dots, no tilt). What remains is a carousel: 13 of 14
  wings hidden, which is the owner's complaint.
- **Every card running at once.** 14 stages exceed the budget and move on their own.
- **A tabbed or accordion landing.** Hides wings as well and is not deep-linkable by wing.

## Consequences

- `src/ui/cinerama.ts`, `src/landing/carousel.ts`, `test/cinerama.test.ts` and
  `scripts/lib/audit-cinerama.mjs` are gone; ADR 0023 is superseded.
- Touch devices have no hover: Run and Expand are real buttons with 32 px targets or more.
- Later: pointer scrubbing of a card's plate (its own pointer input) is not wired; the plate's page
  and the full view carry the plate's controls.
