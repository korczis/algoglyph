---
schema: algoglyph.i18n/v1
id: quick-find
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Are these two computers on one network, these two people related, these two pixels part of one spot? The
question comes back again and again while new connections keep arriving. The simplest answer is a label on
every site: equal labels, connected. Asking then costs nothing; what costs is keeping the labels right.

## steps

1. Give every site an id of its own.
2. For a connection, read the ids of its two sites. If they are equal, the two are connected already and nothing changes.
3. Otherwise go through every site there is, and give each that carries the first id the second one.
4. Take the next connection.

## complexity-interpretation

A question is one look at the array, however many sites there are. Every union of two sets reads the array
from end to end, so joining n sites into one takes about n² steps: ten times the sites, a hundred times the
work.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/quick-find) and run the request
below. The three connections move one, two and three sites, as the first set is always the one rewritten.
Turn each connection round, and only one site moves each time; the reads stay.

```json input
{"sites":4,"pairs":[[0,1],[1,2],[2,3]]}
```

## teaching

Hand out coloured cards, one colour each, and let the class carry out the connections: everyone of the
first colour changes. The first broken exercise recolours only the one who was called. The second keeps the
right answer and a wrong bill, which only a count of the work can notice.

## accessibility

The trace is a table with one row for each connection, and gives the roots and the counts as numbers. No
set is told apart by colour alone. The plate states the components, the height and the array accesses as
text, and its menu and sliders work from the keyboard.

## objective.one-look-dear-union

Answer connectivity queries with one array look-up, and see what unions cost for it.

## misconception.no-links-to-follow

A find has to follow links; here the id is the answer, and one look is all it takes.

## misconception.one-site-is-not-enough

Rewriting the id of the one site named is enough; every site that carries it has to move, or the set falls
apart.

## misconception.cheap-find-dear-whole

A cheap find makes the whole cheap; each union reads every site, however small the two sets are.
