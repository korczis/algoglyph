# Capability coverage

Derived by `node scripts/capability-matrix.mjs` from the capability registry, the labs, the
algorithm folders and the catalogue (rule `project.capability-coverage`); never edited by hand.
Each column proves one of the epistemic states (DECLARED, IMPLEMENTED, TESTED, VERIFIED, ENFORCED, DEPLOYED); each cell is a numerator
and a denominator linked to its evidence, and a column has a ceiling in
`config/capability-coverage.yaml` that may only fall. There is no percentage: a cell holds, is a
gap, or is not applicable to its row's kind for a written reason. Latency is not stored here,
because it depends on load; the browser gate measures it live.

![coverage matrix](capability-coverage.svg)

Rows: 252 (of kind capability: 88; of kind lab: 21; of kind algorithm: 143). Live plates: 458, with a capability: 5.

| column | state | holds for | gaps | ceiling | a cell holds when |
|---|---|---|---|---|---|
| tests | TESTED | 89 of 109 | 20 | 20 | a test file names the catalogue entry or the capability |
| docs | DECLARED | 88 of 109 | 21 | 21 | a Markdown file (README, docs/, algorithms/<slug>/README.md) names the entry or the capability |
| route | IMPLEMENTED | 100 of 109 | 9 | 9 | the entry is live at #/p/<id>, or the lab is at #/lab/<id> |
| ui | DECLARED | 91 of 109 | 18 | 18 | the entry declares how to drive it (`interaction`), or the lab has its summary |
| mcp | VERIFIED | 88 of 109 | 21 | 21 | the capability is in the registry with an example the MCP proof runs |
| api | DECLARED | 88 of 109 | 21 | 21 | the capability carries an input and an output JSON schema |
| landing | DEPLOYED | 100 of 109 | 9 | 9 | the entry is in a facet shown on the landing page (the derived try-mcp facet holds every live entry a served tool belongs to), or the lab is listed by the home page |
| perf | ENFORCED | 100 of 109 | 9 | 9 | the main-thread budget suite covers the row's wing (or the labs) and what its folder ships to the main thread is within bytes_max: the plate module and every module it imports from the folder, eager files and the .rhai, derived from the site's import.meta.glob patterns (scripts/lib/shipped-bytes.mjs); README, i18n, tests and lazy JSON data never count |
| mcp-tool | IMPLEMENTED | 75 of 143 | 68 | 68 | a served capability names the folder: a Rhai package by its cell.origin.path, a Rust kernel by its catalogue; a folder without one has its reason in config/algorithm-mcp-reasons.txt |

## Capabilities (88)

Not applicable to these rows: mcp-tool, because the column asks of each algorithm folder whether a served tool belongs to it; a capability is that tool, and a lab is a page, not a folder.

| row | tests (TESTED) | docs (DECLARED) | route (IMPLEMENTED) | ui (DECLARED) | mcp (VERIFIED) | api (DECLARED) | landing (DEPLOYED) | perf (ENFORCED) |
|---|---|---|---|---|---|---|---|---|
| `algoglyph.pathfinding.compare` | [180 of 1](../test/algorithms.test.ts) | [148 of 1](../README.md) | [1 of 1](../catalogue/entries/pathfinding-compare.md) | [1 of 1](../catalogue/entries/pathfinding-compare.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [0.0 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.filter.one-euro` | [14 of 1](../test/capability-host.test.ts) | [9 of 1](../README.md) | [1 of 1](../algorithms/one-euro-filter/README.md) | [1 of 1](../algorithms/one-euro-filter/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [34.5 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.contract` | [119 of 1](../test/algo-folders.test.ts) | [183 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.ach-matrix` | [3 of 1](../test/controls-ach-matrix.test.ts) | [2 of 1](../README.md) | [1 of 1](../algorithms/ach-matrix/README.md) | [1 of 1](../algorithms/ach-matrix/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [22.7 KiB of 64](../test/budget/inference.test.ts) |
| `algoglyph.additive-congruential` | [2 of 1](../test/kernels-numeric.test.ts) | [3 of 1](../README.md) | [1 of 1](../algorithms/additive-congruential/README.md) | [1 of 1](../algorithms/additive-congruential/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.1 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.articulation-points` | [6 of 1](../test/controls-edges-per-vertex.test.ts) | [2 of 1](../README.md) | [1 of 1](../algorithms/articulation-points/README.md) | [1 of 1](../algorithms/articulation-points/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [9.8 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.avl-tree-sort` | [4 of 1](../test/rhai-sorting-batch-01.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/avl-tree-sort/README.md) | [1 of 1](../algorithms/avl-tree-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.1 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.bayes-update` | [8 of 1](../test/claims.test.ts) | [9 of 1](../README.md) | [1 of 1](../algorithms/bayes-update/README.md) | **gap** 0 of 1 | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [4.9 KiB of 64](../test/budget/inference.test.ts) |
| `algoglyph.bellman-ford` | [9 of 1](../test/controls-bellman-ford.test.ts) | [3 of 1](../README.md) | [1 of 1](../algorithms/bellman-ford/README.md) | [1 of 1](../algorithms/bellman-ford/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [9.4 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.bin-packing` | [7 of 1](../test/certified-labs.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/bin-packing/README.md) | [1 of 1](../algorithms/bin-packing/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [21.5 KiB of 64](../test/budget/systems.test.ts) |
| `algoglyph.binary-insertion-sort` | [5 of 1](../test/rhai-sorting-batch-01.test.ts) | [9 of 1](../README.md) | [1 of 1](../algorithms/binary-insertion-sort/README.md) | [1 of 1](../algorithms/binary-insertion-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.2 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.binary-search` | [16 of 1](../test/contract-audit.test.ts) | [9 of 1](../README.md) | [1 of 1](../algorithms/binary-search/README.md) | **gap** 0 of 1 | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [4.2 KiB of 64](../test/budget/searching.test.ts) |
| `algoglyph.breadth-first-search` | [4 of 1](../test/relations.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/breadth-first-search/README.md) | [1 of 1](../algorithms/breadth-first-search/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.5 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.bridges` | [11 of 1](../test/controls-edges-per-vertex.test.ts) | [4 of 1](../README.md) | [1 of 1](../algorithms/bridges/README.md) | [1 of 1](../algorithms/bridges/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.2 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.bubble-sort` | [10 of 1](../test/flow-runtime.test.ts) | [13 of 1](../README.md) | [1 of 1](../algorithms/bubble-sort/README.md) | [1 of 1](../algorithms/bubble-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.3 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.cartesian-tree-sort` | [4 of 1](../test/rhai-sorting-batch-01.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/cartesian-tree-sort/README.md) | [1 of 1](../algorithms/cartesian-tree-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.1 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.ccw-intersection` | [2 of 1](../test/geometry-bounds.test.ts) | [4 of 1](../README.md) | [1 of 1](../algorithms/ccw-intersection/README.md) | [1 of 1](../algorithms/ccw-intersection/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.8 KiB of 64](../test/budget/geometry.test.ts) |
| `algoglyph.circle-sort` | [4 of 1](../test/rhai-sorting-batch-01.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/circle-sort/README.md) | [1 of 1](../algorithms/circle-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.0 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.civil-days` | [4 of 1](../crates/algoglyph-kernels/src/civil/mod.rs) | [7 of 1](../README.md) | [1 of 1](../algorithms/civil-days/README.md) | [1 of 1](../algorithms/civil-days/README.md) | [7 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [15.0 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.comb-sort` | [4 of 1](../test/rhai-sorting-batch-01.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/comb-sort/README.md) | [1 of 1](../algorithms/comb-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.5 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.connected-components` | [7 of 1](../test/controls-edges-per-vertex.test.ts) | [3 of 1](../README.md) | [1 of 1](../algorithms/connected-components/README.md) | [1 of 1](../algorithms/connected-components/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.5 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.counting-sort` | [9 of 1](../test/contract-packages.test.ts) | [11 of 1](../README.md) | [1 of 1](../algorithms/counting-sort/README.md) | [1 of 1](../algorithms/counting-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.3 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.cycle-sort` | [4 of 1](../test/rhai-sorting-batch-01.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/cycle-sort/README.md) | [1 of 1](../algorithms/cycle-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.0 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.dag-path-labels` | [6 of 1](../test/cargo-derived.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/dag-path-labels/README.md) | [1 of 1](../algorithms/dag-path-labels/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [17.1 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.depth-first-search` | [3 of 1](../test/rhai-graphs-batch-01.test.ts) | [11 of 1](../README.md) | [1 of 1](../algorithms/depth-first-search/README.md) | [1 of 1](../algorithms/depth-first-search/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.9 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.dijkstra` | [35 of 1](../test/certified-labs.test.ts) | [12 of 1](../README.md) | [1 of 1](../algorithms/dijkstra/README.md) | [1 of 1](../algorithms/dijkstra/README.md) | [4 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [12.5 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.dominator-tree` | [5 of 1](../test/certified-labs.test.ts) | [7 of 1](../README.md) | [1 of 1](../algorithms/dominator-tree/README.md) | [1 of 1](../algorithms/dominator-tree/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [15.0 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.double-selection-sort` | [4 of 1](../test/rhai-sorting-batch-01.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/double-selection-sort/README.md) | [1 of 1](../algorithms/double-selection-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.6 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.dynamic-time-warping` | [4 of 1](../test/certified-labs.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/dynamic-time-warping/README.md) | [1 of 1](../algorithms/dynamic-time-warping/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [22.6 KiB of 64](../test/budget/motion.test.ts) |
| `algoglyph.euclid-gcd` | [17 of 1](../test/algo-folders.test.ts) | [8 of 1](../README.md) | [1 of 1](../algorithms/euclid-gcd/README.md) | **gap** 0 of 1 | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [4.1 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.euler-tour` | [8 of 1](../test/controls-critical-path.test.ts) | [2 of 1](../README.md) | [1 of 1](../algorithms/euler-tour/README.md) | [1 of 1](../algorithms/euler-tour/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.6 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.exchange-sort` | [5 of 1](../test/budget-isolation.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/exchange-sort/README.md) | [1 of 1](../algorithms/exchange-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.2 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.floyd-rivest-selection` | [2 of 1](../test/certified-labs.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/floyd-rivest-selection/README.md) | [1 of 1](../algorithms/floyd-rivest-selection/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.0 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.floyd-warshall` | [7 of 1](../test/dag-shortest-paths-readouts.test.ts) | [3 of 1](../README.md) | [1 of 1](../algorithms/floyd-warshall/README.md) | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.0 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.geofence-margin` | [3 of 1](../test/contract-cases-view.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/geofence-margin/README.md) | [1 of 1](../algorithms/geofence-margin/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [24.1 KiB of 64](../test/budget/geometry.test.ts) |
| `algoglyph.gift-wrapping` | [4 of 1](../test/geometry-bounds.test.ts) | [2 of 1](../README.md) | [1 of 1](../algorithms/gift-wrapping/README.md) | [1 of 1](../algorithms/gift-wrapping/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.5 KiB of 64](../test/budget/geometry.test.ts) |
| `algoglyph.gnome-sort` | [4 of 1](../test/rhai-sorting-batch-01.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/gnome-sort/README.md) | [1 of 1](../algorithms/gnome-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.8 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.graham-scan` | [4 of 1](../test/geometry-bounds.test.ts) | [4 of 1](../README.md) | [1 of 1](../algorithms/graham-scan/README.md) | [1 of 1](../algorithms/graham-scan/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.5 KiB of 64](../test/budget/geometry.test.ts) |
| `algoglyph.hamilton-path` | [7 of 1](../test/controls-critical-path.test.ts) | [3 of 1](../README.md) | [1 of 1](../algorithms/hamilton-path/README.md) | [1 of 1](../algorithms/hamilton-path/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [10.1 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.heapsort` | [12 of 1](../test/certified-labs.test.ts) | [11 of 1](../README.md) | [1 of 1](../algorithms/heapsort/README.md) | [1 of 1](../algorithms/heapsort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.0 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.horner-evaluation` | [3 of 1](../test/kernels-numeric.test.ts) | [3 of 1](../README.md) | [1 of 1](../algorithms/horner-evaluation/README.md) | [1 of 1](../algorithms/horner-evaluation/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.8 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.huffman-coding` | [5 of 1](../test/kernels-tree.test.ts) | [2 of 1](../README.md) | [1 of 1](../algorithms/huffman-coding/README.md) | [1 of 1](../algorithms/huffman-coding/README.md) | [4 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [12.0 KiB of 64](../test/budget/strings.test.ts) |
| `algoglyph.insertion-sort` | [9 of 1](../test/kernels-array.test.ts) | [28 of 1](../README.md) | [1 of 1](../algorithms/insertion-sort/README.md) | **gap** 0 of 1 | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.1 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.interval-cover` | [5 of 1](../test/contract-case-theorems.test.ts) | [7 of 1](../README.md) | [1 of 1](../algorithms/interval-cover/README.md) | [1 of 1](../algorithms/interval-cover/README.md) | [6 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [13.7 KiB of 64](../test/budget/foundations.test.ts) |
| `algoglyph.introselect` | [2 of 1](../test/certified-labs.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/introselect/README.md) | [1 of 1](../algorithms/introselect/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.8 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.karatsuba` | [2 of 1](../test/kernels-numeric.test.ts) | [5 of 1](../README.md) | [1 of 1](../algorithms/karatsuba/README.md) | [1 of 1](../algorithms/karatsuba/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.9 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.kepler-orbits` | [5 of 1](../test/capability-matrix-algorithms.test.ts) | [13 of 1](../README.md) | [1 of 1](../algorithms/kepler-orbits/README.md) | [1 of 1](../algorithms/kepler-orbits/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [36.1 KiB of 64](../test/budget/physics.test.ts) |
| `algoglyph.knuth-morris-pratt` | [4 of 1](../test/controls-string-search.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/knuth-morris-pratt/README.md) | [1 of 1](../algorithms/knuth-morris-pratt/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.3 KiB of 64](../test/budget/strings.test.ts) |
| `algoglyph.library-sort` | [5 of 1](../test/budget-isolation.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/library-sort/README.md) | [1 of 1](../algorithms/library-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.8 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.linear-congruential` | [4 of 1](../test/engine-numeric.test.ts) | [3 of 1](../README.md) | [1 of 1](../algorithms/linear-congruential/README.md) | [1 of 1](../algorithms/linear-congruential/README.md) | [4 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [13.0 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.longest-common-subsequence` | [3 of 1](../test/kernels-grid.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/longest-common-subsequence/README.md) | [1 of 1](../algorithms/longest-common-subsequence/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.7 KiB of 64](../test/budget/foundations.test.ts) |
| `algoglyph.median-of-medians` | [2 of 1](../test/certified-labs.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/median-of-medians/README.md) | [1 of 1](../algorithms/median-of-medians/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [4.9 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.merkle-tree` | [2 of 1](../test/kernels-systems.test.ts) | [2 of 1](../README.md) | [1 of 1](../algorithms/merkle-tree/README.md) | [1 of 1](../algorithms/merkle-tree/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [18.3 KiB of 64](../test/budget/systems.test.ts) |
| `algoglyph.n-queens` | [3 of 1](../test/flow-cli.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/n-queens/README.md) | [1 of 1](../algorithms/n-queens/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.8 KiB of 64](../test/budget/foundations.test.ts) |
| `algoglyph.odd-even-sort` | [5 of 1](../test/budget-isolation.test.ts) | [7 of 1](../README.md) | [1 of 1](../algorithms/odd-even-sort/README.md) | [1 of 1](../algorithms/odd-even-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.2 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.one-euro-filter` | [6 of 1](../test/capability-matrix-algorithms.test.ts) | [9 of 1](../README.md) | [1 of 1](../algorithms/one-euro-filter/README.md) | [1 of 1](../algorithms/one-euro-filter/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [34.5 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.ownership-cycles` | [5 of 1](../test/controls-cross-holdings.test.ts) | [2 of 1](../README.md) | [1 of 1](../algorithms/ownership-cycles/README.md) | [1 of 1](../algorithms/ownership-cycles/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.2 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.pair-insertion-sort` | [4 of 1](../test/rhai-sorting-batch-01.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/pair-insertion-sort/README.md) | [1 of 1](../algorithms/pair-insertion-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.9 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.partial-quicksort` | [2 of 1](../test/certified-labs.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/partial-quicksort/README.md) | [1 of 1](../algorithms/partial-quicksort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [4.9 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.point-in-polygon` | [2 of 1](../test/geometry-bounds.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/point-in-polygon/README.md) | [1 of 1](../algorithms/point-in-polygon/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.7 KiB of 64](../test/budget/geometry.test.ts) |
| `algoglyph.poisson-grid` | [4 of 1](../test/certified-labs.test.ts) | [7 of 1](../README.md) | [1 of 1](../algorithms/poisson-grid/README.md) | [1 of 1](../algorithms/poisson-grid/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [23.8 KiB of 64](../test/budget/physics.test.ts) |
| `algoglyph.quicksort` | [35 of 1](../test/algo-folders.test.ts) | [24 of 1](../README.md) | [1 of 1](../algorithms/quicksort/README.md) | **gap** 0 of 1 | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.1 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.rabin-karp` | [5 of 1](../test/controls-rabin-karp.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/rabin-karp/README.md) | [1 of 1](../algorithms/rabin-karp/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.9 KiB of 64](../test/budget/strings.test.ts) |
| `algoglyph.roots-and-logarithms` | [2 of 1](../test/kernels-numeric.test.ts) | [4 of 1](../README.md) | [1 of 1](../algorithms/roots-and-logarithms/README.md) | [1 of 1](../algorithms/roots-and-logarithms/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [16.6 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.selection-sort` | [6 of 1](../test/kernels-array.test.ts) | [13 of 1](../README.md) | [1 of 1](../algorithms/selection-sort/README.md) | **gap** 0 of 1 | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.1 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.shaker-sort` | [4 of 1](../test/rhai-sorting-batch-01.test.ts) | [10 of 1](../README.md) | [1 of 1](../algorithms/shaker-sort/README.md) | [1 of 1](../algorithms/shaker-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.0 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.shellsort-knuth` | [4 of 1](../test/rhai-sorting-batch-01.test.ts) | [12 of 1](../README.md) | [1 of 1](../algorithms/shellsort-knuth/README.md) | [1 of 1](../algorithms/shellsort-knuth/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.9 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.shellsort-sedgewick` | [3 of 1](../test/rhai-sorting-batch-01.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/shellsort-sedgewick/README.md) | [1 of 1](../algorithms/shellsort-sedgewick/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [5.9 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.sieve-of-eratosthenes` | [2 of 1](../test/kernels-grid.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/sieve-of-eratosthenes/README.md) | [1 of 1](../algorithms/sieve-of-eratosthenes/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [3.5 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.simple-closed-path` | [1 of 1](../algorithms/simple-closed-path/tests/simple-closed-path-package.test.ts) | [4 of 1](../README.md) | [1 of 1](../algorithms/simple-closed-path/README.md) | [1 of 1](../algorithms/simple-closed-path/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.5 KiB of 64](../test/budget/geometry.test.ts) |
| `algoglyph.sort-tapestry` | [3 of 1](../test/algorithms.test.ts) | [2 of 1](../README.md) | [1 of 1](../catalogue/entries/sort-tapestry.md) | **gap** 0 of 1 | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [9.9 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.stooge-sort` | [8 of 1](../test/contract-audit.test.ts) | [6 of 1](../README.md) | [1 of 1](../algorithms/stooge-sort/README.md) | [1 of 1](../algorithms/stooge-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [8.6 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.strassen` | [2 of 1](../test/kernels-numeric.test.ts) | [3 of 1](../README.md) | [1 of 1](../algorithms/strassen/README.md) | [1 of 1](../algorithms/strassen/README.md) | [3 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.4 KiB of 64](../test/budget/numerics.test.ts) |
| `algoglyph.topological-sort` | [14 of 1](../test/controls-critical-path.test.ts) | [11 of 1](../README.md) | [1 of 1](../algorithms/topological-sort/README.md) | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [6.9 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.two-way-insertion-sort` | [4 of 1](../test/rhai-sorting-batch-01.test.ts) | [7 of 1](../README.md) | [1 of 1](../algorithms/two-way-insertion-sort/README.md) | [1 of 1](../algorithms/two-way-insertion-sort/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [7.5 KiB of 64](../test/budget/sorting.test.ts) |
| `algoglyph.union-find-entity-merge` | [4 of 1](../test/graph-layout.test.ts) | [2 of 1](../README.md) | [1 of 1](../algorithms/union-find-entity-merge/README.md) | [1 of 1](../algorithms/union-find-entity-merge/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [12.4 KiB of 64](../test/budget/strings.test.ts) |
| `algoglyph.workflow.search` | [179 of 1](../test/algorithms.test.ts) | [88 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.workflow.interpret` | [6 of 1](../test/i18n.test.ts) | [97 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.workflow.plan` | [188 of 1](../test/algo-folders.test.ts) | [99 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.workflow.run` | [676 of 1](../test/algo-folders.test.ts) | [271 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.graph.import-csv` | [5 of 1](../test/workflow.test.ts) | [2 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.graph.dijkstra` | [35 of 1](../test/certified-labs.test.ts) | [12 of 1](../README.md) | [1 of 1](../algorithms/dijkstra/README.md) | [1 of 1](../algorithms/dijkstra/README.md) | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [0.0 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.graph.astar` | [19 of 1](../test/landing.test.ts) | [4 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.maze.generate` | [39 of 1](../test/capability-matrix-algorithms.test.ts) | [7 of 1](../README.md) | [1 of 1](../catalogue/entries/maze-runner.md) | [1 of 1](../catalogue/entries/maze-runner.md) | [4 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [0.0 KiB of 64](../test/budget/graphs.test.ts) |
| `algoglyph.dsp.fm-receive` | [11 of 1](../test/capability-host.test.ts) | [4 of 1](../README.md) | [1 of 1](../algorithms/fm-quadrature-demodulation/README.md) | [1 of 1](../algorithms/fm-quadrature-demodulation/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [19.9 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.dsp.fir-design` | [8 of 1](../test/capability-host.test.ts) | [4 of 1](../README.md) | [1 of 1](../algorithms/window-method-fir/README.md) | [1 of 1](../algorithms/window-method-fir/README.md) | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [1 of 1](../catalogue/facets.yaml) | [15.3 KiB of 64](../test/budget/signals.test.ts) |
| `algoglyph.sources.list` | [227 of 1](../test/algo-folders.test.ts) | [157 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |
| `algoglyph.sources.get` | [347 of 1](../test/barneshut.test.ts) | [147 of 1](../README.md) | **gap** 0 of 1 | **gap** 0 of 1 | [2 of 1](../public/capabilities.json) | [1 of 1](../public/capabilities.json) | [**gap** 0 of 1](../catalogue/facets.yaml) | **gap** 0.0 KiB of 64 |

## Labs (21)

Not applicable to these rows: mcp-tool, because the column asks of each algorithm folder whether a served tool belongs to it; a capability is that tool, and a lab is a page, not a folder.

| row | tests (TESTED) | docs (DECLARED) | route (IMPLEMENTED) | ui (DECLARED) | mcp (VERIFIED) | api (DECLARED) | landing (DEPLOYED) | perf (ENFORCED) |
|---|---|---|---|---|---|---|---|---|
| `lab.sorting` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.quadrature` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.interpolation` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.dynamic-programming` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.hashing` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.search-trees` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.union-find` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.stochastic-search` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.uncertainty` | [1 of 1](../test/controls-lab-uncertainty.test.ts) | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.graph-search` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.shortest-paths` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.spanning-trees` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.max-flow` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.strong-components` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.communities` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.centrality` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.string-search` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.name-similarity` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.signal-transforms` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.hulls` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |
| `lab.replication` | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../catalogue/labs.yaml) | [1 of 1](../catalogue/labs.yaml) | **gap** 0 of 1 | **gap** 0 of 1 | [1 of 1](../index.html) | [0.0 KiB of 64](../test/budget/labs.test.ts) |

## Algorithm folders (143)

75 of 143 folders can be tried over MCP; the other 68 each carry a reason in `config/algorithm-mcp-reasons.txt`.

Not applicable to these rows: tests, docs, route, ui, mcp, api, landing, perf, because an algorithm folder is judged here only by whether it can be tried over MCP; its tests, README and parts are judged by just algo check (rule project.algorithm-folder), and its tool's surfaces on that tool's capability row.

| row | mcp-tool (IMPLEMENTED) |
|---|---|
| `algorithms/ach-matrix` | [1 of 1](../algorithms/ach-matrix/algorithm.rhai): algoglyph.ach-matrix |
| `algorithms/action-plan` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/additive-congruential` | [1 of 1](../algorithms/additive-congruential/algorithm.rhai): algoglyph.additive-congruential |
| `algorithms/amplitude-arrows` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/angular-momentum-coupling` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/articulation-points` | [1 of 1](../algorithms/articulation-points/algorithm.rhai): algoglyph.articulation-points |
| `algorithms/atmospheric-electricity` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/avl-tree-sort` | [1 of 1](../algorithms/avl-tree-sort/algorithm.rhai): algoglyph.avl-tree-sort |
| `algorithms/bayes-update` | [1 of 1](../algorithms/bayes-update/algorithm.rhai): algoglyph.bayes-update |
| `algorithms/beam` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/bellman-ford` | [1 of 1](../algorithms/bellman-ford/algorithm.rhai): algoglyph.bellman-ford |
| `algorithms/bin-packing` | [1 of 1](../algorithms/bin-packing/algorithm.rhai): algoglyph.bin-packing |
| `algorithms/binary-insertion-sort` | [1 of 1](../algorithms/binary-insertion-sort/algorithm.rhai): algoglyph.binary-insertion-sort |
| `algorithms/binary-search` | [1 of 1](../algorithms/binary-search/algorithm.rhai): algoglyph.binary-search |
| `algorithms/boids-3d` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/bound-states` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/breadth-first-search` | [1 of 1](../algorithms/breadth-first-search/algorithm.rhai): algoglyph.breadth-first-search |
| `algorithms/bridges` | [1 of 1](../algorithms/bridges/algorithm.rhai): algoglyph.bridges |
| `algorithms/bubble-sort` | [1 of 1](../algorithms/bubble-sort/algorithm.rhai): algoglyph.bubble-sort |
| `algorithms/cartesian-tree-sort` | [1 of 1](../algorithms/cartesian-tree-sort/algorithm.rhai): algoglyph.cartesian-tree-sort |
| `algorithms/ccw-intersection` | [1 of 1](../algorithms/ccw-intersection/algorithm.rhai): algoglyph.ccw-intersection |
| `algorithms/charged-particles` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/circle-sort` | [1 of 1](../algorithms/circle-sort/algorithm.rhai): algoglyph.circle-sort |
| `algorithms/civil-days` | [1 of 1](../algorithms/civil-days/algorithm.rhai): algoglyph.civil-days |
| `algorithms/collisions` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/colour-matching` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/comb-sort` | [1 of 1](../algorithms/comb-sort/algorithm.rhai): algoglyph.comb-sort |
| `algorithms/complex-limits` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/compound-eye` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/connected-components` | [1 of 1](../algorithms/connected-components/algorithm.rhai): algoglyph.connected-components |
| `algorithms/constrained-motion` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/counting-sort` | [1 of 1](../algorithms/counting-sort/algorithm.rhai): algoglyph.counting-sort |
| `algorithms/crystal-diffraction` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/crystal-lattices` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/curved-spacetime` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/cycle-sort` | [1 of 1](../algorithms/cycle-sort/algorithm.rhai): algoglyph.cycle-sort |
| `algorithms/dag-path-labels` | [1 of 1](../algorithms/dag-path-labels/algorithm.rhai): algoglyph.dag-path-labels |
| `algorithms/depth-first-search` | [1 of 1](../algorithms/depth-first-search/algorithm.rhai): algoglyph.depth-first-search |
| `algorithms/dijkstra` | [1 of 1](../algorithms/dijkstra/algorithm.rhai): algoglyph.dijkstra |
| `algorithms/dominator-tree` | [1 of 1](../algorithms/dominator-tree/algorithm.rhai): algoglyph.dominator-tree |
| `algorithms/double-selection-sort` | [1 of 1](../algorithms/double-selection-sort/algorithm.rhai): algoglyph.double-selection-sort |
| `algorithms/dynamic-time-warping` | [1 of 1](../algorithms/dynamic-time-warping/algorithm.rhai): algoglyph.dynamic-time-warping |
| `algorithms/elastic-lattice` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/euclid-gcd` | [1 of 1](../algorithms/euclid-gcd/algorithm.rhai): algoglyph.euclid-gcd |
| `algorithms/euler-tour` | [1 of 1](../algorithms/euler-tour/algorithm.rhai): algoglyph.euler-tour |
| `algorithms/exchange-sort` | [1 of 1](../algorithms/exchange-sort/algorithm.rhai): algoglyph.exchange-sort |
| `algorithms/far-field-diffraction` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/floyd-rivest-selection` | [1 of 1](../algorithms/floyd-rivest-selection/algorithm.rhai): algoglyph.floyd-rivest-selection |
| `algorithms/floyd-warshall` | [1 of 1](../algorithms/floyd-warshall/algorithm.rhai): algoglyph.floyd-warshall |
| `algorithms/fm-quadrature-demodulation` | [1 of 1](../algorithms/fm-quadrature-demodulation/README.md): algoglyph.dsp.fm-receive |
| `algorithms/forward-kinematics-of-a-limb` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/fourier-epicycles` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/geofence-margin` | [1 of 1](../algorithms/geofence-margin/algorithm.rhai): algoglyph.geofence-margin |
| `algorithms/gift-wrapping` | [1 of 1](../algorithms/gift-wrapping/algorithm.rhai): algoglyph.gift-wrapping |
| `algorithms/gnome-sort` | [1 of 1](../algorithms/gnome-sort/algorithm.rhai): algoglyph.gnome-sort |
| `algorithms/graham-scan` | [1 of 1](../algorithms/graham-scan/algorithm.rhai): algoglyph.graham-scan |
| `algorithms/hamilton-path` | [1 of 1](../algorithms/hamilton-path/algorithm.rhai): algoglyph.hamilton-path |
| `algorithms/hard-disk-gas` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/hash-avalanche` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/heapsort` | [1 of 1](../algorithms/heapsort/algorithm.rhai): algoglyph.heapsort |
| `algorithms/horner-evaluation` | [1 of 1](../algorithms/horner-evaluation/algorithm.rhai): algoglyph.horner-evaluation |
| `algorithms/huffman-coding` | [1 of 1](../algorithms/huffman-coding/algorithm.rhai): algoglyph.huffman-coding |
| `algorithms/human-pointing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/insertion-sort` | [1 of 1](../algorithms/insertion-sort/algorithm.rhai): algoglyph.insertion-sort |
| `algorithms/interval-cover` | [1 of 1](../algorithms/interval-cover/algorithm.rhai): algoglyph.interval-cover |
| `algorithms/introselect` | [1 of 1](../algorithms/introselect/algorithm.rhai): algoglyph.introselect |
| `algorithms/joint-angle` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/karatsuba` | [1 of 1](../algorithms/karatsuba/algorithm.rhai): algoglyph.karatsuba |
| `algorithms/kepler-orbits` | [1 of 1](../algorithms/kepler-orbits/algorithm.rhai): algoglyph.kepler-orbits |
| `algorithms/kinematics-graphs` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/kinetic-chain` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/knuth-morris-pratt` | [1 of 1](../algorithms/knuth-morris-pratt/algorithm.rhai): algoglyph.knuth-morris-pratt |
| `algorithms/landmark-filters` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/langton-turmites` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/lattice-boltzmann` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/lcr-network` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/least-action` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/library-sort` | [1 of 1](../algorithms/library-sort/algorithm.rhai): algoglyph.library-sort |
| `algorithms/linear-congruential` | [1 of 1](../algorithms/linear-congruential/algorithm.rhai): algoglyph.linear-congruential |
| `algorithms/longest-common-subsequence` | [1 of 1](../algorithms/longest-common-subsequence/algorithm.rhai): algoglyph.longest-common-subsequence |
| `algorithms/magnetism-of-matter` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/maxwell-1d` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/maze-flood` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/median-of-medians` | [1 of 1](../algorithms/median-of-medians/algorithm.rhai): algoglyph.median-of-medians |
| `algorithms/merkle-tree` | [1 of 1](../algorithms/merkle-tree/algorithm.rhai): algoglyph.merkle-tree |
| `algorithms/miracle-sort` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): its Rust sorting kernel (crates/algoglyph-kernels) drives the plate but is no registry capability; ADR 0034 moves it into the folder |
| `algorithms/n-body` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/n-queens` | [1 of 1](../algorithms/n-queens/algorithm.rhai): algoglyph.n-queens |
| `algorithms/odd-even-sort` | [1 of 1](../algorithms/odd-even-sort/algorithm.rhai): algoglyph.odd-even-sort |
| `algorithms/one-euro-filter` | [2 of 1](../algorithms/one-euro-filter/README.md): algoglyph.filter.one-euro, algoglyph.one-euro-filter |
| `algorithms/ownership-cycles` | [1 of 1](../algorithms/ownership-cycles/algorithm.rhai): algoglyph.ownership-cycles |
| `algorithms/pair-insertion-sort` | [1 of 1](../algorithms/pair-insertion-sort/algorithm.rhai): algoglyph.pair-insertion-sort |
| `algorithms/partial-quicksort` | [1 of 1](../algorithms/partial-quicksort/algorithm.rhai): algoglyph.partial-quicksort |
| `algorithms/path-tracing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only renderer (TypeScript, draws to a canvas) |
| `algorithms/pathfinding-terrain` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/point-in-polygon` | [1 of 1](../algorithms/point-in-polygon/algorithm.rhai): algoglyph.point-in-polygon |
| `algorithms/poisson-grid` | [1 of 1](../algorithms/poisson-grid/algorithm.rhai): algoglyph.poisson-grid |
| `algorithms/polarization-bench` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/punch-impulse` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/quicksort` | [1 of 1](../algorithms/quicksort/algorithm.rhai): algoglyph.quicksort |
| `algorithms/rabin-karp` | [1 of 1](../algorithms/rabin-karp/algorithm.rhai): algoglyph.rabin-karp |
| `algorithms/rate-processes` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/ray-casting-bvh` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only renderer (TypeScript, draws to a canvas) |
| `algorithms/rays-and-lenses` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/reaction-time` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/rep-counting` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/retarded-fields` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/ripple-tank` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/roots-and-logarithms` | [1 of 1](../algorithms/roots-and-logarithms/algorithm.rhai): algoglyph.roots-and-logarithms |
| `algorithms/scales-atlas` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/selection-sort` | [1 of 1](../algorithms/selection-sort/algorithm.rhai): algoglyph.selection-sort |
| `algorithms/self-energy` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/semiconductors` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/shaker-sort` | [1 of 1](../algorithms/shaker-sort/algorithm.rhai): algoglyph.shaker-sort |
| `algorithms/shape-moments` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/shellsort-knuth` | [1 of 1](../algorithms/shellsort-knuth/algorithm.rhai): algoglyph.shellsort-knuth |
| `algorithms/shellsort-sedgewick` | [1 of 1](../algorithms/shellsort-sedgewick/algorithm.rhai): algoglyph.shellsort-sedgewick |
| `algorithms/sieve-of-eratosthenes` | [1 of 1](../algorithms/sieve-of-eratosthenes/algorithm.rhai): algoglyph.sieve-of-eratosthenes |
| `algorithms/simple-closed-path` | [1 of 1](../algorithms/simple-closed-path/algorithm.rhai): algoglyph.simple-closed-path |
| `algorithms/sort-tapestry` | [1 of 1](../algorithms/sort-tapestry/algorithm.rhai): algoglyph.sort-tapestry |
| `algorithms/spectra` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/sphere-tracing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only renderer (TypeScript, draws to a canvas) |
| `algorithms/spinning-bodies` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/stable-fluids` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/stern-gerlach-analyzers` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/stooge-sort` | [1 of 1](../algorithms/stooge-sort/algorithm.rhai): algoglyph.stooge-sort |
| `algorithms/strassen` | [1 of 1](../algorithms/strassen/algorithm.rhai): algoglyph.strassen |
| `algorithms/superconductivity` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/symmetry-mirror` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/thermo-diagrams` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/tight-binding-chain` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/topological-sort` | [1 of 1](../algorithms/topological-sort/algorithm.rhai): algoglyph.topological-sort |
| `algorithms/track-planning` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/transport-investment` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only (TypeScript) |
| `algorithms/two-slit-amplitudes` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/two-way-insertion-sort` | [1 of 1](../algorithms/two-way-insertion-sort/algorithm.rhai): algoglyph.two-way-insertion-sort |
| `algorithms/union-find-entity-merge` | [1 of 1](../algorithms/union-find-entity-merge/algorithm.rhai): algoglyph.union-find-entity-merge |
| `algorithms/vector-algebra` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/vector-calculus` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/verlet-cloth` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/voronoi-relax` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only simulation (TypeScript) |
| `algorithms/whitted-ray-tracing` | [**gap** 0 of 1](../config/algorithm-mcp-reasons.txt): no Rhai or Rust kernel: plate-only renderer (TypeScript, draws to a canvas) |
| `algorithms/window-method-fir` | [1 of 1](../algorithms/window-method-fir/README.md): algoglyph.dsp.fir-design |
