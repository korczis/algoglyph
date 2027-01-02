---
schema: algoglyph.i18n/v1
id: bellman-ford
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A currency trader changes money along a chain of rates, a hybrid car regains charge downhill, a router
hears of distances only from its neighbours. In the first two a step can cost less than nothing, and
Dijkstra's method, which never looks back at a finished vertex, then gives wrong answers. Bellman and Ford
published the patient way in the 1950s: go over all edges again and again until nothing improves.

## steps

1. Give the source the distance 0 and leave the others without one.
2. Go through all edges in the given order. For each whose tail has a distance, see whether going over it reaches its head more cheaply.
3. If it does, lower the distance of the head and remember the tail as its parent.
4. When a whole round changes nothing, stop: the distances are final.
5. If round V still changes something, the source reaches a negative cycle. Walk the parents back from the last vertex changed to find it.

```math
d_v \leftarrow \min(d_v, d_u + w_{uv})
```

The edge from u to v with the weight w lowers the distance of its head when the way over it is cheaper.

## complexity-interpretation

Each round looks at up to E edges and there are at most V rounds, so doubling a graph makes the worst case
four times slower. The order of the edges decides how close you get: along the path all is done in one
round and a second one confirms it, against the path every round settles one more vertex.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/bellman-ford) and run the request
below. The edges of a path stand in the worst order, so it takes four rounds. Reverse the list and two are
enough. Then add the edge `[3,1,-3]`: the ring of the vertices 1, 2 and 3 now loses 1 with every turn, and
the answer names it.

```json input
{"vertices":4,"source":0,"edges":[[2,3,1],[1,2,1],[0,1,1]]}
```

## teaching

Let learners be vertices that shout their best distance to their neighbours once per round; the rounds
then need no explanation. The first broken exercise treats a gain as a cost and misses the cheap detour.
The second stops one round early, which looks harmless until the edges stand in the wrong order.

## accessibility

The trace is a table with one row per round: edges relaxed, vertices reached for the first time, and the
total decrease. A vertex out of reach has the distance null, never a colour alone. The plate states the
rounds, the reached vertices and the negative cycle as readouts in text, and its controls are sliders and
menus that work from the keyboard.

## objective.relax-until-nothing-changes

Relax every edge out of a reached vertex in rounds, and watch the distances fall round by round until a round changes nothing, which ends the rounds early.

## objective.why-v-minus-one

Explain why V − 1 rounds always suffice when no negative cycle is reachable, and why a V-th round that still improves a distance reveals one.

## objective.find-the-cycle

Find the negative cycle by walking parent edges back from the vertex the last round improved.

## misconception.negative-edge-negative-cycle

Negative edge weights do not by themselves make a negative cycle; the signed input has negative edges but, by construction, no negative cycle.

## misconception.always-v-minus-one

V − 1 rounds are always needed; the rounds end with the first that changes nothing, and a lucky order of the edges makes that the second.

## misconception.add-a-constant

Adding a constant to every weight removes the negative edges safely; it charges a path once per edge, so another path can become the shortest.
