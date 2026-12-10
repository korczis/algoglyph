---
id: path-tracing
title: Path tracing
taxonomy: rendering/global-illumination
status: live
engine: custom
schema: algoglyph.entry/v2
tags:
  - path tracing
  - ray tracing
  - Monte Carlo
  - rendering equation
  - global illumination
  - Russian roulette
  - importance sampling
  - 3D
complexity: one path of up to B + 1 rays a sample, plus a shadow ray a light at each diffuse bounce; noise falls as 1/√samples
interaction: Drag to orbit the camera; the pose is in the link.
sources:
  - { id: kajiya-1986, purpose: algorithm-reference }
  - { id: pharr-pbrt-4, ref: 'Chapter 13: Light Transport I: Surface Reflection', purpose: implementation }
  - { id: schlick-1994, purpose: implementation }
relations:
  - { type: uses, target: ray-casting-bvh, reason: "Each step of a path, and each shadow ray towards the light, is a ray cast for its nearest surface." }
  - { type: related_to, target: pert-monte-carlo, reason: "Both estimate an expectation by the mean of random samples, its standard error shrinking as one over the square root of their number." }
pedagogy:
  difficulty: advanced
  objectives:
    - Watch an unbiased estimate converge, noisy at one sample a pixel, smooth by hundreds, and read the pixel noise fall as one over the square root of the samples.
    - Find what recursive ray tracing misses, light bounced from wall to wall (the red and green bleeding onto the floor), soft shadows under an area light, and the caustic under the glass ball.
    - Check the renderer against closed forms, the furnace and the inside of a glowing sphere, to the last printed digit.
    - Switch next event estimation and Russian roulette on and off, and see the mean stay while the noise and the cost change.
  prerequisites:
    - whitted-ray-tracing
  misconceptions:
    - "Russian roulette does not darken the picture: a surviving path is weighted by one over its chance of surviving, so the mean is unchanged and only the noise grows."
    - "The caustic under the glass ball is not a bug of the noise: light focused by the ball reaches the floor only along paths that hit the lamp after the glass, which next event estimation cannot aim for."
algorithm:
  paradigm: randomized
  properties: { deterministic: true }
  postconditions:
    - "The mean of a pixel's samples is an unbiased estimate of the radiance through it carried by paths of at most B bounces, with or without roulette and next event estimation."
    - "The same seed and controls draw the same random numbers in the same order, so a link reproduces the picture sample for sample."
  limitations:
    - "Surfaces are ideal: Lambertian diffuse, perfect mirrors and smooth glass; no rough metals, textures or participating media."
    - "Next event estimation is not combined with light hits by multiple importance sampling: after a diffuse bounce a lamp hit adds nothing, and the shadow ray carries the whole of the direct light."
    - "The bounce limit cuts every path at B bounces, so the picture misses the light of longer paths: a bias, which the inside scene's closed form includes exactly."
bounds:
  model: rays a path, as the readout counts them
  best: '1, a primary ray that meets nothing or the lamp, or ends on a black surface'
  average: 'about 1 + the mean bounces, plus one shadow ray a light at each diffuse bounce'
  worst: 'B + 1 rays and B shadow rays a light, at the bounce limit B'
claims:
  - id: white-furnace
    statement: >-
      The white furnace test: a sphere of albedo 1 in a uniform environment of radiance 1 reflects
      exactly what it receives, so every pixel, sphere or background, has radiance 1 and the
      sphere disappears. A cosine-weighted direction makes f·cos θ/pdf = ρ = 1 exactly and a ray
      leaving a convex sphere escapes, so every sample is exactly 1 and the mean is 1.00000.
    readout: mean radiance (luminance)
    expect: { range: [0.99999, 1.00001] }
    setup:
      params: { scene: furnace, albedo: 1, rr: false, spp: 2, res: 4 }
  - id: inside-a-glowing-sphere
    statement: >-
      Inside a closed sphere that emits 1 everywhere and reflects ρ = 0.5, a path collects 1 at
      its first hit and ρ more at each bounce, up to B = 8 bounces: L = 1 + ρ + … + ρ⁸ = (1 −
      ρ⁹)/(1 − ρ) = 1.99609375. Without roulette every path gathers exactly that.
    readout: mean radiance (luminance)
    expect: { range: [1.99609, 1.99610] }
    setup:
      params: { scene: inside, albedo: 0.5, bounces: 8, rr: false, spp: 1, res: 4 }
experiments:
  - { id: one, title: One sample, params: { spp: 1 }, observe: "A grainy picture whose mean is already right: each pixel is one random path." }
  - { id: no-nee, title: Without next event estimation, params: { nee: false, spp: 64 }, observe: "Light is found only when a path happens to hit the small lamp: far noisier for the same samples." }
  - { id: direct, title: Direct light only, params: { bounces: 1 }, observe: "No colour bleeding and a black ceiling: the light of the walls needs a second bounce." }
  - { id: furnace, title: Furnace, params: { scene: furnace, albedo: 1 }, observe: "The sphere vanishes into the light, the check every renderer should pass." }
---

Light followed backwards from the eye, one random path at a time: at every surface the path
picks a new direction by chance, until it escapes, is cut, or is ended by roulette. Average
enough paths and the noise gives way to soft shadows, colour bled from wall to wall and a
caustic focused by glass.

Kajiya's rendering equation says that the light leaving a point is what it emits plus the
integral, over every incoming direction, of incoming light times the surface's reflectance and
the cosine of the angle. Path tracing estimates that integral by Monte Carlo: one random
direction stands in for all of them, weighted by one over its probability, and the light coming
from that direction is estimated the same way, recursively, which makes a path.

At a diffuse surface the direction is drawn with probability proportional to the cosine, so the
weight is just the albedo; at a mirror the path reflects; at glass it reflects with the Fresnel
probability of Schlick's approximation and refracts otherwise. Next event estimation adds, at
each diffuse hit, the light of a random point of the lamp through a shadow ray, which finds a
small light far more often than chance; a lamp hit after a diffuse bounce is then not counted
again.

Russian roulette ends a path from bounce three on with probability 1 − (its largest colour
weight), at least 5 %, and divides the survivors by their chance of surviving. Every pixel is
the mean of its samples, and the readouts measure the image's mean luminance with its standard
error, and the pixels' relative standard error, which halves when the samples are quadrupled.

Two scenes have answers in closed form. In the furnace a sphere of albedo ρ in uniform light
of radiance 1 reflects exactly ρ; at ρ = 1 it vanishes. Inside a closed sphere that emits 1 and
reflects ρ, a path of B bounces gathers 1 + ρ + … + ρ^B, which the bounce limit cuts exactly.
