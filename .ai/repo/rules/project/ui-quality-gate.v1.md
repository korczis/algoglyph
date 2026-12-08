---
id: project.ui-quality-gate
version: 1
kind: rule
title: UI changes pass the browser gate
description: Every change to the page, styles or plates passes the browser gate in a real browser with no finding.
statement: Before merging a change to index.html, src/ or public/, run `npm run verify` and fix until scripts/audit-ui.mjs reports no axe WCAG 2.2 A/AA violation, no console error, no horizontal overflow, every thumbnail rendered, every plate and every routed figure page (ADR 0009) mounted with a readout, a cold reload working offline, in light and dark, at 390 px and 1440 px.
status: active
class: blocking
depends_on: [fleet.ui-uses-flowbite-pro@1, project.viz-component-layer@2]
tags: [ui, accessibility, testing]
---

# Rationale

A canvas collection fails in ways a typecheck cannot see: a plate that throws on mount, a
control without a label, a gallery that overflows a phone, a theme with unreadable text.

# Required behaviour

- `scripts/audit-ui.mjs` is the gate; CI runs it in `validate` and `pages.yml` deploys only
  what passed it.
- A new check is added to the gate, not run by hand once.
- A plate's canvas and its charts can be read at once: its `layout` section opens a charted
  plate and a lab in both themes and widths, passes axe without overflow in every layout
  (beside, over, below) with the charts never covering the side column or the article at any
  scroll offset, and at 1440 px finds the canvas and the first chart in view together in beside
  and over, in full screen as well (plate and lab), the overlay inside the canvas, the choice
  surviving a reload and `C` cycling it (and doing nothing on a plate without charts).
- The site works offline after one visit: its `offline` section loads the built site once, finds
  the service worker in control with every hashed asset in the cache of the build's revision,
  then stops the server and sets the context offline, and a cold reload of the landing page, a
  plate and `#/book` (the Pathfinding Laboratory evaluating on the lab module) renders with
  readouts and no console error.

# Failure behaviour

A failing gate blocks the merge; it is fixed, never skipped.

# Verification

`node scripts/audit-ui.mjs` exits non-zero on any finding.
