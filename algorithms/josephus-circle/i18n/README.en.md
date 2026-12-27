---
# Derived by `node scripts/i18n.mjs --write` from algorithms/josephus-circle (i18n/*.md, algorithm.rhai, contract.json), algorithms/josephus-circle/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: josephus-circle
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Josephus problem

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/josephus-circle?file=algorithms%2Fjosephus-circle%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

People stand in a circle and every M-th one leaves until one is left. The people are nodes of a circular linked list kept as an array of next indices: counting follows M − 1 links, and the M-th person leaves by one relink of the person before.

## Motivation

A counting-out game asks who is left when every M-th person leaves. The same circle stands behind
round-robin scheduling, where finished tasks leave a ring, and it is a first lesson in circular
linked lists: removing somebody is one relink, with no shifting of the others. It also shows how a
question about a long process can have a short answer, because a recurrence finds the survivor
without playing the game.

## How it works

`order` lists the people in the order they left, and `survivor` is the one who stays. `links` is what the elimination cost, (N − 1)(M − 1) links in all.

### Step by step

1. Link the people in a circle: each points to the next, and the last points to the first.
2. Stand just before person 1. Follow M − 1 links.
3. The next person leaves: point the person you stand on at the one after them.
4. Repeat from where you stand until one person points at themselves.

Every round removes one person, so the loop ends after N − 1 rounds.

## Assumptions

- people and every are integers from 1 to 200, the package's declared bounds.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `every` | integer | `5` | from 1, to 200 |  |
| `people` | integer | `9` | from 1, to 200 |  |

## Output

| Field | Type |
|---|---|
| `links` | integer |
| `order` | list of integers |
| `removals` | integer |
| `survivor` | integer |

## Complexity

**(N − 1)(M − 1) link steps and N − 1 removals**

The bound counts links followed: each of the N − 1 rounds follows M − 1 of them, whatever the numbers
turn out to be, so the best case and the worst case are the same. Doubling either number doubles the
work. The recurrence in the check needs only N − 1 additions and remainders, but it names the
survivor alone and says nothing of the order.

## Learning objectives

- Remove every M-th person from a circular linked list with one relink each.
- Check the simulation against the closed form for M = 2.

## Common misconceptions

- The survivor is always near the end of the circle; for M = 2 and a power of two it is the first person.
- Finding the survivor needs the whole elimination; a recurrence on the number of people gives it in N - 1 steps.

## Exercises

- **count-one-more** · Follow one link more before each removal, so that every (M + 1)-th person leaves, then run it and read which properties the independent oracle names.
- **check-lies** · The same miscount with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/josephus-circle), choose
**Step** and run the reference request below: person 5 leaves first and person 8 stays. Then set
`every` to 2 and try 8, 9, 10 and 11 people: the survivor is 1, 3, 5 and 7. At 16 people it is 1 again.

```json input
{"people":9,"every":5}
```

## What the independent oracle checks

- `josephus-survivor-by-recurrence`: the survivor is the one the recurrence on the number of people names
- `josephus-order-replays`: the people leave in the order an array cut by index gives
- `josephus-everyone-once`: everyone is in the order once or is the survivor
- `josephus-work-counted`: N - 1 removals and (N - 1)(M - 1) links followed

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that the elimination on a list ends, that the person it leaves is the one the recurrence of the check names, for every circle and every count, and the closed form for M = 2, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model.

## Teaching notes

Play it with a class before showing the code, and let the learners write down the survivor for M = 2
and 1 to 16 people: the pattern of odd numbers that starts again at each power of two is theirs to
find. The first broken exercise counts one link too many, a common slip, since the count includes the
person it ends on. Lean proves the recurrence and the pattern for M = 2 for its own model; the script
itself is checked by the tests and the oracle.

## Accessibility

The order is a list of numbers in the result, so a screen reader can follow who leaves and when. In
the picture chords join each person removed to the next, and the ring marks the person the count
stands on; the colours only repeat the order that the list gives. The Step slider moves with the
arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"every":5,"people":9}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.josephus-circle) · [its plate](https://korczis.github.io/algoglyph/#/p/josephus-circle) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/josephus-circle?file=algorithms%2Fjosephus-circle%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"every":5,"people":9}' \| just capabilities invoke algoglyph.josephus-circle -` |
| HTTP | `POST /capabilities/algoglyph.josephus-circle/invoke` (`just capabilities http`) |
| MCP | `algoglyph_josephus-circle` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:f5d335415aa30b1a43615b409570401d409a02caaa6ca2d16d13421e43dbb229` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/josephus-circle/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:273d74e0e93ab6635d183337eacaa4e148fc76e9c4fee2e61649bf52de21a84b` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
