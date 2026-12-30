---
id: project.viz-component-layer
version: 2
kind: rule
title: Every visualisation is a plate on the shared stage, discovered from its path
description: Visualisations exist only as engine kernels or bespoke plates, found by convention and joined with their catalogue entry; only the stage creates p5 instances, sizes canvases, pauses them and picks the ground colours.
statement: Add a visualisation as a kernel src/kernels/<engine>/<id>.ts for an existing engine, or as a bespoke plate algorithms/<id>/plate/plate.ts with a default export, drawing only through the PlateContext it is given; never list it by hand, and never call `new p5`, createCanvas, pixelDensity or choose a background colour outside src/core/stage.ts and src/core/palette.ts.
status: active
class: blocking
depends_on: [fleet.ui-uses-flowbite-pro@1]
tags: [ui, visualization, accessibility, p5, catalogue]
---

# Rationale

One layer owns what every plate needs alike: canvas size from the host and aspect ratio,
pixel density, pausing by hand, off screen (IntersectionObserver) and under
`prefers-reduced-motion`, stepping, PNG export, `role="img"` with a label, seeded randomness,
light/dark grounds and the gallery thumbnails. A plate that does any of this itself breaks
one of them silently. Version 2 (ADR 0004): the registry is discovered, so a list kept by
hand can no longer disagree with the code, and a family of algorithms shares one engine.

# Required behaviour

- An engine (`src/engines/<engine>/index.ts`) turns a kernel into a plate and several into a
  lab; a kernel holds the algorithm only, working through the engine's instrumented
  operations, so its readouts are counted from its own run.
- A bespoke plate is `algorithms/<id>/plate/plate.ts` with a default `PlateCode` export; pure
  algorithm or integrator code lives beside it in its own module so it can be unit tested.
  Code shared by several bespoke plates lives in `src/plates/_shared/<name>/`, which has no
  `plate.ts` and so is never discovered as a plate; a plate never imports another plate, which
  `test/plate-boundaries.test.ts` checks for every file of `algorithms/*/plate/` and `src/plates/`.
- The directory or file name is the catalogue entry's `id`; `src/registry.ts` joins them and
  numbering comes from the catalogue's taxonomy order, never from code.
- A chart's panel is its `id`, never its title, which may carry a measured value; a plate's one
  chart needs none, and a second one shown beside it has one (`src/core/chart-panels.ts`,
  `test/chart-panels.test.ts`). The charts of one frame are the charts of the run: a panel none of
  them is drawn in goes, and a run without a chart says so (`ctx.noChart`).
- Randomness comes only from `ctx.rnd` or a `mulberry32` seeded from `ctx.seed`; a URL with
  `?seed=` reproduces the picture.
- Colours come from `ctx.palette()`, `ctx.bg` and `ctx.fg` (`src/core/palette.ts`).
- A three.js scene is a `mode: 'three'` plate: the stage gives it a 2D canvas like any other, and
  `src/core/three-view.ts` is the only place a `WebGLRenderer` is made. Such a plate renders into
  rectangles of its own canvas through a `ThreeView`, draws a 2D picture when `ThreeView.open`
  gives null (no WebGL 2), and implements `Sim.dispose`, which the stage calls on unmount and at
  a thumbnail's end so the context is given back at once (`test/three-path.test.ts`).
- `draw()` never relies on `p.frameCount` (thumbnails run several frames per p5 frame), and
  work that would block a frame for long (a lab's scaling runs, a direct-summation force pass,
  the next run of a loop) is spread over frames. A plate fits the main-thread budget of
  `config/budgets.yaml`, proven by `test/budget/` for every live plate and lab, in three
  checks derived from its own controls: creation and the first frames at every width and every
  heavy corner (each range at its maximum and, in turn, at its minimum; each select option); the
  frames past the end of a run, where a loop rebuilds, for every option of each select that
  changes the work (a parameter that only changes the look is marked `cosmetic`, as palettes
  are); and a slider dragged without a remount. An array kernel too costly to trace in one frame
  at the engine's largest input declares `maxN`, derived from its measured cost, and its slider
  (and every lab it races in) stops there.
- A control's range ends where its extreme's measured cost exceeds the main-thread budget times
  `max_n_margin` (`config/budgets.yaml`, the one source; the margin a capped kernel's `max_n`
  keeps, so a widened range is not a flake under load), measured by `test/budget/` (which runs
  each range at its maximum and, in turn, its minimum, and each select option), and nowhere
  sooner: a setting that only costs more than the default, or more than the plate's heaviest run
  before the control existed, stays in the range. A corner over that margin is made cheaper or
  its range ends there. Measured 2026-11-15 (`test/budget-isolation.test.ts`, opt-in with
  `BUDGET_ISOLATION=1`, on the main thread's CPU clock): a reading after heavier subjects still
  differs from the same reading alone (lorenz-attractor up to x1.9 in 3 of 6 rounds; the sorting
  targets only in a cold first round), and load moves readings up to x7 between runs, so the
  margin is advisory, not enforced by the gate, until a per-subject process split exists.
  A range that ends sooner
  for another reason (its inputs cannot fill the plate, or the run no longer means what the
  plate shows) says why in a comment at its declaration.
  The gate counts CPU time, calibrated against a fixed reference workload before each check and
  again after a reading over budget, so it judges the plate's work and not the machine's speed or
  load; each repeat takes a new seed, so a cache
  never answers for the work; outside CI the budgets carry `local_headroom`, so a plate that
  passes on a developer's machine passes on CI's runners.
- A frame's share of a run is counted, never only timed: a wall-clock slice always finishes the
  step it started, and under load a frame's CPU outgrows its wall time. Engines that resume a
  run per frame bound it by a count (graph `FRAME_UNITS`, signal `STEPS_PER_FRAME`, stochastic
  `PIECES_PER_FRAME`, grid `BUILD_EVENTS_PER_FRAME`); a kernel whose units cost more than the
  engine's flat unit declares it (a graph kernel yields the uncounted work it did, a grid kernel
  whose events resume a deep recursion sets `eventCost`).
- A lab never puts two heavy pieces of work in one frame: it traces at most one kernel a frame,
  draws nothing on a frame that traces (the canvas keeps its last picture; readouts are still
  published), shows a new generation's panes on a frame that traces nothing, and measures no size
  larger than the input its slider allows (`test/engine-array-lab.test.ts` counts the traces per frame).
  Readout counts go through `src/core/format.ts` (`count`), one `Intl.NumberFormat` made once.
- Correctness tests are not judged on wall-clock time: no test sets a limit shorter than the
  suite's `testTimeout`, and a Rust test's time bound is only a hang guard of at least 30 s
  (`test/suite-contract.test.ts`); time is judged only by the budget gate, in CPU time.
- Work that grows with the canvas or with the steps asked per frame is bounded with
  `src/core/budget.ts` (`cellWithin`, `stepsWithin`), and the readout says what was done
  (`bounded`): a bounded quantity is never shown as the value asked. A state that decays
  towards zero (a dying reaction, a damped wave) is stored through `flush`, so it never sits in
  subnormal floats, which x86 processors compute far slower than Apple silicon; a test of the
  plate's module proves its decayed state holds no subnormal value.
- A parameter that changes the structure (grid size, counts, scene) sets `rebuild: true`.
- How fast a run is drawn is derived from `config/pacing.yaml` and from the run itself, never
  typed (ADR 0008): every plate declares `pace` (a kind and a unit; an `emergent` stream or a
  `still` plate with its reason), paces through `src/core/pace.ts` (`Pacer`, `paceParam`), and
  keeps no rate control of its own unless it is emergent or still. A fractional rate is carried
  between frames, never rounded up; the applied rate is clamped to the engine's own per-frame
  maximum, so the budget gate's heaviest corner does not move; the end-of-run hold is
  `HOLD_FRAMES`. At its defaults a paced run lasts within its kind's window and shows at most its
  kind's ceiling of changes a second (a stream may declare a calmer `per_s`, never a faster one),
  and never more than it showed before ADR 0008 (`test/fixtures/pacing/before.json`), proven by `test/pacing.test.ts` for every live plate and lab
  and driven to its end by `npm run test:pacing`.

# Failure behaviour

Code outside the stage that creates a p5 instance or canvas, a plate listed by hand, or code
without its catalogue entry is a blocking finding.

# Verification

`npm run catalogue -- --check` refuses code without an entry and a live entry without code;
`test/registry.test.ts` loads every live entry; the browser gate mounts every live plate and
lab. A reviewer checks the rest: `grep -rn "new p5\|createCanvas\|pixelDensity" src --include=*.ts`
must name only `src/core/stage.ts`, and `new WebGLRenderer` only `src/core/three-view.ts`
(`test/three-path.test.ts` checks both of that and the `dispose` of every three.js plate).
