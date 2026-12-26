# Capability coverage

Derived by `node scripts/capability-matrix.mjs` from the capability registry, the labs, the
algorithm folders and the catalogue (rule `project.capability-coverage`); never edited by hand.
Each column proves one of the epistemic states (DECLARED, IMPLEMENTED, TESTED, VERIFIED, ENFORCED, DEPLOYED); each cell is a numerator
and a denominator linked to its evidence, and a column has a ceiling in
`config/capability-coverage.yaml` that may only fall. There is no percentage: a cell holds, is a
gap, or is not applicable to its row's kind for a written reason. Latency is not stored here,
because it depends on load; the browser gate measures it live.

![coverage matrix](capability-coverage.svg)

Rows: 604 (of kind capability: 118; of kind lab: 21; of kind algorithm: 465). Live plates: 465, callable as an MCP tool of their own: 97 (the facet `served-tools`, `#/try-mcp`).

Of the live plates above, 465 say in their entry what their inputs change (`interaction`); what each one takes is derived for all of them (`catalogue/inputs.json`). Without a sentence: 0, ceiling 0.

| column | state | holds for | gaps | ceiling | a cell holds when |
|---|---|---|---|---|---|
| tests | TESTED | 124 of 139 | 15 | 16 | a test file names the catalogue entry or the capability |
| docs | DECLARED | 123 of 139 | 16 | 17 | a Markdown file (README, docs/, algorithms/<slug>/README.md) names the entry or the capability |
| route | IMPLEMENTED | 130 of 139 | 9 | 10 | the entry is live at #/p/<id>, or the lab is at #/lab/<id> |
| ui | DECLARED | 130 of 139 | 9 | 10 | the entry declares how to drive it (`interaction`), or the lab has its summary |
| mcp | VERIFIED | 123 of 139 | 16 | 16 | the capability is in the registry with an example the MCP proof runs, or a capability of the registry runs the lab (cell.origin.lab); a lab without one has its reason in config/lab-mcp-reasons.txt |
| api | DECLARED | 123 of 139 | 16 | 16 | the capability carries an input and an output JSON schema |
| landing | DEPLOYED | 130 of 139 | 9 | 10 | the entry is in a facet shown on the landing page (the derived try-mcp facet holds every live entry a served tool belongs to), or the lab is listed by the home page |
| perf | ENFORCED | 130 of 139 | 9 | 9 | the main-thread budget suite covers the row's wing (or the labs) and what its folder ships to the main thread is within bytes_max: the plate module and every module it imports from the folder, eager files and the .rhai, derived from the site's import.meta.glob patterns (scripts/lib/shipped-bytes.mjs); README, i18n, tests and lazy JSON data never count |
| mcp-tool | IMPLEMENTED | 97 of 465 | 368 | 368 | a served capability names the folder: a Rhai package by its cell.origin.path, a Rust kernel by its catalogue; a folder without one has its reason in config/algorithm-mcp-reasons.txt |

## Capabilities (118)

Not applicable to these rows: mcp-tool, because the column asks of each algorithm folder whether a served tool belongs to it; a capability is that tool, and a lab is a page, not a folder.

| row | tests (TESTED) | docs (DECLARED) | route (IMPLEMENTED) | ui (DECLARED) | mcp (VERIFIED) | api (DECLARED) | landing (DEPLOYED) | perf (ENFORCED) |
|---|---|---|---|---|---|---|---|---|
| `algoglyph.pathfinding.compare` | [199 of 1](../test/algorithms.test.ts) | [317 of 1](../README.md) | [1 of 1](../algorithms/pathfinding-compare/README.md) | [1 of 1](../algorithms/pathfinding-compare/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [25.2 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.filter.one-euro` | [16 of 1](../test/capability-host.test.ts) | [9 of 1](../README.md) | [1 of 1](../algorithms/one-euro-filter/README.md) | [1 of 1](../algorithms/one-euro-filter/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [39.9 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.contract` | [160 of 1](../test/algo-complete.test.ts) | [294 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.ach-matrix` | [4 of 1](../test/controls-ach-matrix.test.ts) | [5 of 1](../algorithms/ach-matrix/README.md) | [1 of 1](../algorithms/ach-matrix/README.md) | [1 of 1](../algorithms/ach-matrix/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [24.0 KiB of 64](../test/budget/inference.test.ts) |
| `algoglyph.additive-congruential` | [3 of 1](../test/kernels-numeric.test.ts) | [7 of 1](../algorithms/additive-congruential/README.md) | [1 of 1](../algorithms/additive-congruential/README.md) | [1 of 1](../algorithms/additive-congruential/README.md) | [4 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [9.0 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.articulation-points` | [8 of 1](../test/controls-edges-per-vertex.test.ts) | [5 of 1](../algorithms/articulation-points/README.md) | [1 of 1](../algorithms/articulation-points/README.md) | [1 of 1](../algorithms/articulation-points/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [16.1 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.avl-tree-sort` | [5 of 1](../test/rhai-sorting-batch-01.test.ts) | [6 of 1](../algorithms/avl-tree-sort/README.md) | [1 of 1](../algorithms/avl-tree-sort/README.md) | [1 of 1](../algorithms/avl-tree-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [9.6 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.bayes-update` | [9 of 1](../test/claims.test.ts) | [9 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../algorithms/bayes-update/README.md) | [1 of 1](../algorithms/bayes-update/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.4 KiB of 64](../test/budget/inference.test.ts) |
| `algoglyph.bellman-ford` | [14 of 1](../test/controls-bellman-ford.test.ts) | [9 of 1](../algorithms/bellman-ford/README.md) | [1 of 1](../algorithms/bellman-ford/README.md) | [1 of 1](../algorithms/bellman-ford/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [13.4 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.bin-packing` | [9 of 1](../test/certified-labs.test.ts) | [5 of 1](../algorithms/bin-packing/README.md) | [1 of 1](../algorithms/bin-packing/README.md) | [1 of 1](../algorithms/bin-packing/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [23.9 KiB of 64](../test/budget/systems.test.ts) |
| `algoglyph.binary-insertion-sort` | [6 of 1](../test/rhai-sorting-batch-01.test.ts) | [13 of 1](../algorithms/binary-insertion-sort/README.md) | [1 of 1](../algorithms/binary-insertion-sort/README.md) | [1 of 1](../algorithms/binary-insertion-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.5 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.binary-search` | [17 of 1](../test/contract-audit.test.ts) | [11 of 1](../algorithms/binary-insertion-sort/README.md) | [1 of 1](../algorithms/binary-search/README.md) | [1 of 1](../algorithms/binary-search/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.2 KiB of 64](../test/budget/searching.test.ts) |
| `algoglyph.bipartite-matching` | [6 of 1](../test/controls-graph-engine.test.ts) | [5 of 1](../algorithms/bipartite-matching/README.md) | [1 of 1](../algorithms/bipartite-matching/README.md) | [1 of 1](../algorithms/bipartite-matching/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.1 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.breadth-first-search` | [9 of 1](../test/lab-sorting.test.ts) | [19 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../algorithms/breadth-first-search/README.md) | [1 of 1](../algorithms/breadth-first-search/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [9.5 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.bridges` | [14 of 1](../test/controls-edges-per-vertex.test.ts) | [13 of 1](../algorithms/articulation-points/README.md) | [1 of 1](../algorithms/bridges/README.md) | [1 of 1](../algorithms/bridges/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [12.6 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.bubble-sort` | [11 of 1](../test/flow-runtime.test.ts) | [13 of 1](../algorithms/bubble-sort/README.md) | [1 of 1](../algorithms/bubble-sort/README.md) | [1 of 1](../algorithms/bubble-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.6 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.cartesian-tree-sort` | [5 of 1](../test/rhai-sorting-batch-01.test.ts) | [6 of 1](../algorithms/cartesian-tree-sort/README.md) | [1 of 1](../algorithms/cartesian-tree-sort/README.md) | [1 of 1](../algorithms/cartesian-tree-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [11.1 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.ccw-intersection` | [5 of 1](../test/geometry-bounds.test.ts) | [8 of 1](../algorithms/ccw-intersection/README.md) | [1 of 1](../algorithms/ccw-intersection/README.md) | [1 of 1](../algorithms/ccw-intersection/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.8 KiB of 64](../test/budget/geometry.test.ts) |
| `algoglyph.circle-sort` | [5 of 1](../test/rhai-sorting-batch-01.test.ts) | [5 of 1](../algorithms/circle-sort/README.md) | [1 of 1](../algorithms/circle-sort/README.md) | [1 of 1](../algorithms/circle-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.9 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.civil-days` | [5 of 1](../crates/algoglyph-kernels/src/civil/mod.rs) | [6 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../algorithms/civil-days/README.md) | [1 of 1](../algorithms/civil-days/README.md) | [7 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [15.4 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.comb-sort` | [5 of 1](../test/rhai-sorting-batch-01.test.ts) | [5 of 1](../algorithms/comb-sort/README.md) | [1 of 1](../algorithms/comb-sort/README.md) | [1 of 1](../algorithms/comb-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.5 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.connected-components` | [9 of 1](../test/controls-edges-per-vertex.test.ts) | [6 of 1](../algorithms/connected-components/README.md) | [1 of 1](../algorithms/connected-components/README.md) | [1 of 1](../algorithms/connected-components/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.1 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.counting-sort` | [10 of 1](../test/contract-packages.test.ts) | [21 of 1](../algorithms/bead-sort/README.md) | [1 of 1](../algorithms/counting-sort/README.md) | [1 of 1](../algorithms/counting-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.8 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.critical-path` | [6 of 1](../test/controls-critical-path.test.ts) | [9 of 1](../algorithms/action-plan/README.md) | [1 of 1](../algorithms/critical-path/README.md) | [1 of 1](../algorithms/critical-path/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.2 KiB of 64](../test/budget/systems.test.ts) |
| `algoglyph.cycle-sort` | [5 of 1](../test/rhai-sorting-batch-01.test.ts) | [7 of 1](../algorithms/cycle-sort/README.md) | [1 of 1](../algorithms/cycle-sort/README.md) | [1 of 1](../algorithms/cycle-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.6 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.dag-path-labels` | [7 of 1](../test/cargo-derived.test.ts) | [5 of 1](../algorithms/dag-path-labels/README.md) | [1 of 1](../algorithms/dag-path-labels/README.md) | [1 of 1](../algorithms/dag-path-labels/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [19.5 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.dag-shortest-paths` | [19 of 1](../test/lab-sorting.test.ts) | [8 of 1](../algorithms/bellman-ford/README.md) | [1 of 1](../algorithms/dag-shortest-paths/README.md) | [1 of 1](../algorithms/dag-shortest-paths/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.3 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.damerau-levenshtein` | [5 of 1](../test/certified-labs.test.ts) | [6 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../algorithms/damerau-levenshtein/README.md) | [1 of 1](../algorithms/damerau-levenshtein/README.md) | [5 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [10.9 KiB of 64](../test/budget/strings.test.ts) |
| `algoglyph.depth-first-search` | [7 of 1](../test/lab-sorting.test.ts) | [17 of 1](../algorithms/articulation-points/README.md) | [1 of 1](../algorithms/depth-first-search/README.md) | [1 of 1](../algorithms/depth-first-search/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [11.5 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.dijkstra` | [40 of 1](../test/certified-labs.test.ts) | [17 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../algorithms/dijkstra/README.md) | [1 of 1](../algorithms/dijkstra/README.md) | [4 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [16.9 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.direct-digital-synthesis` | [4 of 1](../test/certified-labs.test.ts) | [5 of 1](../algorithms/direct-digital-synthesis/README.md) | [1 of 1](../algorithms/direct-digital-synthesis/README.md) | [1 of 1](../algorithms/direct-digital-synthesis/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.6 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.direction-optimizing-bfs` | [5 of 1](../test/certified-labs.test.ts) | [5 of 1](../algorithms/direction-optimizing-bfs/README.md) | [1 of 1](../algorithms/direction-optimizing-bfs/README.md) | [1 of 1](../algorithms/direction-optimizing-bfs/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [18.2 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.dominator-tree` | [6 of 1](../test/certified-labs.test.ts) | [6 of 1](../algorithms/dag-path-labels/README.md) | [1 of 1](../algorithms/dominator-tree/README.md) | [1 of 1](../algorithms/dominator-tree/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [18.7 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.double-selection-sort` | [5 of 1](../test/rhai-sorting-batch-01.test.ts) | [6 of 1](../algorithms/double-selection-sort/README.md) | [1 of 1](../algorithms/double-selection-sort/README.md) | [1 of 1](../algorithms/double-selection-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.3 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.dynamic-time-warping` | [5 of 1](../test/certified-labs.test.ts) | [5 of 1](../algorithms/dynamic-time-warping/README.md) | [1 of 1](../algorithms/dynamic-time-warping/README.md) | [1 of 1](../algorithms/dynamic-time-warping/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [23.5 KiB of 64](../test/budget/motion.test.ts) |
| `algoglyph.euclid-gcd` | [20 of 1](../test/algo-folders.test.ts) | [7 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../algorithms/euclid-gcd/README.md) | [1 of 1](../algorithms/euclid-gcd/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [4.6 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.euler-tour` | [9 of 1](../test/controls-critical-path.test.ts) | [5 of 1](../algorithms/euler-tour/README.md) | [1 of 1](../algorithms/euler-tour/README.md) | [1 of 1](../algorithms/euler-tour/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [9.4 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.exchange-sort` | [6 of 1](../test/budget-isolation.test.ts) | [5 of 1](../algorithms/exchange-sort/README.md) | [1 of 1](../algorithms/exchange-sort/README.md) | [1 of 1](../algorithms/exchange-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.6 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.floyd-rivest-selection` | [3 of 1](../test/certified-labs.test.ts) | [5 of 1](../algorithms/floyd-rivest-selection/README.md) | [1 of 1](../algorithms/floyd-rivest-selection/README.md) | [1 of 1](../algorithms/floyd-rivest-selection/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.0 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.floyd-warshall` | [10 of 1](../test/kernels-graph.test.ts) | [7 of 1](../algorithms/bellman-ford/README.md) | [1 of 1](../algorithms/floyd-warshall/README.md) | [1 of 1](../algorithms/floyd-warshall/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [10.4 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.geofence-margin` | [4 of 1](../test/contract-cases-view.test.ts) | [5 of 1](../algorithms/geofence-margin/README.md) | [1 of 1](../algorithms/geofence-margin/README.md) | [1 of 1](../algorithms/geofence-margin/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [25.7 KiB of 64](../test/budget/geometry.test.ts) |
| `algoglyph.gift-wrapping` | [5 of 1](../test/geometry-bounds.test.ts) | [5 of 1](../algorithms/gift-wrapping/README.md) | [1 of 1](../algorithms/gift-wrapping/README.md) | [1 of 1](../algorithms/gift-wrapping/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.0 KiB of 64](../test/budget/geometry.test.ts) |
| `algoglyph.gnome-sort` | [5 of 1](../test/rhai-sorting-batch-01.test.ts) | [5 of 1](../algorithms/gnome-sort/README.md) | [1 of 1](../algorithms/gnome-sort/README.md) | [1 of 1](../algorithms/gnome-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.5 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.goertzel-algorithm` | [4 of 1](../test/certified-labs.test.ts) | [5 of 1](../algorithms/goertzel-algorithm/README.md) | [1 of 1](../algorithms/goertzel-algorithm/README.md) | [1 of 1](../algorithms/goertzel-algorithm/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.4 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.graham-scan` | [6 of 1](../test/geometry-bounds.test.ts) | [9 of 1](../algorithms/gift-wrapping/README.md) | [1 of 1](../algorithms/graham-scan/README.md) | [1 of 1](../algorithms/graham-scan/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.7 KiB of 64](../test/budget/geometry.test.ts) |
| `algoglyph.hamilton-path` | [8 of 1](../test/controls-critical-path.test.ts) | [6 of 1](../algorithms/euler-tour/README.md) | [1 of 1](../algorithms/hamilton-path/README.md) | [1 of 1](../algorithms/hamilton-path/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [13.4 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.heapsort` | [23 of 1](../test/algo-complete.test.ts) | [32 of 1](../algorithms/avl-tree-sort/README.md) | [1 of 1](../algorithms/heapsort/README.md) | [1 of 1](../algorithms/heapsort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.9 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.horner-evaluation` | [4 of 1](../test/kernels-numeric.test.ts) | [6 of 1](../algorithms/complex-limits/README.md) | [1 of 1](../algorithms/horner-evaluation/README.md) | [1 of 1](../algorithms/horner-evaluation/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.9 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.huffman-coding` | [6 of 1](../test/kernels-tree.test.ts) | [8 of 1](../algorithms/bpe-tokenisation/README.md) | [1 of 1](../algorithms/huffman-coding/README.md) | [1 of 1](../algorithms/huffman-coding/README.md) | [4 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [12.1 KiB of 64](../test/budget/strings.test.ts) |
| `algoglyph.insertion-sort` | [15 of 1](../test/kernels-array.test.ts) | [46 of 1](../algorithms/address-calculation-sort/README.md) | [1 of 1](../algorithms/insertion-sort/README.md) | [1 of 1](../algorithms/insertion-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.8 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.interval-cover` | [6 of 1](../test/contract-case-theorems.test.ts) | [6 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../algorithms/interval-cover/README.md) | [1 of 1](../algorithms/interval-cover/README.md) | [6 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [13.7 KiB of 64](../test/budget/foundations.test.ts) |
| `algoglyph.introselect` | [3 of 1](../test/certified-labs.test.ts) | [5 of 1](../algorithms/introselect/README.md) | [1 of 1](../algorithms/introselect/README.md) | [1 of 1](../algorithms/introselect/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.2 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.kahn-waves` | [9 of 1](../test/certified-labs.test.ts) | [9 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../algorithms/kahn-waves/README.md) | [1 of 1](../algorithms/kahn-waves/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [10.1 KiB of 64](../test/budget/systems.test.ts) |
| `algoglyph.karatsuba` | [3 of 1](../test/kernels-numeric.test.ts) | [8 of 1](../algorithms/euclid-gcd/README.md) | [1 of 1](../algorithms/karatsuba/README.md) | [1 of 1](../algorithms/karatsuba/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [9.6 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.kepler-orbits` | [7 of 1](../test/capability-matrix-algorithms.test.ts) | [13 of 1](../algorithms/charged-particles/README.md) | [1 of 1](../algorithms/kepler-orbits/README.md) | [1 of 1](../algorithms/kepler-orbits/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [36.4 KiB of 64](../test/budget/physics.test.ts) |
| `algoglyph.knuth-morris-pratt` | [5 of 1](../test/controls-string-search.test.ts) | [8 of 1](../algorithms/boyer-moore/README.md) | [1 of 1](../algorithms/knuth-morris-pratt/README.md) | [1 of 1](../algorithms/knuth-morris-pratt/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.8 KiB of 64](../test/budget/strings.test.ts) |
| `algoglyph.kosaraju-scc` | [8 of 1](../test/controls-strong-components.test.ts) | [6 of 1](../algorithms/connected-components/README.md) | [1 of 1](../algorithms/kosaraju-scc/README.md) | [1 of 1](../algorithms/kosaraju-scc/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.5 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.library-sort` | [6 of 1](../test/budget-isolation.test.ts) | [6 of 1](../algorithms/address-calculation-sort/README.md) | [1 of 1](../algorithms/library-sort/README.md) | [1 of 1](../algorithms/library-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [10.6 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.linear-congruential` | [5 of 1](../test/engine-numeric.test.ts) | [8 of 1](../algorithms/additive-congruential/README.md) | [1 of 1](../algorithms/linear-congruential/README.md) | [1 of 1](../algorithms/linear-congruential/README.md) | [5 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [16.4 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.longest-common-subsequence` | [4 of 1](../test/kernels-grid.test.ts) | [9 of 1](../algorithms/damerau-levenshtein/README.md) | [1 of 1](../algorithms/longest-common-subsequence/README.md) | [1 of 1](../algorithms/longest-common-subsequence/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.6 KiB of 64](../test/budget/foundations.test.ts) |
| `algoglyph.median-of-medians` | [3 of 1](../test/certified-labs.test.ts) | [5 of 1](../algorithms/median-of-medians/README.md) | [1 of 1](../algorithms/median-of-medians/README.md) | [1 of 1](../algorithms/median-of-medians/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.0 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.merkle-tree` | [3 of 1](../test/kernels-systems.test.ts) | [5 of 1](../algorithms/merkle-tree/README.md) | [1 of 1](../algorithms/merkle-tree/README.md) | [1 of 1](../algorithms/merkle-tree/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [19.4 KiB of 64](../test/budget/systems.test.ts) |
| `algoglyph.modulation-and-demodulation` | [5 of 1](../test/certified-labs.test.ts) | [6 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../algorithms/modulation-and-demodulation/README.md) | [1 of 1](../algorithms/modulation-and-demodulation/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [34.8 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.n-queens` | [4 of 1](../test/flow-cli.test.ts) | [6 of 1](../algorithms/n-queens/README.md) | [1 of 1](../algorithms/n-queens/README.md) | [1 of 1](../algorithms/n-queens/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.4 KiB of 64](../test/budget/foundations.test.ts) |
| `algoglyph.odd-even-sort` | [6 of 1](../test/budget-isolation.test.ts) | [7 of 1](../algorithms/circle-sort/README.md) | [1 of 1](../algorithms/odd-even-sort/README.md) | [1 of 1](../algorithms/odd-even-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.6 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.one-euro-filter` | [8 of 1](../test/capability-matrix-algorithms.test.ts) | [9 of 1](../README.md) | [1 of 1](../algorithms/one-euro-filter/README.md) | [1 of 1](../algorithms/one-euro-filter/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [39.9 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.ownership-cycles` | [6 of 1](../test/controls-cross-holdings.test.ts) | [6 of 1](../algorithms/effective-ownership/README.md) | [1 of 1](../algorithms/ownership-cycles/README.md) | [1 of 1](../algorithms/ownership-cycles/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [9.9 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.pair-insertion-sort` | [5 of 1](../test/rhai-sorting-batch-01.test.ts) | [5 of 1](../algorithms/pair-insertion-sort/README.md) | [1 of 1](../algorithms/pair-insertion-sort/README.md) | [1 of 1](../algorithms/pair-insertion-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.1 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.partial-quicksort` | [3 of 1](../test/certified-labs.test.ts) | [5 of 1](../algorithms/partial-quicksort/README.md) | [1 of 1](../algorithms/partial-quicksort/README.md) | [1 of 1](../algorithms/partial-quicksort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.2 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.path-compression` | [6 of 1](../test/controls-union-find.test.ts) | [7 of 1](../algorithms/kruskal-mst/README.md) | [1 of 1](../algorithms/path-compression/README.md) | [1 of 1](../algorithms/path-compression/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.9 KiB of 64](../test/budget/foundations.test.ts) |
| `algoglyph.pcg-random` | [5 of 1](../test/certified-labs.test.ts) | [6 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../algorithms/pcg-random/README.md) | [1 of 1](../algorithms/pcg-random/README.md) | [5 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [15.3 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.point-in-polygon` | [3 of 1](../test/geometry-bounds.test.ts) | [9 of 1](../algorithms/colour-matching/README.md) | [1 of 1](../algorithms/point-in-polygon/README.md) | [1 of 1](../algorithms/point-in-polygon/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.5 KiB of 64](../test/budget/geometry.test.ts) |
| `algoglyph.poisson-grid` | [5 of 1](../test/certified-labs.test.ts) | [6 of 1](../algorithms/poisson-grid/README.md) | [1 of 1](../algorithms/poisson-grid/README.md) | [1 of 1](../algorithms/poisson-grid/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [24.2 KiB of 64](../test/budget/physics.test.ts) |
| `algoglyph.quick-find` | [8 of 1](../test/controls-union-find.test.ts) | [6 of 1](../algorithms/quick-find/README.md) | [1 of 1](../algorithms/quick-find/README.md) | [1 of 1](../algorithms/quick-find/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.4 KiB of 64](../test/budget/foundations.test.ts) |
| `algoglyph.quick-union` | [10 of 1](../test/controls-union-find.test.ts) | [20 of 1](../algorithms/kruskal-mst/README.md) | [1 of 1](../algorithms/quick-union/README.md) | [1 of 1](../algorithms/quick-union/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.4 KiB of 64](../test/budget/foundations.test.ts) |
| `algoglyph.quicksort` | [42 of 1](../test/algo-folders.test.ts) | [63 of 1](../README.md) | [1 of 1](../algorithms/quicksort/README.md) | [1 of 1](../algorithms/quicksort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.6 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.rabin-karp` | [6 of 1](../test/controls-rabin-karp.test.ts) | [6 of 1](../algorithms/brute-force-search/README.md) | [1 of 1](../algorithms/rabin-karp/README.md) | [1 of 1](../algorithms/rabin-karp/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.7 KiB of 64](../test/budget/strings.test.ts) |
| `algoglyph.roots-and-logarithms` | [3 of 1](../test/kernels-numeric.test.ts) | [7 of 1](../algorithms/beam/README.md) | [1 of 1](../algorithms/roots-and-logarithms/README.md) | [1 of 1](../algorithms/roots-and-logarithms/README.md) | [4 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [20.9 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.selection-sort` | [10 of 1](../test/kernels-array.test.ts) | [18 of 1](../algorithms/burnt-pancake-sort/README.md) | [1 of 1](../algorithms/selection-sort/README.md) | [1 of 1](../algorithms/selection-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.9 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.shaker-sort` | [5 of 1](../test/rhai-sorting-batch-01.test.ts) | [9 of 1](../algorithms/comb-sort/README.md) | [1 of 1](../algorithms/shaker-sort/README.md) | [1 of 1](../algorithms/shaker-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.8 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.shellsort-knuth` | [5 of 1](../test/rhai-sorting-batch-01.test.ts) | [13 of 1](../algorithms/comb-sort/README.md) | [1 of 1](../algorithms/shellsort-knuth/README.md) | [1 of 1](../algorithms/shellsort-knuth/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.8 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.shellsort-sedgewick` | [4 of 1](../test/rhai-sorting-batch-01.test.ts) | [5 of 1](../algorithms/shellsort-sedgewick/README.md) | [1 of 1](../algorithms/shellsort-sedgewick/README.md) | [1 of 1](../algorithms/shellsort-sedgewick/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.9 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.sieve-of-eratosthenes` | [3 of 1](../test/kernels-grid.test.ts) | [5 of 1](../algorithms/sieve-of-eratosthenes/README.md) | [1 of 1](../algorithms/sieve-of-eratosthenes/README.md) | [1 of 1](../algorithms/sieve-of-eratosthenes/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [4.3 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.simple-closed-path` | [2 of 1](../algorithms/simple-closed-path/tests/requests.json) | [8 of 1](../algorithms/graham-scan/README.md) | [1 of 1](../algorithms/simple-closed-path/README.md) | [1 of 1](../algorithms/simple-closed-path/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.7 KiB of 64](../test/budget/geometry.test.ts) |
| `algoglyph.sort-tapestry` | [4 of 1](../test/algorithms.test.ts) | [5 of 1](../algorithms/sort-tapestry/README.md) | [1 of 1](../algorithms/sort-tapestry/README.md) | [1 of 1](../algorithms/sort-tapestry/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [22.5 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.stooge-sort` | [9 of 1](../test/contract-audit.test.ts) | [6 of 1](../algorithms/slowsort/README.md) | [1 of 1](../algorithms/stooge-sort/README.md) | [1 of 1](../algorithms/stooge-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [9.0 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.strassen` | [3 of 1](../test/kernels-numeric.test.ts) | [6 of 1](../algorithms/karatsuba/README.md) | [1 of 1](../algorithms/strassen/README.md) | [1 of 1](../algorithms/strassen/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [9.1 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.tarjan-scc` | [10 of 1](../test/certified-labs.test.ts) | [8 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../algorithms/tarjan-scc/README.md) | [1 of 1](../algorithms/tarjan-scc/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [13.6 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.topological-sort` | [17 of 1](../test/controls-critical-path.test.ts) | [17 of 1](../README.md) | [1 of 1](../algorithms/topological-sort/README.md) | [1 of 1](../algorithms/topological-sort/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [10.0 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.transitive-closure` | [7 of 1](../test/controls-strong-components.test.ts) | [8 of 1](../algorithms/floyd-warshall/README.md) | [1 of 1](../algorithms/transitive-closure/README.md) | [1 of 1](../algorithms/transitive-closure/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.8 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.two-way-insertion-sort` | [5 of 1](../test/rhai-sorting-batch-01.test.ts) | [6 of 1](../algorithms/library-sort/README.md) | [1 of 1](../algorithms/two-way-insertion-sort/README.md) | [1 of 1](../algorithms/two-way-insertion-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.8 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.union-by-rank` | [4 of 1](../test/lab-sorting.test.ts) | [5 of 1](../algorithms/union-by-rank/README.md) | [1 of 1](../algorithms/union-by-rank/README.md) | [1 of 1](../algorithms/union-by-rank/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.3 KiB of 64](../test/budget/foundations.test.ts) |
| `algoglyph.union-find-entity-merge` | [5 of 1](../test/graph-layout.test.ts) | [7 of 1](../algorithms/blocking-sorted-neighbourhood/README.md) | [1 of 1](../algorithms/union-find-entity-merge/README.md) | [1 of 1](../algorithms/union-find-entity-merge/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [13.7 KiB of 64](../test/budget/strings.test.ts) |
| `algoglyph.weighted-quick-union` | [6 of 1](../test/controls-union-find.test.ts) | [10 of 1](../algorithms/kruskal-mst/README.md) | [1 of 1](../algorithms/weighted-quick-union/README.md) | [1 of 1](../algorithms/weighted-quick-union/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.2 KiB of 64](../test/budget/foundations.test.ts) |
| `algoglyph.workflow.search` | [213 of 1](../test/algorithms.test.ts) | [238 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.workflow.interpret` | [9 of 1](../test/i18n.test.ts) | [185 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.workflow.plan` | [209 of 1](../test/algo-folders.test.ts) | [180 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.workflow.run` | [771 of 1](../test/algo-complete.test.ts) | [614 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.graph.import-csv` | [5 of 1](../test/workflow.test.ts) | [1 of 1](../docs/ARCHITECTURE.md) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.graph.dijkstra` | [40 of 1](../test/certified-labs.test.ts) | [17 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../algorithms/dijkstra/README.md) | [1 of 1](../algorithms/dijkstra/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [0.0 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.graph.astar` | [19 of 1](../test/landing.test.ts) | [3 of 1](../docs/ARCHITECTURE.md) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.maze.generate` | [42 of 1](../test/capability-matrix-algorithms.test.ts) | [19 of 1](../README.md) | [1 of 1](../algorithms/maze-runner/README.md) | [1 of 1](../algorithms/maze-runner/README.md) | [4 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [54.2 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.dsp.fm-receive` | [16 of 1](../test/capability-host.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/fm-quadrature-demodulation/README.md) | [1 of 1](../algorithms/fm-quadrature-demodulation/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [19.9 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.dsp.fir-design` | [8 of 1](../test/capability-host.test.ts) | [5 of 1](../README.md) | [1 of 1](../algorithms/window-method-fir/README.md) | [1 of 1](../algorithms/window-method-fir/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [15.3 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.dsp.spectrum` | [48 of 1](../test/capability-host.test.ts) | [26 of 1](../README.md) | [1 of 2](../algorithms/modulation-and-demodulation/README.md) | [1 of 2](../algorithms/modulation-and-demodulation/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 2](../catalogue/facets.yaml) | [34.8 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.dsp.mode-s` | [13 of 1](../test/capability-host.test.ts) | [4 of 1](../README.md) | [1 of 1](../algorithms/adsb-cpr/README.md) | [1 of 1](../algorithms/adsb-cpr/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [2.5 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.dsp.ook-bursts` | [7 of 1](../test/capability-host.test.ts) | [3 of 1](../README.md) | [1 of 1](../algorithms/on-off-keyed-bursts/README.md) | [1 of 1](../algorithms/on-off-keyed-bursts/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [23.9 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.dsp.modulations` | [14 of 1](../test/capability-host.test.ts) | [8 of 1](../README.md) | [1 of 1](../algorithms/modulation-and-demodulation/README.md) | [1 of 1](../algorithms/modulation-and-demodulation/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [34.8 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.dsp.modem-symbols` | [10 of 1](../test/capability-host.test.ts) | [7 of 1](../README.md) | [1 of 1](../algorithms/modulation-and-demodulation/README.md) | [1 of 1](../algorithms/modulation-and-demodulation/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [34.8 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.dsp.modem-audio` | [9 of 1](../test/capability-host.test.ts) | [7 of 1](../README.md) | [1 of 1](../algorithms/modulation-and-demodulation/README.md) | [1 of 1](../algorithms/modulation-and-demodulation/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [34.8 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.dsp.modem-echo` | [9 of 1](../test/capability-host.test.ts) | [7 of 1](../README.md) | [1 of 1](../algorithms/modulation-and-demodulation/README.md) | [1 of 1](../algorithms/modulation-and-demodulation/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [34.8 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.sources.list` | [321 of 1](../test/algo-complete.test.ts) | [318 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.sources.get` | [389 of 1](../test/barneshut.test.ts) | [339 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.lab.sorting` | [122 of 1](../test/algorithms.test.ts) | [165 of 1](../docs/ALGORITHM-SCHEMA.md) | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `algoglyph.lab.graph-search` | [3 of 1](../test/ide-sources.test.ts) | [3 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `algoglyph.lab.shortest-paths` | [23 of 1](../test/ide-sources.test.ts) | [18 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `algoglyph.lab.strong-components` | [5 of 1](../test/controls-strong-components.test.ts) | [6 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `algoglyph.lab.union-find` | [17 of 1](../test/controls-union-find.test.ts) | [15 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |

## Labs (21)

Not applicable to these rows: mcp-tool, because the column asks of each algorithm folder whether a served tool belongs to it; a capability is that tool, and a lab is a page, not a folder.

| row | tests (TESTED) | docs (DECLARED) | route (IMPLEMENTED) | ui (DECLARED) | mcp (VERIFIED) | api (DECLARED) | landing (DEPLOYED) | perf (ENFORCED) |
|---|---|---|---|---|---|---|---|---|
| `lab.sorting` | [4 of 1](../test/lab-sorting.test.ts) | [1 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.quadrature` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: adaptive-quadrature, simpson-quadrature. Both take a function to integrate, and the plates' integrands are TypeScript; a package needs them named and written once in Rhai first. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: adaptive-quadrature, simpson-quadrature. Both take a function to integrate, and the plates' integrands are TypeScript; a package needs them named and written once in Rhai first. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.interpolation` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: cubic-splines, polynomial-interpolation. The sampled functions and both interpolants live in the numeric engine's kernels. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: cubic-splines, polynomial-interpolation. The sampled functions and both interpolants live in the numeric engine's kernels. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.dynamic-programming` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: knapsack-dp, matrix-chain, optimal-bst. Only the longest common subsequence has a package, and the four tables take four different problems, so a tool also needs an input that sets one size for each. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: knapsack-dp, matrix-chain, optimal-bst. Only the longest common subsequence has a package, and the four tables take four different problems, so a tool also needs an input that sets one size for each. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.hashing` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: double-hashing, dynamic-hash-table, linear-probing, separate-chaining, extendible-hashing. The tables and their probe counts live in the hash engine's kernels. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: double-hashing, dynamic-hash-table, linear-probing, separate-chaining, extendible-hashing. The tables and their probe counts live in the hash engine's kernels. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.search-trees` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: bst-search-insert, bst-root-insertion, avl-tree, randomized-bst, red-black-tree, splay-tree, two-three-four-tree, b-tree. The trees and their step counts live in the tree engine's kernels. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: bst-search-insert, bst-root-insertion, avl-tree, randomized-bst, red-black-tree, splay-tree, two-three-four-tree, b-tree. The trees and their step counts live in the tree engine's kernels. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.union-find` | [1 of 1](../crates/algoglyph-runtime/src/labs/union_find.rs) | [1 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.stochastic-search` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: particle-swarm, simulated-annealing. Both draw from the page's generator over landscapes written in TypeScript; a package needs the landscapes and a seeded generator in Rhai. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: particle-swarm, simulated-annealing. Both draw from the page's generator over landscapes written in TypeScript; a package needs the landscapes and a seeded generator in Rhai. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.uncertainty` | [1 of 1](../test/controls-lab-uncertainty.test.ts) | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: bootstrap-ci, conformal-intervals. Both repeat a sampled experiment with the page's generator; a package needs that sampling in Rhai. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: bootstrap-ci, conformal-intervals. Both repeat a sampled experiment with the page's generator; a package needs that sampling in Rhai. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.graph-search` | [1 of 1](../crates/algoglyph-runtime/src/labs/graph_search.rs) | [1 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.shortest-paths` | [1 of 1](../crates/algoglyph-runtime/src/labs/shortest_paths.rs) | [1 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.spanning-trees` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: boruvka-mst, kruskal-mst, prim-mst. All three run only in the graph engine's kernels. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: boruvka-mst, kruskal-mst, prim-mst. All three run only in the graph engine's kernels. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.max-flow` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: ford-fulkerson, preflow-push, edmonds-karp. All three run only in the graph engine's kernels. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: ford-fulkerson, preflow-push, edmonds-karp. All three run only in the graph engine's kernels. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.strong-components` | [1 of 1](../crates/algoglyph-runtime/src/labs/strong_components.rs) | [1 of 1](../docs/ARCHITECTURE.md) | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.communities` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: label-propagation, louvain-leiden. Both run only in the graph engine's kernels. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: label-propagation, louvain-leiden. Both run only in the graph engine's kernels. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.centrality` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: brandes-betweenness, centrality-comparison, pagerank, personalised-pagerank. All four run only in the graph engine's kernels. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: brandes-betweenness, centrality-comparison, pagerank, personalised-pagerank. All four run only in the graph engine's kernels. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.string-search` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: boyer-moore, brute-force-search. Knuth-Morris-Pratt and Rabin-Karp have packages, each a tool of its own; the lab becomes callable with these two. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: boyer-moore, brute-force-search. Knuth-Morris-Pratt and Rabin-Karp have packages, each a tool of its own; the lab becomes callable with these two. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.name-similarity` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: jaro-winkler, levenshtein-matrix, trigram-similarity. All three run only in the string engine's kernels. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: jaro-winkler, levenshtein-matrix, trigram-similarity. All three run only in the string engine's kernels. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.signal-transforms` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: daubechies-dwt, fft-butterfly, hilbert-analytic, stft-spectrogram. All four run only in the signal engine's kernels. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: daubechies-dwt, fft-butterfly, hilbert-analytic, stft-spectrogram. All four run only in the signal engine's kernels. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.hulls` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: interior-elimination, quickhull. Gift wrapping and the Graham scan have packages, each a tool of its own; the lab becomes callable with these two. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: interior-elimination, quickhull. Gift wrapping and the Graham scan have packages, each a tool of its own; the lab becomes callable with these two. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.replication` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: anti-entropy, crdt-convergence, raft-election. The simulated network with its delays and losses is TypeScript, and every protocol runs on it. | [**gap** 0 of 1](../config/lab-mcp-reasons.txt): TypeScript only: anti-entropy, crdt-convergence, raft-election. The simulated network with its delays and losses is TypeScript, and every protocol runs on it. | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |

## Algorithm folders (465)

97 of 465 folders can be tried over MCP; the other 368 each carry a reason, written in `config/algorithm-mcp-reasons.txt` or read from `config/algorithm-completeness.yaml`.

Not applicable to these rows: tests, docs, route, ui, mcp, api, landing, perf, because an algorithm folder is judged here only by whether it can be tried over MCP; its tests, README and parts are judged by just algo check (rule project.algorithm-folder), and its tool's surfaces on that tool's capability row.

| row | mcp-tool (IMPLEMENTED) |
|---|---|
| `algorithms/ach-matrix` | [1 of 1](../algorithms/ach-matrix/algorithm.rhai): algoglyph.ach-matrix |
| `algorithms/action-plan` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/adaptive-quadrature` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/adaptiveshiverssort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/additive-congruential` | [1 of 1](../algorithms/additive-congruential/algorithm.rhai): algoglyph.additive-congruential |
| `algorithms/additive-gibbs` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/address-calculation-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/adsb-cpr` | [1 of 1](../algorithms/adsb-cpr/README.md): algoglyph.dsp.mode-s |
| `algorithms/aks-sorting-network` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/american-flag-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/amplitude-arrows` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/angular-momentum-coupling` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/anti-entropy` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/articulation-points` | [1 of 1](../algorithms/articulation-points/algorithm.rhai): algoglyph.articulation-points |
| `algorithms/atmospheric-electricity` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/avl-tree` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/avl-tree-sort` | [1 of 1](../algorithms/avl-tree-sort/algorithm.rhai): algoglyph.avl-tree-sort |
| `algorithms/b-tree` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/backoff-jitter` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/balanced-multiway-merge` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/barnes-hut` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/base-rate-roc` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/batcher-merge-exchange` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bayes-update` | [1 of 1](../algorithms/bayes-update/algorithm.rhai): algoglyph.bayes-update |
| `algorithms/bead-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/beam` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/bellman-ford` | [1 of 1](../algorithms/bellman-ford/algorithm.rhai): algoglyph.bellman-ford |
| `algorithms/bin-packing` | [1 of 1](../algorithms/bin-packing/algorithm.rhai): algoglyph.bin-packing |
| `algorithms/binary-heap` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/binary-insertion-sort` | [1 of 1](../algorithms/binary-insertion-sort/algorithm.rhai): algoglyph.binary-insertion-sort |
| `algorithms/binary-quicksort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/binary-search` | [1 of 1](../algorithms/binary-search/algorithm.rhai): algoglyph.binary-search |
| `algorithms/binary-trie` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/binomial-queue` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bipartite-matching` | [1 of 1](../algorithms/bipartite-matching/algorithm.rhai): algoglyph.bipartite-matching |
| `algorithms/biquad-filters` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bitonic-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/blitsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/block-merge-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/blocking-sorted-neighbourhood` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/blockquicksort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bogobogosort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bogosort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/boids-3d` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/bootstrap-ci` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/boruvka-mst` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bottom-up-heapsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bound-electron-medium` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bound-states` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/bowyer-watson-delaunay` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/box-muller` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/boyer-moore` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bozosort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bpe-tokenisation` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/brandes-betweenness` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/breadth-first-search` | [1 of 1](../algorithms/breadth-first-search/algorithm.rhai): algoglyph.breadth-first-search |
| `algorithms/bridges` | [1 of 1](../algorithms/bridges/algorithm.rhai): algoglyph.bridges |
| `algorithms/brownian-walkers` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/brute-force-search` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bst-delete-join` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bst-root-insertion` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bst-rotations` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bst-search-insert` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/bubble-sort` | [1 of 1](../algorithms/bubble-sort/algorithm.rhai): algoglyph.bubble-sort |
| `algorithms/bucket-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/buffer-tree-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/burnt-pancake-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/burstsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/cartesian-tree-sort` | [1 of 1](../algorithms/cartesian-tree-sort/algorithm.rhai): algoglyph.cartesian-tree-sort |
| `algorithms/cascade-merge-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/ccw-intersection` | [1 of 1](../algorithms/ccw-intersection/algorithm.rhai): algoglyph.ccw-intersection |
| `algorithms/centrality-comparison` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/charged-particles` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/charges-and-field-lines` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/circle-sort` | [1 of 1](../algorithms/circle-sort/algorithm.rhai): algoglyph.circle-sort |
| `algorithms/circuit-breaker` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/circular-queue` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/civil-days` | [1 of 1](../algorithms/civil-days/algorithm.rhai): algoglyph.civil-days |
| `algorithms/closest-pair` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/collatz-coral` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/collisions` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/colour-matching` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/columnsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/comb-sort` | [1 of 1](../algorithms/comb-sort/algorithm.rhai): algoglyph.comb-sort |
| `algorithms/complex-limits` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/compound-eye` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/conformal-intervals` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/connected-components` | [1 of 1](../algorithms/connected-components/algorithm.rhai): algoglyph.connected-components |
| `algorithms/constrained-motion` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/counting-sort` | [1 of 1](../algorithms/counting-sort/algorithm.rhai): algoglyph.counting-sort |
| `algorithms/crawl-frontier` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/crc-division` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/crdt-convergence` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/credible-path` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/critical-path` | [1 of 1](../algorithms/critical-path/algorithm.rhai): algoglyph.critical-path |
| `algorithms/crumsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/crystal-diffraction` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/crystal-lattices` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/cubic-splines` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/currents-and-magnetic-fields` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/curved-spacetime` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/cycle-sort` | [1 of 1](../algorithms/cycle-sort/algorithm.rhai): algoglyph.cycle-sort |
| `algorithms/d-ary-heapsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/dag-path-labels` | [1 of 1](../algorithms/dag-path-labels/algorithm.rhai): algoglyph.dag-path-labels |
| `algorithms/dag-shortest-paths` | [1 of 1](../algorithms/dag-shortest-paths/algorithm.rhai): algoglyph.dag-shortest-paths |
| `algorithms/damerau-levenshtein` | [1 of 1](../algorithms/damerau-levenshtein/algorithm.rhai): algoglyph.damerau-levenshtein |
| `algorithms/daubechies-dwt` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/dbscan` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/dempster-shafer` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/depth-first-search` | [1 of 1](../algorithms/depth-first-search/algorithm.rhai): algoglyph.depth-first-search |
| `algorithms/diff3-merge` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/digital-search-tree` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/dijkstra` | [1 of 1](../algorithms/dijkstra/algorithm.rhai): algoglyph.dijkstra |
| `algorithms/direct-digital-synthesis` | [1 of 1](../algorithms/direct-digital-synthesis/algorithm.rhai): algoglyph.direct-digital-synthesis |
| `algorithms/direction-optimizing-bfs` | [1 of 1](../algorithms/direction-optimizing-bfs/algorithm.rhai): algoglyph.direction-optimizing-bfs |
| `algorithms/dispersive-waves` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/dominator-tree` | [1 of 1](../algorithms/dominator-tree/algorithm.rhai): algoglyph.dominator-tree |
| `algorithms/double-hashing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/double-metaphone` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/double-pendulum` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/double-selection-sort` | [1 of 1](../algorithms/double-selection-sort/algorithm.rhai): algoglyph.double-selection-sort |
| `algorithms/drift-divergence` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/driftsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/driven-oscillator` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/dual-pivot-quicksort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/dynamic-hash-table` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/dynamic-time-warping` | [1 of 1](../algorithms/dynamic-time-warping/algorithm.rhai): algoglyph.dynamic-time-warping |
| `algorithms/edmonds-karp` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/effective-ownership` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/ego-network` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/elastic-lattice` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/entropy-map` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/enumeration-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/euclid-gcd` | [1 of 1](../algorithms/euclid-gcd/algorithm.rhai): algoglyph.euclid-gcd |
| `algorithms/euclidean-mst` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/euler-tour` | [1 of 1](../algorithms/euler-tour/algorithm.rhai): algoglyph.euler-tour |
| `algorithms/exchange-sort` | [1 of 1](../algorithms/exchange-sort/algorithm.rhai): algoglyph.exchange-sort |
| `algorithms/extendible-hashing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/external-bucket-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/external-merge-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/external-quicksort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/external-radix-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/external-samplesort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/far-field-diffraction` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/fellegi-sunter` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/fft-butterfly` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/fibonacci-memo` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/fibonacci-sphere` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/finite-differences` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/flashsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/floyd-rivest-selection` | [1 of 1](../algorithms/floyd-rivest-selection/algorithm.rhai): algoglyph.floyd-rivest-selection |
| `algorithms/floyd-warshall` | [1 of 1](../algorithms/floyd-warshall/algorithm.rhai): algoglyph.floyd-warshall |
| `algorithms/fluxsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/fm-quadrature-demodulation` | [1 of 1](../algorithms/fm-quadrature-demodulation/README.md): algoglyph.dsp.fm-receive |
| `algorithms/fm-synthesis` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/force-atlas2` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/ford-fulkerson` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/ford-johnson` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/forward-kinematics-of-a-limb` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/foucault-pendulum` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/four-vectors` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/fourier-epicycles` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/funnel-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/gaussian-elimination` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/general-sweep` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/geo-graph` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/geofence-margin` | [1 of 1](../algorithms/geofence-margin/algorithm.rhai): algoglyph.geofence-margin |
| `algorithms/gift-wrapping` | [1 of 1](../algorithms/gift-wrapping/algorithm.rhai): algoglyph.gift-wrapping |
| `algorithms/glidesort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/gnome-sort` | [1 of 1](../algorithms/gnome-sort/algorithm.rhai): algoglyph.gnome-sort |
| `algorithms/goertzel-algorithm` | [1 of 1](../algorithms/goertzel-algorithm/algorithm.rhai): algoglyph.goertzel-algorithm |
| `algorithms/gpu-bitonic-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/gpu-merge-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/gpu-radix-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/graham-scan` | [1 of 1](../algorithms/graham-scan/algorithm.rhai): algoglyph.graham-scan |
| `algorithms/grailsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/gray-scott` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/grid-method` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/h3-hex-binning` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/hamilton-path` | [1 of 1](../algorithms/hamilton-path/algorithm.rhai): algoglyph.hamilton-path |
| `algorithms/hard-disk-gas` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/hash-avalanche` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/haversine-hhi` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/heapsort` | [1 of 1](../algorithms/heapsort/algorithm.rhai): algoglyph.heapsort |
| `algorithms/hegselmann-krause` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/hilbert-analytic` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/horner-evaluation` | [1 of 1](../algorithms/horner-evaluation/algorithm.rhai): algoglyph.horner-evaluation |
| `algorithms/huffman-coding` | [1 of 1](../algorithms/huffman-coding/algorithm.rhai): algoglyph.huffman-coding |
| `algorithms/human-pointing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/hurst-dfa` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/ico-check-digit` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/in-place-merge-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/indexed-sequential-access` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/infix-to-postfix` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/insertion-sort` | [1 of 1](../algorithms/insertion-sort/algorithm.rhai): algoglyph.insertion-sort |
| `algorithms/interior-elimination` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/interpolation-search` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/interpolation-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/interval-cover` | [1 of 1](../algorithms/interval-cover/algorithm.rhai): algoglyph.interval-cover |
| `algorithms/introselect` | [1 of 1](../algorithms/introselect/algorithm.rhai): algoglyph.introselect |
| `algorithms/introsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/ipnsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/ips4o` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/ising-model` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/isotonic-calibration` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/jaro-winkler` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/joint-angle` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/josephus-circle` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/k-means-plus-plus` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/k-way-merge-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/kahn-waves` | [1 of 1](../algorithms/kahn-waves/algorithm.rhai): algoglyph.kahn-waves |
| `algorithms/karatsuba` | [1 of 1](../algorithms/karatsuba/algorithm.rhai): algoglyph.karatsuba |
| `algorithms/kd-tree` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/kepler-orbits` | [1 of 1](../algorithms/kepler-orbits/algorithm.rhai): algoglyph.kepler-orbits |
| `algorithms/kinematics-graphs` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/kinetic-chain` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/kirkpatrick-reisch-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/knapsack-dp` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/knuth-morris-pratt` | [1 of 1](../algorithms/knuth-morris-pratt/algorithm.rhai): algoglyph.knuth-morris-pratt |
| `algorithms/kosaraju-scc` | [1 of 1](../algorithms/kosaraju-scc/algorithm.rhai): algoglyph.kosaraju-scc |
| `algorithms/kruskal-mst` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/kuramoto` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/label-propagation` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/lamport-clocks` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/landmark-filters` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/langton-turmites` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/lattice-boltzmann` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/lcr-network` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/learnedsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/lease-fencing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/least-action` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/least-squares` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/levenshtein-matrix` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/lfsr-keystream` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/library-sort` | [1 of 1](../algorithms/library-sort/algorithm.rhai): algoglyph.library-sort |
| `algorithms/life-like-automata` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/linear-congruential` | [1 of 1](../algorithms/linear-congruential/algorithm.rhai): algoglyph.linear-congruential |
| `algorithms/linear-probing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/lissajous` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/longest-common-subsequence` | [1 of 1](../algorithms/longest-common-subsequence/algorithm.rhai): algoglyph.longest-common-subsequence |
| `algorithms/lorenz-attractor` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/louvain-leiden` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/lsd-radix-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/lyapunov-exponent` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/lzw-compression` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/magnetism-of-matter` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/mandelbrot-julia` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/map-projections` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/mapreduce-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/matrix-chain` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/maxwell-1d` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/maze-flood` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/maze-runner` | [1 of 1](../algorithms/maze-runner/README.md): algoglyph.maze.generate |
| `algorithms/mc-verdict-stability` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/median-of-medians` | [1 of 1](../algorithms/median-of-medians/algorithm.rhai): algoglyph.median-of-medians |
| `algorithms/mergesort-bottom-up` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/mergesort-natural` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/mergesort-top-down` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/merkle-tree` | [1 of 1](../algorithms/merkle-tree/algorithm.rhai): algoglyph.merkle-tree |
| `algorithms/min-cost-flow` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/minhash-lsh` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/minkowski-diagram` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/miracle-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): its Rust sorting kernel (crates/algoglyph-kernels) drives the plate but is no registry capability; ADR 0034 moves it into the folder |
| `algorithms/modulation-and-demodulation` | [6 of 1](../algorithms/modulation-and-demodulation/algorithm.rhai): algoglyph.modulation-and-demodulation, algoglyph.dsp.spectrum, algoglyph.dsp.modulations, algoglyph.dsp.modem-symbols, algoglyph.dsp.modem-audio, algoglyph.dsp.modem-echo |
| `algorithms/msd-radix-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/multi-pivot-quicksort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/multiway-trie` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/myers-diff` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/n-body` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/n-queens` | [1 of 1](../algorithms/n-queens/algorithm.rhai): algoglyph.n-queens |
| `algorithms/name-normalisation` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/noise-colours` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/noisy-or` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/octosort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/odd-even-sort` | [1 of 1](../algorithms/odd-even-sort/algorithm.rhai): algoglyph.odd-even-sort |
| `algorithms/on-off-keyed-bursts` | [1 of 1](../algorithms/on-off-keyed-bursts/README.md): algoglyph.dsp.ook-bursts |
| `algorithms/one-euro-filter` | [2 of 1](../algorithms/one-euro-filter/README.md): algoglyph.filter.one-euro, algoglyph.one-euro-filter |
| `algorithms/optimal-bst` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/orthogonal-sweep` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/oscillating-merge-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/ownership-cycles` | [1 of 1](../algorithms/ownership-cycles/algorithm.rhai): algoglyph.ownership-cycles |
| `algorithms/page-hinkley` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/pagerank` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/pair-insertion-sort` | [1 of 1](../algorithms/pair-insertion-sort/algorithm.rhai): algoglyph.pair-insertion-sort |
| `algorithms/pairwise-sorting-network` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/pancake-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/parallel-counting-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/parallel-merge-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/parallel-quicksort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/parallel-radix-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/parallel-samplesort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/pareto-front` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/partial-quicksort` | [1 of 1](../algorithms/partial-quicksort/algorithm.rhai): algoglyph.partial-quicksort |
| `algorithms/particle-swarm` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/path-compression` | [1 of 1](../algorithms/path-compression/algorithm.rhai): algoglyph.path-compression |
| `algorithms/path-tracing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only renderer (TypeScript, draws to a canvas) |
| `algorithms/pathfinding-compare` | [1 of 1](../algorithms/pathfinding-compare/README.md): algoglyph.pathfinding.compare |
| `algorithms/pathfinding-terrain` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/patience-sorting` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/patricia-trie` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/pca-svd` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/pcg-random` | [1 of 1](../algorithms/pcg-random/algorithm.rhai): algoglyph.pcg-random |
| `algorithms/pdqsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/peeksort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/perfect-shuffle-merge` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/permutation-generation` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/personalised-pagerank` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/pert-monte-carlo` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/pick-path-routing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/pigeonhole-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/poincare-section` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/point-in-polygon` | [1 of 1](../algorithms/point-in-polygon/algorithm.rhai): algoglyph.point-in-polygon |
| `algorithms/poisson-grid` | [1 of 1](../algorithms/poisson-grid/algorithm.rhai): algoglyph.poisson-grid |
| `algorithms/polarization-bench` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/polynomial-interpolation` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/polyphase-merge-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/poplar-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/postfix-evaluation` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/postman-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/powersort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/preflow-push` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/prim-mst` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/proportion-extend-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/proxmap-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/ps4o` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/psrs` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/punch-impulse` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/quadsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/quantum-tunnelling` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/quick-find` | [1 of 1](../algorithms/quick-find/algorithm.rhai): algoglyph.quick-find |
| `algorithms/quick-union` | [1 of 1](../algorithms/quick-union/algorithm.rhai): algoglyph.quick-union |
| `algorithms/quickhull` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/quickselect` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/quicksort` | [1 of 1](../algorithms/quicksort/algorithm.rhai): algoglyph.quicksort |
| `algorithms/quicksort-median-of-three` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/quicksort-three-way` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/quickxsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/r-tree` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/rabin-karp` | [1 of 1](../algorithms/rabin-karp/algorithm.rhai): algoglyph.rabin-karp |
| `algorithms/raft-election` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/randomized-bst` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/randomized-quicksort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/rate-processes` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/ray-casting-bvh` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only renderer (TypeScript, draws to a canvas) |
| `algorithms/rays-and-lenses` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/reaction-time` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/recurrence-plot` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/recursive-descent-parser` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/red-black-tree` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/regex-nfa` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/rep-counting` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/replacement-selection` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/resource-scheduling` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/retarded-fields` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/ripple-tank` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/roots-and-logarithms` | [1 of 1](../algorithms/roots-and-logarithms/algorithm.rhai): algoglyph.roots-and-logarithms |
| `algorithms/rule-weaver` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/ruler-drawing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/run-length-encoding` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/samplesort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/scales-atlas` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/selection-sort` | [1 of 1](../algorithms/selection-sort/algorithm.rhai): algoglyph.selection-sort |
| `algorithms/self-energy` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/semiconductors` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/separate-chaining` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/sequential-search` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/shaker-sort` | [1 of 1](../algorithms/shaker-sort/algorithm.rhai): algoglyph.shaker-sort |
| `algorithms/shape-moments` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/shapley-values` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/shear-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/shellsort-knuth` | [1 of 1](../algorithms/shellsort-knuth/algorithm.rhai): algoglyph.shellsort-knuth |
| `algorithms/shellsort-sedgewick` | [1 of 1](../algorithms/shellsort-sedgewick/algorithm.rhai): algoglyph.shellsort-sedgewick |
| `algorithms/shiverssort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/sieve-of-eratosthenes` | [1 of 1](../algorithms/sieve-of-eratosthenes/algorithm.rhai): algoglyph.sieve-of-eratosthenes |
| `algorithms/simd-sorting-network` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/simhash` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/simple-closed-path` | [1 of 1](../algorithms/simple-closed-path/algorithm.rhai): algoglyph.simple-closed-path |
| `algorithms/simplex-method` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/simpson-quadrature` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/simulated-annealing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/sine-sweep-ir` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/sir-cascade` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/skasort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/skip-list` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/sleep-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/slowsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/smoothsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/sobol-indices` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/soft-body-3d` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/sort-tapestry` | [1 of 1](../algorithms/sort-tapestry/algorithm.rhai): algoglyph.sort-tapestry |
| `algorithms/source-family` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/spaghetti-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/spectra` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/sphere-tracing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only renderer (TypeScript, draws to a canvas) |
| `algorithms/spin-precession` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/spinning-bodies` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/splay-tree` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/splaysort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/spreading-activation` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/spreadsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/stable-fluids` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/stalin-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/stern-gerlach-analyzers` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/stft-spectrogram` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/stooge-sort` | [1 of 1](../algorithms/stooge-sort/algorithm.rhai): algoglyph.stooge-sort |
| `algorithms/strand-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/strassen` | [1 of 1](../algorithms/strassen/algorithm.rhai): algoglyph.strassen |
| `algorithms/string-and-sound` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/sugiyama-layout` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/superconductivity` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/symmerge-based-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/symmetry-mirror` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/tag-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/takens-embedding` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/tape-merge-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/tarjan-scc` | [1 of 1](../algorithms/tarjan-scc/algorithm.rhai): algoglyph.tarjan-scc |
| `algorithms/terasort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/ternary-search-trie` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/thermo-diagrams` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/three-way-radix-quicksort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/ticket-lock-semaphore` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/tight-binding-chain` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/timsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/token-bucket` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/topological-sort` | [1 of 1](../algorithms/topological-sort/algorithm.rhai): algoglyph.topological-sort |
| `algorithms/topsis` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/tornado-sensitivity` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/tournament-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/towers-of-hanoi` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/track-planning` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/transitive-closure` | [1 of 1](../algorithms/transitive-closure/algorithm.rhai): algoglyph.transitive-closure |
| `algorithms/transitive-support` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/transport-investment` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/tree-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/tree-traversal` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/trigram-similarity` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/two-phase-multiway-merge-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/two-slit-amplitudes` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/two-slit-classical` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/two-three-four-tree` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/two-way-insertion-sort` | [1 of 1](../algorithms/two-way-insertion-sort/algorithm.rhai): algoglyph.two-way-insertion-sort |
| `algorithms/union-by-rank` | [1 of 1](../algorithms/union-by-rank/algorithm.rhai): algoglyph.union-by-rank |
| `algorithms/union-find-entity-merge` | [1 of 1](../algorithms/union-find-entity-merge/algorithm.rhai): algoglyph.union-find-entity-merge |
| `algorithms/var-cvar` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/vector-algebra` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/vector-calculus` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/vector-clocks` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/verlet-cloth` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/vigenere-cipher` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/voronoi-diagram` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/voronoi-relax` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/water-waves-two-slit` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/weak-heapsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/weavesort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/weighted-quick-union` | [1 of 1](../algorithms/weighted-quick-union/algorithm.rhai): algoglyph.weighted-quick-union |
| `algorithms/whitted-ray-tracing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only renderer (TypeScript, draws to a canvas) |
| `algorithms/wikisort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/window-leakage` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/window-method-fir` | [1 of 1](../algorithms/window-method-fir/README.md): algoglyph.dsp.fir-design |
| `algorithms/wolfsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/worstsort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/xcorr-alignment` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/yen-k-shortest` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/yin-pitch` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
| `algorithms/zig-zag-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): owes its Rhai package (config/algorithm-completeness.yaml) |
