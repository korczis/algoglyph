---
id: project.ui-quality-gate
version: 1
kind: rule
title: UI changes pass the browser gate
description: Every change to the page, styles or plates passes the browser gate in a real browser with no finding.
statement: Before merging a change to index.html, src/ or public/, run `npm run verify` and fix until scripts/audit-ui.mjs reports no axe WCAG 2.2 A/AA violation, no console error, no horizontal overflow, every thumbnail rendered, every plate and every routed figure page (ADR 0009) mounted with a readout, every facet's running view (#/<facet>?view=running) running each live card within MAX_RUNNING and freeing every stage on leaving, a cold reload working offline, in light and dark, at 390 px and 1440 px.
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
- A game (an entry tagged `game`) is played by the gate, not only mounted: drawn by three.js,
  started by a key and by a press on the canvas, won by keys alone along the way out, its keys
  never reaching the page's shortcuts, and the next round opened (the `games` section). Where no
  graphics card draws, it has one frame unfinished at most, and a reader leaves it, running or paused,
  within 5 s of what a blank page takes, or in its first second within 20 s or four times what a flat
  plate takes, and compiles no physical material's shader. The picture of a reader with a graphics card
  (full size, physical materials, shadows, bloom, multisampling) is drawn once, and cards of several
  speeds, by a virtual clock, get the level they can keep up with
  (`scripts/lib/audit-leave.mjs`).
- A plate's canvas and its charts can be read at once: its `layout` section opens a charted
  plate and a lab in both themes and widths, passes axe without overflow in every layout
  (beside, over, below) with the charts never covering the side column or the article at any
  scroll offset, and at 1440 px finds the canvas and the first chart in view together in beside
  and over, in full screen as well (plate and lab), the overlay inside the canvas, the choice
  surviving a reload and `C` cycling it (and doing nothing on a plate without charts). A chart
  keeps its panel while its title changes and loses it with the run that drew it, the first of a reader's runs is drawn as its point, and
  no text on the canvas is cut by its edge (`scripts/lib/audit-charts.mjs`).
- The landing shows every wing at once as a card (`src/ui/wing-gallery.ts`, ADR 0029, rule
  `project.nothing-moves-unprompted`): the `landing` section (`scripts/lib/audit-wing-gallery.mjs`)
  proves that the cards equal the catalogue's derivation, each links its wing, its plate and its
  full view, nothing runs before the reader acts, focus, arrows, Space, the pointer and Run drive a
  card's plate, Expand opens a modal whose address (`#/?wing=<key>`) survives a reload and which
  Escape closes, in both themes and widths, with axe, no overflow, and a still first frame under
  reduced motion.
- The home page and the collection are reached by name: the `collection` section
  (`scripts/lib/audit-home.mjs`) finds Home the sidebar's first link and the current page at `#/`,
  Collection opening `#/collection` (every catalogued entry, no hero, then current), Home bringing
  the hero back and `G` opening the collection.
- The site works offline after one visit: its `offline` section loads the built site once, finds
  the service worker in control and, once its background fill is done, every hashed asset in the
  cache of the build's revision, then stops the server and sets the context offline, and a cold reload of the landing page, a
  plate and `#/book` (the Pathfinding Laboratory evaluating on the lab module) renders with
  readouts and no console error.
- A returning reader gets the new build (issue #108): the `update` section
  (`scripts/lib/audit-update.mjs`) serves the built site and then the same site under another
  revision; one reload of a reader's tab, with another tab of the old build open, puts the new
  worker in control of both, the MCP route answering with the new revision and card from the new
  build's cache, the tab reloading itself once (never in a loop) and `tools/list` answering 200; a planted new worker that ignores the page's message is refused (it must stay
  waiting); a page whose lazy chunks are gone reloads once and never in a loop.
- What no other section does as a reader does it is in `ways` (`scripts/lib/audit-ways.mjs`): Copy
  link gives the address of the plate's own page and that address opens the plate with its seed; a
  chart is read as a table and drawn again; a diagram whose library did not arrive keeps its source
  and is drawn later; a plate's code opens although the first request after the network came back
  fails; without a network, code and files never read here say so in English and Czech, ask for nothing
  and open by themselves once it is back; a function block with a choice and a number as input computes, and a graph with an unknown
  control, a choice that is not offered or a circle is refused by name.

# Failure behaviour

A failing gate blocks the merge; it is fixed, never skipped.

# Verification

`node scripts/audit-ui.mjs` exits non-zero on any finding.
