---
id: particle-swarm
title: Particle swarm optimisation
taxonomy: numerics/optimisation
status: live
engine: stochastic
labs:
  - stochastic-search
sources:
  - id: practice-decisions
tags:
  - optimisation
  - swarm
complexity: "swarm size evaluations per iteration"
interaction: 'The Landscape menu picks the surface to search. The Particles slider shares the Evaluation budget among more searchers, so each takes fewer steps; one dot shows the best of a random search with the same budget.'
motivation: Decisions made under uncertainty, and checked afterwards, rest on it.
claims:
  - id: swarm-reaches-the-minimum-rastrigin
    statement: >-
      With 2,400 evaluations and 24 particles the swarm finds the global minimum 0 of Rastrigin's
      egg box: the gap printed to four decimals is 0.0000, so below 10⁻⁴ (the true gap below 5 ·
      10⁻⁵), at every seed of the fixed seed set 1–5.
    readout: Gap to the known minimum
    expect: { below: 0.0001 }
    setup:
      params: { landscape: rastrigin, budget: 2400, swarm: 24 }
      seeds: [1, 2, 3, 4, 5]
  - id: swarm-reaches-the-minimum-ackley
    statement: >-
      With 2,400 evaluations and 24 particles the swarm finds the global minimum 0 of Ackley's
      funnel: the gap printed to four decimals is 0.0000, so below 10⁻⁴ (the true gap below 5 ·
      10⁻⁵), at every seed of the fixed seed set 1–5.
    readout: Gap to the known minimum
    expect: { below: 0.0001 }
    setup:
      params: { landscape: ackley, budget: 2400, swarm: 24 }
      seeds: [1, 2, 3, 4, 5]
---

Particles pulled towards their own best and the swarm's best positions.

Each velocity keeps an inertia of 0.7298 and is pulled towards the particle's own best point and the swarm's best point with random strengths up to 1.49618 each, the constriction-equivalent coefficients of Clerc and Kennedy; velocities are clamped to a fifth of the domain. Faint dots are the personal bests, the bright dot the swarm's best, the short strokes each particle's last move.

The swarm spread, the mean distance of the particles from their centroid, falls as the swarm agrees on a basin. Uniform random search with the same number of evaluations is the baseline in the chart.

**Data.** The plate takes no data of a reader's. Its swarm evaluates a closed-form landscape at whatever point a particle reaches, and its gap is measured against that landscape's known minimum; a reader's table holds the objective only at the points they sampled, and a surface on a grid would be a matrix, a kind the site has no parser for (ADR 0010 lists the kinds that exist).
