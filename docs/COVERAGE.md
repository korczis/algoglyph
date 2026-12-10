# Capability coverage

Derived by `node scripts/coverage-matrix.mjs` from the capability registry, the labs and the
catalogue (rule `project.capability-coverage`); never edited by hand. A cell is a gap when the
column's definition below does not hold; each column has a ceiling in `config/coverage.yaml`
that may only fall.

![coverage matrix](coverage.svg)

Rows: 66 (of kind capability: 45; of kind lab: 21). Live plates: 447, with a capability: 3.

| column | gaps | ceiling | a cell holds when |
|---|---|---|---|
| tests | 20 | 20 | a test file under test/, crates/*/tests or algorithms/<slug>/ names the catalogue entry or the capability |
| docs | 21 | 21 | a Markdown file (README, docs/, algorithms/<slug>/README.md) names the catalogue entry or the capability |
| route | 6 | 6 | the entry is live at |
| ui | 40 | 40 | the entry declares how to drive it (`interaction`), or the lab has its summary |
| mcp | 21 | 21 | the capability is in the registry with an example the MCP proof runs |
| api | 21 | 21 | the capability carries an input and an output JSON schema |
| landing | 44 | 44 | the entry is in a facet shown on the landing page, or the lab is listed by the home page |

| row | tests | docs | route | ui | mcp | api | landing |
|---|---|---|---|---|---|---|---|
| `algoglyph.pathfinding.compare` | yes | yes | yes | yes | yes | yes | **gap** |
| `algoglyph.filter.one-euro` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.avl-tree-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.bayes-update` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.bellman-ford` | yes | yes | yes | yes | yes | yes | **gap** |
| `algoglyph.binary-insertion-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.binary-search` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.breadth-first-search` | yes | yes | yes | yes | yes | yes | **gap** |
| `algoglyph.bubble-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.cartesian-tree-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.circle-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.comb-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.counting-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.cycle-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.double-selection-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.euclid-gcd` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.exchange-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.floyd-warshall` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.gnome-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.heapsort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.insertion-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.knuth-morris-pratt` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.library-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.longest-common-subsequence` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.n-queens` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.odd-even-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.pair-insertion-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.quicksort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.rabin-karp` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.selection-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.shaker-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.shellsort-knuth` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.shellsort-sedgewick` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.sieve-of-eratosthenes` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.sort-tapestry` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.topological-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.two-way-insertion-sort` | yes | yes | yes | **gap** | yes | yes | **gap** |
| `algoglyph.workflow.search` | yes | yes | **gap** | **gap** | yes | yes | **gap** |
| `algoglyph.workflow.interpret` | yes | yes | **gap** | **gap** | yes | yes | **gap** |
| `algoglyph.workflow.plan` | yes | yes | **gap** | **gap** | yes | yes | **gap** |
| `algoglyph.workflow.run` | yes | yes | **gap** | **gap** | yes | yes | **gap** |
| `algoglyph.graph.import-csv` | yes | yes | **gap** | **gap** | yes | yes | **gap** |
| `algoglyph.graph.dijkstra` | yes | yes | yes | yes | yes | yes | **gap** |
| `algoglyph.graph.astar` | yes | yes | **gap** | **gap** | yes | yes | **gap** |
| `algoglyph.maze.generate` | yes | yes | yes | yes | yes | yes | yes |
| `lab.sorting` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.quadrature` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.interpolation` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.dynamic-programming` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.hashing` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.search-trees` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.union-find` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.stochastic-search` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.uncertainty` | yes | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.graph-search` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.shortest-paths` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.spanning-trees` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.max-flow` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.strong-components` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.communities` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.centrality` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.string-search` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.name-similarity` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.signal-transforms` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.hulls` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
| `lab.replication` | **gap** | **gap** | yes | yes | **gap** | **gap** | yes |
