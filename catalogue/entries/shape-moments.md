---
id: shape-moments
title: Centroids and Moments of Plane Shapes
taxonomy: physics/mechanics
status: live
engine: custom
schema: algoglyph.entry/v2
aliases:
  - centre of mass of a lamina
  - second moment of area
  - polar moment of inertia
  - parallel-axis theorem
sources:
  - id: feynman-lectures
    ref: 'Vol. I, ch. 19 (centre of mass and moment of inertia: the rod, the rectangle and the disc, and the parallel-axis theorem)'
    purpose: further-reading
tags:
  - centroid
  - moment of inertia
  - Green's theorem
  - parallel-axis theorem
  - polygon
complexity: O(n) per setting for an n-sided polygon, three passes over the edges, and three more at 2n sides for the round shapes
interaction: The menu picks the shape; its sliders size it and, for the round ones, set the sides of the polygon that draws them; the last three turn the shape about the origin and place the pivot.
motivation: Where a flat plate balances, and how hard it is to spin about an axis through it, are two integrals over its area; for a polygon both can be done exactly, edge by edge, and the textbook formulas for rectangles, triangles and discs fall out of them.
relations:
  - type: related_to
    target: spinning-bodies
    reason: That plate spins a body whose three principal moments it is given or finds by Jacobi rotations; here the moments of a flat plate of unit density are integrated from its outline, the two principal axes in its plane drawn through the centroid.
  - type: related_to
    target: point-in-polygon
    reason: Both walk the polygon's edges once; there the parity of the edges a ray crosses decides inside, here each directed edge's cross product with its neighbour vertex weighs its share of the area, so a clockwise ring subtracts and a hole needs nothing more.
pedagogy:
  difficulty: intermediate
  objectives:
  - Integrate area, first and second moments over a polygon exactly, one edge at a time, by Green's theorem.
  - Recover the rectangle's A(w² + h²)/12, the triangle's bh³/36 and, as the sides grow, the disc's πR⁴/2.
  - Check the parallel-axis theorem J = J_c + A·d² against a moment integrated directly about the pivot.
  misconceptions:
  - The polar moment about the centroid is the smallest about any parallel axis; the moment is not least about an axis through the shape's edge or its heaviest-looking part.
  - A regular polygon of many sides is not a disc; its polar moment falls short of πR⁴/2 by a fraction (2π/n)²/3, which vanishes only as n grows.
algorithm:
  paradigm: numerical-integration
bounds:
  model: edges of the polygon
  worst: 'O(n) per pass; at most 2,048 edges a ring, two rings, six passes'
experiments:
  - id: square
    title: A square
    params: { shape: rectangle, width: 2, height: 2, rotation: 0 }
    observe: The two principal moments are equal, so every axis through the centroid is principal and the cross drawn there has equal arms.
  - id: obtuse-triangle
    title: An obtuse triangle
    params: { shape: triangle, apex: -0.5 }
    observe: The apex leans past the base's start, the centroid still sits a third of the way up, and the principal axes tilt away from the base.
  - id: triangle-of-sides
    title: A disc drawn with three sides
    params: { shape: disc, sides: 3 }
    observe: The polygon is the inscribed triangle and its polar moment falls short of the disc's by four fifths; the measured order of the approach is not yet 2.
  - id: many-sides
    title: A disc drawn with 1,024 sides
    params: { shape: disc, sides: 1024 }
    observe: The shortfall is down to about 1e−5, and doubling the sides again divides it by 4.
  - id: thin-ring
    title: A thin ring
    params: { shape: annulus, inner: 0.9 }
    observe: Nearly all the area sits at the rim, so the radius of gyration is close to the radius, unlike the disc's R/√2.
  - id: far-pivot
    title: A far pivot
    params: { pivot: 5 }
    observe: The moment about the pivot is dominated by A·d², the shape's own J_c a small part of it.
claims:
  - id: rectangle-polar-moment
    statement: >-
      The 3 m by 1.5 m rectangle, its corner at (1, 0.5) m and turned 30° about the origin, has the
      polar moment
      A·(w² + h²)/12 about its centroid; the polygon's integral matches it within 1e−12, relative.
    readout: polar moment about the centroid against the closed form, relative
    expect: { below: 1.0e-12 }
  - id: rectangle-axis-along-the-base
    statement: >-
      About the centroidal axis along its base, turned with it, the rectangle's moment is w·h³/12,
      within 1e−12 relative.
    readout: moment about the centroidal axis along the base against the closed form, relative
    expect: { below: 1.0e-12 }
  - id: rectangle-parallel-axis
    statement: >-
      Integrated directly about a pivot 2 m from the centroid, the polar moment equals J_c + A·d²
      within 1e−12 relative: the parallel-axis theorem, from two separate integrals.
    readout: polar moment about the pivot, direct against J_c + A·d², relative
    expect: { below: 1.0e-12 }
  - id: triangle-centroid
    statement: >-
      The triangle's centroid is the mean of its three vertices; the polygon's ∫x dA/A and
      ∫y dA/A put it there within 1e−12 of the square root of the area.
    readout: centroid against the closed form, distance over √area
    expect: { below: 1.0e-12 }
    setup:
      params: { shape: triangle }
  - id: triangle-axis-along-the-base
    statement: >-
      About the centroidal axis parallel to its base, a triangle's moment is b·h³/36 wherever its
      apex stands; the polygon's matches within 1e−12 relative.
    readout: moment about the centroidal axis along the base against the closed form, relative
    expect: { below: 1.0e-12 }
    setup:
      params: { shape: triangle }
  - id: obtuse-triangle-polar-moment
    statement: >-
      With its apex half a base behind the base's start, the obtuse triangle's polar moment about
      the centroid is A·(a² + b² + c²)/36 over its three sides, within 1e−12 relative.
    readout: polar moment about the centroid against the closed form, relative
    expect: { below: 1.0e-12 }
    setup:
      params: { shape: triangle, apex: -0.5 }
  - id: disc-polygon-is-exact
    statement: >-
      The regular 64-gon of circumradius R has the polar moment (n·R⁴/12)·sin(2π/n)·(2 + cos(2π/n))
      exactly; the integral over its edges matches within 1e−12 relative.
    readout: polar moment about the centroid against the closed form, relative
    expect: { below: 1.0e-12 }
    setup:
      params: { shape: disc }
  - id: disc-shortfall
    statement: >-
      The 64-gon falls short of the disc's πR⁴/2 by 1 − (n/6π)·sin(2π/n)·(2 + cos(2π/n)), which is
      0.00320812093, and the polygon's integral gives that shortfall within 1e−10.
    readout: polar moment against the round shape's, relative
    expect: { value: 0.00320812093, tolerance: 1.0e-10 }
    setup:
      params: { shape: disc }
  - id: disc-approach-order-two
    statement: >-
      The shortfall is (2π/n)²/3 to leading order, so doubling the sides from 64 to 128 divides it
      by 4: the measured order is 2 within 0.002.
    readout: approach to the round shape, order measured from n and 2n sides
    expect: { value: 2, tolerance: 0.002 }
    setup:
      params: { shape: disc }
  - id: annulus-parallel-axis-at-the-heaviest-corner
    statement: >-
      At the heaviest setting, an annulus of two 1,024-sided rings with the pivot 5 m off, the
      direct moment about the pivot equals J_c + A·d² within 1e−12 relative.
    readout: polar moment about the pivot, direct against J_c + A·d², relative
    expect: { below: 1.0e-12 }
    setup:
      params: { shape: annulus, sides: 1024, pivot: 5 }
  - id: annulus-approach-order-two
    statement: >-
      Both rings of the annulus fall short of their circles by the same fraction, so the annulus's
      shortfall also falls as 1/n²: from 1,024 to 2,048 sides the measured order is 2 within 0.001.
    readout: approach to the round shape, order measured from n and 2n sides
    expect: { value: 2, tolerance: 0.001 }
    setup:
      params: { shape: annulus, sides: 1024 }
---

The centroid of a flat shape and its moments of inertia, integrated exactly over the polygon that draws it.

A plate of unit density balances at its centroid, (∫x dA, ∫y dA)/A, and resists being spun about an axis by its second moment, the integral of the squared distance from that axis. For a polygon both integrals can be done in closed form one edge at a time: Green's theorem turns each area integral into one around the boundary, and along a straight edge from (x₀, y₀) to (x₁, y₁) every one is a polynomial in the four coordinates times the edge's cross product x₀y₁ − x₁y₀. Summing the edges of a ring wound counter-clockwise gives the shape; a ring wound clockwise subtracts, which is how the annulus gets its hole.

Each shape has its formula from the controls, and the plate reads its integrals against it: the rectangle's polar moment A·(w² + h²)/12 and its moment about the axis along its base w·h³/12; the triangle's centroid at the mean of its vertices, b·h³/36 and A·(a² + b² + c²)/36; and for the round shapes, which are drawn as regular polygons, the polygon's own exact moment, then the disc's πR⁴/2, which it approaches as the sides double, at order 2. The pivot checks the parallel-axis theorem: the moment is integrated again directly about the pivot and compared with J_c + A·d².

**A still.** A shape and its integrals; nothing moves, and they are computed again only when a control changes.

**Data.** The plate takes no data of a reader's. A reader's polygon as a table of vertices would fit the integrals as they stand, but it has no closed form to be checked against, and reading one waits on the per-engine upload slices.
