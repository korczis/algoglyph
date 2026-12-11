---
id: project.nothing-moves-unprompted
version: 1
kind: rule
title: Nothing moves unprompted, and no plot is distorted
description: The site's own UI never advances, plays or animates content on its own, and never puts a plot in CSS perspective.
statement: A page, a card or a gallery never changes its content on a timer and never starts a plate, a canvas or a camera before the reader points at, focuses, presses or opens it; a reader who asked for reduced motion gets a still first frame until they press Run; no page UI uses a CSS perspective, rotateX or rotateY on content (a plate's own WebGL scene is its model, not page UI).
status: active
class: blocking
depends_on: [project.ui-quality-gate@1]
tags: [ui, accessibility, visualization, landing]
---

# Rationale

Content that moves on its own fails WCAG 2.2.2, hides most of what the page holds behind one item at
a time, and a data plot seen through a CSS tilt is no longer the plot (ADR 0029 replaced the
cinerama of ADR 0023 for exactly these reasons).

# Required behaviour

- The landing shows every wing at once (`src/landing/wings.ts`); a carousel, slider or auto-advancing
  strip is not used.
- A live plate on a card starts on pointer, focus or Run, runs on that card only and stops when the
  reader leaves; under `prefers-reduced-motion` it mounts paused.
- The hero's plate (`data-hero-stage`, the fullest wings from `heroCards` in
  `src/landing/wings.ts`) follows the same card pattern: its picture until the reader acts, then
  Run. One plate runs on the whole page, so a gallery card that starts stops the hero's
  (`src/ui/wing-gallery.ts`), and picking another wing stops it.
- Targets are at least 24 by 24 CSS px (WCAG 2.5.8); no content is clipped by an ellipsis on a phone.
- A full view is a modal `<dialog>` that Escape closes, and its state is in the address.

# Failure behaviour

`test/ui-doctrine.test.ts` and the browser gate's `landing` section fail the change; it is fixed,
never skipped.

# Verification

`npx vitest run test/ui-doctrine.test.ts`, and `node scripts/audit-ui.mjs --only landing`.
