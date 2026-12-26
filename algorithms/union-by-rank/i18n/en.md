---
schema: algoglyph.i18n/v1
id: union-by-rank
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

To keep the ways of a forest short it is enough to know which of two trees is the deeper one. That is a
smaller number than how many sites a tree has, and it changes far less often: only when two equally deep
trees meet does the new one become deeper.

## steps

1. Let every site be its own parent, with rank zero.
2. For a connection, climb from each of its two sites to its root.
3. If the roots differ, hang the one of lower rank under the other. Nothing else changes.
4. On a tie, hang the second under the first and raise the rank of the first by one.

## complexity-interpretation

A root of rank r has won a tie r times, and each tie doubled the least number of sites it can stand over.
So no rank passes lg n: six bits hold every rank over four billion sites, where a size needs thirty-two.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/union-by-rank) and run the request
below. Three ties make rank 2 and a forest two links deep. Give it a fifth site and the connection `[0,4]`:
the rank stays, because a single site fits under the root without making the tree deeper.

```json input
{"sites":4,"pairs":[[0,1],[2,3],[0,2]]}
```

## teaching

Compare it with the weighted version on the same connections: the forests often agree, and the numbers at
the roots never mean the same. The first broken exercise turns the comparison round. The second never
promotes a root, so that every union looks like a tie and nothing keeps the forest low.

## accessibility

The trace is a table with one row for each connection, and gives the roots and the counts as numbers. No
set is told apart by colour alone. The plate states the components, the height and the array accesses as
text, and its menu and sliders work from the keyboard.

## objective.who-survives

Link two trees by rank and say which root survives and when a rank grows.

## objective.two-to-the-rank

Follow the argument: a root of rank r holds at least 2^r sites, so no rank exceeds lg n.

## objective.pair-the-equals

Build the worst case, balanced pairing, and read its height off the plate.

## misconception.not-a-count-of-sites

A rank counts the sites of a tree; it counts how many ties its root has won, which is how deep the tree is
while finds change nothing.

## misconception.grows-on-a-tie-alone

The rank of the root that stays always grows; it grows on a tie alone, for a lower tree fits under it
without making it deeper.

## misconception.below-a-root-forgotten

Ranks have to be kept up to date below the roots; a site that went under is never asked for its rank again.
