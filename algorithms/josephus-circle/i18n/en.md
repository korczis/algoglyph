---
schema: algoglyph.i18n/v1
id: josephus-circle
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A counting-out game asks who is left when every M-th person leaves. The same circle stands behind
round-robin scheduling, where finished tasks leave a ring, and it is a first lesson in circular
linked lists: removing somebody is one relink, with no shifting of the others. It also shows how a
question about a long process can have a short answer, because a recurrence finds the survivor
without playing the game.

## steps

1. Link the people in a circle: each points to the next, and the last points to the first.
2. Stand just before person 1. Follow M − 1 links.
3. The next person leaves: point the person you stand on at the one after them.
4. Repeat from where you stand until one person points at themselves.

Every round removes one person, so the loop ends after N − 1 rounds.

## complexity-interpretation

The bound counts links followed: each of the N − 1 rounds follows M − 1 of them, whatever the numbers
turn out to be, so the best case and the worst case are the same. Doubling either number doubles the
work. The recurrence in the check needs only N − 1 additions and remainders, but it names the
survivor alone and says nothing of the order.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/josephus-circle), choose
**Step** and run the reference request below: person 5 leaves first and person 8 stays. Then set
`every` to 2 and try 8, 9, 10 and 11 people: the survivor is 1, 3, 5 and 7. At 16 people it is 1 again.

```json input
{"people":9,"every":5}
```

## teaching

Play it with a class before showing the code, and let the learners write down the survivor for M = 2
and 1 to 16 people: the pattern of odd numbers that starts again at each power of two is theirs to
find. The first broken exercise counts one link too many, a common slip, since the count includes the
person it ends on. Lean proves the recurrence and the pattern for M = 2 for its own model; the script
itself is checked by the tests and the oracle.

## accessibility

The order is a list of numbers in the result, so a screen reader can follow who leaves and when. In
the picture chords join each person removed to the next, and the ring marks the person the count
stands on; the colours only repeat the order that the list gives. The Step slider moves with the
arrow keys.

## objective.one-relink

Remove every M-th person from a circular linked list with one relink each.

## objective.closed-form

Check the simulation against the closed form for M = 2.

## misconception.near-the-end

The survivor is always near the end of the circle; for M = 2 and a power of two it is the first person.

## misconception.whole-elimination

Finding the survivor needs the whole elimination; a recurrence on the number of people gives it in N - 1 steps.
