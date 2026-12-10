---
id: curved-spacetime
title: Curved Space Inside a Star
taxonomy: physics/relativity
status: live
engine: custom
schema: algoglyph.entry/v2
aliases:
  - excess radius
  - Schwarzschild interior solution
  - gravitational time dilation
  - Tolman–Oppenheimer–Volkoff equation
sources:
  - id: feynman-lectures
    ref: 'Vol. II, ch. 42 (curved space: the excess radius of a sphere, geometry in space-time, gravity and the speed of clocks)'
    purpose: further-reading
  - id: schwarzschild-1916-interior
    ref: 'The field inside a sphere of incompressible fluid: the spatial metric, the pressure and the clock rate in closed form'
    purpose: algorithm-reference
  - id: oppenheimer-volkoff-1939
    ref: 'The equation of hydrostatic equilibrium in general relativity, integrated here for uniform density'
    purpose: algorithm-reference
  - id: rindler-2006
    ref: 'Ch. 14 (the interior Schwarzschild solution and the Buchdahl bound)'
    purpose: further-reading
tags:
  - general relativity
  - curvature
  - quadrature
  - Runge–Kutta
complexity: O(steps), 64 Simpson intervals for the radius and two legs of 128 RK4 steps for the interior
interaction: One slider sets the star's compactness r_s/R from Earth's to just short of Buchdahl's limit; the other sets the sphere that is measured, as a share of the star's radius.
motivation: Measure a sphere's circumference inside a star and its radius from the centre, and the radius comes out longer than the circumference over 2π, by about G times the mass inside over 3c²; space there is curved, and the deeper clocks run slower.
relations:
  - type: compares_with
    target: kepler-orbits
    reason: There the curvature outside a mass shows only as the first-order correction 3GMh²/(c²r⁴) that turns a perihelion; here the full metric inside the mass is computed, and its curvature is read directly as an excess radius.
  - type: uses
    target: simpson-quadrature
    reason: The excess radius is the integral of the spatial metric's radial factor less one, computed by composite Simpson's rule, whose error falls as the fourth power of the interval.
pedagogy:
  difficulty: advanced
  objectives:
  - Read the curvature of space from inside, as Feynman's bug would, by comparing a sphere's measured radius with its circumference over 2π.
  - See that the excess radius is about G·m(r)/3c², and grows faster than that as the star becomes compact.
  - Integrate hydrostatic equilibrium in general relativity inward from the surface and see the clock at the centre slow, and the central pressure grow without bound as r_s/R approaches 8/9.
  misconceptions:
  - Curved space does not mean a curved path through flat space; it means distances measured inside the space do not obey Euclid, which a bug confined to it can find out for itself.
algorithm:
  paradigm: numerical-integration
bounds:
  model: a fixed count of quadrature and RK4 steps
  worst: 'O(steps); 64 Simpson intervals and 256 RK4 steps at every setting'
experiments:
  - id: earth
    title: The Earth
    params: { s: -8.86, r: 1 }
    observe: The Earth's radius exceeds its circumference over 2π by about 1.5 mm, r_s/6, and the clock at the centre lags one at infinity by about a part in a billion.
  - id: sun
    title: The Sun
    params: { s: -5.37, r: 1 }
    observe: The Sun, if it were uniform, would have an excess radius of half a kilometre; the ratio to G·M/3c² still differs from one only in the sixth digit.
  - id: white-dwarf
    title: A white dwarf
    params: { s: -3.29, r: 1 }
    observe: About Sirius B's compactness; its excess radius is about half a kilometre in under six thousand, and the clocks inside run slow by a few parts in ten thousand.
  - id: near-buchdahl
    title: Close to Buchdahl's limit
    params: { s: -0.06 }
    observe: The central pressure is eight times the energy density and the clock at the centre runs at under four hundredths of a distant clock's rate; at r_s/R = 8/9 the pressure would be infinite.
  - id: small-sphere
    title: A small sphere at the centre
    params: { r: 0.05 }
    observe: The excess of a small sphere is G·m(r)/3c² to within four parts in ten thousand even in a compact star, the leading term of its curvature.
claims:
  - id: excess-radius-is-the-closed-form
    statement: >-
      Simpson's rule over 64 intervals of the radial factor of the spatial metric gives the excess
      radius of the sphere at 0.73 R inside a star of r_s/R = 10^−0.5; it agrees with Schwarzschild's
      closed form r(asin(x)/x − 1), x = r√(r_s/R³), which no quadrature computes, within 8e−9, relative.
    readout: excess radius against the closed form, relative
    expect: { below: 8.0e-9 }
  - id: excess-radius-near-buchdahl
    statement: >-
      At r_s/R = 10^−0.06, measured at the surface, the metric's radial factor reaches 2.8 and the
      quadrature works hardest; it still agrees with the closed form within 1.8e−5, relative.
    readout: excess radius against the closed form, relative
    expect: { below: 1.8e-5 }
    setup:
      params: { s: -0.06, r: 1 }
  - id: excess-radius-is-feynman-gm-over-3c2
    statement: >-
      For a star as compact as the Earth the excess radius at its surface is G·M/3c², r_s/6, the
      leading term Feynman gives; the next term multiplies it by 1 + (9/20)·r_s/R, under a part in
      a billion here, so the computed ratio is 1 within 1e−8.
    readout: excess radius against G·m(r)/3c², ratio
    expect: { value: 1, tolerance: 1.0e-8 }
    setup:
      params: { s: -8.86, r: 1 }
  - id: central-pressure-is-the-closed-form
    statement: >-
      The Tolman–Oppenheimer–Volkoff equation, integrated inward from zero pressure at the surface
      by RK4, reaches the centre at the pressure of Schwarzschild's interior solution,
      (1 − √(1 − r_s/R))/(3√(1 − r_s/R) − 1) times ρc², within 1e−11, relative.
    readout: pressure at the centre against the closed form, relative
    expect: { below: 1.0e-11 }
  - id: central-pressure-near-buchdahl
    statement: >-
      Close to Buchdahl's limit the central pressure is eight times ρc² and rises steeply inward;
      the integration still agrees with the closed form within 1.6e−8, relative.
    readout: pressure at the centre against the closed form, relative
    expect: { below: 1.6e-8 }
    setup:
      params: { s: -0.06 }
  - id: central-clock-is-the-closed-form
    statement: >-
      Integrating dν/dr with the pressure, from the exterior's clock rate √(1 − r_s/R) at the surface,
      gives the clock at the centre; it agrees with the closed form (3√(1 − r_s/R) − 1)/2 within
      7e−13, relative.
    readout: clock rate at the centre against (3√(1 − r_s/R) − 1)/2, relative
    expect: { below: 7.0e-13 }
  - id: central-clock-near-buchdahl
    statement: >-
      Close to Buchdahl's limit the clock at the centre runs at under four hundredths of a distant
      one's rate, and the integration agrees with the closed form within 1.4e−8, relative.
    readout: clock rate at the centre against (3√(1 − r_s/R) − 1)/2, relative
    expect: { below: 1.4e-8 }
    setup:
      params: { s: -0.06 }
  - id: sphere-clock-near-buchdahl
    statement: >-
      At the measuring sphere, 0.73 R, the integrated clock rate agrees with the closed form
      (3√(1 − r_s/R) − √(1 − r_s r²/R³))/2 within 9e−10, relative, close to Buchdahl's limit.
    readout: clock rate at the measuring sphere against the closed form, relative
    expect: { below: 9.0e-10 }
    setup:
      params: { s: -0.06 }
---

A star of uniform density and the space inside it: a sphere's measured radius is longer than its circumference over 2π, and clocks run slower the deeper they sit.

Feynman asks how a bug living on a surface could tell that it is curved: by measuring. In flat space a circle's circumference is 2π times its radius. Inside a star, general relativity makes the radius, measured as a distance from the centre, longer than the circumference over 2π, by about G·m(r)/3c² for the mass m(r) inside; for the Earth that is a millimetre and a half. The plate computes it for a star of uniform density by integrating the radial factor of Schwarzschild's spatial metric, 1/√(1 − r_s r²/R³), and reads the result against the closed form, an arcsine: the slice through the star is a cap of a three-sphere. On the left it is drawn embedded as a surface, the cap inside and Flamm's paraboloid outside.

Time is curved too. Hydrostatic equilibrium in general relativity, the Tolman–Oppenheimer–Volkoff equation, holds the star up against its own weight; the plate integrates it inward from zero pressure at the surface, with the clock rate √g_tt alongside, and reads the pressure and clock at the centre against Schwarzschild's interior solution. As r_s/R approaches 8/9, Buchdahl's limit, the central pressure needed grows without bound; no static star of uniform density is more compact.

**A still.** A static star: the metric does not change in time, so it is solved once when the controls change and drawn as it stands, the embedded slice on the left and the clock rate and pressure on the right. Units have G = c = 1 and the star's radius R = 1; the density is uniform and the matter incompressible, as in Schwarzschild's solution.

**Data.** The plate takes no data of a reader's: a measured mass and radius would set the compactness, which the slider already does, and a tabulated equation of state is beyond a uniform star; reading one waits on the per-engine upload slices.
