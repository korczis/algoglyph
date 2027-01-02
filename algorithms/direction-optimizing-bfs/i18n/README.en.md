---
# Derived by `node scripts/i18n.mjs --write` from algorithms/direction-optimizing-bfs (i18n/*.md, algorithm.rhai, contract.json), algorithms/direction-optimizing-bfs/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: direction-optimizing-bfs
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Direction-optimizing BFS

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/direction-optimizing-bfs?file=algorithms%2Fdirection-optimizing-bfs%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

How many links away from a source every vertex of a directed graph is, found level by level. A level may be found from either side. Top-down, every link out of the frontier is followed, and most of them end in vertices already seen once the frontier is large. Bottom-up, every vertex not yet reached looks among the links into it for one from the frontier and stops at the first.

## Motivation

How many clicks is a page from the home page? How many introductions away is a stranger? How far
does a change spread through the packages that depend on it? Each counts links on a graph where a
few steps reach almost everything. That is where a plain breadth-first search wastes most of its
work: once most of the graph is seen, nearly every link it follows leads back.

## How it works

Beamer, Asanović and Patterson choose the side before each level. Going down, the search turns up when the frontier grows and the links out of it, times `alpha`, outnumber the links into the vertices not yet reached. Going up, it turns down when the frontier shrinks and its size, times `beta`, is below the number of vertices. The first level is always found top-down. An `alpha` of 0 never turns up, which is the plain breadth-first search; 14 and 24 are the paper's values. The distances are the same whichever side is chosen; a vertex may name another parent as near.

The runtime stops a script at 200 million operations. A deep search that stays bottom-up beside many links into vertices it cannot reach may meet that limit; with an `alpha` of 0 none does.

`links[v]` lists the vertices v links to; a link may repeat or lead back to v. `distance` is the fewest links from the source and `parent` the vertex a shortest path comes from, both -1 where the source does not reach. `edges_examined` counts the links looked at, `top_down_edges` those a plain search would have looked at. Each row of `events` is one step: a vertex reached (`reach`) or a level finished (`level`), with the side it was found from and what that cost.

### Step by step

1. Turn the links around too, so that each vertex knows who links to it. Put the source on the frontier at distance 0.
2. Before each level after the first, choose the side. Going down, turn up when the frontier has grown and the links out of it, times alpha, outnumber the links into the vertices not yet reached. Going up, turn down when the frontier has shrunk and its size, times beta, is below the number of vertices.
3. Top-down: follow every link out of the frontier; a vertex seen for the first time gets the next distance and the frontier vertex as its parent.
4. Bottom-up: let every vertex not yet reached look through the links into it, and stop at the first that comes from the frontier.
5. The vertices found are the new frontier. Stop when a level finds none.

A vertex no level finds has distance -1: no links lead to it from the source.

```math
\alpha\,m_f > m_u, \qquad \beta\,n_f < n
```

The search turns up when the links m out of a growing frontier, times alpha, outnumber the links into
the vertices not yet reached. It turns down when the size of a shrinking frontier, times beta, is below
the number n of vertices.

## Assumptions

- links is a list of 1 to 4096 lists, one per vertex, each naming vertices from 0 to one less than the number of lists, with at most 65536 links from one vertex and 200000 in all; source is a vertex; alpha is an integer from 0 to 1000000 and beta one from 1 to 1000000; links back to the same vertex, repeated links, cycles and vertices the source does not reach are allowed.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `alpha` | integer | `14` | from 0, to 1000000 | how soon the search turns bottom-up; 0 never does |
| `beta` | integer | `24` | from 1, to 1000000 | how late the search turns back top-down |
| `links` | [array] | `[[1,2,3], [0,4,5,6], [0,5,7,8], [0,1,2,9], … 16 items]` | at most 4096 items | for each vertex, the vertices it links to; 200000 links at most in all |
| `source` | integer | `0` | from 0, to 4095 | the vertex distances are counted from |

## Output

| Field | Type |
|---|---|
| `bottom_up_levels` | integer |
| `distance` | list of integers |
| `edges` | integer |
| `edges_examined` | integer |
| `events` | [undefined] |
| `farthest` | integer |
| `parent` | list of integers |
| `reachable` | integer |
| `source` | integer |
| `top_down_edges` | integer |
| `vertices` | integer |

## Complexity

**O(V + E) top-down; O(V + E) for each bottom-up level at worst, which passes every vertex and looks at links into those not yet reached**

Top-down looks at each link out of a reached vertex once, which is `top_down_edges`. A bottom-up
level costs at most the links into the vertices not yet reached, and usually far fewer, because a
vertex stops at its first hit. Those that find nothing look through all their links and will do so
again at the next bottom-up level, so on a long thin graph, or beside a crowd the source cannot
reach, the search may examine more than the plain one. Such a level also passes every vertex, reached or
not, which `edges_examined` does not count; a deep search that keeps looking from below beside many
links it cannot use may meet the runtime's limit of 200 million operations. `edges_examined` is what it did examine;
compare the two before you believe the name.

## Learning objectives

- Find each vertex's distance from the source in links, one level at a time, and name the vertex a shortest path comes from.
- Say what a level costs from each side, and see why looking for a parent is cheap once the frontier is large.
- Follow the rule that chooses the side, and read from the counts what it saved or lost against a plain search.

## Common misconceptions

- The two sides may give different distances; they find the same vertices at every level and only the work differs, though a vertex may name another parent as good.
- Bottom-up is always the cheaper side; with a small frontier most vertices look through all their links and find nothing.
- A bottom-up vertex may stop at any neighbour already reached; only one from the frontier will do, since one reached in this very level is a link too far.

## Exercises

- **any-reached-neighbour** · Let a vertex looking for a parent accept any neighbour already reached, not only one from the frontier. Find the vertices whose distances go wrong and the link that misled each.
- **count-vertices-not-links** · Turn bottom-up by the number of vertices on the frontier instead of the links out of them. The distances stay right; read which level is now found from the other side and what it costs.
- **keep-looking** · Drop the break, so a vertex that has found its parent looks at the rest of its links too. Read how often it is found, and what the bottom-up step loses.
- **check-lies** · Any reached neighbour accepted again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference site and step through the trace. The first level goes down, the second already comes from below.
2. Compare `edges_examined` with `top_down_edges`, then set alpha to 0 and run again: the distances are the same and the two counts are equal.
3. Set alpha to 2 and beta to 3: the search turns up for one level only.
4. Run the case `bottom-up-costs-more` and find the vertices whose links are read for nothing at every level after the first.
5. Run the broken variants and read which properties the independent oracle names for each.

## What the independent oracle checks

- `fewest-links`: distance is the fewest links from the source to each vertex, found by relaxing every link until none can be lowered; -1 where no links lead
- `parent-one-link-nearer`: each reached vertex other than the source names a parent that links to it and is one link nearer; the source and what it does not reach name none
- `side-by-the-rule`: every level is found from the side the rule names, from the frontier's size, its links, the links into vertices not yet reached, alpha and beta
- `link-counts-recount`: vertices, edges, source, vertices reached, the farthest distance, the links examined, the links a plain search examines and the bottom-up levels equal an independent count
- `level-trace-replays`: the events are the run step by step: each vertex when it is reached, in the order its level meets it, then the level with its side and cost; and the parents are those the events name

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled proofs, for a model of a graph as a list of links, that the certificate the package's check reads (the source at 0, no link that leads more than one farther, a parent one nearer for every other labelled vertex) is met only by the true distances, so it is met by one labelling at most, and that a level found top-down holds the same vertices as the level found bottom-up. Nothing proves that algorithm.rhai computes this model, nor its queue, its counters or the rule with alpha and beta, nor that the JavaScript oracle does; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants.

## Teaching notes

Ask the class who has already heard the news. While few have, it is quicker for those few to tell
the others; once most have, it is quicker for the rest to ask the first person they meet. Then ask
who may count as an answer: someone who heard in this very round is a step too far, which is why a
vertex accepts only a neighbour from the frontier. Last, let the class draw a graph on which asking
costs more than telling.

## Accessibility

The picture names its state in text: how many steps are shown, how many vertices are reached, how
many levels are finished and how many links were examined. Each vertex says its distance and each
finished level its side and cost, and an arrow up or down tells the sides apart without colour.
Every step has a caption, so a screen reader can follow the run. The Step slider moves with the
arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"alpha":14,"beta":24,"links":[[1,2,3],[0,4,5,6],[0,5,7,8],[0,1,2,9],[0,1,2,3,10],[0,1,2,3,4],[0,1,2,3,11],[0,1,2,3,6],[0,1,2,3,12],[0,1,2,3,13],[0,4,11],[0,6,10],[0,8,14],[0,9,12],[0,12,13],[0,14]],"source":0}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.direction-optimizing-bfs) · [its plate](https://korczis.github.io/algoglyph/#/p/direction-optimizing-bfs) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/direction-optimizing-bfs?file=algorithms%2Fdirection-optimizing-bfs%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"alpha":14,"beta":24,"links":[[1,2,3],[0,4,5,6],[0,5,7,8],[0,1,2,9],[0,1,2,3,10],[0,1,2,3,4],[0,1,2,3,11],[0,1,2,3,6],[0,1,2,3,12],[0,1,2,3,13],[0,4,11],[0,6,10],[0,8,14],[0,9,12],[0,12,13],[0,14]],"source":0}' \| just capabilities invoke algoglyph.direction-optimizing-bfs -` |
| HTTP | `POST /capabilities/algoglyph.direction-optimizing-bfs/invoke` (`just capabilities http`) |
| MCP | `algoglyph_direction-optimizing-bfs` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:abf600341066583c3468b6d2d120325b1d60f43f4dc8170828f317b37f3ce11a` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/direction-optimizing-bfs/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:db51220d61996bb55a8eedbd3c115a352b113c552d32aef72245181a421719ae` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
