---
schema: algoglyph.i18n/v1
id: metropolis-hastings
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Physicists wanted the average over all the ways in which particles can lie in a box. There are far too many to go
through, and most of them hardly ever occur. A walk that prefers the likely ones just as much as they are likely
turns the average over all into an average along the way.

## steps

1. Propose a neighbour with the first number.
2. Work out the flow there, weight here times chance to propose it, and the flow back.
3. If the flow back is at least as large, go. Else go when the second number is below the ratio of the two.
4. Count the state the walk is on, whether it moved or not.

```math
\alpha = \min \left( 1, \frac{w_j q_{ji}}{w_i q_{ij}} \right)
```

The chance α to go from the state i to its neighbour j is the flow back over the flow there, and at most
one. A flow is the weight w of a state times the chance q to propose the other from it.

## complexity-interpretation

A step costs two looks at the weights, however many states there are. The number of steps is another matter: it
grows with the time the walk needs to cross from one heavy region to another, and that can be very long.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/metropolis-hastings) and run the request
below, a ring of the weights 1, 2, 4 and 1. The first two steps go uphill and are taken. The third wants to go from
the weight 4 down to 1, has the chance 0.25, and its number 0.5 refuses it. After six steps the visits are 0, 3, 3
and 0. Set `right` to 0.75 and see how the chances change though the weights do not.

```json input
{"weights":[1,2,4,1],"right":0.5,"start":0,"uniforms":[0.25,0.5,0.25,0.75,0.25,0.5,0.75,0.25,0.75,0.75,0.25,0.125]}
```

## teaching

Put chairs in a ring with sweets on them, one to six each. A pupil walks by coin and die: up always, down only
when the die allows it. Let the class tally where the pupil stands after every throw and compare with the sweets.

## accessibility

The IDE shows the trace as a table, one row per step with where from, where to, the chance and whether it was
taken, and `visits` as a list of numbers, so nothing depends on colour. The Step slider moves through the steps
with the arrow keys.

## objective.chance-of-a-step

Work out the chance of a step from two weights and two proposal chances.

## objective.staying-counts

Explain why a step not taken still counts as a visit.

## objective.length-of-the-steps

Tell from the walk whether the longest step is too short or too long.

## misconception.climbs-and-stays

The walk does not climb to the top and stay; it goes down as often as the weights ask for.

## misconception.independent-draws

The visits are not independent draws; neighbours in the walk are alike, so many steps are worth few draws.

## misconception.taken-is-good

A high share of steps taken is not a good sign by itself; steps that are too short are nearly all taken and lead nowhere.
