---
schema: algoglyph.i18n/v1
id: ownership-cycles
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Company A holds a share of B, B of C, and C of A. On paper each has an owner; in fact the ring owns
itself, its capital is counted more than once and nobody outside can tell who decides. Auditors and
investigators look for such rings among thousands of holdings, where no eye finds them on a chart.

## steps

1. Paint every company white.
2. Start at the first white company and paint it grey: it is on the way now being followed.
3. Examine its next holding. A white company there is entered and painted grey in turn.
4. A grey company there is on the way already: the holding closes a ring, read off the way back to it.
5. A company with no holding left is painted black and left.
6. When the way is empty, start again at the next white company.

A black company met again is no ring: it was finished, so it cannot lead back to the way.

## complexity-interpretation

Each company is entered once and each holding examined once, so the search is linear: `scans` is
always the number of holdings. Listing every ring would be another matter, as their number can grow
exponentially; this search lists one per closing holding, enough to say whether there is any.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/ownership-cycles) and run the
request below. One ring is listed, 1 and 2, and the last row of `steps` finds company 3 white. Add the
holding `[3,1]`: a second ring appears, and it shares two companies with the first.

```json input
{"vertices":4,"edges":[[0,1],[1,2],[2,1],[2,3]]}
```

## teaching

Give each learner a card with the companies theirs holds and let them walk the way with a string: the
string is the grey path. Two colours are the usual mistake, and a company with two owners then looks
like a ring. The first broken exercise finds only rings through the starting company, the second only
those reachable from company 0.

## accessibility

The trace is a table with one row per holding, and the colours are written as the words white, grey and
black. The plate also marks grey companies with a ring and black ones as filled, so colour is never the
only sign. The number of companies and the cross-holdings are sliders that move with the arrow keys.

## objective.three-colours

Colour the vertices white, grey and black as the depth-first search meets, enters and finishes them, an edge that reaches a grey vertex closing a cycle of companies owning each other.

## objective.read-off-the-stack

Read each cycle off the stack when its closing edge is met, and see every vertex on a found cycle marked at the end.

## objective.compare-inputs

Compare the ownership input, whose cross-holdings plant cycles, with the layered DAG input, which has none and reads acyclic.

## misconception.lists-every-cycle

DFS colouring does not list every cycle of the graph; it reports one cycle per back edge, so cycles that overlap can hide behind one report, and only the strong components group every company that lies on any cycle.

## misconception.met-twice-is-a-cycle

A company met a second time closes a cycle; only a grey one does, for a black one is finished and is merely held by two owners.

## misconception.one-search-is-enough

One search from the first company is enough; a cycle that no path from it reaches is found only because every white company starts a search.
