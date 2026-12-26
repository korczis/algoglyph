---
schema: algoglyph.i18n/v1
id: weighted-quick-union
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Joining two trees is one note, but the wrong choice of who goes under whom makes long ways. The remedy is a
single number at each root: how many sites stand below it. The smaller tree goes under, and that alone
keeps every way short, whatever the connections.

## steps

1. Let every site be its own parent, with a size of one.
2. For a connection, climb from each of its two sites to its root.
3. If the roots differ, compare their sizes and hang the root of the smaller tree under the other; on a tie, the second under the first.
4. Add the smaller size to the larger at the root that stays.

## complexity-interpretation

When a site sinks by one level, its tree has at least doubled, and that can happen only lg n times. A
thousand sites are at most nine links deep, a million at most nineteen.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/weighted-quick-union) and run the
request below. The same chain that quick-union turns into a path three links deep stays one link deep here.
For the deepest tree of four, join 0 with 1, 2 with 3, and then 0 with 2.

```json input
{"sites":4,"pairs":[[0,1],[1,2],[2,3]]}
```

## teaching

Ask how a site can end up ten links deep: ten times its tree went under one at least as large. The first
broken exercise turns the comparison round and builds the long path again. The second keeps wrong sizes, so
the damage shows in a later union and not in this one.

## accessibility

The trace is a table with one row for each connection, and gives the roots and the counts as numbers. No
set is told apart by colour alone. The plate states the components, the height and the array accesses as
text, and its menu and sliders work from the keyboard.

## objective.small-under-large

Bound every tree's height by linking the smaller tree under the larger.

## objective.double-to-sink

Follow the argument: a site goes one level deeper only when its tree at least doubles.

## misconception.compare-the-sites

The deeper tree has to stay on top; comparing the sites is enough to keep every way within lg n.

## misconception.not-always-flat

Weighing makes every tree flat; equal trees joined again and again still grow one level each time.

## misconception.only-roots-count

The sizes have to be kept at every site; only a root is ever asked for its size.
