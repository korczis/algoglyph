# Architecture

How algoglyph is put together, what is authored and what is derived, and where each part can
be extended. The decision behind it is ADR 0004
(`.ai/repo/adrs/0004-catalogue-in-frontmatter-multi-level-taxonomy-engines-kernel.md`); the
rules that hold it in place are `project.catalogue-integrity`, `project.viz-component-layer`,
`project.no-fake-science` and `project.ui-quality-gate` under `.ai/repo/rules/project/`.

## Delivery chain

Every capability reaches its callers by one path, and every explanation of the project shows it
in this order (ADR 0025, rule `project.delivery-chain`):

```text
Rust                      crates/: the kernels (algoglyph-kernels), the registry and the MCP server
  │                       (algoglyph-runtime), the lab (algoglyph-lab), the CLI (algoglyph-cli);
  │                       Rhai packages (algorithms/<name>/) run on the same runtime
  ▼  scripts/wasm.sh      cargo rustc --crate-type cdylib --target wasm32-unknown-unknown
WebAssembly               src/wasm/algoglyph_kernels.wasm, src/wasm/algoglyph_lab.wasm (build
  │                       outputs); the lab module answers MCP with algoglyph_runtime::mcp::reply
  ▼  Vite plugins         scripts/lib/vite-mcp-routes.mjs, vite-webmcp.mjs, vite-install.mjs
Derived Pages (MCP)       capabilities.json, .well-known/mcp.json, mcp/tools.json, mcp/tools/*,
  │                       WebMCP tools on document.modelContext, POST <base>/mcp from the service
  │                       worker: every one the native server's own answer, never hand-written
  ▼  .github/workflows/   pages.yml (validate, deploy, verify) and pages-fast.yml
GitHub Pages              https://korczis.github.io/algoglyph/, revision.txt verified after each deploy
```

Browser agents reach the tools through WebMCP, Chrome's proposed web standard for pages that
offer tools to agents (<https://developer.chrome.com/docs/ai/webmcp>: an origin trial from Chrome
149, `chrome://flags/#enable-webmcp-testing` on a developer's machine, DevTools and the Model
Context Tool Inspector extension to debug it). Every other client speaks the Model Context
Protocol (<https://modelcontextprotocol.io/specification/2026-07-28>) to the same server: Claude
Code through the install channel, any HTTP client through the MCP routes.

The stages' facts (crate names, module names, tool count, deploy workflows) are never typed in a
public explanation: `scripts/lib/chain-facts.mjs` reads them from the repository and
`src/landing/chain.ts` turns them into the stages that the README's derived `chain` region
(`scripts/build-readme.mjs`) and the home page's `data-landing-chain` section (through the
build's `__ALGOGLYPH_CHAIN__`) both show. `checkChain` refuses an explanation that misses a
stage, puts one out of order or omits the WebMCP link.

## One source

```text
catalogue/                         authored: the only description of the collection
  taxonomy.yaml                    the classification tree, any depth, display order
  labs.yaml                        comparison labs: id, title, summary, engine
  facets.yaml                      sections across the wings: id, title, summary, and a tag (with
                                   a mode) or a `from` that derives the members (served-tools, complete)
  sources.yaml                     cited works and practice areas
  sources/<id>.yaml                a cited work's algorithms by chapter and section, one entry per row
                                   (ADR 0028); its citations and the Sources page (#/sources) derive from it
  entries/<id>.md                  one algorithm: front matter + summary + reading notes
  figures/collections.yaml         figure collections of cited works (ADR 0009)
  figures/<coll>-<vol>-<ch>.yaml   one chapter's figure occurrences: number, class, paraphrase,
                                   the plate and setup that model it, the source review
        │
        ▼  scripts/lib/catalogue.mjs (one parser, one validator)
        │
        ├── virtual:catalogue      what the site ships (Vite plugin; an error fails the build)
        ├── README.md regions      scripts/build-readme.mjs
        ├── .ai/repo/project       MC-<wing> milestones, IC-<wing>-<engine> issues (plan)
        └── the browser gate       scripts/audit-ui.mjs reads what to prove from it
```

Nothing derived is edited by hand, and every derived file has a `--check` that fails when it
is stale.

## An entry

```yaml
---
id: quicksort-three-way            # = file name = route #/p/<id>
title: Quicksort, three-way partitioning
taxonomy: sorting/quicksort        # a leaf of taxonomy.yaml
status: live                       # live when its code exists, planned otherwise
engine: array                      # an engine, or custom for a bespoke plate
schema: algoglyph.entry/v2         # the contract version; absent means v1
labs: [sorting]                    # labs.yaml ids; the lab's engine must match
sources: [{ id: sedgewick-aic, ref: 'Part 3: Sorting' }]
tags: [sorting, quicksort, duplicate keys]
complexity: linear when the number of distinct keys is constant
related: [quicksort]               # one way; the reverse link is derived
# optional: mode, interaction, motivation, order
---

The first paragraph is the summary (cards, search, social text).

Every further paragraph is a reading note on the plate's page.
```

What a plate takes (its controls, a press, a drag, an orbit, the keys, a gamepad, the microphone, a
camera frame) is never written in its entry: `npm run inputs` runs every live plate headless
(`test/support/inputs.ts`), once untouched and once given each input, and writes
`catalogue/inputs.json`, with whether the plate publishes a chart. The page shows it under the picture, `catalogue.json` serves it and the
README lists it. `interaction` is the part no run can say, what a reader sees change; a sentence
that names an input or a control the plate does not have, or leaves out one on its picture, is refused.

`catalogue new` scaffolds the first five keys, `schema: algoglyph.entry/v2` and one tag: the
shelf's id or title, lowercased, whichever more of the shelf's live entries carry (the title
when they carry neither). `test/catalogue-new.test.ts` runs it in a temporary copy of the tree.

Numbering follows the taxonomy (leaf order, then `order`, then title) and changes when the
taxonomy does; links use ids. A public tree never names a private repository, organisation or
path: the validator refuses home paths and source locators, and an untracked deny-list
(`~/.config/algoglyph/private-terms` or `$ALGOGLYPH_PRIVATE_TERMS`) adds names locally.

## Extension points

| To add | Write | Discovered by |
|--------|-------|---------------|
| an algorithm of an existing family | `src/kernels/<engine>/<id>.ts` exporting `kernel` + its entry | path; the engine's harness test runs it |
| a family (an engine) | `src/engines/<engine>/index.ts` exporting `engine: Engine` and a harness `test/kernels-<engine>.test.ts` | path; `ENGINES` in `scripts/lib/catalogue.mjs` names it |
| a one-off visualisation | `algorithms/<id>/plate/plate.ts` with a default `PlateCode` + its entry (`engine: custom`) | path |
| code shared by bespoke plates | `src/plates/_shared/<name>/` (no `plate.ts`, so never a plate) | imported |
| a bound on per-frame work | `cellWithin` / `stepsWithin` / `bounded` from `src/core/budget.ts` | `test/budget/` |
| a plate's pace | `pace` on the `PlateCode` and a `Pacer` from `src/core/pace.ts` (an engine's plates have both); the numbers are `config/pacing.yaml` | `test/pacing.test.ts`, `test/pacing/` |
| a comparison | a `labs.yaml` entry; entries opt in with `labs: [<id>]` | the entries that name it |
| a cited work's algorithms by chapter and section | `catalogue/sources/<source-id>.yaml`: chapters and rows of section, name and the one entry that holds it; a missing algorithm is a planned entry | each entry's citation (`Ch. N, §S name`) derived from the rows; the Sources page `#/sources[/<id>?chapter=&status=]` with per-chapter live and planned counts, labs and links; `api/sources.json` and the MCP tools `algoglyph.sources.list`/`.get` from the same derivation (`crates/algoglyph-runtime/src/sources.rs`); `test/sources.test.ts`, the runtime tests, the browser gate's `sources` section (ADR 0028) |
| a section across the wings | a `facets.yaml` facet with its `tag` (and a `mode` that obliges every plate drawn in it to carry the tag) | the entries carrying the tag; routed at `#/<id>` and, every card running, at `#/<id>?view=running`; listed in the sidebar and on the landing page; `test/facets.test.ts`, the browser gate's `facets` section |
| a derived section across the wings | a `facets.yaml` facet with `from:` instead of a tag (`served-tools`; a facet with neither, or both, is refused) | `served-tools`: every live entry a served MCP tool belongs to, by the link of the capability matrix's `mcp-tool` column (`scripts/lib/algorithm-tools.mjs` `entryTools`: a Rhai package's `cell.origin.path`, a Rust kernel's `catalogue`), shown as **Try it over MCP** at `#/try-mcp`, in the sidebar and on the landing page, each card linking its plate and its tool at `#/mcp?tool=<name>`; it holds the matrix's `landing` cell of every capability with a live entry; `test/facets.test.ts`, the browser gate's `facets` section (every member's plate and tool link) |
| a live input | a select param `input` whose option the plate reads with its own listeners on its canvas (`algorithms/one-euro-filter/plate/live.ts`: the pointer polled once a frame, the arrows while the canvas has focus, every attribute put back in `dispose`); thumbnails and wall cards replay the recording | the entry's tag `live-input`; the browser gate's `live` section drives it with real pointer moves and keys and refuses any request the input makes |
| an input from the live camera | an `ArmInput` in the plate (`arm`), a select option it names, `ctx.arm()` read in `draw`; thumbnails and wall cards replay the seeded input | the plate's code; the browser gate's `arm` section finds the plates there |
| a three.js scene | a `mode: 'three'` plate that opens a `ThreeView` (`src/core/three-view.ts`), renders its scene into rectangles of its canvas and lets go of it in `dispose` | the facet `#/3d`; the browser gate's games section plays an entry tagged `game` |
| a ray-traced plate | a `mode: '2d'` plate on `src/plates/_shared/raytrace/` (orbit camera and drag, BVH, scene, progressive film and sweep) with `pace: { kind: 'still' }` and a work budget a frame | path; `test/budget/rendering.test.ts` holds each frame to the budget at every corner |
| a chart | `ctx.chart({ title, x, y, series })` from any plate or engine; the title is free to change, and only a plate's second chart names its panel by an `id`; a panel that no chart of a frame is drawn in goes, and `ctx.noChart()` says that a run has none (`src/core/chart-panels.ts`) | rendered by `src/core/charts.ts`, placed beside, over or below the canvas by the reader's layout (`src/core/layout.ts`) |
| a heavy kernel | Rust in `crates/algoglyph-kernels`, a C ABI in `crates/algoglyph-kernels/src/wasm.rs`, a plate that imports `src/wasm/algoglyph_kernels.wasm?init` | built by `scripts/wasm.sh` |
| a classification level | a node in `taxonomy.yaml` (any depth) | the tree |
| a hook file | `hooks/<name>.rhai` (every contracted algorithm) or `algorithms/<id>/hooks/<name>.rhai` (one), defining any of `before`, `start`, `on_event`, `on_<kind>`, `after` | file name; `src/paper/hooks.ts`, the IDE's hooks panel |
| a proof about a tool | `proofs/<tool>.lean`, its header naming the Rust or TypeScript source it models | file name; `scripts/lean.mjs` |
| a blog post | `content/blog/<date>-<slug>.md` with front matter, an abstract, limitations and cited references | file name; `scripts/papers.mjs` |
| a check of the facts gate | `tools/checks/<name>.rhai` defining `fn check(file)` + a refused fixture | file name; `algoglyph facts` |
| a tunable constant of a compiled sorting kernel | the plugin reads `opt.<field>` of `Options::TUNABLE`; the sidecar record's `options` | the manifest (`build.rs`); a range control of the array engine; its law in `test/sorting-options.test.ts` |
| a measured claim on a page | `claims:` in the entry (`statement`, `readout`, `expect`, `setup`), ADR 0007 | `test/claims.test.ts` runs the plate and reads the readout |
| a control that applies in one mode | `when: { key: <select>, values: [...] }` on the parameter | the controls panel hides it otherwise; `test/registry.test.ts` checks the select and its values |
| a figure of a cited work | a figure in `catalogue/figures/<coll>-<vol>-<ch>.yaml` naming a live entry's plate and a `setup` of its parameters (ADR 0009) | routed once the chapter has a `review` and the plate is live and tested; `test/figures.test.ts` checks the setup; its `claims` (an entry claim's form) run in `test/claims.test.ts` with the setup under each claim's own |
| a node of the flow editor | for a whole engine: an `Adapter` in `src/flow/adapters.ts` added to `ADAPTERS`, with a test that its node reports the engine's own measurement (`test/flow-derive.test.ts`); for one helper: a `NodeDef` in `src/flow/nodes.ts` naming its entry, with a reference test in `test/flow-runtime.test.ts` (ADR 0011, rule `project.typed-flow`) | derived from the catalogue: an entry going live under an adapted engine needs no edit; the palette and the coverage panel list it |
| a runtime capability (ADR 0013) | the contract and engine in `crates/algoglyph-kernels/src/<capability>/`, an `impl Capability` in `crates/algoglyph-runtime/src/`, one `register` in `Registry::builtin`, a reference request and its native outputs under `crates/algoglyph-kernels/fixtures/`, and `capability:` on the entry it serves (rule `project.capability-contract`) | the registry: `public/capabilities.json`, HTTP, MCP `tools/list` and Rhai derive from it; `capabilities export --check` refuses a stale manifest |
| a guess before a run | `predict: Question[]` on the `PlateCode` and `ctx.outcome({ answers, lines })` once the run ends, the answers derived from the run (`algorithms/pathfinding-compare/plate/explain.ts`) | the shell renders the questions, the run controls and the verdicts; the browser gate walks every entry tagged `experiment`, and refuses a plate that asks without the tag |
| a task | a recipe in `justfile` with `[group]` and `[doc]` | `just --list` |

### Engine and kernel

An engine owns a family's input, drawing and measurement; a kernel is one algorithm and draws
nothing. The array engine shows the contract (`src/engines/array/`): a kernel works on the array
only through `ArrayOps` (`get`, `set`, `swap`, `less`, `lessAt`, `exch`, `aux`, `setAux`,
`range`), every operation is counted and recorded as a trace, and the plate replays the trace.
The readouts and the chart are counted from the trace, never asserted, and
`test/kernels-array.test.ts` runs every live array kernel on every input shape and size against
an independent reference, with a stability check for entries tagged `stable` and a
no-comparison check for entries tagged `non-comparison`.

Some operations annotate the trace without costing a compare or a write:

- `reserveAux(cells)` widens the auxiliary row before use (never narrows it), and
  `clearAux(lo, hi)` empties cells without counting an auxiliary write. The trace carries the
  reserved width as `Trace.auxN`, which the replay and the drawing size from.
- `phase(name)`, `lane(l)` and `round()` record what the kernel itself says about its
  structure: the phase it enters, the lane (worker, comparator column, thread) an operation
  belongs to, and the end of a round or of a pass over the data. They are counted in
  `Trace.marks` (rounds, phases, distinct lanes), with phase names in `Trace.labels`, and are
  never inferred. The plate shades and numbers the lanes, marks round boundaries on a timeline
  and shows them as readouts named by `ArrayKernel.roundUnit` ("Rounds", "Passes"); rounds go
  on the work chart when they are of its magnitude, otherwise on a chart of their own.
- `ArrayKernel.maxN` caps the plate's n slider and the lab's sizes for a kernel whose rebuild
  would not fit the frame budget at the engine's largest n; a sorting kernel takes it from the
  measured `max_n` in `catalogue/sorting-sidecar.yaml`.

A compiled sorting kernel's constants (the fan-in k and memory M of an external merge, the
processors p of a parallel sort, a radix b, a heap's arity d) are tunable without a line of
kernel-specific code. The Rust `Options` names them (`Options::TUNABLE`), `build.rs` derives
from each plugin's source which ones it reads, and the manifest lists them per kernel. A sidecar
record offers some of them as `options` (`{ name, label, min, max, step, default, own?, unit? }`), which
the catalogue gate checks against the manifest, the default being the kernel's own value. Where
the full-size constant would hide the method at a size a plate can show (BlockQuicksort's blocks
of 128 keys), `own` names the kernel's value, the plate opens at another default and its label
must say the own one; a lab, a growth curve or a flow, which sets no option, runs the kernel's
own. `test/sorting-shows-its-method.test.ts` proves that each such plate runs its method as it
opens, and that at the kernel's own value it does not. A record whose auxiliary structures hold no
keys (reverse bits, positions in a block) says `aux_scale: own`, and the plate draws that row on
its own scale (`ArrayKernel.auxOwnScale`). The
adapter makes them the kernel's `ArrayKernel.options` and sends each value as the module's option
word of that name (ABI 4, `ag_sort_options`), keyed into the trace cache; the array engine turns
them into range controls beside the pace control, so a link carries them and the budget gate
measures their extremes. `test/sorting-options.test.ts` holds each option to its algorithm's
counted law across its range, and `test/sorting-max-n.test.ts` measures `max_n` at the costliest
option corner.

A lab gives each kernel the same input and the same operation budget per frame, ranks them by
when they finish, and measures each one's work for n = 16 … 512, one size per frame, fitting the
growth exponent by least squares on a log–log scale.

Some labs can also be called (ADR 0038), as `algoglyph.lab.sorting` (the Sorting lab: up to 512 keys,
any of its entries), `algoglyph.lab.graph-search` (the Graph search lab: a grid of up to 300
cells, a start and a goal), `algoglyph.lab.shortest-paths` (the Shortest paths lab: a directed
graph without a cycle, up to 40 vertices, and a source), `algoglyph.lab.strong-components` (the
Strong components lab: a directed graph of up to 300 vertices) and `algoglyph.lab.union-find` (the
Union-find lab: connections between up to 300 sites). `crates/algoglyph-runtime/src/labs/` runs the kernels the registry
already compiles, or the entries' own Rhai packages, and answers one envelope: a run per entry with
its status, work and measures, and the ranking by work. A run whose kernel counts otherwise than the
plate's says so (`counts_as_plate`, `differs`). `scripts/labs.mjs` derives which kernel stands for
which entry (`crates/algoglyph-runtime/data/labs.json`) from the catalogue and
`config/callable-labs.yaml`. Every other lab has an entry that exists only in TypeScript, listed in
`config/lab-mcp-reasons.txt` and checked by `scripts/capability-matrix.mjs`. A lab's page links its
tool, or says it has none and why, in the bar the plates use (`labBar` in `src/ide/links.ts`).

### Charts beside the plate

Every chart a plate or lab publishes sits where the reader puts it (`src/core/layout.ts`):
beside the canvas (the default from 1024 px: the charts alone in the right column, staying in
view and scrolling on their own, the readouts under the canvas), over it (a translucent panel on the canvas's corner that
folds to its header) or below it (the default on a narrower screen). `#plate-view` in
`index.html` is one CSS grid whose areas `src/styles/app.css` arranges by `data-layout`; the
canvas's width depends on the layout and the viewport only, never on whether a chart has arrived,
so a plate's first chart never remounts it. A plate that publishes no chart (its record in
`catalogue/inputs.json`, derived by running it) reserves no column for one: beside, its readouts
take that column and its controls stand under the canvas. A change of layout remounts the stage once, when
it changes the canvas's width. A sticky box is bounded by its parent, not by its grid area, so the
sticky box beside is `#charts-body` inside `#charts`, which stretches over its column and nothing
else: the charts never slide over the readouts or the article. Over measures the canvas's top from
`#plate-main`, the grid area it shares with the canvas, so neither scrolling nor full screen's
padding moves it off the canvas. A chart is accepted only from the stage mounted for the page now
open, so work that outlives a plate never charts onto the next page. Full screen (`F`) takes `#plate-view`, so the charts stay with the
canvas; `C` cycles the layouts. The choice is kept in `localStorage` (`chart-layout`), like the
theme, and never in a link: it is how this browser shows a picture, not part of the picture. The
browser gate's `layout` section proves, in both themes and both widths, every layout clean under
axe and without overflow, the charts never covering the side column or the article at any scroll
offset, and at 1440 px the canvas and the first chart in view at once in beside and over, in full
screen too (plate and lab), the overlay inside the canvas, the choice surviving a reload, `C`
cycling it, `C` doing nothing on a plate that publishes no chart, and at 1280 px a chart or the
readouts beside every picture. A chart's words stay inside it (`src/core/chart-room.ts`): a name too
long for the end of its line moves to the legend, an axis's name breaks into lines, and a legend that
would take the plot's place becomes a list of buttons below the chart (`src/ui/series-names.ts`), one
per series, which shows or hides it. The same section refuses a word past the edge and a paged legend at
390 and 1280 px.

### WebAssembly

Heavy kernels are written once in Rust (`crates/algoglyph-kernels`), the way majordomus-core is:
an rlib for native tests and a `wasm32-unknown-unknown` cdylib for the browser, with a plain C
ABI (handles, a few calls, views onto the module's memory) and no binding generator. The native
tests prove the kernel's invariants; `test/kernels-wasm.test.ts` proves the browser's build
reproduces the native build's fixture exactly. The `.wasm` is a build output and never
committed; `npm run dev`, `build` and `test` build it first.

### Runtime capabilities

ADR 0013, rule `project.capability-contract`. A capability is one computation with one typed,
versioned contract that the page and every outside caller share. The first,
`algoglyph.pathfinding.compare` (`contract_version: 1`), runs Dijkstra and A* (Manhattan or
h = 0) on one grid and reports, per search, the status, the path's cost, the path, the cells
processed (valid pops; stale queue entries counted apart) and, on request, a deterministic trace.
The second, `algoglyph.filter.one-euro` (`contract_version: 1`), smooths a recording of up to 256
channels with the One Euro filter. `algoglyph.maze.generate` (`contract_version: 1`),
is the port of maze-rs (github.com/korczis/maze-rs): Aldous-Broder, binary tree, sidewinder and
Wilson's algorithm (the original's Wilson lost its loop erasure to a binary search in an unsorted
path; the port erases loops by the walk's own directions), Dijkstra distances, the route between
two cells, and ASCII, cells, links or PNG out (`png`, `base64` and `csscolorparser`, behind the
`maze` feature). Its transport limit is 65,536 cells; `algoglyph maze`, the command line with
maze-rs's flags (`-v`, `-V` and a green solution included), goes to 1,000,000 natively, and
`algoglyph maze -r -p 5000` is maze-rs's REST host (`GET /?count&width&height`, text, `x-time-sec`),
on 127.0.0.1 unless `--rest-host` says otherwise; `just maze-bench` times the generators. It grew the wasm module from 0.92 to 1.14 MB
(304 to 398 KB gzipped).

The radio's signal processing (`crates/algoglyph-kernels/src/dsp/`, the DSP waveglass links as
wasm) is served as nine capabilities behind the `dsp-capability` feature
(`crates/algoglyph-kernels/src/dsp/capability/`). `algoglyph.dsp.fm-receive` (`contract_version: 1`) synthesises a
broadcast FM station with `synth::Transmitter` (a tone per channel, pilot, L-R, RDS name and
RadioText, seeded noise), streams it through `fm::WfmReceiver` in blocks and answers what came
out: the stages planned for the rate, the S-meter, the pilot's lock and level, the stereo share,
the receiver's audio SNR estimate, SINAD per channel and stereo separation over the last 16384
samples, and what RDS decoded. `algoglyph.dsp.fir-design` (`contract_version: 1`) designs a
Kaiser-window low-pass (`fir::lowpass`) from a rate, two edges and an attenuation and answers its
taps, beta, ripple, worst stopband and magnitude response. `algoglyph.dsp.spectrum`
(`contract_version: 1`) averages the power spectra of IQ, given or described as tones and noise,
through `spectrum::SpectrumAnalyzer` (Welch's method without overlap, a Blackman-Harris window)
and answers dBFS per bin, the median floor and the peaks, each with its bin's middle and its
frequency between bins; with `local_floor` it measures the floor as a curve along the band
(`floor::LocalFloor`, an ordered statistic of the levels around each place) and holds the peaks
against that. The floor is a place to plug in: anything that implements `floor::Floor`, a closure
included, replaces, wraps or corrects it, and a host writes its own through
`ag_dsp_spectrum_floor_data`; a radio streams the same analyser through the C ABI (`ag_dsp_spectrum_*`
in `crates/algoglyph-kernels/src/dsp/abi.rs`, fed floats, 16-bit or 8-bit IQ), its numbers held to
numpy's own answers (`fixtures/dsp-spectrum/numpy.txt`; the script that wrote them was removed with
the last Python here and is in the history at `0af877f8`).
`algoglyph.dsp.mode-s`
(`contract_version: 1`) reads Mode S frames given as hexadecimal, or puts described aircraft on
the air with `synth::Squitters` and receives them with `mode_s::ModeSReceiver`: preamble, bits with
a confidence, CRC-24 with a repair of one doubtful bit in formats 17 and 18, and
`squitter::Tracker`, which pairs even and odd position reports at most 10 s apart by the stream's
own sample clock. A radio streams the same receiver through the C ABI (`ag_dsp_mode_s_*`), and a
simulator the same transmitter (`ag_dsp_sky_*`). `squitter::Message` holds what a frame says, each
field absent where the frame does not say it: of a squitter (17, 18) the callsign and category, the
position and height in the air, the speed, track and position on the ground, the velocity with the
climb's source, an emergency (type code 28), the altitude and heading selected (29, DO-260B) and the
version and quality of its reports (31); of a reply to a radar (0, 4, 5, 16, 20, 21), taken only of
an aircraft that proved its address within a minute, the height (25 ft steps or Gillham's code) or
the squawk, the flight status with alert and ident, the downlink request, the utility message, and
the callsign where a Comm-B message is one in every part (register 2,0). A position on the ground
needs a place to start from: `set_reference` tells the receiver where it stands, which reads single
reports within 45 NM; without it a pair is placed by the last aircraft placed in the air, and with
neither there is none. Not read: the other Comm-B registers, heights in metres, type codes 23 (test)
and 24 (surface system), resolution advisories (28, subtype 2), DO-260A's target state (29, subtype
0), coarse TIS-B and format 24. The C ABI gives each frame two rows: `ag_dsp_mode_s_rows`, whose 20
columns stay as they are, and `ag_dsp_mode_s_status` beside it (squawk, on the ground, speed and
track there, emergency, flight status, alert, ident, altitude and heading selected), whose length
`ag_dsp_mode_s_status_columns` answers and whose later columns are only ever appended. A value a
frame does not say is NaN in both, never 0; the header of `dsp/abi.rs` lists the columns and the
number codes. `ag_dsp_mode_s_reference` tells the receiver where it stands; that place only goes in:
no call gives it back and `Debug` withholds it. `cargo run -p algoglyph-kernels --example mode-s --
<hex> ...` reads frames from the command line, and `just dsp-bench` times the receiver in a crowded
sky and the reading of one message, each against a bound; `just dsp-noise`, which CI runs, counts what
five minutes of noise make up of a sky of 512 aircraft against a bound reckoned beforehand. The package `algorithms/adsb-cpr/` does the
same arithmetic for a pair of position reports in Rhai, and its `algorithm.lean` proves what the CRC,
Gillham's code and the zones of a position report promise, and says what it does not prove. The capability's contract stays narrower than
`Message`: of a report from the ground it gives no position.
`algoglyph.dsp.ook-bursts` (`contract_version: 1`) puts described on-off
keyed transmitters on the air with `synth::Keyers` and receives the band with
`burst::BurstReceiver`, which finds each burst by a short FFT against every bin's own noise, mixes
its carrier to zero from two frames before, and cuts the amplitude halfway between its two levels.
The noise known under a sender at most doubles in a second, so one that stays is not soon taken for
noise, unless the noise about it is judged risen. That is so, as after a quiet start of the stream, when
most bins of a neighbourhood stand over their noise and none out of the rest, the middle of the band
apart: the noise is then learnt anew, within 0.2 s (`burst::SETTLED_S`) where two of three frames of that time show it,
and a bin in it, a weak carrier's too, rises at once to the level about it and no higher. Where no two
frames after one another show it, it is not learnt anew. Frames that are silent, or in which someone is heard
there, count as neither, and their time comes on top. A sender on three quarters of the time is received from its second burst at the
latest; what the rise itself is taken for begins within the first 0.06 s. What the edges of a strong sender lift is told from noise, because
it comes at a few moments of a frame, and is not learnt. A steady signal as flat as noise over 90 kHz or more is not
told from it, and is taken for noise, one 170 kHz wide after 50 ms. `proofs/burst-centre/` proves, of a model in whole
numbers, which bins open a burst, when the noise is learnt anew and what is then written.
How far a bin must stand out is the caller's (`opens_db`), and `watch_hz` gives back what the
receiver saw at one frequency: its level and the level that opens it frame by frame, and the envelope.
It gives pulses and gaps, never what they mean: that is the caller's (waveglass reads them by its
protocol records). The C ABI streams both (`ag_dsp_burst_*`, `ag_dsp_keyers_*`). The kernels call the platform's
sine, cosine, arctangent and logarithm, which may differ in the last bit between a native build
and wasm32 or between machines; every number they report is rounded to a step its contract's
`precision` rule names, so the page's WebMCP tools answer as the native server does, and their
fixtures (`fixtures/dsp-fm-receive/`, `fixtures/dsp-fir-design/`, `fixtures/dsp-spectrum/`,
`fixtures/dsp-mode-s/`, `fixtures/dsp-ook-bursts/`, `fixtures/dsp-mod*/`, `just dsp-fixtures`) are
compared as JSON values. Some drive a live plate (`#/p/fm-quadrature-demodulation`,
`#/p/window-method-fir`, `#/p/on-off-keyed-bursts` and `#/p/modulation-and-demodulation`, in `algorithms/<id>/plate/`). None has a wasm ABI of its own: a
run takes from milliseconds to seconds in wasm32, so each calls its tool through the lab module in
the page's capability worker (`workerHost` of `src/webmcp/index.ts`, the worker WebMCP uses), one
request at a time with only the latest waiting, and draws the last answer meanwhile; a gallery
thumbnail asks for none.

Modulation is one modem (`crates/algoglyph-kernels/src/dsp/modem/`, ADR 0044). `variants.rs` holds a
row for each modulation and waveform: its names, family, source and recipe. The mechanisms are
layers under it, each using only those before it, which a test reads from the sources. `trial.rs`
sends, disturbs and receives any row and sets the measured symbol error rate beside the one
`theory.rs` expects. `algoglyph.dsp.modulations` lists the rows and names the capability that runs
each, by what its receiver answers: `algoglyph.dsp.modem-symbols` (symbols read, their errors,
theory, lock), `algoglyph.dsp.modem-audio` (a tone heard and its SINAD) or
`algoglyph.dsp.modem-echo` (a target's distance and speed). All are `contract_version: 1`. A row says
whether the C ABI receives it from a stream (`live`) and what that receiver may be told
(`settings`), both from `live.rs`. `stream.rs` is that receiver, `ag_dsp_modem_*` in the C ABI:
wideband IQ in, sound (AM, SSB, narrow and wide FM) or symbols (PSK, differential PSK, QAM to 64,
APSK to 32) out. A setting is told by its id and a number, a refusal has a code and changes nothing,
and a test holds every setting to changing what comes out. A new live row is a line in `live.rs`.
On rings (APSK) the carrier loop can come to rest about 22 degrees beside the places, where the outer ring
fits again. `sync.rs` finds such angles from the table when the receiver is made, compares the error there
with the error of the table turned back, and turns it back when the points say so; until then it is not
called locked. A few runs are still called locked beside their places: of those measured, 1 of 448 for
32-APSK 3/4 (carrier loop 50 per mille, 25 dB), 2 of 448 for 16-APSK 2/3 and 3 to 7 of 56 for 64-APSK 7/9
(both at 10 per mille). Where a table turned by some angle nearly equals itself, the points alone cannot
tell the two apart.
A float sample that is not a number, or is past 1e15 (`dsp::MAX_SAMPLE`), counts as silence where it
enters any receiver, and nothing reports it (`abi.rs` gives the times to recover).
`just dsp-bench` times each direction, every row and the live receivers.

- **Contract and engine**: `crates/algoglyph-kernels/src/pathfinding/mod.rs` and
  `crates/algoglyph-kernels/src/filter/capability.rs`: the types, the limits, the rules as data (`RULES`), `validate`, the
  computation, `handle` and `respond`. What they share (the request cap, the refusal classes, the
  order of the checks, the envelope, the wasm buffers) is `crates/algoglyph-kernels/src/contract.rs`. Each wasm ABI
  (`pathfinding/abi.rs`, `filter/abi.rs`, `maze/abi.rs`: `ag_path_*`, `ag_euro_*` and `ag_maze_*`, called by
  `src/core/capability.ts`) answers through it, so the browser takes the same validation path as
  every native client.
- **A kernel on its own**: every kernel is behind a feature. Another first-party crate takes the
  filter (`algoglyph_kernels::filter::one_euro::OneEuroBank`) by a pinned git revision with
  `default-features = false, features = ["one-euro"]`: no dependency and no export comes with it,
  which CI checks (`scripts/kernel-alone.sh`). The signed margin to a geofence
  (`algoglyph_kernels::geo`, feature `geo`) is taken the same way and is meant for Grand Finale. Its results are
  compared bit by bit with those of the code it was moved from (`fixtures/geo/reference.json`).
  Days from a civil date and back
  (`algoglyph_kernels::civil`, feature `civil`) is taken the same way and is meant for Grand
  Finale's UTC instants; the package `algorithms/civil-days` runs the same algorithm in Rhai. So is
  the coverage of a window by intervals arriving in any order (`algoglyph_kernels::cover`, feature
  `cover`), which Grand Finale's evaluator asks of a channel's health reports; its package is
  `algorithms/interval-cover`.
  Seeded numbers (`algoglyph_kernels::pcg`, feature `pcg`: PCG32 with streams, jumping ahead and
  unbiased bounds) are meant for the decoration of its pictures; the package is
  `algorithms/pcg-random`, and nothing secret may come from it. How far two texts lie apart
  (`algoglyph_kernels::edits`, feature `edits`) is taken the same way and is meant for its site
  search, to suggest the word a mistyped one stands for; its package is
  `algorithms/damerau-levenshtein`.
  The nearest of known patterns with a refusal
  (`algoglyph_kernels::prototypes`, feature `prototypes`) and the measures of what a result is
  worth (`algoglyph_kernels::evidence`, feature `evidence`: Wilson's interval, the
  Benjamini-Hochberg false discovery rate, the average precision, the expected calibration error)
  are taken the same way.
- **Registry and transports**: `crates/algoglyph-runtime`: the `Capability` trait, `Registry`,
  and generic adapters for HTTP (`http.rs`, `GET /capabilities`, `POST /capabilities/<id>/invoke`,
  `GET /openapi.json`; refusals 400/404/413/422), MCP over stdio (`mcp.rs`, one tool per
  capability, `structuredContent` checked against the advertised `outputSchema`) and Rhai
  (`rhai_host.rs`, `invoke(id, map)` and one function per capability, sandboxed: no modules,
  operation limits, collection limits derived from the largest result the contract allows, and
  at most `MAX_CALLS` capability calls per script, since operations do not count kernel time).
  A script's sines, logarithms, exponentials and powers (`**`) come from the pinned `libm` crate
  (`portable.rs`), never from the system, so the native server and the page give one text; the
  check of WebMCP in the page and the MCP proof hold them to it. `**=` does not compile, nor does
  `a ** b ** c` without brackets: Rhai would take the one from the system and read the other from
  the left.
- **A program outside that depends on it**: [weapon](https://github.com/korczis/weapon) loads
  `algoglyph_lab.wasm` as a library and asks `algoglyph.connected-components` to group the hosts of
  a scan (`{"op":"invoke","id":…,"input":{"vertices":…,"edges":…}}`). It sends only numbered
  vertices and edges, never an address or a text of a host. It reads `output.comp`, one label per
  vertex, and uses it only when `check` is true and weapon's own count of the pieces agrees. Its
  limits are this capability's own, 400 vertices and 4000 edges. A change of the id, the request,
  `comp`, `check` or a lower limit breaks weapon: change its `federation/algoglyph.toml` too.
  `connected-components-contract.test.ts` holds the id, the request, `comp` and the limits to it.
- **Derived artefacts**: `public/capabilities.json` (schema `algoglyph.capabilities/v1`) is the
  registry's manifest, published with the site; `just capabilities` writes it and
  `capabilities export --check` refuses a stale one in CI. Without a local cargo build it comes
  from CI: a failed validate job uploads the change of every file only the Rust CLI writes as the
  artifact `cargo-derived`, and `node scripts/cargo-derived.mjs fetch <run id>` applies it. The
  catalogue entry and the manifest name each other (`scripts/lib/catalogue.mjs`), and the plate's page shows the id and version.
- **Fixture**: `crates/algoglyph-kernels/fixtures/pathfinding/reference.json` is the reference
  map (the plate's default) and `reference.summary.json` / `reference.trace.json` its native
  outputs, regenerated by `just pathfinding-fixtures`. The wasm build reproduces both byte for
  byte; the CLI's tests run `invoke`, Rhai, HTTP and MCP against them; the official MCP SDK
  (`examples/pathfinding/mcp-client.mjs`) does too. `fixtures/one-euro/` holds the filter's
  reference recording and its native output (`just one-euro-fixtures`), held the same way;
  `fixtures/maze/` a 12-by-8 Wilson maze in each of the four formats (`just maze-fixtures`),
  held byte for byte by `algorithms/maze-runner/tests/maze-runner.test.ts`.

- **Algorithm packages** (ADR 0015, rule `project.algorithm-package`): `algorithms/<name>/algorithm.rhai`
  is a capability `algoglyph.<name>`, found by its path (`crates/algoglyph-runtime/build.rs`) and
  read by `ScriptCapability` (`crates/algoglyph-runtime/src/script.rs`): the schema, parameters and defaults are inferred
  from `fn example()`, every request is checked against them before `fn run(input)` sees it, and
  `fn check(input, output)` is the package's own invariant. Every capability, Rust or Rhai, gets a
  Smart Cell card (`crates/algoglyph-runtime/src/cell.rs`: origin, contract digest, parameters, views) in the manifest.
  `just algorithms readme` derives each package's README (`--check` in CI); see
  [algorithms/README.md](../algorithms/README.md).

The table runs the first; the filter and the maze run the same way with their own ids and
fixtures (`examples/one-euro/beta-against-lag.rhai`, `#/p/one-euro-filter`;
`examples/maze/compare-generators.rhai`, `#/p/maze-runner`, `just maze -x 20 -y 10 -a wilson -s`).

| Interface | Run |
|-----------|-----|
| Rust | `cargo run -p algoglyph-runtime --example compare` (the kernel's `compare` called from another crate) |
| Web (wasm) | `#/p/pathfinding-compare`: the plate replays the kernel's trace |
| CLI | `just capabilities invoke algoglyph.pathfinding.compare crates/algoglyph-kernels/fixtures/pathfinding/reference.json` |
| Rhai | `just capabilities rhai examples/pathfinding/compare-heuristics.rhai --input crates/algoglyph-kernels/fixtures/pathfinding/reference.json` |
| HTTP (local host) | `just capabilities http --addr 127.0.0.1:8787`, then `curl -s -XPOST --data @crates/algoglyph-kernels/fixtures/pathfinding/reference.json 127.0.0.1:8787/capabilities/algoglyph.pathfinding.compare/invoke` |
| MCP (stdio) | `algoglyph capabilities mcp`; `node examples/pathfinding/mcp-client.mjs` is a client of it |
| MCP from the site (Node) | `curl -fsSL https://korczis.github.io/algoglyph/install.sh \| sh`, then restart Claude Code (the install channel, below) |
| WebMCP (in the page) | a browser agent on the site: `document.modelContext` lists every tool of the MCP server and runs it in the page ([WebMCP](#webmcp), ADR 0016) |
| MCP routes (the site's URL) | `.well-known/mcp.json`, `mcp/tools.json`, `mcp/tools/<name>.json`, and `POST mcp` answered by the service worker; `#/mcp` calls it ([MCP routes](#mcp-routes), ADR 0018) |
| Majordomus | blocked on Majordomus 1.5.0: a repository cannot register an executable capability, and its recipe is withheld from machine surfaces (ADR 0013) |

### Install channel

ADR 0017, rule `project.install-channel`, issue #47. The site installs the MCP server into Claude
Code with one line, shown on the home page, on the workflow screen and in the README:

```sh
curl -fsSL https://korczis.github.io/algoglyph/install.sh | sh
```

- **One protocol, in Rust.** The lab and `mcp::serve` call the same Rust function,
  `algoglyph_runtime::mcp::reply(registry, line, session)`, for each line of stdio.
  The lab module (`crates/algoglyph-lab`, the whole registry in wasm) answers it as the op
  `{"op":"mcp","line":…}`. `src/core/capability-host.ts` (`CapabilityHost`: `reply`, `tools`,
  `call`) wraps the lab's exports and is pure, so the Node host and the page's WebMCP share it and
  hold no protocol code: names, schemas, results and refusals are the native server's byte for
  byte, for every capability the registry holds, algorithm packages included.
- **The host.** `src/mcp/host.ts` (entry `src/mcp/cli.ts`) reads standard input line by line and
  writes the lab's replies; `--self-test [manifest]` starts the file as a separate process, as a
  client would, and compares each reply's SHA-256 with the manifest's; `--version` names the build.
  It needs Node.js `NODE_MAJOR` (src/mcp/manifest.ts) or newer and nothing else.
- **Derived at build** (`scripts/lib/vite-install.mjs`, a plugin of the site's build, so the
  tested build is the deployed one): `mcp/algoglyph-mcp.mjs` (the host bundled into one file),
  `mcp/manifest.json` (`algoglyph.install/v1`: the revision, each file's URL, SHA-256 and size,
  the tool names, the self-test's requests and the digest of each answer, computed by the host's
  code over the lab) and `install.sh` (from `src/mcp/install.sh`, every `@NAME@` filled by the
  build; an unknown one stops it). The lab module is the asset the page itself emits for its
  livebooks, named by the manifest, never a copy.
- **install.sh** (POSIX sh, the whole script read before anything runs): checks Node, downloads
  the manifest and its files (`ALGOGLYPH_INSTALL_BASE` names another copy of the site), checks
  every SHA-256 and size, runs the self-test, installs into
  `${XDG_DATA_HOME:-~/.local/share}/algoglyph/<revision>/`, switches the link `current` with one
  rename and removes older revisions, then `claude mcp remove`/`add -s user algoglyph -- <node>
  <dir>/current/algoglyph-mcp.mjs` and refuses to finish unless `claude mcp get algoglyph` reports
  it connected with its tools: "Connected · tools fetch failed" is a refusal. In a folder Claude
  Code does not trust it checks no server, and the line says so instead of calling it connected. A version manager's shim is replaced by the executable it resolves to. Without
  `claude` it prints the `mcpServers` entry to add by hand. Any failure before registering leaves
  nothing installed or registered. Running it again is the update; `--uninstall` removes both.
- **Listed in time**: Claude Code asks for `tools/list` as soon as it connects and gives up after a
  few seconds. A package's output schema comes from running its examples, so the runtime's build
  script embeds the one `public/capabilities.json` records for the same source digest
  (`script::recorded_output`), and listing runs none. A package whose source changed since runs its
  examples as before; `capabilities export` and its `--check` always run them all
  (`Registry::computed`), so a stale record is refused and never confirms itself. Proved over a model in
  `proofs/recorded-output/proof.lean`; timed, recorded against computed, by `just describe-bench`.
- **Checked**: `test/capability-host.test.ts` (the published tools; the fixtures; the native
  binary line for line on one session that calls every capability), `test/install-channel.test.ts`
  (the build's functions, the host's self-test, and the line end to end against a local server:
  `scripts/install-check.mjs` in a fresh HOME with a stand-in `claude` that connects to what is
  registered and lists its tools within Claude Code's limit, the official MCP SDK through `examples/*/mcp-client.mjs`, the update, the uninstall;
  a tampered file, a failing self-test, a wrong manifest, no `claude`, no Node), the browser gate's
  `install` section (the line and both copy buttons in a real browser, the served files against
  their manifest), and after every deploy `verify.yml` runs `install-check.mjs` against production
  with the deployed commit.

### Landing

The home page (`index.html`, the browse view with no wing, facet or query) is the product's
landing, built from Flowbite Pro marketing blocks adapted to the shell, with nothing typed that the
build can derive (`src/landing/`, rule `project.derived-facts`):

- **Hero.** The value proposition, a primary call to action that copies the install line
  (`installCard`, `src/mcp/card.ts`: derived from the URL the page was served from) and a
  secondary one that opens the plate of the capability the install's self-test runs.
- **Wing gallery** (`src/ui/wing-gallery.ts`, `src/ui/wing-viewer.ts`, ADR 0029; cards derived by
  `src/landing/wings.ts`). A Flowbite card for every wing, all at once: its title (`#/c/<wing>`),
  live/total count and progress bar from the catalogue model, and the picture of its featured plate
  (one that computes with a capability, else the first live one; `#/p/<id>`). Nothing moves until the
  reader acts: pointing at, focusing or pressing Run on a card mounts that plate on the stage
  (one at a time, destroyed on leaving; paused under reduced motion). On the picture, arrows, Home
  and End move between cards, Space runs or pauses it, "." steps it, Enter opens the plate. Expand
  opens a modal `<dialog>` with the plate's controls and links, addressed as `#/?wing=<key>`
  (reload reopens it, Escape closes it). Wing pages show their plate cards, not a strip.
- **Browse pages** (`#/c/<path>`, `#/<facet>`, `#/collection`, search; `index.html`, audited by
  `scripts/lib/audit-browse.mjs`). The same quality as the landing, from the same Pro parts: a page
  header with stat cards (live, planned, shelves, labs) and a live-share progress bar derived from
  the catalogue, Run all (the node's running view) and the lab as actions; one lab card spans the
  row; a toolbar adapted from the Pro table header, where a status with no entries is disabled.
  Every card is the wing gallery's card per entry, run by the same `WingGallery`: its plate runs
  on the card under the pointer, on focus, Space or Run, one at a time, with its first readout on
  the card. Its complexity line reads as badges per case (`src/ui/complexity.ts`; a clause that
  names no case stays one badge, word for word), and it links its lab. The sidebar's wing and
  shelf titles wrap rather than truncate, and the page's `color-scheme` follows the theme class,
  so a light page on a dark system never draws a dark scrollbar.
- **Three steps** (`src/landing/demo.ts`). Paste the line, restart Claude Code, ask it to compare
  Dijkstra and A*: the call's arguments are the kernel's committed reference fixture and its answer
  is the text the MCP server prints for it, byte for byte; the grid, the routes, the table and the
  sentence are read from the same fixture.
- **Proof** (`src/landing/proof.ts`). The number of tools (the build's capability manifest), live
  plates and labs (the catalogue), test files (counted by `vite.config.ts` as
  `__ALGOGLYPH_TEST_FILES__`) and the commit the site was built from (`__ALGOGLYPH_REVISION__`, the
  same commit `revision.txt` serves and the deploy is verified against).
- **Delivery chain** (`src/landing/chain.ts`, [Delivery chain](#delivery-chain)). Rust →
  WebAssembly → Derived Pages (MCP) → GitHub Pages, each stage with the facts the build read
  (`__ALGOGLYPH_CHAIN__`), and the link to Chrome's WebMCP documentation.
- **Facets** (`catalogue/facets.yaml`, the [Extension points](#extension-points) table). One section per facet with
  every member's picture: the tagged **3D and ray tracing**, and the derived **Try it over MCP**,
  whose members are computed from the registry (each live entry a served MCP tool belongs to) and
  whose cards each link the plate and its tool on `#/mcp`. Adding a tool to an algorithm puts its
  plate here with no edit to the facet.
- **WebMCP**, the ways in, the collection, who it is for, an FAQ (what `install.sh` does, that no
  data leaves the machine, updating and removing, cost, offline) and a closing call to action.

`test/landing.test.ts` holds the modules (the demo's text against the WebAssembly runtime); the
browser gate's `landing` section (`scripts/lib/audit-landing.mjs`) clicks through the page in both
themes at both widths: the hero's copy, the wing gallery (`scripts/lib/audit-wing-gallery.mjs`: the
cards equal the catalogue's derivation and link where they say, nothing runs before an action,
focus, arrows, Space, the pointer, Run, Expand, the address, Escape, axe and overflow), the hero's plate
(`auditHero`: the fullest wings offered, its picture before an action, Run and Pause, one plate on
the page, another wing picked), reduced
motion, the demo's answer, the delivery chain's stages and values, and the demo plate. `test/landing.test.ts` holds the cards' derivation
and the arrow-key maths; `test/ui-doctrine.test.ts` refuses a carousel, a repeating timer or a CSS
perspective on page UI (rule `project.nothing-moves-unprompted`).
Its `collection` section (`scripts/lib/audit-home.mjs`) clicks Home, the sidebar's first link and
the current page at `#/`, then Collection, which opens `#/collection` with every entry and no
hero, then Home again, and presses `G`.

### Certified labs

The home page's "Certified answers" section (ADR 0027, rule `project.certified-labs-on-landing`)
shows every tool of `CERTIFIED` (ADR 0026) as a live lab. One component, `src/landing/labs`, is
driven by `config/certified-labs.yaml`: the tool, the `kind` that says how its certificate is
drawn (`lp-dual`, `order-or-cycle`, `division-trace`), the claim, the lie the toggle forges, the
evidence chart and the presets. A lab calls the page's own wasm MCP (`POST mcp` through the service
worker when it controls the page, else the in-page worker), shows the JSON-RPC wire in the terminal
shell, and says CERTIFIED, REFUSED (a forged answer) or INPUT REFUSED (the kernel refused the
request). Its state is the link: `#/?cert=<lab>&preset=<id>&seed=<n>&lie=1&step=<k>&max=1`.

Every figure on the page and in the README is `docs/evidence/certified-labs.json`, written by
`node scripts/lab-evidence.mjs` (seeds 1..500 through the lab module, and with `--native` through
the native server, which must answer the same) and refused when stale by `--check` in CI and in
`scripts/verify-all.sh`. It holds counts, bytes, one SHA-256 per tool and the chart's points, never a
time. The page's property test replays the same seeds through the same function and compares its
SHA-256. A plate page and a comparison lab link to the labs that certify them
(`src/landing/labs/links.ts`), and each lab links back. `scripts/lib/audit-certified.mjs` is the
browser gate's `certified` section, run on the built site and on production after every deploy.

### Workflow: intent → plan → run

`#/workflow` (`src/workflow/`) turns a sentence into a plan of declared steps and runs it, in the
browser; the same five capabilities serve an MCP client. One implementation of each part, in
`crates/algoglyph-kernels/src/workflow/` (feature `workflow`), reached by the page through wasm
in a Web Worker (`ag_wfsearch_*`, `ag_wfinterp_*`, `ag_wfplan_*`, `ag_wfrun_*`) and by every
other caller through the registry (`crates/algoglyph-runtime/src/workflow.rs`).

| Kind | What | Where |
|------|------|-------|
| Declared | steps (id, version, label, typed ports, parameters and their options, preconditions, guarantees, executor, plate), result types and their renderers, the expansion metric, goals, fixtures, examples, the interpreter's phrases | `crates/algoglyph-kernels/src/workflow/catalogue.json`; executors in `runner.rs` `EXECUTORS` |
| Derived at build | `public/capabilities.json` (the four tools and one capability per step that reads one input, titled by the catalogue's label), the MCP tool list and schemas, the wasm module the page loads; the gate `Catalogue::check` refuses a declared step without a registered executor and the reverse, and a fixture whose bytes do not match its digest | `just capabilities`, `capabilities export --check`, `scripts/wasm.sh` |
| Inferred | the normalised intent from text or an explicit mode (`intent.rs`); the input's facts from its data (`digraph.rs`: `directed`, `finite_weights`, `nonnegative_weights`, `no_geometry`, `has_coordinates`, `euclidean_admissible`) | at run time, in the kernel |
| Derived at run time | the plan (`planner.rs`: steps chosen by types, preconditions and options, ties by capability id, rules version `RULES_VERSION`), its validation (`runner.rs` `validate`, the one validator), the identity (SHA-256 of the plan's JSON with `identity` empty), the run and every value; on the page the layers, node states, result view by renderer and the export (`src/workflow/model.ts`) | the kernel, and `src/workflow/screen.ts` drawing it |

The plan is its own document (`algoglyph.workflow-plan/v1`) and not a flow graph
(`algoglyph.graph/v1`): the flow's one validator, `check()` in `src/flow/graph.ts`, is
TypeScript, and the MCP host is the Rust binary; using it would mean a Node MCP server or a
second validator in Rust. The plan keeps the flow's conventions instead: Kahn's order with ties
by node id, refusals that name the node and the condition, and no cycle repaired.

A CSV row is one directed edge `from → to`; parallel edges and self-loops are kept as rows
(a search takes the cheaper of two parallel edges, and a self-loop never shortens a path). A cost
is a plain decimal of at most `MAX_COST` (10^15) in size, refused with its line beyond, so every
path sum stays exact and finite. A run reports every intermediate graph by its digest, counts and
facts, never its rows or names, so a run's record and the page's export carry no reader data
beyond the answer; the page's link carries no intent, endpoint or text over a reader's CSV. A
run re-checks a shared plan against itself and its input: a node's endpoints must be the
intent's, the order the one its bindings give, and the input's counts and facts the plan's
(`invalid_plan`), even when its identity was recomputed after an edit. A data precondition (`nonnegative_weights` for both
searches) is checked when the data is read, and again right before the node; a step whose
precondition fails does not run. Without coordinates no admissible estimate is known, so A*
runs with h = 0 and expands exactly what Dijkstra expands, which the plan states at the node.
The reference plans and runs over the sample map are committed under
`crates/algoglyph-kernels/fixtures/workflow/` (`just workflow-fixtures`); the wasm build
reproduces them byte for byte (`test/workflow.test.ts`), the official MCP SDK does too
(`examples/workflow/mcp-client.mjs`), and the browser gate compares the screen and its export
with them (`scripts/lib/audit-workflow.mjs`).

**The request as JSON.** "Edit the request as JSON" opens what the form asks the planner, as
`algoglyph_workflow_plan` takes it, in the schema-driven editor ([JSON views](#json-views)), whose
code loads only then. An edit is planned as it stands: the form follows it where it has a field
(mode, start, target, a fixture, a CSV), and a typed graph or an unknown fixture shows as "Written
in the request (JSON)". A request the schema refuses is not planned and Run waits; a change of the
form takes the request back. The link carries the form's fields as before, never the JSON, and over
a graph typed there no vertex, as over a CSV; the export leaves that graph out unless asked.

#### Workflow over MCP (Claude Code)

The install channel above registers the same tools with one line, without a checkout. From a
checkout, build the binary once, then register it with Claude Code from the repository's root:

```sh
cargo build --release -p algoglyph-cli
claude mcp add algoglyph -- "$PWD/target/release/algoglyph" capabilities mcp
claude mcp list            # algoglyph: …/target/release/algoglyph capabilities mcp - ✔ Connected
```

In Claude Code the tools are `algoglyph_workflow_search` (the catalogue),
`algoglyph_workflow_interpret` (a sentence to the normalised intent), `algoglyph_workflow_plan`
(intent and input to the validated DAG with its reasons) and `algoglyph_workflow_run` (a plan and
its input to every node's output), plus one tool per step: `algoglyph_graph_import-csv`,
`algoglyph_graph_dijkstra` (entry `dijkstra`) and `algoglyph_graph_astar` (entry `a-star-search`).
The cited works have two tools of their own, `algoglyph_sources_list` and `algoglyph_sources_get`
(one work with its chapters). An input is `{"kind":"fixture","id":"sample-map"}`, a CSV as
`{"kind":"csv","text":"from,to,cost\n…"}` or a typed graph `{"kind":"graph","graph":{"edges":[…]}}`.
A fixture and a CSV are an `EdgeTable`, a typed graph a `WeightedDigraph`; a step's tool offers
in its `inputSchema` only the kinds its port reads (`import-csv`: a fixture or a CSV; `dijkstra`
and `astar`: a typed graph), and a test calls each step with every kind it offers.
An export from the page carries the `_run` request (`request`). With the CSV embedded it runs as
it stands; without, its input is a `{"kind":"reference","sha256":…}` that names the CSV by digest
only, and to reproduce the run you replace it with `{"kind":"csv","text":…}` holding the same file.
The digest is of the text without a leading byte-order mark and with CRLF line ends as LF, so the
same file saved on any system gives it. Remove it with
`claude mcp remove algoglyph`.

### WebMCP

ADR 0016. The page is an MCP server for a browser agent: where the browser offers WebMCP
(`document.modelContext`), every tool `algoglyph capabilities mcp` lists is registered as an
in-page tool, and every call answers with that server's result text, byte for byte. No tool is
described or answered in TypeScript: the lab module (`crates/algoglyph-lab`, the whole registry
compiled to wasm) runs the native server's own function, `algoglyph_runtime::mcp::reply`, through
`src/core/capability-host.ts`, in a Web Worker (`src/webmcp/worker.ts`). Names, titles,
descriptions, schemas, annotations and results are the registry's, and a capability added to the
registry is a tool in the page with no change here.

| Part | Where |
|------|-------|
| Registration | `src/main.ts`, one line: only when `'modelContext' in document` does it import `src/webmcp/index.ts`; no other visitor loads the module or starts the worker |
| Tools | `registerTools`: one `document.modelContext.registerTool` per `tools/list` entry with its native `name`, `title`, `description`, `inputSchema`, `outputSchema` and `annotations`, all under one `AbortSignal` (aborting it unregisters them). WebMCP's `ToolAnnotations` keeps only `readOnlyHint`, `untrustedContentHint`, `consequentialHint` and `debugging`, so `webmcpAnnotations` adds them from MCP's hints (`openWorldHint` → `untrustedContentHint`, a destructive write → `consequentialHint`; `idempotentHint` has no counterpart). Chromium 158 gives an agent `title` on the `Tool`; `outputSchema` from Chrome 159 |
| A call | `execute(input)` hands the input to the worker unchanged: the browser validates nothing and fills no default, the kernel validates on the path every interface shares; the result is `{ content: [{ type: 'text', text }], structuredContent, isError: false }`, or `{ content, isError: true }` for a refusal, the native `tools/call`'s shape and text |
| Landing card | `index.html` `data-webmcp-section`: the tools from the build's manifest (`CATALOGUE.capabilities`), each linking to its plate; whether this browser offers WebMCP and how many tools registered (the `webmcp` event `register` dispatches) |
| Origin trial | `config/webmcp.yaml` `origin_trial_token`, written by `scripts/lib/vite-webmcp.mjs` as `<meta http-equiv="origin-trial">` when set and not at all when empty |

Where it runs: the browsers `config/webmcp.yaml` lists under `trial`, as an origin trial, and any Chromium
started with `--enable-features=WebMCP` (chrome://flags/#enable-webmcp-testing); Firefox and Safari
have none. A visitor's Chrome offers the API to this origin only when the page carries a valid trial
token, which is the owner's to register: at https://developer.chrome.com/origintrials/ open the
WebMCP trial, register the origin `https://korczis.github.io`, put the token in
`config/webmcp.yaml` and push. Until then the live tools answer a browser started with the feature.

Proved against the native server, never against the page's own code:

- `test/webmcp.test.ts` (vitest, the lab module in Node): the tools registered are the manifest's
  capabilities, described as `tools/list` describes them; the pathfinding (summary and trace) and
  maze reference requests give their committed fixtures printed as serde_json prints a `Value`
  (compact, keys in byte order), the One Euro reference its fixture by value; an invalid request
  gets the kernel's `invalid_input`/`malformed_request` and no structured content; and the
  origin-trial configuration.
- `scripts/webmcp-check.mjs` (Playwright, Chromium with `--enable-features=WebMCP`), on the built
  site (`--dist`: `npm run verify` and CI's validate job) and on production (`--url`: the Verify
  production job after every deploy). Its reference is the lab module the site serves, asked each
  line in Node as `algoglyph capabilities mcp` would be, and with `--native` the binary itself.
  `page.webmcp.tools()` lists exactly the server's tools; every example of every capability and
  every fixture, through `page.webmcp.callTool`, gives the server's text byte for byte;
  `document.modelContext.getTools()` gives every tool the server's title and its hints in WebMCP
  terms, and its output schema wherever the browser exposes one; the landing
  card lists the same names; a browser without the feature gets no tools and the card says so.

### MCP routes

A client may call an algorithm immediately. Every modern request carries
`io.modelcontextprotocol/protocolVersion` and `io.modelcontextprotocol/clientCapabilities` in
`params._meta`. The server replies with `resultType` and its identity in `result._meta`.
`server/discover` reports supported revisions and capabilities. An unsupported revision gets
`-32022` with the requested and supported versions. Discovery and the tool list carry `ttlMs`
and `cacheScope`, so a client may keep them. Older clients can still negotiate `2025-06-18` with
`initialize` in their own stdio process, and their replies keep that revision's shape. Without
either, a request other than `ping` is refused with `-32602`.

The worker checks the same-origin request and the HTTP headers `MCP-Protocol-Version`,
`Mcp-Method` and, on a tool call, `Mcp-Name` against the message before invoking the lab.
A header mismatch gets HTTP 400 and `-32020`, an unsupported revision or incomplete metadata 400,
a method that is not served 404. An error of the call itself, such as an unknown tool, stays a
JSON-RPC error in a 200. The worker keeps no session: a browser stops it when it is idle and every
tab shares it. `MCP-Protocol-Version: 2025-06-18` alone marks a legacy request, and all its
JSON-RPC errors stay in a 200. See the
[transport binding](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http).

ADR 0018. The static site is an MCP server at a URL, in every browser and with no flag. GitHub
Pages runs no server, so the routes are two halves, both derived from the registry and answered
by the native server's own code (the lab module, `algoglyph_runtime::mcp::reply`):

| Route | What answers it |
|-------|-----------------|
| `<base>/.well-known/mcp.json` (and `mcp/server.json`, the copy the worker precaches) | the server card: name, version, protocol, revision, the transports (`streamable-http` at `mcp`, `stdio` by the install line, WebMCP), the tool count and names, the lab module and the links below; a file the build writes |
| `<base>/mcp/tools.json` | the `tools/list` result, byte for byte as the server writes it; a file |
| `<base>/mcp/tools/<name>.json` | the tool's entry and every example of its capability as the request line and the server's reply line, embedded verbatim; a file |
| `<base>/mcp/` (`mcp/index.html`) | the same for a person: every tool, linked to its file, in the site's stylesheet |
| `POST <base>/mcp` | the service worker (`src/sw.ts`, `src/mcp-routes/serve.ts`): the body is one JSON-RPC message, given to the lab module as one stdio line (line breaks become spaces, no other byte changes), and the reply line is the response (`application/json`); a notification gets 202 and no body. Every response carries `x-algoglyph-mcp: service-worker; lab=<file>; revision=<sha>` |
| `GET <base>/mcp` | the worker: the server card. A GET asking for `text/event-stream` and any other method get 405, as Streamable HTTP allows a server that opens no stream; a navigation is left to Pages, which redirects it to `mcp/` |

- **Derived at build time.** `scripts/lib/vite-mcp-routes.mjs` finds the lab module among the
  bundle's assets (the one the page, the install channel and the worker use), asks it
  `server/discover` and `tools/list`, reads the examples from the manifest and writes the
  files through `src/mcp-routes/routes.ts`. It runs before the offline plugin, so every route
  file is in the precache. A capability added to the registry is a route with no change here.
- **Answered in the worker.** The worker loads the lab module from this build's cache on the first
  MCP request and keeps it; a module that cannot load is a 503 JSON-RPC error, one that traps is a
  500 and is loaded afresh next time. Every other request goes to the offline policy unchanged.
- **Who can reach it.** Same-origin requests of a page the worker controls: the page itself, an
  in-page MCP client, devtools. A client outside the browser (Claude Code) cannot reach a service
  worker; it uses the install line ([Install channel](#install-channel)), which runs the same
  module in Node and answers the same bytes. Browser agents also get WebMCP (above).
- **The connection screen.** `#/mcp` opens with the connection options
  (`src/mcp-routes/connection.ts`, issue #57, design reference `docs/design/flow/ref-04.jpg`): one card
  per transport the server card publishes, in its order, each with its state from its own source.
  stdio shows this site's install line (`installCard`, a copy button that selects the line when the
  clipboard refuses) and the install manifest's tools; streamable HTTP shows `POST <base>/mcp`,
  the card's methods and reach, and whether the service worker answered with `tools/list`; WebMCP
  shows whether `document.modelContext` exists and how many tools `src/webmcp` registered on it.
  The site holds no MCP session, so no Connect control is drawn. `scripts/webmcp-check.mjs` checks
  every option against its source in Chromium with WebMCP and without it, locally and on production.
  A case that GitHub Pages stopped with 429 (too many requests) is run again after a minute, three
  times at most (`scripts/lib/rate-limit.mjs`); every other failure is a finding at once.
- **The page.** Below the options, `#/mcp` (`src/mcp-routes/page.ts`, Flowbite Pro cards) waits for the worker to
  control the tab, sends `server/discover` and `tools/list` to the route, lists the tools, loads a
  tool's examples from its file, and sends `tools/call` with the reader's JSON arguments, completed
  and checked by the tool's `inputSchema` as they are typed ([JSON views](#json-views)); it shows
  the request, the response, the time and who answered. `?tool=` names the tool. The landing's
  WebMCP section and the sidebar link it.

Proved against the native server:

- `test/mcp-routes.test.ts` (vitest, the lab module in Node): the files are the server's answers
  (tools.json byte for byte, each example's reply verbatim), the card names the server, the build
  and every tool, the plugin refuses a build with no lab module; the route takes exactly
  `<scope>mcp`, answers a message with the server's line, a notification with 202, and the 405s,
  503 and 500; the page's client times a request and reads who answered.
- `scripts/mcp-routes-check.mjs` (Playwright's Chromium), on the built site (`--dist`, with
  `--native target/debug/algoglyph`: CI's validate job and `npm run verify`) and on production
  (`--url`: the Verify production job). Every route file reproduces, byte for byte, from the lab
  module and revision the site serves; tools.json and every example reply are the reference's
  bytes. In a controlled page the worker answers `server/discover`, `initialize`,
  `ping`, `tools/list`, every example of every capability, the kernels' fixtures, an invalid
  request, an unknown tool and a parse error with the reference's line, byte for byte, under the
  worker's header; `GET mcp` gives the card; the `#/mcp` page lists every tool and calls one, with
  an example and with edited arguments, by clicks; it fits a 390 px screen. `--shots <dir>` takes
  the page at 390 and 1440 px in both themes.
- The server card is a dot directory: `upload-artifact` and `upload-pages-artifact` keep it only
  with `include-hidden-files: true` (ci.yml, pages.yml, pages-fast.yml).


**One algorithm through every path, judged by an oracle that is not ours.** `scripts/mcp-proof.mjs`
calls `algoglyph_pathfinding_compare` three times through the native server (the official MCP SDK
over stdio) and through the page's service worker (`POST <base>/mcp` in Chromium, once the worker
controls the page): the kernel's reference map, the same map with its only gap moved to y=12, and a
65-wide grid. Every found path is checked by a breadth-first search written in the script (unit
steps, no walls, the right ends, cost equal to the shortest length); the changed map must change
the cost, the oversized grid must be refused with `limit_exceeded` by both, the two transports must
answer alike, and a plain HTTP `POST /mcp` outside the browser must not be answered, because the
static host has no MCP backend. The same run sends 30 seeded requests to every certified tool
(`CERTIFIED` in `scripts/lib/mcp-certificates.mjs`) through both transports. Each answer must
pass its certificate, and the two transports must answer byte-equal.
CI runs it after the MCP routes check; `scripts/verify-all.sh` runs
it too. `just mcp-e2e-real` is the whole acceptance with nothing stood in: the SDK clients against
the native server, `webmcp-check`, `mcp-routes-check`, `mcp-proof` and `install-check --real-claude`
(the real `claude` CLI in a fresh HOME), on the build of `HEAD` served on 127.0.0.1; it refuses to
run without the real CLI, a native server, or a `dist/` built from `HEAD`.

**Answers that carry their proof** (ADR 0026, rule `project.mcp-answers-certified`). When a tool's
problem has a certificate, a short checker judges every answer without trusting the kernel:
- shortest path: LP-dual potentials prove the path cost is the lower bound;
- topological sort: an order with every edge forward, or a cycle of real edges;
- gcd: the division trace plus Bézout coefficients recovered from it.

`test/mcp-certificates.test.ts` sends 300 seeded requests per tool through the native server's own
`tools/call`. Every answer must be certified and its counters predicted exactly from the documented
strategy, and every mutant (a corrupted answer) must be rejected by its checker. Seeded inputs use
Fisher–Yates (knowledge `random-comparator-shuffle-is-not-portable`), so a browser rebuilds the
same input as Node. Every other served tool is classified in `UNCERTIFIED`, either as a candidate
named with its certificate or as uncertifiable with the reason. The test refuses a served tool
that has no decision. The home page's proof shows the count as the "Certified MCP tools" card
(`__ALGOGLYPH_CERTIFIED__`, `src/landing/proof.ts`), and the browser gate's landing section checks
it.
### Charts

A plate publishes a declarative `Chart` (one y-axis, linear or log axes, named series of
points); the page renders it with Apache ECharts, loaded with the first chart, or as a table
of the same data. Categorical hues come in a fixed order validated against the shell's
surfaces in both themes; series past eight fold to a muted grey instead of a generated hue; a
legend appears from two series, as a list of buttons below the chart when they are many, direct
labels up to four, moved apart where their lines end together (`src/core/end-labels.ts`), and a
crosshair tooltip always.

### Three.js

3D plates run on p5's WEBGL renderer, compute every pixel themselves, or draw with three.js.
The rendering wing's plates cast, trace, sample and march rays on the CPU in
`src/plates/_shared/raytrace/` and paint a `Raster` row by row, coarse rows first, within a fixed
amount of work a frame, so their counts are exact and the same in a test as on the page.

A plate of `mode: 'three'` (the first is `#/p/maze-runner`, a game) still gets a 2D canvas from
the stage, which stays the only place a canvas is created. `src/core/three-view.ts` is the one
place a `WebGLRenderer` is made: a `ThreeView` renders a scene off screen through an
`EffectComposer` (render, a clamp of each channel to `BRIGHTEST`, `UnrealBloomPass`, output with
ACES tone mapping) and copies it into a rectangle of the 2D canvas, so several cameras share one
picture (split screen), labels are drawn over it with the canvas API, and PNG export and
thumbnails work as everywhere else. `ThreeView.open` returns null without WebGL 2 (and in node
tests), and the plate then draws a 2D picture. `src/core/quality.ts` lowers the resolution and
then the bloom while frames come slowly, and stops once a lower level is no faster. Such a plate
implements `Sim.dispose`, which the stage calls on unmount and at a thumbnail's end, so the
context is given back at once (`forceContextLoss`). All three kinds are gathered by the facet
`#/3d`, whose `mode: [webgl, three]` obliges every plate drawn so to carry its tag.

### Code and docs

ADR 0019, rule `project.plate-code-and-docs`. Every live plate leads to its MCP tools, its docs
and its sources, and every link and badge on the way is derived when the site is built.

- **The manifest.** `scripts/lib/vite-sources.mjs` runs the pure walk of `src/ide/sources.ts`
  over the tracked files: the plate module and the TypeScript it imports, its engine and kernel,
  a sidecar's compiled kernel, the Rust its wasm calls (`use` within a crate; another crate is
  entered only from a start), the exports of the module it calls (`ag_<prefix>_*`, read from the
  module's bytes by `src/ide/wasm-abi.ts` and written as a WAT listing), its Rhai package, its
  docs (the package README, else the catalogue entry) and the MCP tool files the bundle holds
  for it. It emits `sources/manifest.json`, `sources/plates/<id>.json` (what the IDE reads),
  `sources/names.json` (the ADRs, rules and MCP tools a document may link) and the repository's bytes under
  `sources/files/`, and fails the build when a plate names a tool it did not emit. The
  `sources/` folder is cached on first read, never precached (`LAZY`, `src/core/offline.ts`), but for
  `sources/names.json`, which every livebook reads (`KEPT`). Without a network, a record or a file never
  read says so in the reader's language, in the IDE as in a plate's shell, and opens by itself once the
  network is back (`src/core/reach.ts`). With a network, a request that is lost or stays without an
  answer for 15 s is made once more, by the page, by the lab's worker and by the service worker; what
  then still does not come is named, with a button that reads it again.
- **Provenance.** A plate's own paths are hand-written, a file several plates share is generic, a
  file whose header names its generator is derived, a tool file is derived by
  `scripts/lib/vite-mcp-routes.mjs`, a listing is WASM, the plate as the tab runs it is dynamic,
  and a Lean 4 file is listed when one exists ("no proof yet" otherwise): the plate's
  `algorithms/<id>/algorithm.lean`, highlighted by the Lean grammar and outlined by its theorems
  (see Proofs below).
- **The bar.** `virtual:code-docs` hands the page each plate's tools and non-default docs;
  `codeDocsBar` (`src/ide/links.ts`) turns them into the links on the plate page, or "Not
  callable via MCP yet" when no tool computes the plate.
- **The IDE.** `src/ide/page.ts`: the tree with provenance badges and a legend, tabs, CodeMirror
  with the site's grammars (`src/ide/languages.ts`), the outline (`src/ide/model.ts`), an
  inspector whose SHA-256 is checked in the browser against the record, and a run panel. The
  plate's Rhai package is the one editable file: Run asks the lab module to `describe` it (its
  contract, examples and check) and `eval` it with the driver `rhaiDriver` appends, and the panel
  shows the native `just capabilities rhai` and `invoke` commands for the same input.
- **Rendered Markdown.** `src/ide/markdown.ts` (marked): code blocks highlighted by the same
  grammars, headings with anchors into the IDE's link, raw HTML shown as text, relative links to
  GitHub, and every plate, tool, capability id, ADR and rule a document names linked
  (`nameIndex`, `linker`). A Mermaid fence is a diagram (`diagramHtml`), drawn by Mermaid in
  `src/ide/diagrams.ts` (imported only when a document has one, `securityLevel: 'strict'`, in
  the page's theme); the docs show the plate's relations as a derived figure (`relationsDiagram`)
  whose nodes link to the related plates. A livebook's prose goes through the same renderer
  (`src/livebook/prose.ts`) as `untrusted`, since anyone may have written it: a link leads only to
  http(s) or a route of the site, and an image is its alternative text, never fetched.
  A diagram can name a picture too, in several of Mermaid's syntaxes, so the page's
  Content-Security-Policy (`index.html`) lets no picture, style, font or frame of another host load.
- **The gate.** The browser gate's `ide` section (`scripts/lib/audit-ide.mjs`) walks every Rhai
  plate and one plate per wing in the dark desktop pass and a spread of the sample in the others,
  and runs against production with `--url`. Each document it opens is judged by
  `scripts/lib/audit-docs.mjs` (no raw Markdown, every diagram drawn, every plate, MCP tool,
  ADR and rule named linked), whose negative control refuses a planted page for each check. The
  `book` section judges the prose of every shipped livebook the same way.

### Proofs

Rule `project.lean-proofs`. An algorithm folder may hold `algorithm.lean`: a Lean 4 definition of
the algorithm and theorems about it, under a header that lists what is proved and what is not.

- **The build.** `lakefile.lean` at the root is a Lake package with one library whose one glob,
  `Glob.submodules `algorithms`, takes every `.lean` file under `algorithms/` (the module
  `algorithms.«euclid-gcd».algorithm` is `algorithms/euclid-gcd/algorithm.lean`), with
  warnings as errors. `lean-toolchain` pins the compiler, which elan fetches; Lake's output is
  the ignored `.lake/`. No dependency: the proofs use Lean's core library only.
- **The gate.** `scripts/lean.mjs` refuses a running compiler other than the pin, scans each
  file (comments and strings blanked by `scripts/lib/lean.mjs`) for `sorry`, `admit`, `axiom`,
  `native_decide` and options that weaken the build, checks each header (a `# Title`, a
  "Proved" list whose theorem names the file declares, a "Not proved" list that names
  `algorithm.rhai`), builds, and runs a generated Lean program that asks `collectAxioms` about
  every declaration of every proof module, refusing any axiom beyond `propext`,
  `Classical.choice` and `Quot.sound`. `--check` stops before the build (the pre-commit hook);
  `--negative-control` plants a `sorry` in a copy and requires each of the scan, the build and
  the audit to refuse it, then takes an open goal off the list and puts a proved theorem on it,
  and requires both refused.
- **Open goals.** `config/lean-open-goals.yaml` lists the theorems stated and checked but not yet
  proved (an explicit `sorry`), each with its reason; each is marked
  `set_option warn.sorry false in` in its file and named in its "Not proved" list. The gate prints
  them on every run, lets `sorryAx` stand behind them alone, and refuses an entry once its theorem
  is proved, so the list only shrinks.
- **The runtime's proofs** are `proofs/<subject>/proof.lean`, under the same gate.
  `proofs/recorded-output/proof.lean`: a package described from its record is described as its
  examples would describe it, and a changed source is always computed anew.
  `proofs/flow-function/proof.lean`: a flow whose function block took another contract is a valid
  graph, holds no connection it did not have, keeps all of a graph that is still valid, and refuses
  each connection it left out, put back alone.
- **What a proof is about.** A Lean definition models the Rhai script; nothing proves the two
  equal, and every header says so. The README's list of proofs and their theorems is a derived
  region from the same reading.

### Algorithm contract

ADR 0031, rule `project.algorithm-contract`. One contract per algorithm, authored once.

- **Authored.** The catalogue entry's `contract` block and `pedagogy.exercises`
  (`catalogue/schema/entry.yaml`, still `algoglyph.entry/v2`: the change is additive); the reference
  cases in `algorithms/<id>/cases.json`. The README stays derived.
- **Resolved.** `src/contract/registry.mjs` holds the validators, properties, oracles and trace
  adapters; the schema's `registry` type refuses an id that is not there.
- **Compiled.** `scripts/lib/contract.mjs` checks the package (`run()` present, README derived and
  current, cases consistent with a linear scan, Lean free of `sorry`, bridge only with a theorem) and
  writes `algorithms/<id>/contract.json`: declarations, source digests, registry ids, evidence, the
  epistemic statement and a version history that makes each version immutable. The build emits it as
  `contracts/<id>.json` and `contracts/index.json` (`scripts/lib/vite-contracts.mjs`), and the
  read-only capability `algoglyph.contract` (`crates/algoglyph-runtime/src/contract.rs`) serves it
  on every interface, MCP tool `algoglyph_contract` included.
- **Judged.** `src/contract/run.ts` runs the edited Rhai in the lab module, applies the
  preconditions, then the oracle, which is outside the script; the script's own `check()` is reported
  as untrusted. The trace the script emits becomes frames through the adapter; nothing is synthesised.
- **Shown.** `src/ide/contract-panel.ts` derives the panel: controls from `example()`, Run, Live
  (debounced AST re-execution, not a JIT) and Step, the verdict by property, the epistemic status,
  broken variants, reference cases, pedagogy and evidence; the draft is kept in `localStorage` only.
  Each reference case shows its oracle verdict, its negative control (the same case with a wrong
  expectation, refused) and a Use button that runs its request in the panel; the file's `refused`
  requests are shown refused by the precondition each names (`src/contract/cases-view.ts`).
- **Named in a refusal.** A request a package refuses is answered with the precondition it breaks, at
  the end of `message`: `… [precondition non-negative-costs: Every cost lies in …]`. `code`, `reason`
  and `field` are as for any capability. `Packaged::invoke` adds it for every package on every
  transport, by the link `npm run contract` derives (`crates/algoglyph-runtime/src/refusals.{rs,json}`).
- **Refused.** `node scripts/contract.mjs --negative-control` plants each defect on a copy;
  `test/contract.test.ts` runs the broken variants through the real lab module;
  `scripts/lib/audit-contract.mjs` drives the IDE in a real browser and its judge is itself tested.

### Controls and code blocks

ADR 0055, rule `project.one-control-one-code-block`.

- **A key belongs to the focus first.** The page's single-key shortcuts (`key` in `src/main.ts`) ask
  `src/ui/page-keys.ts`, which leaves a key to the focused element that takes it: Space to a button, the
  arrows to a slider or a tab, every key to a field.
- **A control is a class.** The roles are in `src/styles/app.css`, which says what each is for: the
  buttons `btn-*`, `field`, `choice`, `range`, `chip`, `link`, `link-tap`, `link-title`, `crumb` and
  `nav-link`. Each is 44 px high below Tailwind's `sm`. `src/core/dom.ts` names the common ones
  (`BTN`, `INPUT`, `CHIP`, `LINK`); a constant that holds a class list is refused.
- **A code block is `codeBlockHtml`** (`src/ui/shell-model.ts`), in the app, in rendered Markdown and on
  the papers, the blog and the tools' index. Copy is in it, in the page's language; one listener
  (`src/ui/copy.ts`) answers it everywhere.
- **A browser judges both** at 390 px: `scripts/lib/audit-targets.mjs` defines a control, its target and
  a link within a sentence. A link that is all its cell, item or paragraph says is not one
  (`src/ide/alone.ts`), so it takes a finger.

### Formulas

ADR 0056, rule `project.formulas-are-typeset`. A display formula is TeX in a `math` fence, followed by
one paragraph that says it in words. The build typesets it to MathML with Temml
(`scripts/lib/formulas.mjs`), and `src/ui/formula.ts` writes the block: ruled, numbered, with an
anchor, scrolling on its own. On a narrow screen a formula breaks before a relation, a plus or a minus,
and what is still wider fades at the edge that hides more. The papers hold the MathML. The app's documents wait for it, and
`src/ide/figures.ts` puts it in from `virtual:formulas`, a chunk read only when a document has a
formula. The font is a subset of STIX Two Math in `public/fonts/`, read only where a formula stands.

### The terminal shell

ADR 0024, rule `project.code-surfaces-use-the-shell`. Every code or Markdown surface of the page
is one component, `src/ui/shell.ts` (DOM) over `src/ui/shell-model.ts` (pure):

- **The pane.** A title bar with traffic-light dots, Theme and Maximise; tabs over files; a
  terminal (`role="log"`) and a prompt. Flowbite Pro buttons, tabs and badges; the palette is CSS
  variables on `.ag-shell` (`src/styles/app.css`), so a shell set to dark or light is that inside
  a page of either theme (`auto` follows the page; Tailwind's dark variant yields to a light
  shell). Maximise fills the viewport and Escape restores it; the tab, the theme and the
  maximised state are `shell=<tab>.<theme>.max` in the host's route.
- **Files.** Code highlighted by the IDE's grammars (`src/ide/languages.ts`: Rhai, Lean 4,
  TypeScript, Rust, JSON, YAML, WAT, Markdown, shell), its lines numbered by CSS so a copy is the
  source; Markdown rendered by `renderDoc` (the one renderer, its fences the shell's own
  `codeBlockHtml`). A file's bar shows its derived provenance and `fileLinks`: each MCP tool and
  its API route file, or "Not callable via MCP yet"; the docs; the IDE; the Smart Cell; GitHub.
- **The prompt.** JSON (or `example`, `run`, `examples`, `open`, `theme`, `max`, `clear`, `help`)
  runs on the shell's runner and prints the output highlighted with the run's check; ArrowUp and
  ArrowDown walk the history. `rhaiRunner` runs a Rhai package in the lab module in a worker;
  the MCP page's runner calls the chosen tool through `POST /mcp`.
- **Where it is reused.** The IDE's run panel (its terminal runs the package as edited, Run goes
  through it); the plate page's "Try it" (`src/ide/try.ts`) on every live plate a Rhai package
  computes (`virtual:code-docs` `rhai`): the package's source and docs as tabs and a prompt; the
  MCP page (`src/mcp-routes/page.ts`): request and response as tabs, the prompt calls the tool.
  The static `codeBlock` frames the livebooks' prints and fences and the workflow screen's sample.
- **Enforced.** `test/ui-shell-boundary.test.ts` refuses a `<pre>`, a highlighter or renderer
  call, `marked` or another highlighting or Markdown library outside the shell, by file and line,
  with each exemption printed; the `ide` section of the browser gate drives the shell in all
  three places at 390 and 1440 px in both themes.

### JSON views

Every place the site shows JSON mounts one component, `src/ui/json-view.ts` (DOM, CodeMirror)
over `src/ui/json-model.ts` (pure: formatting, JSON inside strings, paths, search, the remembered
mode) and `src/ui/json-paths.ts` (the cursor's path and a path's range in the Lezer JSON tree):

- **Three modes.** Compact (one line; a text given byte for byte, such as the server's own print
  of the landing demo's answer, stays those bytes), Pretty (a container stays on one line when it
  fits in 72 characters, the rest breaks and folds in CodeMirror's gutter; Fold all, Unfold all)
  and Tree (an ARIA `tree`: rendered lazily, a hundred children of a node at a time with the next
  page on a button; ArrowUp, ArrowDown, Home, End move, ArrowRight and ArrowLeft open and close
  or step in and out, Enter or Space shows the node in Pretty with its value selected; a depth
  of 1, 2, 3 or all; search over keys and values opens the matches' ancestors and counts them).
- **Paths.** The status line shows the JSON path of the caret or the selected node
  (`$.result.content[0].text⟨JSON⟩.gcd`); a string that holds an object or an array as JSON (MCP's
  `result.content[0].text`) opens as a subtree behind the ⟨JSON⟩ step. Copy path and Copy JSON
  copy the selected node's path and value.
- **Maximize.** A `<dialog>` over the whole viewport with the value as a tree at the selected
  path; Escape or Close returns the focus to Maximize, and a maximized shell or the IDE around it
  keeps its state.
- **One switch for all.** The navbar's JSON select (`#json-mode`) sets every view's mode and is
  remembered in `localStorage` (`algoglyph-json-mode`); a view whose own switch the reader used
  keeps its choice. Views not on the page any more free themselves on the next switch.
- **Inputs stay inputs.** An editable view (the `#/mcp` arguments, the IDE's Run input, a
  livebook's JSON input and Smart Cell request, a Smart Cell's JSON parameter) is reformatted by
  Compact and Pretty; JSON that does not parse is named in the status line and the mode stays;
  Ctrl/Cmd-Enter runs where the host runs.
- **Where.** The shell's JSON file tabs (the `#/mcp` and certified labs' request and response,
  as received) and its run output; the landing demo's call and answer (mounted when their panel
  opens); a refused lab input; the workflow inspector; a livebook's value view, JSON cells and
  JSON parameters; the IDE's JSON files (JSON view or Source, the bytes) and Run input. Nothing is
  cut for display any more: a large value is shown whole, CodeMirror and the tree render lazily.
- **Arguments by the tool's own schema.** The `#/mcp` arguments and the `#/workflow` request are that
  view inside `src/ui/schema-editor.ts` (issue #55), over `src/ui/schema-model.ts` (pure). Both pages
  mount `src/ui/schema-field.ts`: a textarea that the editor replaces, text, focus and caret kept,
  when the reader comes near it, so its code is not part of either page's load; where that code does
  not load the textarea stays, says so, and calls and runs the same. The
  schema is the server's: `tools/list` gives it on `#/mcp`, `mcp/tools/algoglyph_workflow_plan.json`
  on `#/workflow`. Typing, Ctrl-Space or the Suggest button offers the names an object may still
  have (what tells a union apart first, then the required ones), and the default and the constants
  of a value; a name is written with its colon, its commas and a start (its default, or an empty
  text, object or list with the caret inside). What the schema refuses is underlined at its place
  and listed below in words, each entry leading to it. The editor advises and never stops a call:
  the tool judges, its refusal is shown in its own words, and `#/workflow` plans a marked request the
  planner takes. On a phone the text is 16 px and every control 44 px. A
  tool with no usable schema gets the plain editor, which says so. A livebook's Smart Cell is the same
  editor over its capability's schema, where a field a binding supplies is not asked for. The request and the
  controls above it are one value: a control changes its own value in the request as it
  stands and no other character. Text it holds that the request does not have (refused, unfinished, or set while
  the JSON does not parse) stays in it with a note, and what waited is taken in once the JSON parses. Its Rhai cells complete every capability as a function, then its arguments and their values;
  in a comment nothing, in a text only the values the argument's schema names
  (`src/livebook/calls.ts`, `src/livebook/rhai-lex.ts`, `test/livebook-calls.test.ts`). `test/schema-model.test.ts` sends
  thousands of changed requests over every published schema to the lab module and refuses a mark on
  a request the tool takes, or a request refused for its shape that the editor leaves unmarked; it
  also refuses a schema keyword the editor does not read. `scripts/lib/audit-schema-editor.mjs`
  drives both editors by keyboard and by touch, proves each check on a page without a schema, and
  drives the textarea on a page whose editor code is broken.
- **The palette** is the shell's (`.ag-json` shares `.ag-shell`'s variables), so a view follows
  the theme of the shell or page around it.
- **Enforced.** `test/ui-shell-boundary.test.ts` refuses JSON shown as a static block
  (`codeBlock`, `codeLinesHtml` with `json`) and lists every mount; `test/ui-json-model.test.ts`
  tests the pure helpers with negative cases; the `json` section of the browser gate
  (`scripts/lib/audit-json.mjs`) switches modes on the landing, `#/mcp`, the workflow inspector,
  a livebook and the IDE, walks the tree by keyboard, searches, follows a path through ⟨JSON⟩,
  maximizes with Escape, reloads to prove the global switch is remembered, and checks axe and
  overflow at 390 and 1440 px in both themes.

## Pacing

How fast a run is drawn is derived, never typed (ADR 0008). `config/pacing.yaml` holds the
contract: per kind of run (`replay`, a finite trace; `views`, a recorded run; `stream`, an
endless one) the run length a default aims at, the window it must land in, and the ceiling and
floor of changes a second; the frame rate it counts in, the hold after a run, and the range of
the pace control. The site reads it through `virtual:pacing` (`scripts/lib/vite-pacing.mjs`,
checked by `scripts/lib/pacing.mjs`).

`src/core/pace.ts` turns it into a rate. `calm(kind, length)` is the changes per frame that make
a run of that length last the target, within the ceiling and the floor; `Pacer` applies it,
carrying the fraction between frames, so a frame applies whole changes and a quarter of a change
per frame is one change every fourth frame. A run whose length is learnt while it replays goes at
the ceiling until its length is known, then at the rate that ends it on time. The control is
`paceParam()`: a multiplier, "× calm", 1 by default, on a log slider (`RangeParam.log`), clamped
to the engine's own per-frame maximum. The readout row "Pace" shows the multiplier, the rate in
the plate's unit and how long the run lasts. A run too long to watch counts a coarser change
where the kernel has one (rounds, notes, key operations), else starts from the largest input
whose calm run fits (`fitSize`). A plate declares how it is paced in `PlateCode.pace`; an
integrator or an emergent pattern declares `emergent` with its reason and keeps its own controls,
a progressively rendered picture declares `still`. A ceiling is a maximum, not a target: a
stream may declare a calmer rate (`per_s`), and `test/pacing.test.ts` refuses any default that
shows more changes a second than it did before ADR 0008 (`test/fixtures/pacing/before.json`).

## Routes and shared links

`src/core/route.ts` parses every route in one place:

| Route | View |
|-------|------|
| `#/` | the home page: the hero with its live plate (the fullest wings' own, run by the reader), the wing gallery and the sections (the sidebar's first link, Home) |
| `#/collection?status=<live\|planned\|all>` | the whole collection's gallery, without the home page around it (the sidebar's Collection, the proof and KPI cards, the `G` key) |
| `#/c/<taxonomy path>` | a node of the taxonomy |
| `#/c/<taxonomy path>?view=running` | the same node with every card running its plate live (`src/core/wall.ts`), opened by the page's Run all |
| `#/<facet>` | a section across the wings, e.g. `#/3d` (tagged) or `#/try-mcp` (derived from the served tools, each card also linking `#/mcp?tool=<name>`) (`catalogue/facets.yaml`) |
| `#/<facet>?view=running` | the same section with every card running its plate live (`src/core/wall.ts`): a card mounts its own stage near the viewport and is freed when it leaves, at most `MAX_RUNNING` at once |
| `#/p/<id>?seed=<n>&<key>=<value>` | a plate |
| `#/lab/<id>?seed=<n>&<key>=<value>` | a lab, with the same query |
| `#/flow?g=<graph>…` or `#/flow?preset=<id>` | the flow editor: a typed graph (ADR 0011). `g=ag2.…&p=…&seed=…&ui=…` is a FlowLink version 2 link, its topology, configuration, seed and card positions as separate canonical parts, with optional `set.<node>.<parameter>=<value>` overrides; a `g` of plain base64url is a version 1 link, the whole document (ADR 0014, `docs/rfc/0002-flowlink-v2.md`) |
| `#/book`, `#/book/<id>`, `#/book/cell/<capability id>`, `#/book/new` | the livebooks: the index, a shipped document (`livebooks/<id>.livemd`), a one-cell livebook on a capability, a blank one (ADR 0015) |
| `#/book/gist/<id>/<revision>?digest=sha256:<hex>` | one revision of a public gist, refused unless its text has that digest; a preview until trusted |
| `#/ide/<id>?file=<path>&theme=light&view=source&max=1&h=<heading>&shell=<state>&ex=<exercise>` | a live plate's code and docs (ADR 0019): the IDE opened on one file, its theme, its rendered or source view, its maximised editor, a heading of a rendered document, its terminal's state and an exercise of its contract, set up in the script; every part optional |
| `…&shell=<tab>.<theme>.max` | the terminal shell's state on any page that hosts one (ADR 0024): `#/p/<id>` (its "Try it"), `#/ide/<id>`, `#/mcp`; each part optional, e.g. `shell=docs.light` |
| `#/<collection>` and `#/<collection>/<vol>/<ch>` | a figure collection, or one chapter of it (ADR 0009) |
| `#/<collection>/<vol>/<ch>/<fig>?seed=<n>&<key>=<value>` | a figure page: its plate with the figure's setup |

A route that does not resolve, including one with a malformed percent-encoding or a figure whose
page is not routed, opens the collection, never an unrelated plate. The query carries the seed
and every parameter that differs from its base (`src/core/share.ts`): the plate's defaults on
`#/p`, the figure's setup over them on a figure page, so a copied link redraws the same picture
and a figure's clean link is its seed alone. Values from a URL are
untrusted. A range value must be a plain decimal number; it is clamped into the range and
snapped to the slider's step. A select value must be one of its options, and a toggle must be
0, 1, true or false; anything else is dropped and the default stays. The seed must be a
decimal integer from 1 to `SEED_MAX`, the range `freshSeed()` draws from, so two links never
alias to one generator state. Every range default lies on its own grid, so opening a link never
moves a knob. A key a plate no longer has is ignored: a link from before ADR 0008 that carries
`speed` opens at the calm pace. `test/share.test.ts` round-trips every live entry and every runnable lab.

### Papers, the blog and hooks

The build writes one static page per contracted algorithm (`papers/<id>/`) and per post (`blog/<slug>/`),
each with its index (ADR 0041, rule `project.pages-are-papers`). A paper is derived from its package:
the abstract and method from the authored text, the theorems from the Lean source with their exact
statements, the evaluation from the cases and the oracle, the limitations from what the Lean header
says is not proved. A section with nothing in it is refused, or listed in `config/papers.yaml`, which
only shrinks.

Every name that has a page (a plate, an MCP tool, an ADR, a project rule) is a link where a paragraph, a
list item, a table cell or a caption first says it, by the IDE's own linker (`src/ide/links.ts`), and never in a
heading, in a code block or to the page's own plate. `scripts/lib/page-names.mjs` adds the forms a
sentence gives a plate's name: its first letter small, the English plural and the Czech cases of a
closed table. A ```mermaid fence is the figure the IDE draws; only a page that has one asks for the
chunk that draws it (`src/ide/diagrams-page.ts`), and every other page loads no script file.
`scripts/papers.mjs --dist` refuses an unlinked name, a link that leads nowhere and a diagram left undrawn.

The repository's own documents are pages too (issue #55): every ADR (`docs/adr/<n>/`), every project rule
(`docs/rules/<name>/`) and every Markdown file of `docs/`, listed by `docs/` in the build.
`scripts/lib/records.mjs` finds them in the tracked tree and renders them with the app's renderer inside
the papers' frame; `src/ide/records.ts` is the one function that says where a file's page lies, for the
build, the linker and a document's own relative links. The frame is in both languages, the text in
English. `scripts/papers.mjs --dist` opens them as it opens the papers. The build refuses a document that
holds an address of a private network, a home folder or a service's unit
(`scripts/lib/private-text.mjs`), by file, line and kind, and reads the text of a
picture a page shows too; a machine or a private repository is named by its
role. A page's description is the decision's own first sentences, never who asked for it.

A reader's hooks (rule `project.modules-take-hooks`) are Rhai functions called on a run's own events in
the lab module: `#/ide/<id>?hooks=<file>` opens and runs one. `before(input)` may change the request,
which the preconditions then judge; `after(input, output)` makes the report. The oracle judges the
package's own output, which no hook can reach.

### The Rhai editors

One Rust module, `crates/algoglyph-runtime/src/format.rs`, formats and analyses Rhai (ADR 0040, rule
`project.rhai-is-formatted`). `algoglyph fmt` runs it natively over every `.rhai` file. In the browser
the lab module answers `{ "op": "analyse" }` with the first error, the functions with their comments and
the formatted text, and `src/ide/rhai-assist.ts` gives that to the IDE, the hooks and the livebook: the
error underlined, a function explained on hover, Shift-Alt-F to format. `src/ide/highlighter.ts` is the
one highlighter of editors, code blocks and papers. `proofs/rhai-format.lean` proves that formatting
changes only white space.

### Site files and the 404 page

The build writes `robots.txt`, `sitemap.xml`, `llms.txt` and `404.html`
(`scripts/lib/site-files.mjs`, written by `scripts/lib/vite-site-files.mjs`, rule
`project.site-files`, issue #159). All are derived from the build's files, the sidebar's links in
`index.html` and the catalogue:

- **`sitemap.xml`** lists the site root and every other HTML page of the build, and no route. A
  fragment is never sent to a server, so to a crawler every route is the root again.
- **`llms.txt`** describes the site and links what a client without JavaScript can read
  (`catalogue.json`, `capabilities.json`, the MCP card and the other data files the build emits), then
  the main routes, the sections, the wings and the labs.
- **`robots.txt`** allows everything and names the sitemap. Crawlers read `robots.txt` only at the
  root of a host, so under `/algoglyph/` it rules nothing; the sitemap is found through the host's
  own `robots.txt`, which is another repository's, or by submitting it.
- **`404.html`** is what Pages answers a wrong address with, at any depth, so its addresses are
  absolute. A route typed as a path (`/algoglyph/p/<id>`) and a wrong path with a route in its
  fragment are forwarded to that route on the root; anything else gets the page, which links Home
  and the main routes. The target is always the root and the root never forwards, so it cannot loop.

`node scripts/site-files-check.mjs` refuses a build that lacks one, whose files differ from what it
derives, or that names an address which does not resolve; `--negative-control` plants each defect. It
opens the 404 page in a browser, and `--url` judges production after a deploy. There only 404 and 410
mean that an address is missing. A 429, a 5xx and a dropped connection are asked again with a growing
pause that honours `Retry-After`, within a bound (`scripts/lib/production-fetch.mjs`, which the other
checks of production read their files with); what still fails is a finding that names its status.

### A reader's own data

An entry may declare `data` (ADR 0010, rule `project.user-data-stays-local`). Each declared input
carries:

- a kind (`table` or `series`) and the formats it reads (CSV, JSON);
- its columns, each with a unit and optional bounds;
- the rows it accepts and a byte cap;
- `replaces`, the select that gains the option `data:<id>`;
- `url_bytes`, how much of it a link may carry.

`src/registry.ts` adds the option when it joins code and entry. The page reads a file or a paste
in the tab and validates it in `src/core/data.ts`: the byte cap before any parse, plain bounded
numbers, and errors that name their row and column. `src/core/upload.ts` holds the tables in
memory only. A plate reads one through `ctx.data(id)` while its select picks `data:<id>`. The
numeric engine passes it to the kernel's run, and the geometry engine maps the points onto its
integer grid with one scale (`fitToBox`) and counts the points that merge.

The link carries a table as `d.<id>=<base64url canonical CSV>` when it fits `url_bytes`, and the
page then says "a copied link carries your data". A larger table leaves only `~<rows>.<digest>`,
and a re-attached file is reported as the same data or not. A token from a link passes the same
parser as a file. Claims, pacing and labs run on seeded input only. The budget gate (test/budget/)
measures every declaring plate on a synthetic table of `rows.max` rows, and the browser gate
attaches data to every declaring plate and refuses any request that leaves the page. That section runs with the page's CPU slowed eight times, so a fast machine meets a slow runner's timing, and it can be run alone: `node scripts/audit-ui.mjs --only data` (`--only` takes any of collection, wings, planned, plates, data, labs, figures).

**Input made on the canvas** (#73). A plate may make the reader's input itself and hand it to
the page as the text of a declared input: `ctx.offer(id, text)`. The page validates it with the
same parser, picks `data:<id>` in its select, shows the text in the data card (editable, and used
again with "Use pasted data") and writes the link, without remounting the plate; `offer(id, null)`
withdraws it and returns the select to its default. `fourier-epicycles` declares `path` this way:
a stroke drawn with a pointer or a finger, thinned to at most 64 points so its link carries it,
or a path entered with the keys while its canvas has focus (role `application`, named with its
keys; the arrows move a pen, Enter or Space adds a point, Backspace takes one back, Delete or
Escape withdraws it). The canvas stops the page's shortcuts only for the keys it takes.

**The microphone** is a signal kernel's live input, not a reader's table: a kernel that defines
`listens(params)` gets `src/engines/signal/microphone.ts` as `run`'s `live` while its select picks
`mic`. The engine opens it on the plate's own page only, records a new run whenever it changes
state (asking, waiting for a press, live, refused, absent) and stops its tracks when the option is
left or the plate unmounts. Samples are read from an `AnalyserNode` that is never connected to the
speakers, averaged down to about 8 kHz, and never stored or sent. `fft-butterfly` adopts it. The
browser gate's draw section (`node scripts/audit-ui.mjs --only draw`) draws on `fourier-epicycles`
with a mouse, a finger and the keys, and plays a known tone into `fft-butterfly` through
Chromium's fake audio device.

A plate's code may also let a camera fill one of its declared inputs (`camera: { data, frame }`,
`src/core/plate.ts` CameraInput; korczis/algoglyph#70). The data card then shows "Take a camera
frame". Only that click asks for the camera (`src/core/camera.ts`): one frame is drawn into a canvas
that is never shown, its pixels are read and every track is stopped at once, in a `finally`. The
plate's `frame` turns the pixels into the text of its table, which passes the same parser as a
file and then runs, and travels in a link, like one; the frame itself is not kept, recorded or
sent. The card names each state: asking, taken (with the frame's size and mean colour), denied, no
camera, no camera API, and a frame the plate cannot use. `colour-matching` is the first: a frame's
mean colour as a spectrum of three bands with that colour. The browser gate's camera section
(`scripts/lib/audit-camera.mjs`, `--only camera`) derives the plates from their code and takes a
frame from Chromium's fake device, then checks a denied prompt, a missing camera, a page without
the API, a black frame and a camera that sends nothing.

A plate may also read the reader's arm from a live camera (`arm: { param, value, note }`,
`src/core/plate.ts`, `src/core/pose/`; ADR 0037, korczis/algoglyph#72 and #71). The page then shows a
camera card whose button names the download, a sum over `src/core/pose/files.json`. Only that press
asks for the camera, and only a camera that shows a picture asks for the model: MoveNet SinglePose
Thunder and TensorFlow.js with its WASM back end, unmodified copies in `public/pose/`, pinned by
SHA-256 and left out of the offline precache (`LAZY`). `session.ts` hands one frame at a time to
`worker.ts` with the crop the previous frame gave (`crop.ts`, a port of the library's own), and the
plate reads the last arm through `ctx.arm()`: it never asks for a camera itself. Stop, another
input, leaving the plate, a hidden tab, an unplugged or silent camera and a worker that fails each
end every track, the worker and the preview, and put the plate back on its default input. Under a
score of 0.3 no angle is shown. `joint-angle` reads the elbow, `one-euro-filter` the wrist;
thumbnails, claims and pacing keep the seeded input. The browser gate's arm section
(`scripts/lib/audit-arm.mjs`, `--only arm`) draws a clip of a person whose elbow holds known angles,
plays it as Chromium's camera and judges the angles read, the requests made, the tracks ended and
each camera state.

A plate may also offer `reset()` on its `Sim`. The stage then shows "Reset view" (key V), which
returns to the starting view without a rebuild. On a paused plate the stage runs a short burst
of frames (`src/core/loop.ts`), so a progressive render finishes before the pause holds again.
`mandelbrot-julia` uses it to undo zooms; it keeps a Julia parameter that was picked with the
pointer.

## Flow

`#/flow` composes the collection's kernels into a typed graph (ADR 0011, rule
`project.typed-flow`, design and roadmap in `docs/rfc/0001-typed-reactive-dag.md`). Everything
under `src/flow/` except the editor runs without a DOM:

```text
types.ts    port types with units, unify()            node.ts     the NodeDef contract
graph.ts    the document, check(), canConnect(),      store.ts    intents → validated revisions,
            parseGraph(), links                                   undo/redo, provenance
runtime.ts  finite, incremental, cancellable run      nodes.ts    the node library over kernels
presets.ts  the examples and the layout               studio.ts   the studio (DOM + SVG)
studio-model.ts  what the studio's panes show: library, fields, I/O rows, log lines, minimap
derive.ts   catalogue → family nodes, coverage         adapters.ts engine adapters (one per engine)
cli.ts      the same, headless, answering in JSON      (scripts/flow.mjs, npm run flow)
canon.ts    the canonical parts of a workflow          link.ts     FlowLink: both link versions,
            and its reconstruction                                 bounded decoding
identity.ts content hashes, node capabilities          repro.ts    what a link may promise: levels
build.ts    the commit this build was made from                    derived from a run
function.ts a block that is a function: its contract,  lab.ts      the flow's lanes to the lab's
            backends, trust                                        WebAssembly module
function-panel.ts  the Code tab: the Rhai editor of a function block (DOM)
```

A **function block** (ADR 0045) is written in the page: its Rhai source is the block, and its typed
ports, its controls and its run follow as the reader types. The contract is derived, and every run is
held to it, in Rust (`crates/algoglyph-runtime/src/block.rs`, compiled into the lab's WebAssembly
module): a list of numbers in `example()` is a series input, a number with `min` and `max` a slider,
a number without them a scalar input, a switch and a choice themselves; each number and each list of
the result is an output. `meta()` names units (`params: #{ x: #{ unit: "V", index: "s" } }` and
`outputs: #{ y: #{ unit: "V", index: "s" } }`), and `check(input, output)` states what must hold of
every result. The source and the contract travel in the document and in its link. Code that came with
one does not run until the reader allows it, by digest; the lab derives a foreign contract again and
refuses a run when it differs. What computes a block is a backend (`BACKENDS` in `function.ts`): two
functions, `describe` and `run`, and nothing else in the flow names one.

A workflow travels as a link (ADR 0014, `docs/rfc/0002-flowlink-v2.md`): `canon.ts` splits a
document into topology, configuration, seed and presentation, each with one canonical text that
does not depend on how the document is listed, and `link.ts` writes them as separate parts of the
query and reads them back through a bounded pipeline that ends in `parseGraph()`. A moved card
changes the `ui` part only; a parameter out of its range, an unknown version and every malformed
part are refused by name. Links written before version 2 stay readable
(`test/fixtures/flow/v1-links.json`).

A part is written by the shorter of two codecs: `j`, its JSON, or `d`, raw DEFLATE by the pinned
`fflate` primed with the wire's own words; inflation stops at the document's byte limit. `h` is a
check over what `g` and `p` carry, so a damaged link is refused. `identity.ts` hashes the
canonical texts (topology, configuration, workflow, presentation; SHA-256) and reads each node's
capability from its definition; `repro.ts` derives what a link may promise, in four levels:
structural, compatible, deterministic, and verified only when a run in this tab or on the command
line reproduced, bit for bit, the outputs a run link recorded (`ref`). GitHub Pages serves one
build, so a link runs on the code deployed when it is opened; a reference names the build it was
made with (`build.ts`) and the page says when that is another one. `npm run flow -- link
<encode|decode|inspect|hash|verify>` is the same code headless, and `npm run flow -- sizes
--markdown` writes `docs/flowlink-sizes.md`, the measured size of every example in both link
versions. `docs/FLOWLINK.md` is the guide.

Kernels reach the flow by derivation, not by a list: one adapter per engine turns every live
entry of that engine into a choice of one family node, run by the engine's headless runner and
reporting the engine's own measurement. Every live entry is declared (a node names it), derived
(an adapter runs it) or inferred (the reason, and a proposed node where the engine has a
headless runner); the editor's *Catalogue coverage* panel computes the levels on each open.

`npm run flow -- <nodes|coverage|preset|check|run|function|kernel|kernels|link|sizes|serve>` answers from the same registry, validator
and runtime without a browser: `check -` reads a proposed document from standard input and
exits 1 when it is refused, so an agent's graph is decided exactly as an import in the page.
`function <file|->` turns a Rhai source into the node of a graph document, its contract derived by
the same module the page loads; `run --trust` and `link verify --trust` run the code of a document's function blocks, which
without it wait, as they do in the page.
`kernel <id> <file|-> [--trace]` runs one catalogue kernel on a caller's own graph (`{n, edges:
[{u, v, w, cap, cost}], s, t, side?, params?}`), with the plate's code and engine, and returns its
result, counts, report and optionally its operation trace; a grid kernel that declares a data form
(`GridKernel.fromData`, knapsack-dp first) takes its own data the same way, and so does any other
kernel that declares a `DataForm` (`src/core/solve.ts`: simplex-method reads `{A, b, c}`,
pert-monte-carlo a task network, bayes-update its evidence), and so does a custom plate with a
`data.ts` beside it: `track-planning` plans a railway on a caller's OpenTTD map (its layers, or the game's
`openttd://map` and `openttd://map/ways` answers forwarded whole) (ADR 0012, rule
`project.planner-plays-by-the-rules`). `human-pointing` moves a pointer the way a hand does (Fitts'
law, minimum jerk, overshoot, tremor), seeded bit for bit with the OpenTTD fork's `motion.rs` so its
player and the plate move alike. `action-plan` orders a plan's actions with Kahn's waves, expands each into
the presses an executor makes and refuses a plan that would overdraw, before anything runs. `transport-investment` ranks every
route of a demand by return on investment (Yen's kernel on a multimodal graph, priced as the game
pays) and picks the portfolio within a budget with knapsack-dp. `kernels` lists every form with the
shape it reads, found from the kernels themselves; each form owes a reference test
(`test/flow-obligations.test.ts`). Another repository
uses it as a backend; `serve` keeps one process for many requests, a JSON request per stdin line
answered by a JSON line on stdout, so a planner that replans pays the start-up once.

A port carries a series (values in a unit along an axis in a unit), points, a table, readouts or
one number in a unit; units compare exactly, `$` variables bind per node, and a conversion is a node. A
view never writes back along an edge: dragging a point sends a `move` intent to the node that
owns the points, the store validates and commits it, and the runtime re-runs exactly the nodes
whose fingerprints changed. A reader's table stays in the tab: the document and its link carry
the approved schema, never a value. The browser gate's `flow` section (`--only flow`) runs
every example, a refused connection, a keyboard move with Undo, an attached table, a second
derived kernel chosen and run, and the coverage panel against its tally.

The studio (`studio.ts`, `docs/design/flow/README.md`) is full viewport: a top bar, an icon
rail, the block library, the canvas with its minimap, the inspector and a dock of results and
log. What its panes show is derived in `studio-model.ts`, which touches no DOM: the library is
the registry grouped and searched, a field is its parameter's declaration, an I/O row is the
graph's edge, a log line is the runtime's trace. Below 1024 px the library and the inspector are
drawers. Starred blocks are the reader's own list, kept in `localStorage` by `src/main.ts`
(no file under `src/flow/` names a storage API). Its browser checks (`scripts/lib/audit-flow-studio.mjs`) compare the page with the
command line: the library with `flow nodes`, the fields with each node's schema, and a parameter
edit's R² with `flow run` of the page's own link; `scripts/lib/audit-flow-files.mjs` compares a
CSV file's export with `flow run --side csv=<file>` and drives full screen (the Fullscreen API,
and the maximised fallback where a browser has none), the refusals of oversized files and a
canvas that cannot scroll; `scripts/lib/audit-flow-types.mjs` compares the Types tab (ref-06)
with `flow nodes`, and a type schema and a refused connection's reason with `flow check`.

## Livebooks

`#/book` holds live documents: Markdown with cells that compute in the page (ADR 0015, rule
`project.algorithm-package`). A document is AlgoGlyph Live Markdown (`livebooks/<id>.livemd`,
schema `algoglyph.livebook/v1`): a cell is a `<!-- algoglyph:{…} -->` comment and one fenced
source, `##` headings are sections, a comment before a section makes it a branch or a runbook
step, and the lock (contract and source digests) comes last. An Elixir Livebook file opens
read-only, its Elixir cells shown but not run; nothing more of Elixir Livebook is claimed.

`what-waits-for-what.livemd` is the tutorial of the kind: a plan in plain words becomes a graph, two
packages answer it (`kahn-waves` says what can be done together, `tarjan-scc` what waits for itself),
and assertions outside both hold the text's numbers. `test/livebook.test.ts` runs it, its "what if"
branch and its own exercises, so the tutorial cannot drift from the packages it teaches. The browser
gate opens every document of `livebooks/` but the runbooks, evaluates it and holds it to the page's
width and to axe (`auditShipped`).

```text
format.ts   the parser and canonical serializer         graph.ts    inferred dependencies, visibility,
            (one truth for every document)                          diagnostics, fingerprints
session.ts  cell states, evaluation, cache vs           runbook.ts  steps: pre, action, post, approval,
            computed, evidence                                      retries, report
lab.ts      the lab module's JSON ABI (ag_lab_*)        worker.ts   one lab per worker
client.ts   a worker per lane; cancel ends it           store.ts    IndexedDB: results by fingerprint,
gist.ts     gist import pinned by revision and digest               drafts
flow.ts     a flow cell's reference (ADR 0043)          flow-run.ts the workflow it names, run by src/flow
books.ts    livebooks/*.livemd, found by path           smart.ts    a Smart Cell's controls from its card
views.ts    outputs from inferred views, maps and       prose.ts    prose by the one renderer
            trace replay on a request's grid            editor.ts   CodeMirror 6, Rhai and JSON
view.ts     the pages, a projection of the session      manifest.ts the build's manifest, read before
                                                                   the lab has started
lessons.ts  a lesson per algorithm contract, joined
            with its plate and its livebooks
```

**The Academy's lessons are derived.** `#/book` shows one per package with a contract: what to look
for, what often goes wrong and the exercises, all from the `pedagogy` its README declares
(`scripts/lib/lessons.mjs`, served to the page as `virtual:lessons` and published as `lessons.json`).
Nothing lists them, so a new package has its lesson in the build that ships it, and a contract
without an objective or an exercise stops the build by name. An exercise's link
(`#/ide/<id>?ex=<exercise>`) opens the script with the change already made and says what to do; it
never replaces a draft the reader wrote. `test/lessons.test.ts` checks the derivation,
`scripts/lib/audit-lessons.mjs` the pages in the browser gate's `book` section.

The lab is `crates/algoglyph-lab`: the whole registry (Rust capabilities and algorithm packages)
and the Rhai engine compiled to one WebAssembly module with no imports, answering `manifest`,
`invoke`, `eval`, `describe`, `install` and `views` through one JSON call. Its SHA-256, written by
`scripts/wasm.sh`, is the environment every result records. It loads only on the pages that compute
with it.

**A livebook opens before its lab has started** (issue #157). The page draws the document from the
published `capabilities.json` and starts the lab beside it; only an evaluation waits. It takes that
file only when its SHA-256 is the one this build was made with (`src/livebook/manifest.ts`), since
the network may already serve a newer deploy's to a page the offline cache answered; otherwise it
asks the lab. The badge beside the lab's digest says whether the lab is starting, ready, stopped or
did not start, a cell with no result says the same, and a lab that did not start leaves the document
readable and is started again by the next evaluation. A cell's time does not count the lab's start.
The start itself is short because a package loads (compiles) when it is first asked for
(`script::Packaged`), not when the registry is built, and takes its output schema from the build's
record instead of running its examples; what asks for every descriptor (`manifest`, MCP
`tools/list`) loads them all, and `manifest` also runs the reference
request of each package that names no views of its own.

Everything below the page runs without a DOM. A cell's fingerprint hashes its definition, its
capability pin, the lab digest and the fingerprints of what it reads; a change makes exactly that
cell and its readers stale, and an evaluation runs only cells without a result for their
fingerprint. The main line and each branch run in their own worker, so a branch fails alone and
the page's thread never computes; Cancel ends the workers. Results are kept by fingerprint and
reopened as cached; a document never carries a result. An imported gist runs nothing until its
reader trusts it, and a runbook's approval lives only in the tab.

**A lock of another lab build** (ADR 0036). An exported document's lock names the lab it was
written against (`lock.lab`). When that is not this build's lab, the document runs and a notice
gives both digests; a lock with no `lab`, or with this build's, shows none. "Update lock", in the
notice or the toolbar, accepts this build's contracts and lab and is kept in the draft like any
other edit. A cell pinned to a contract this build does not have stays blocked until then.

**A flow cell and a package's preview** (ADR 0043). A cell of kind `flow` holds
`{"flow": id, "digest": sha256}`; `bind` sets a parameter of a node (`keys.n`) from another cell.
`src/livebook/flow-run.ts`, loaded on first use, finds the workflow by its digest among those the
document carries (the `algoglyph:flows` comment, a FlowLink each), then by its id among the studio's
starting graphs, refuses any other digest, and runs it in `src/flow/runtime.ts`. The cell's
fingerprint includes the build, because the nodes are the page's own code and not the lab's. **Add a
flow** takes a starting graph or a studio link, and every export attaches what the cells name.
**Preview** beside a package's **Install** shows what the lab's `describe` read: nothing is installed.
`test/livebook-flow.test.ts` and `auditFlowCells` of the browser gate hold both, on
`livebooks/count-a-sort.livemd` and a new document.

**What the browser keeps** (ADR 0036, `src/livebook/store.ts`). Stored results take at most 50 MB
(`RESULTS_LIMIT`, measured as the bytes of their JSON). A write that passes it removes the least
recently used results first; reading a result counts as a use, and one bigger than the bound is
not stored. A draft is never removed: eviction opens only the `results` store. Each result's size
and last use are kept beside it under `use:<fingerprint>`, so the database stays at version 1 and
a tab of an older build still opens it; a result an older build stored is measured on the next
write and goes first, unless it was read since. A store that fails or is full stops no run. When
it refuses a draft, the stored results give way and the draft is written again; if it is still
refused, the page says so and asks the reader to export it.

The demonstration is `livebooks/pathfinding-laboratory.livemd` (Dijkstra against A*, checked by
the breadth-first-search package, with two branches) and its runbook
`livebooks/pathfinding-verification.livemd`. `test/livebook.test.ts` runs both on the real lab
module in Node; the browser gate's `book` section (`--only book`) runs them in Chromium: evaluate,
stale and re-evaluate, reload from IndexedDB, re-evaluate offline, the keyboard, the runbook's
approval, a Smart Cell, a gist that is refused on a wrong digest and previewed until trusted, the
lock notice, a lab module held back, broken and beside another build's manifest, and the store's
bound, its drafts and its refusals (`scripts/lib/audit-book.mjs`;
`test/livebook-store.test.ts` tests the same policy in Node).
A cold reload works offline as well: see [Offline](#offline).

## Offline

A cold reload works with the network off: the shell, the catalogue, every plate, the wasm
kernels, the lab module and the livebooks. `src/sw.ts` is a service worker; its policy is
`src/core/offline.ts`, pure functions the worker, the build and `test/offline.test.ts` share.

- **Built after the site.** `scripts/lib/vite-offline.mjs` lists the build output once Vite has
  written it, derives the precache list (every file but `sw.js`, source maps and dot files; a
  build without `index.html` is refused) and builds `dist/sw.js` with the list and the revision
  inlined. Nothing is typed by hand; a new plate or chunk is cached because it is in `dist/`.
  The `LAZY` folders are cached when first read instead: the plates' `sources/` and Mermaid's
  chunks, which `scripts/lib/vite-diagrams.mjs` writes under `assets/diagrams/` (every chunk made
  only of Mermaid's dependency closure, resolved from the installed tree; a package the site
  itself depends on is refused, since its chunks must stay precached).
  `robots.txt`, `sitemap.xml`, `llms.txt` and `404.html` are in the list like any other file, a few
  kilobytes together. Online, a wrong address keeps the network's 404 page (a navigation keeps a
  4xx); offline it gets the shell, as every navigation does.
- **One cache per build.** The cache is `algoglyph-offline-<revision>`, the commit
  `revision.txt` names. Install fetches the shell past the HTTP cache; activation
  deletes every other `algoglyph-offline-*` cache and claims the open pages.
- **The shell first, the rest after.** The shell (`shellList`) is the document, the chunks it
  imports statically with their styles and fonts, `revision.txt`, `capabilities.json`, the lab
  module and the server card that `POST /mcp` answers from; the build derives it from the bundle.
  Once the worker is active the page posts `fill`, and the worker fetches the other listed files,
  a few at a time and at low priority, skipping those it holds, so a visit cut short goes on at the
  next one. A download that fails, stalls or meets a busy host is tried again (`steady`): one refused
  file used to fail the whole install without a word. A plate opened before its turn is fetched and kept as any miss is. `config/offline.yaml`
  bounds the files and bytes of the shell, and the build refuses a heavier one: when the install held
  the whole build, a first visit had no worker, and `#/mcp` no route, until all of it had arrived.
- **The policy.** A navigation goes to the network and falls back to the cached `index.html`
  (every route is a hash of that one document). `revision.txt` and `capabilities.json` go to the
  network first and to the cache only when it fails. Everything else in scope, the hashed
  assets, is answered from the cache first; a miss is fetched and kept. A request to another
  origin, outside the scope or not a GET is never answered or cached by the worker.
- **A new build takes over at page start** (issue #108). A worker of a new build would wait until
  the last tab of the old one closed, and its MCP route kept answering from the old lab. So the
  page, once registered, awaits the update check its load starts and posts `skip-waiting` to a
  waiting worker, or to an installing one once installed (`adoptUpdate`); `src/sw.ts` answers
  with `skipWaiting()`, and activation prunes the old cache and claims every tab; the page,
  which the old worker controlled until then, reloads once so nothing it showed (an MCP answer
  of the old lab, or its failure) outlives the switch. Only at page start, when the page itself came from the network and is the newest build: a worker found
  later in a session keeps waiting. A tab of the old build whose lazily loaded chunk is gone
  then reloads once on `vite:preloadError` (`reloadOnStaleChunk`, guarded for a minute by
  sessionStorage so a broken build never reloads in a loop).
  The browser lets the old worker finish what it is doing first. A page that keeps asking the old
  worker during the switch, such as an MCP client calling `<base>/mcp` in a loop, can hold it for
  the five minutes Chrome allows, and is answered by the old build until then (measured: 5 of 143
  visits that asked the route twice a second, 0 of 328 that did not).
- **Production only.** `src/main.ts` registers `sw.js` at Vite's `base` (scope `/algoglyph/` on
  Pages) only when `import.meta.env.PROD`; `npm run dev` never registers or builds it.
- **Proved in a browser.** The gate's `offline` section (`node scripts/audit-ui.mjs --only
  offline`) loads the built site once, checks the worker controls the page and every hashed
  asset reaches this revision's cache with no second visit, then stops the server and sets the context offline: a cold
  reload of the landing page, a plate (the maze runner once catalogued, else `#/p/pathfinding-compare`) and
  `#/book` renders with readouts, and the Pathfinding Laboratory evaluates, with no console
  error. Its `update` section serves the build, then the same build under another revision
  (`scripts/lib/audit-update.mjs`): one reload of a reader's tab, with a second tab of the old
  build open, puts the new worker in control of both, the route answering with the new
  revision and card from the new build's cache, the tab reloading itself once and `tools/list`
  answering 200; a planted new worker that ignores the page must stay
  waiting; and a page whose lazy chunks fail reloads exactly once. Its `ways` section
  (`scripts/lib/audit-ways.mjs`) takes the ways no other section does: a copied link, a chart as a
  table, a diagram and a plate's code whose first request failed, and a graph file that is refused.
- **The MCP route.** Before the offline policy sees a request, the worker answers `<base>/mcp`
  with the lab module ([MCP routes](#mcp-routes)); the policy itself is unchanged, and a POST
  anywhere else still passes through.

## Tooling

Three layers, each the entry point of the next (ADR 0005 §6):

1. **`just`** — the root `justfile` is where every task starts. `just --list` documents it:
   recipes are grouped (gates, catalogue, site, rust, delivery) and each carries a `[doc]`. A
   recipe delegates to the npm script or tool that does the work, so `just verify` and
   `npm run verify` cannot behave differently; `test/justfile.test.ts` reads `package.json` and
   the justfile and refuses an npm script no recipe runs, a recipe that runs a missing script or
   names a crate outside the workspace, and a `just <recipe>` in the docs that is no recipe. CI
   installs just, so the checks that read the justfile through just run there too.
2. **The CLI** — `crates/algoglyph-cli`, the binary `algoglyph`, a member of the Cargo workspace
   at the root beside `crates/algoglyph-kernels` (one lockfile, one release profile, build output
   in the ignored `target/`). The Node scripts are ported to it one at a time; each port is
   proven equivalent by running both on the same input, and the Node script stays the gate until
   its port replaces it. Ported so far: the derived-facts gate (`just facts-rs`), which reads
   the same `config/derived-facts.yaml`; `crates/algoglyph-cli/tests/equivalence.rs` runs both
   gates on the repository and on `test/fixtures/derived-facts/` and asserts the same findings,
   the same files read and the same exemptions applied to each.
3. **Rhai checks** — a check of the facts gate that is not built in is a script under
   `tools/checks/`, found by its file name: `tools/checks/<name>.rhai` is the check `<name>`,
   and the policy's exemptions apply to it by that name. The `plate-number` family is one. A
   check runs inside the limits of the policy's `rhai` block (operations, call depth, string,
   array and map sizes) and is refused with exit 2 when it reaches one; it cannot `import`
   another script, and its `print` and `debug` go to stderr, never into the `--json` report.

To add a check, drop a file there:

```rhai
// tools/checks/<name>.rhai: file.path, file.text, file.lines (#{ number, text }: derived
// regions blanked, YAML record subtrees left out); returns #{ line, text } per finding
fn check(file) {
    let found = [];
    for line in file.lines {
        for m in find_all(line.text, `\bTODO\b`, "i") {   // JavaScript regex syntax
            found.push(#{ line: line.number, text: m.text });
        }
    }
    found
}
```

then add a refused case to `test/fixtures/derived-facts/`: the equivalence test asks for one
per check. The host contract is documented in `crates/algoglyph-cli/src/plugins.rs`.

```bash
just                               # the recipes, by group
just catalogue                     # validate; print what the collection holds
just catalogue --check             # and refuse a stale derived plan
just catalogue stats               # counts by wing, engine and status
just catalogue list --status planned --engine graph
just catalogue new <id> --title "<t>" --taxonomy <wing/shelf> --engine <e> [--kernel]
just plan --write                  # regenerate the MC-*/IC-* plan from the planned entries
just wasm                          # Rust tests + wasm32 build
just readme                        # regenerate the README's derived regions
just facts                         # no hand-typed counts, plate numbers or dangling links
just facts-rs                      # the same gate, Rust port with the Rhai checks
just test-rs                       # every crate's tests, the port's equivalence included
just lean                          # the Lean 4 proofs: pin, scan, headers, build, axiom audit
just lean check                    # the same without the build
just verify                        # everything CI runs, in CI's order
```

## Enforcement

| Rule | Checked by | Runs in |
|------|------------|---------|
| `project.catalogue-integrity` | `scripts/catalogue.mjs --check`, `build-readme.mjs --check`, the Vite plugin | verify, CI, every build |
| what each plate takes (`project.catalogue-integrity`) | `test/inputs.test.ts`: every live plate run against its record in `catalogue/inputs.json`, a dead handler and an unread control refused, each refusal on a planted plate; `scripts/catalogue.mjs --check`: every sentence against the record; the browser gate's `inputs` section (`scripts/lib/audit-inputs.mjs`): every input made in a real page | verify, CI before every deploy |
| `project.derived-facts` | `scripts/check-facts.mjs` (policy `config/derived-facts.yaml`), `test/derived-facts.test.ts`; its Rust port's equivalence, `crates/algoglyph-cli/tests/equivalence.rs` | pre-commit, verify, CI; the port in CI |
| `project.viz-component-layer` | the live↔code check, `test/registry.test.ts`, the browser gate | verify, CI |
| `project.no-fake-science` | the engine harness tests, `cargo test`, the wasm fixture test | verify, CI |
| pacing (`project.viz-component-layer`, ADR 0008) | `test/pacing.test.ts`: the file, the derivation, and every live plate and lab declaring its pace and, at its defaults, lasting within its window under its ceiling (counted, each rule with a refused case); `test/pacing/` drives every run to its end, one process per wing, run alone (`npm run test:pacing`) | verify, CI |
| main-thread budget (`project.viz-component-layer`) | `test/budget/` over every live plate and lab: every width and heavy corner, past the end of a run, during a slider drag; CPU time calibrated by a reference workload; budgets in `config/budgets.yaml`; run alone (`npm run test:budget`) | verify, CI |
| every claim holds (ADR 0007) | `test/claims.test.ts`: the plate run headless with the claim's setup until its readouts settle; the named readout's first number against `expect`; `evidence.claims` derived by `scripts/lib/catalogue.mjs` | verify, CI |
| no wall-clock judgement in correctness tests (`project.viz-component-layer`) | `test/suite-contract.test.ts`: no test sets a limit shorter than `testTimeout` | verify, CI |
| `project.ui-quality-gate` | `scripts/audit-ui.mjs` (axe WCAG 2.2 AA, console, overflow, every plate, lab and thumbnail, a cold reload offline); its waits and retries are data (`config/budgets.yaml`, `browser`): a page that misses its readout is opened again once and logged, a page that misses twice fails, and more retries than `max_retries` fail the run | verify, CI before every deploy |
| `project.doctrine-gate` | `scripts/check-doctrine.mjs` (source: no autoplay, no CSS 3D, no dead link, one UI kit, variant ratchets; `--negative-control` plants each) and the browser gate's `doctrine` section (`scripts/lib/audit-doctrine.mjs`: every route the site's links reach, motion, 3D, 24 px targets, names, axe, a planted page refused); data in `config/doctrine.yaml` | verify, CI |
| `project.one-control-one-code-block` | `scripts/check-doctrine.mjs` (a class list in a constant; raw grays per file against `config/raw-gray.yaml`) and its `--negative-control`; `test/ui-shell-boundary.test.ts`, `test/copy.test.ts`, `test/theme-tokens.test.ts`, `test/targets.test.ts`, `test/alone.test.ts`; the browser gate's `targets` section (one page of every kind in both languages at 390 px, all that opens on it, planted pages refused) and its `doctrine` section (every route); what stays low is `targets.allowed` in `config/doctrine.yaml` | verify, CI before every deploy |
| `project.formulas-are-typeset` | `scripts/papers.mjs` (words, TeX, the font's signs, both languages), its `--negative-control` and its `--dist` (each formula typeset, the font only where one stands); `test/formulas.test.ts`, `test/ui-shell-boundary.test.ts` | the build itself, verify, CI before every deploy |
| `project.site-files` | `scripts/site-files-check.mjs` (the files present, equal to what the build derives, every address resolving; the 404 page at 390 and 1440 px in both themes with axe, its forwards) and its `--negative-control`; `test/site-files.test.ts`, `test/production-fetch.test.ts` | verify, CI before every deploy, against production with `--url` |
| `project.no-python` | the check `no-python` in both facts gates (`tools/checks/no-python.rhai`, `scripts/lib/facts-gate.mjs`); `crates/algoglyph-cli/tests/no_python.rs`; a directory is served by `algoglyph serve` | pre-commit, verify, CI |
| `project.pages-are-papers` | `scripts/papers.mjs` (every section there or listed), its `--negative-control`, its `--dist` (every page in both themes and widths with axe, overflow, names linked, links resolved and diagrams drawn); `test/papers.test.ts` | the build itself, verify, CI before every deploy |
| `project.modules-take-hooks` | `test/hooks.test.ts` (every shipped hook file on every contracted package); the hooks walk of the browser gate's contract section | verify, CI |
| `project.algorithm-complete` | `scripts/algo.mjs complete` (eight parts of every live algorithm, every line of a Rhai package run, `config/algorithm-completeness.yaml` only shrinks) and its `--negative-control`; `crates/algoglyph-rhai-coverage/tests`; `test/algo-complete.test.ts`, `test/bench-harness.test.ts` | verify, CI |
| `project.rhai-is-formatted` | `crates/algoglyph-cli/tests/fmt.rs` (every script formatted, its program unchanged, time growing with the text), `proofs/rhai-format.lean`, `test/rhai-assist.test.ts`; the editor walk of the browser gate's contract section | verify, CI |
| `project.capability-coverage` | `scripts/capability-matrix.mjs --check` and `--negative-control`: one row per capability, lab and algorithm folder, derived columns (an `mcp-tool` per folder: a served capability names it by its Rhai `origin.path` or Rust `catalogue`, or `config/algorithm-mcp-reasons.txt` says why not; a missing or stale reason fails), not-applicable cells with their reasons, a `landing` cell held for every capability with a live entry by the derived facet `try-mcp`, a ceiling per column in `config/capability-coverage.yaml`, `docs/CAPABILITY-COVERAGE.md` and `public/capability-coverage.json` current; `--callable`: no fewer live entries with a served tool of their own than at the commit the change starts from (`scripts/lib/callable.mjs`); `test/capability-matrix-algorithms.test.ts`, `test/callable.test.ts` | verify, CI |
| `project.capability-contract` | `cargo test -p algoglyph-runtime -p algoglyph-cli` (every interface against the fixture), `capabilities export --check`, `examples/pathfinding/mcp-client.mjs` (the MCP SDK), `examples/output-schema/mcp-client.mjs` (answers with a null where the reference output has a number validate against the inferred outputSchema), `algorithms/pathfinding-compare/tests/pathfinding-compare.test.ts` and `algorithms/maze-runner/tests/maze-runner.test.ts` (wasm = native byte for byte), the catalogue's capability links, the browser gate's experiment walkthrough | verify, CI before every deploy |
| `project.install-channel` | `test/capability-host.test.ts` (the native server byte for byte), `test/install-channel.test.ts` (the line end to end, every refusal), the browser gate's `install` section, `verify.yml`'s `scripts/install-check.mjs` against production | verify, CI before every deploy, after every deploy |
| `project.algorithm-package` | `just algorithms readme --check`, `capabilities export --check`, `cargo test -p algoglyph-runtime -p algoglyph-lab`, `test/livebook.test.ts` (documents canonical, locks current, run on the real lab), the browser gate's `book` section | verify, CI before every deploy |
| `project.plate-code-and-docs` | `test/ide-*.test.ts` (the derivation on a fixture tree and the repository, the wasm reader, the grammars, the bar, the linker, the renderer), the build's refusal of a tool it did not emit, the browser gate's `ide` section (every Rhai plate and one per wing: the bar, the docs, the bytes, the run) | verify, CI before every deploy, against production with `--url` |
| `project.delivery-chain` | `build-readme.mjs --check` (the derived `chain` region, refused when incomplete), `test/delivery-chain.test.ts` (the facts on a fixture tree and the repository, the stages, the check with its negative controls, the README, this document and the home page), the browser gate's `landing` section (the four stages with the repository's values, the WebMCP link) | verify, CI before every deploy |
| `project.mcp-answers-certified` | `test/mcp-certificates.test.ts` (300 seeded answers per certified tool through `tools/call`: certificate, exact prediction, every mutant refused; every served tool classified, with negative controls; no `sort(() => …)` anywhere), `scripts/mcp-proof.mjs` (30 seeded answers per certified tool over stdio and the service worker, certified and byte-equal), `test/landing.test.ts` and the browser gate's `landing` section (the "Certified MCP tools" card) | verify, CI before every deploy |
| `project.lean-proofs` | `scripts/lean.mjs` (the pin, the scan, the headers, `lake build` with warnings as errors, the `collectAxioms` audit) and its `--negative-control`; `test/lean-gate.test.ts`; the Lean grammar and outline tests; the browser gate's `ide` section opening each proof | pre-commit (`--check`), verify, CI's `Lean 4 proofs` job before every deploy |
| `fleet.done-means-deployed-and-verified` (ADR 0033) | `scripts/deployed.mjs`, the at-finish gate of `.ai/repo/ci/gates.yaml`. It checks that HEAD is on `origin/main`, that production's `revision.txt` contains it, that a Verify production job passed on that build, and that the required checks of its pull request passed. `test/deployed.test.ts` covers the decision table, four mutants it must refuse, and the script end to end offline. | `majordomus finish --outcome completed` (policy `publication_current`); `npm run deployed` on demand |
| the plan | `majordomus plan validate`, `majordomus doctor` | the commit hook, CI |
