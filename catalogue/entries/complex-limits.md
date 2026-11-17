---
id: complex-limits
title: Limits in the Complex Plane
taxonomy: numerics/arithmetic
status: live
engine: custom
schema: algoglyph.entry/v2
aliases:
  - (1 + z/n)ⁿ → e^z
  - Euler's formula
  - partial sums of a power series
  - radius of convergence
sources:
  - id: feynman-lectures
    ref: 'Vol. I, ch. 22 (algebra: powers, roots and logarithms computed by hand, complex numbers, and e^(iθ) = cos θ + i·sin θ)'
    purpose: further-reading
tags:
  - complex numbers
  - exponential
  - power series
  - rate of convergence
  - repeated squaring
complexity: O(k²) complex products for (1 + z/n)ⁿ at n = 2, 4, …, 2ᵏ by squaring; O(N) for N terms of a series
interaction: The menu picks the sequence; two sliders place z in the plane, its imaginary part in units of π, and the last sets how far the sequence runs.
motivation: The exponential of an imaginary number is defined by a limit, and watching (1 + iπ/n)ⁿ walk round to −1 as n doubles shows what the definition means; a power series walks to its sum the same way, faster, but only inside its circle of convergence.
relations:
  - type: related_to
    target: horner-evaluation
    reason: A partial sum of a power series is a polynomial in z; Horner's rule evaluates one in N products, and the term recurrence here builds all N + 1 sums along the way in as many.
  - type: related_to
    target: mandelbrot-julia
    reason: Both iterate in the complex plane and watch where the sequence goes; there the question is whether z² + c escapes, here how fast a convergent sequence closes on a limit known in closed form.
  - type: related_to
    target: lcr-network
    reason: That plate solves circuits at one frequency with phasors, each a complex amplitude times e^(iωt); the e^(iθ) it multiplies by is the limit drawn here as (1 + iθ/n)ⁿ.
pedagogy:
  difficulty: intermediate
  objectives:
  - See (1 + z/n)ⁿ approach e^z in the plane, and e^(iπ) come out as −1.
  - Measure the error of (1 + z/n)ⁿ falling as 1/n, with the leading coefficient |e^z|·|z|²/2.
  - See partial sums of a power series converge geometrically inside the radius of convergence, at the rate |z| for 1/(1 − z) and log(1 + z), and diverge outside it.
  misconceptions:
  - A series that converges at one z does not converge at every z; 1 + z + z² + … has the sum 1/(1 − z) only for |z| < 1, although 1/(1 − z) itself is finite everywhere but z = 1.
  - Converging slowly in n is not the same as being slow to compute; n = 2²⁰ costs (1 + z/n)ⁿ only 20 squarings, about as many products as the exponential series needs for the same six digits.
algorithm:
  paradigm: iterative-refinement
bounds:
  model: complex products
  worst: 'k(k + 1)/2 squarings for k doublings, at most 465 at k = 30; N products for N terms, at most 150'
experiments:
  - id: euler
    title: e^(iπ) = −1
    params: { sequence: compound, re: 0, im: 1, doublings: 12 }
    observe: The path starts at 1 + iπ and closes on −1, its distance halving at every doubling.
  - id: a-million
    title: A million in the compounding
    params: { sequence: compound, doublings: 20 }
    observe: At n = 2²⁰ the error is π²/2n ≈ 4.7e−6, still exactly the leading term.
  - id: rounding-wins
    title: Rounding takes over
    params: { sequence: compound, doublings: 30 }
    observe: Past about k = 24 the rounding of 1 + z/n, squared k times, matters more than the 1/n error, and the log graph stops falling as a straight line.
  - id: series-at-i-pi
    title: The exponential series at iπ
    params: { sequence: exp, re: 0, im: 1, terms: 30 }
    observe: The sums wander out to near 5 before the factorials win, then close on −1 faster than geometrically.
  - id: inside
    title: The geometric series inside its circle
    params: { sequence: geometric, re: 0.4, im: 0.15, terms: 30 }
    observe: Each partial sum steps a factor |z| ≈ 0.62 closer to 1/(1 − z), in a straight line on the log graph.
  - id: outside
    title: Outside the circle
    params: { sequence: geometric, re: 0.9, im: 0.15, terms: 30 }
    observe: With |z| just above 1 the sums spiral outward and the error ratio is above 1, while 1/(1 − z) is perfectly finite.
claims:
  - id: compound-order-one
    statement: >-
      (1 + z/n)ⁿ = e^z·(1 − z²/2n + O(1/n²)), so its distance to e^z halves as n doubles: at z = iπ
      from n = 2¹¹ to 2¹² the measured order in 1/n is 1 within 0.002.
    readout: order in 1/n, measured from the last two
    expect: { value: 1, tolerance: 0.002 }
  - id: compound-leading-term
    statement: >-
      At n = 2¹² the distance to e^(iπ) = −1 is the leading term |e^z|·|z|²/2n = π²/2n within 0.2 %.
    readout: distance against the leading term |e^z|·|z|²/2n
    expect: { value: 1, tolerance: 0.002 }
  - id: compound-leading-term-off-the-axis
    statement: >-
      Off the imaginary axis, at z = 2 + iπ, |e^z| = e² stretches the error, and the leading term
      |e^z|·|z|²/2n still accounts for it within 0.1 % at n = 2¹².
    readout: distance against the leading term |e^z|·|z|²/2n
    expect: { value: 1, tolerance: 0.001 }
    setup:
      params: { re: 2 }
  - id: euler-at-a-million
    statement: >-
      At n = 2²⁰ = 1,048,576 the sequence lies within 4.8e−6 of −1, the leading term π²/2n being
      4.706e−6.
    readout: distance of the last to the limit
    expect: { below: 4.8e-6 }
    setup:
      params: { doublings: 20 }
  - id: geometric-remainder-is-exact
    statement: >-
      The geometric series' error after N terms is exactly |z|^(N+1)/|1 − z|; at z = 0.4 + 0.15πi and
      30 terms the measured distance to 1/(1 − z) matches it within 1e−8, relative.
    readout: distance against |z|^(N+1)/|1 − z|, relative
    expect: { below: 1.0e-8 }
    setup:
      params: { sequence: geometric, re: 0.4, im: 0.15 }
  - id: geometric-rate-is-the-modulus
    statement: >-
      Inside the unit circle each term of the geometric series cuts the error by exactly |z|, the
      ratio of |z| to the radius of convergence: measured and predicted ratios agree within 1e−6.
    readout: error ratio of the last two partial sums, measured
    expect: { against: 'error ratio, as the remainder predicts', tolerance: 1.0e-6 }
    setup:
      params: { sequence: geometric, re: 0.4, im: 0.15 }
  - id: log-rate
    statement: >-
      The remainder of log(1 + z) leads with z^(N+1)/((N + 1)(1 + z)), so the error ratio tends to
      |z|·N/(N + 1); at 30 terms the measured ratio is that within 3e−4.
    readout: error ratio of the last two partial sums, measured
    expect: { against: 'error ratio, as the remainder predicts', tolerance: 3.0e-4 }
    setup:
      params: { sequence: log, re: 0.4, im: 0.15 }
  - id: exp-rate
    statement: >-
      The exponential series has no radius of convergence to stop it; its remainder leads with
      z^(N+1)/(N + 1)!, so the error ratio is near |z|/(N + 1), and at z = 1 + iπ/2 and 12 terms the
      measured ratio is that within 1e−3.
    readout: error ratio of the last two partial sums, measured
    expect: { against: 'error ratio, as the remainder predicts', tolerance: 1.0e-3 }
    setup:
      params: { sequence: exp, re: 1, im: 0.5, terms: 12 }
---

A sequence of complex numbers walking to its limit, drawn in the plane and on a log scale of its distance to the limit.

The first is (1 + z/n)ⁿ, which defines e^z. The plate computes it at n = 2, 4, 8, … by taking 1 + z/n and squaring it k times, the way logarithms were once tabled by hand: no exponential, sine or cosine is used. At z = iπ the points swing round towards −1, which is Euler's e^(iπ) = −1 approached as a limit. The error of (1 + z/n)ⁿ is e^z·z²/2n to leading order, so it halves at every doubling; the plate reads the measured order and the leading coefficient against that. At about k = 24 the rounding of 1 + z/n, compounded through k squarings, starts to grow faster than the error falls.

The others are partial sums of power series: Σ zᵏ/k! for e^z, Σ zᵏ for 1/(1 − z) and Σ (−1)^(k+1) zᵏ/k for log(1 + z), each term made from the one before. Inside the radius of convergence the error falls geometrically: for the geometric series by exactly |z| per term, its remainder being z^(N+1)/(1 − z); for the logarithm by a ratio tending to |z|; for the exponential, which converges everywhere, by a ratio near |z|/(N + 1) that keeps shrinking. Outside the unit circle the first two diverge, though the functions they sum are finite there.

Every limit and every predicted rate is computed from z alone, in closed form: e^z as e^x·(cos y + i·sin y), the principal logarithm from atan2 and the modulus.

**A still.** The whole sequence is drawn at once; nothing moves, and it is computed again only when a control changes.

**Data.** The plate takes no data of a reader's: its inputs are a point of the plane and a length, both controls, and a reader's own sequence would have no closed-form limit to be checked against.
