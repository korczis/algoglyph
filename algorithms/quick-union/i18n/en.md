---
schema: algoglyph.i18n/v1
id: quick-union
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Relabelling a whole set for each connection is a lot of writing. What if a site only remembered one other
site of its set, and that one another, up to one that stands for all? Then joining two sets is a single
note: this one now belongs under that one.

## steps

1. Let every site be its own parent.
2. For a connection, climb from each of its two sites, parent by parent, to the site that is its own parent, the root.
3. If both climbs end at one root, the two are connected already.
4. Otherwise make the second root the parent of the first, and take the next connection.

## complexity-interpretation

A union writes once, but its two finds climb. How far depends on luck alone: with an unlucky order of
connections the forest is one long path, and a find from its far end passes every site.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/quick-union) and run the request
below. The forest is one path, three links deep. Add the connection `[0,3]` at the end: it joins nothing,
and its find from 0 climbs all three links.

```json input
{"sites":4,"pairs":[[0,1],[1,2],[2,3]]}
```

## teaching

Let everyone point at another person of the same group, and at themselves when they lead it. Joining two
groups is then one leader who points at the other. The first broken exercise lets the person called point,
not the leader, and part of the group is lost. The second points at the person called instead of their
leader; nobody is lost and the ways grow.

## accessibility

The trace is a table with one row for each connection, and gives the roots and the counts as numbers. No
set is told apart by colour alone. The plate states the components, the height and the array accesses as
text, and its menu and sliders work from the keyboard.

## objective.link-one-root

Make a union cheap by linking one root under the other.

## objective.a-single-path

See why nothing keeps the trees short: the chain input turns the forest into a single path.

## misconception.the-root-goes-under

The site named goes under the other; its root does, or the rest of its tree is cut off.

## misconception.one-write-is-not-all

A union costs one write, so the method is cheap; the two finds before it climb the trees, and nothing keeps
those short.

## misconception.deep-without-waste

A deep tree means many connections were wasted; the chain has no spare connection and is as deep as can be.
