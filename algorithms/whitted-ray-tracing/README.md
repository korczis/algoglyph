---
id: whitted-ray-tracing
title: Recursive ray tracing
taxonomy: rendering/ray-tracing
status: live
engine: custom
schema: algoglyph.entry/v2
tags:
  - ray tracing
  - recursion
  - reflection
  - refraction
  - Fresnel
  - total internal reflection
  - 3D
complexity: up to 2^(d+1) − 1 reflected and refracted rays a pixel at depth limit d, plus a shadow ray a light at every hit
interaction: Drag to orbit the camera; the pose is in the link.
sources:
  - { id: whitted-1980, purpose: algorithm-reference }
  - { id: schlick-1994, purpose: implementation }
  - { id: pharr-pbrt-4, ref: 'Chapter 9: Reflection Models (specular reflection and transmission)', purpose: further-reading }
relations:
  - { type: uses, target: ray-casting-bvh, reason: "Every ray of the tree, primary, shadow, reflected or refracted, is a ray cast for its nearest surface." }
  - { type: compares_with, target: path-tracing, reason: "Whitted follows only the mirror directions and the lights; path tracing samples every direction and so finds soft shadows, colour bleeding and caustics." }
pedagogy:
  difficulty: intermediate
  objectives:
    - "Watch the depth limit build the picture: at 0 the mirrors and the glass are black but for their highlights, each bounce adds a reflection of a reflection."
    - Count the rays of each kind and see the tree of one pixel grow where glass splits every ray in two.
    - Turn the index of refraction and watch total internal reflection appear inside the glass, counted.
    - In the hall of mirrors, read the deepest bounce reach the depth limit, the ray cut and never finished.
  prerequisites:
    - ray-casting-bvh
  misconceptions:
    - "Glass is not simply see-through: at a grazing angle almost everything is reflected, which Schlick's approximation of the Fresnel equations gives."
    - "A ray trapped between two mirrors is not traced forever: the depth limit cuts it, and what it would have added is missing from the picture."
    - "Light refracted into a glass ball never totally reflects inside it, however high the index: a chord of a sphere meets the surface at the same angle at both ends, so the ray leaves at the angle it entered. The glass cube does trap light, counted by the readout."
    - "A higher index does not simply trap more light. Its critical angle is smaller, but more of the light is reflected before it enters (Schlick's R0 is 17 % at 2.42 against 4 % at 1.5), and what enters is bent towards the normal, so it meets the opposite face nearly head-on. The readout of total internal reflections in the classic scene peaks near 1.5 and falls towards the index of diamond."
algorithm:
  paradigm: divide-and-conquer
  properties: { deterministic: true }
  limitations:
    - "Lights are points with no fall-off, so shadows are hard and a lit surface is as bright at any distance."
    - "A shadow ray treats glass as opaque: light does not pass through the glass ball to the floor, so there is no caustic; path tracing finds one."
    - "Only mirror directions are followed: no soft reflections, no light bounced between diffuse surfaces beyond a constant ambient term."
bounds:
  model: rays a pixel sample, as the readout counts them
  best: '1, a primary ray that meets the sky'
  average: '1 + (lights × diffuse hits) + the reflected and refracted rays of the tree, a few for this scene'
  worst: '2^(d+1) − 1 reflected and refracted rays when every hit is glass, each with a shadow ray to each light'
claims:
  - id: depth-zero-spawns-nothing
    statement: >-
      At depth limit 0 no reflected or refracted ray is spawned: every hit on a mirror or glass
      is cut, so the reflection rays number exactly 0.
    readout: reflection rays
    expect: { range: [0, 0] }
    setup:
      params: { depth: 0, spp: 1, res: 4 }
  - id: depth-zero-refraction
    statement: >-
      And the refraction rays, at depth limit 0, number exactly 0 too.
    readout: refraction rays
    expect: { range: [0, 0] }
    setup:
      params: { depth: 0, spp: 1, res: 4 }
  - id: no-total-internal-reflection-at-index-1
    statement: >-
      Total internal reflection needs light leaving a denser medium beyond the critical angle,
      sin θ_c = 1/n. At n = 1 there is no denser medium and no critical angle: the count is 0.
    readout: total internal reflections
    expect: { range: [0, 0] }
    setup:
      params: { ior: 1, spp: 1, res: 4 }
  - id: hall-of-mirrors-reaches-the-limit
    statement: >-
      Between two parallel mirrors a ray square to them returns to the same line forever, so the
      deepest bounce reached is the depth limit itself, 6 of 6.
    readout: deepest bounce reached
    expect: { range: [6, 6] }
    setup:
      params: { scene: mirrors, depth: 6, spp: 1, res: 4, azimuth: 90, elevation: 0 }
experiments:
  - { id: casting, title: Depth 0, params: { depth: 0 }, observe: "Ray casting with shadows: the mirror and the glass show only their highlights." }
  - { id: deep, title: Depth 8, params: { depth: 8, view: cost }, observe: "The heat map lights up inside the glass ball, where every hit splits a ray in two." }
  - { id: mirrors, title: Hall of mirrors, params: { scene: mirrors, depth: 10 }, observe: "Copies of the room recede, one per bounce, and stop at the limit." }
  - { id: diamond, title: Diamond, params: { scene: classic, ior: 2.42 }, observe: "At the index of diamond the glass sphere bends the floor's squares sharply and mirrors more of the room, yet the glass cube totally reflects fewer rays than at 1.5: compare the readout with the default scene." }
---

Rays that bounce: from each surface a ray goes to every light to test for shadow, a mirror
sends a reflected ray on, and glass splits each ray in two, reflected and refracted, until a
depth limit cuts the tree. Reflections of reflections, refraction through a ball, all from rays.

Whitted's 1980 paper turned ray casting into ray tracing: at the nearest hit of a ray the
colour is the light the surface sends straight back towards the ray, plus what a reflected ray
sees, times the surface's reflectance, plus what a transmitted ray sees, times its
transmittance. The two new rays are traced in exactly the same way, so the picture is the sum
over a tree of rays per pixel, and the depth limit says how deep the tree may grow.

A shadow ray goes from each hit to each point light that the surface faces; if it meets
anything before the light, that light adds nothing. Otherwise the surface takes Lambert's
cosine law of the light and a Phong highlight, the light reflected about the normal raised to a
power and compared with the direction to the eye.

At glass the ray bends by Snell's law, n₁ sin θ₁ = n₂ sin θ₂. Leaving the glass at more than
the critical angle there is no transmitted ray at all, and everything is reflected: total
internal reflection, counted by its own readout. It happens in the glass cube, where a ray
that came in through the top meets a side face beyond the critical angle, and never in a glass
ball: a chord of a sphere makes the same angle with the surface at both of its ends. Otherwise the split between reflection and
transmission follows the Fresnel equations, here in Schlick's approximation R = R₀ + (1 − R₀)(1 −
cos θ)⁵ with R₀ = ((n − 1)/(n + 1))².

The heat map shows how many rays each pixel's tree cost, on a logarithmic scale up to the
largest tree the depth limit allows. The readouts count each kind of ray and the rays the depth
limit cut, and the deepest bounce any ray reached.
