---
schema: algoglyph.i18n/v1
id: path-compression
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A find walks up a long way, reaches the root, and forgets everything it saw. The next find from the same
place walks it all again. Writing down at each site what was just found out, where the root is, costs one
more walk and spares all the later ones.

## steps

1. Climb from the site to its root.
2. Climb the same way once more, and make the root the parent of every site you pass.
3. Do both for each of the two sites of a connection.
4. If the roots differ, hang the tree with fewer sites under the other, and add up the sizes.

## complexity-interpretation

A single find may still climb lg n links. Over a whole run, though, the dear finds pay for the cheap ones
after them, and the average comes out at a number that never passes four for any input a computer can hold.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/path-compression) and run the request
below: site 3 is two links deep. Add the connection `[3,3]`, which joins nothing. Its first find climbs two
links, its second only one, and no site is deeper than one link afterwards.

```json input
{"sites":4,"pairs":[[0,1],[2,3],[0,2]]}
```

## teaching

Ask why a connection from a site to itself is useful here: it is a find and nothing else. The first broken
exercise shows that compression does not replace weighing. The second writes back what it read, which costs
the same and helps nobody.

## accessibility

The trace is a table with one row for each connection, and gives the roots and the counts as numbers. No
set is told apart by colour alone. The plate states the components, the height and the array accesses as
text, and its menu and sliders work from the keyboard.

## objective.flatten-the-way

Flatten every path a find walks, so later finds from those sites take one step.

## objective.at-most-four

Read the amortised bound of weighting with compression: α(n), at most four in practice.

## misconception.dear-now-cheap-later

Compression makes a find cheaper; the find that does it costs three times as much for each link, and the
later ones gain.

## misconception.only-the-passed-move

After one find the whole tree is flat; only the sites it passed move, and the others stay as deep as they
were or come up with them.

## misconception.nobody-changes-sets

Pointing sites at the root changes who is connected; every site keeps the root it had.
