---
id: project.doctrine-gate
version: 1
kind: rule
title: The UI doctrine is a gate, not a reading
description: The owner's UI doctrine (nothing moves by itself, nothing is distorted, every target is reachable, every control is named, one UI kit) is measured on every route and in the source, and a defect is refused.
statement: Run `node scripts/check-doctrine.mjs` and the doctrine section of the browser gate (`node scripts/audit-ui.mjs --only doctrine`) before merging a change to index.html, src/ or package.json; the change adds no auto-advancing content, no CSS 3D or perspective transform, no control under 24 px square, no unnamed control, no dead link and no second UI kit, and a known violation is a listed exemption naming the branch that removes it.
status: active
class: blocking
depends_on: [fleet.ui-uses-flowbite-pro@1, project.ui-quality-gate@1, project.nothing-moves-unprompted@1]
tags: [ui, accessibility, doctrine, testing]
---

# Rationale

This rule measures what `project.nothing-moves-unprompted` states (ADR 0029) on every route the
site links, not on the landing alone, and adds the checks that rule leaves to a reader: controls
under 24 px anywhere, unnamed controls, dead links, one UI kit, component-variant ratchets.

The landing carousel (the cinerama, ADR 0023) reached production although the doctrine forbids
what it does. The review of 2026-12-10 (`.ai/repo/knowledge/curated/review-2026-12-10.md`) found
why: a doctrine sentence with no measurement is only a reading.

- (a) Before ADR 0029 no rule covered auto-advancing content, CSS 3D on content, or a control smaller than a
  finger. `project.ui-quality-gate` even required the curve ("screens turned on a curve") and
  its gate proved it: the gate tested the defect as a feature.
- (b) `fleet.ui-uses-flowbite-pro` is verified by "a reviewer"; the owner-level verifier is skipped
  in CI ("CI runs without it"), so Flowbite fidelity is checked nowhere that blocks a merge.
- (c) The browser gate ran axe on the first state of a page, once, and hidden slides were never
  visible to it; it never watched a page over time, so motion was invisible to it.

# Required behaviour

- `config/doctrine.yaml` is the only list: patterns, the files they read, exemptions. The gate
  has no list of its own.
- `scripts/check-doctrine.mjs` reads the source (`npm run doctrine`; runs in `verify --fast`):
  `no-css-3d`, `no-autoplay`, `no-dead-link`, `no-other-ui-kit`, and `requires` (Flowbite is
  declared and used). Its `--negative-control` plants each defect and requires the refusal.
- `scripts/lib/audit-doctrine.mjs` is the doctrine section of `scripts/audit-ui.mjs`: it derives
  the routes from the site's own links and the catalogue, and on each, in light and dark at 390 and
  1440 px, refuses 3D, motion outside a canvas or live readout (watched over time, on pages that are
  not plates), controls under 24 px, unnamed controls, dead links, horizontal overflow and any axe
  WCAG 2.2 A/AA violation. It starts by proving it refuses a planted page (a negative control) and
  accepts a clean one with a live canvas.
- An exemption names the file or selector, the reason and the branch that removes it, is printed
  on every run, and a static exemption that matches nothing is itself a finding. An exemption is
  never added to hide a defect nobody is fixing; that is an issue.
- A new doctrine sentence is added to the config with its check in the same change.

# Failure behaviour

A finding blocks the merge and is fixed; it is never skipped, and the exemption list never grows
for a defect without a fix branch.

# Verification

`node scripts/check-doctrine.mjs --negative-control` exits 0 only when every planted defect is
refused; `node scripts/audit-ui.mjs --only doctrine` exits non-zero on any finding.
