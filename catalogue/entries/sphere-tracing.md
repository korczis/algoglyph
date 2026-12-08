---
id: sphere-tracing
title: Sphere tracing of distance fields
taxonomy: rendering/ray-marching
status: live
engine: custom
schema: algoglyph.entry/v2
tags:
  - sphere tracing
  - ray marching
  - signed distance field
  - implicit surface
  - fractal
  - Mandelbulb
  - Menger sponge
  - 3D
complexity: steps a ray set by how close it passes to the surface; at most the step limit
interaction: Drag to orbit the camera; the pose is in the link.
sources:
  - { id: hart-1996-sphere-tracing, purpose: algorithm-reference }
  - { id: pharr-pbrt-4, ref: 'Chapter 6: Shapes', purpose: further-reading }
relations:
  - { type: compares_with, target: ray-casting-bvh, reason: "Both find the nearest surface along a ray: one solves for the intersection with explicit triangles, the other steps through an implicit surface it never stores." }
  - { type: related_to, target: mandelbrot-julia, reason: "The Mandelbulb is a three-dimensional analogue of the Mandelbrot set's iteration z → zⁿ + c, in spherical coordinates." }
pedagogy:
  difficulty: intermediate
  objectives:
    - See why stepping by the distance to the nearest surface can never step through it, and why the steps shrink as a ray grazes an edge.
    - Read the step heat map, the cost concentrated along silhouettes and inside the fractal's crevices.
    - Lower the step limit and watch rays cut before they reach the surface, counted.
    - Check the hit fraction of one sphere against the area of its silhouette computed by hand.
  prerequisites:
    - ray-casting-bvh
  misconceptions:
    - "Sphere tracing does not need the exact distance: any bound that never overestimates it (a Lipschitz bound of 1) is safe, which is all the fractals' estimates are."
    - "A ray that grazes a surface takes many small steps however far it then goes: the cost is at the edges, not on the faces."
algorithm:
  paradigm: iterative-refinement
  properties: { deterministic: true }
  limitations:
    - "The fractals' distance estimates are bounds, not distances, so their surfaces are as thin as ε: lower ε and more of the dust appears, at more steps."
    - "Shadows are soft by the k·f/t penumbra of a march towards a directional sun, an approximation, not the integral over an area light."
bounds:
  model: distance evaluations a primary ray, as the readout counts its steps
  best: '1, when the first step lands within ε (a ray straight at a sphere)'
  average: 'tens of steps for these scenes; many more along silhouettes'
  worst: 'the step limit, for a ray that creeps along a surface without reaching it'
claims:
  - id: sphere-silhouette-area
    statement: >-
      A unit sphere seen from distance 4 subtends a cone of half-angle asin(1/4); on the film
      (200 × 125 pixels at a 40° vertical field) its silhouette is a circle of radius
      tan(asin(1/4))/tan(20°) · 62.5 = 44.34 pixels, area π·44.34² = 6176.5 pixels, 24.70 % of
      the film. A pixel centre is inside when it lies within the circle, so the count lies
      between the circles of radius 44.34 ∓ √2/2: 23.92 % to 25.50 %.
    readout: primary rays that hit
    expect: { range: [23.9, 25.5] }
    setup:
      params: { scene: sphere, spp: 1, res: 4, shadows: false, ao: false }
experiments:
  - { id: blobs, title: Smooth blobs, params: { scene: blobs, smooth: 0.6 }, observe: "The spheres melt into one surface where their smooth minimum overlaps." }
  - { id: steps, title: Where the steps go, params: { scene: menger, view: steps }, observe: "The cost lights up along every edge and inside the holes." }
  - { id: cut, title: Too few steps, params: { scene: mandelbulb, steps: 24 }, observe: "Rays cut before they arrive leave the fractal ragged and see-through." }
  - { id: bulb, title: Mandelbulb, params: { scene: mandelbulb, power: 8, iterations: 8 }, observe: "The power-8 Mandelbulb, its bulbs repeating at every scale the iterations resolve." }
---

A surface given by a formula for its distance, stepped along by that distance: each step is as
long as the empty ball around the current point, so the ray can never pass through the surface,
and it slows to a crawl only where it grazes one. Smooth blobs, a Menger sponge and the
Mandelbulb, none of them made of triangles.

Hart's sphere tracing needs only a function that never overestimates the distance from a point
to the surface. From the eye the ray advances by that distance: nothing can lie within it, so
the step is safe, and near a surface the steps shrink towards it. The ray has hit when the
distance falls below ε, has left the scene when it passes the far limit, and is cut when it uses
up the step limit first.

Distances combine. The union of two shapes is the smaller of their distances; a polynomial
smooth minimum blends them over a radius k, which melts the blobs into each other. The Menger
sponge is a box with crossed square holes cut at every level, a third the size each time. The
Mandelbulb iterates z → zⁿ + c in spherical coordinates, and its distance estimate, half of r
log r over the derivative, is a bound, not a distance, which is all sphere tracing asks.

The normal is the gradient of the distance, from four evaluations on a tetrahedron. The shadow
marches towards the sun and keeps the nearest miss, k·f/t, which darkens points the sun barely
clears into a penumbra; ambient occlusion compares the distance with the step taken along the
normal. Every evaluation is counted, and the heat map shows the steps of each primary ray up to
the step limit.
