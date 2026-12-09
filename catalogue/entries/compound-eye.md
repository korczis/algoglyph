---
id: compound-eye
title: How Big Should a Facet Be?
taxonomy: physics/optics
status: live
engine: custom
schema: algoglyph.entry/v2
aliases:
  - compound eye
  - ommatidium size
  - diffraction-limited sampling
  - Airy disk of a facet
sources:
  - id: feynman-lectures
    ref: 'Vol. I, ch. 36 (mechanisms of seeing: the compound eye of the bee)'
    purpose: further-reading
  - id: barlow-1952
    ref: 'The facet sizes measured on insect eyes against √(λR), the honeybee among them'
    purpose: data
tags:
  - compound eye
  - diffraction
  - Airy pattern
  - optimisation
  - Bessel function
complexity: O(sizes × root steps × pupil nodes), 121 facet sizes and a golden-section refinement, each blur a 24-node pupil sum closed in on by regula falsi
interaction: The sliders set the eye's radius, the wavelength and a facet size of your own; the menus pick how the blur is measured and how it is combined with the spacing.
motivation: An insect's eye is a mosaic of tiny lenses, and how big each should be is a trade between two blurs that pull opposite ways; the best size, D ≈ √(λR), is a rare piece of biology that a line of optics predicts.
relations:
  - type: derived_from
    target: far-field-diffraction
    reason: A facet's blur is the far field of its circular opening, the Airy pattern whose first dark ring sits at 1.22 λ/D; here it is weighed against how far apart the facets point.
  - type: uses
    target: simpson-quadrature
    reason: The pupil's far field is a trapezoid sum over one period of a smooth periodic integrand, where the trapezoid rule converges faster than any power of the step and Simpson's correction would only add work.
pedagogy:
  difficulty: intermediate
  objectives:
  - See that the facets' spacing D/R grows with the facet while the diffraction blur cλ/D shrinks, so the finest angle the eye resolves is least in between.
  - Find the best facet, √(cλR), where the two are equal, and see it scale as the square root of both the eye's radius and the wavelength.
  - Measure the Airy constant c from the far field of a circular opening and match it with Bessel's first zero over π.
  misconceptions:
  - Smaller facets do not make a sharper eye without end; below √(λR) each facet's diffraction blur outgrows the gap between neighbours and the extra facets see nothing new.
algorithm:
  paradigm: search
bounds:
  model: a log-spaced sweep, a golden-section refinement, and a bracketed root per blur
  worst: '121 + about 175 blur measurements per change of the controls, each a few bracketing steps and about ten regula falsi steps of a 24-node sum'
experiments:
  - id: honeybee
    title: A honeybee's eye
    params: { radius: 3, lambda: 400 }
    observe: An eye a few millimetres across, seeing in blue and near ultraviolet, does best with facets a few tens of micrometres wide, close to the facets measured on a honeybee's eye.
  - id: tiny-eye
    title: A tiny eye
    params: { radius: 0.2, lambda: 300 }
    observe: A fifth of a millimetre of eye can do no better than facets about 8.6 µm wide, and its finest angle is coarse, about 3.5°.
  - id: half-intensity
    title: Blur as half intensity
    params: { criterion: fwhm }
    observe: Measured as the full width at half intensity the blur is about 1.03 λ/D instead of 1.22 λ/D, and the best facet shrinks by the square root of their ratio.
  - id: worse-of-the-two
    title: The worse of the two
    params: { combine: max }
    observe: Counting only the worse of the spacing and the blur puts the best facet exactly where the curves cross, the same size as the other rules give, with a sharp corner at the optimum.
  - id: big-facets
    title: Facets too big
    params: { facet: 150 }
    observe: Your facets are sharp, but the eye has few of them, so the angle it resolves is set by the coarse spacing, several times the best.
claims:
  - id: pupil-is-airy
    statement: >-
      The blur measured from the far field of a circular facet, the angle to its first dark ring
      times D/λ, is Bessel's first zero of J₁ over π, which the plate takes from J₁'s power series
      and never from the pupil; they agree within 1e−12.
    readout: pupil against Bessel's series, relative
    expect: { below: 1.0e-12 }
  - id: pupil-is-airy-at-half-intensity
    statement: >-
      Measured as the full width at half intensity, on a facet 150 µm across, the pupil's blur
      times D/λ matches twice the half-intensity point of 2J₁(u)/u over π within 1e−12.
    readout: pupil against Bessel's series, relative
    expect: { below: 1.0e-12 }
    setup:
      params: { criterion: fwhm, facet: 150 }
  - id: best-facet-is-the-square-root
    statement: >-
      Sweeping the facet size for the finest resolvable angle, with the blur measured from the
      pupil and the spacing D/R, finds the best facet at √(cλR) of the controls. A golden-section
      search on a smooth minimum resolves the place to about √ε ≈ 1.5e−8 of it; they agree within
      1e−7.
    readout: sweep against the closed form, relative
    expect: { below: 1.0e-7 }
  - id: best-facet-in-a-tiny-eye
    statement: >-
      At the smallest eye and the shortest wavelength, R = 0.2 mm and λ = 300 nm, the best facet is
      about 8.6 µm, and the sweep finds √(cλR) within 1e−7.
    readout: sweep against the closed form, relative
    expect: { below: 1.0e-7 }
    setup:
      params: { radius: 0.2, lambda: 300 }
  - id: best-facet-at-half-intensity-added
    statement: >-
      With the blur as the full width at half intensity and the spacing and blur added, on the
      largest eye at the longest wavelength, the sweep's best facet is √(cλR) with c ≈ 1.03 within
      1e−7.
    readout: sweep against the closed form, relative
    expect: { below: 1.0e-7 }
    setup:
      params: { criterion: fwhm, combine: sum, radius: 10, lambda: 700 }
  - id: best-facet-where-the-curves-cross
    statement: >-
      Counting only the worse of spacing and blur, the minimum is a corner where they cross, and
      the sweep finds it at √(cλR) within 1e−7.
    readout: sweep against the closed form, relative
    expect: { below: 1.0e-7 }
    setup:
      params: { combine: max }
  - id: blur-equals-spacing-at-the-best
    statement: >-
      At the sweep's best facet the measured blur equals the facets' spacing D/R taken from the
      controls, the condition that makes D ≈ √(λR); they agree within 1e−7.
    readout: blur against spacing at the best facet, relative
    expect: { below: 1.0e-7 }
  - id: finest-angle-is-closed-form
    statement: >-
      The finest angle the eye resolves, √2 · √(cλ/R) when spacing and blur combine in quadrature,
      is the sweep's least angle within 1e−11: at a smooth minimum the angle is far less sensitive
      than the place.
    readout: finest angle against its closed form, relative
    expect: { below: 1.0e-11 }
---

A compound eye resolves an angle no finer than its facets allow, and the plate finds the facet size that makes that angle least.

Each facet of an insect's eye is a tiny lens with a light-sensitive cell behind it, pointed a little away from its neighbours: on an eye of radius R, facets D wide point D/R apart, and that spacing is the coarsest the eye can sample the world. Making the facets smaller samples more finely, but a small opening diffracts: the light through a facet D wide spreads over an angle of about λ/D, more exactly cλ/D, with c the Airy constant of a circular opening. The two pull opposite ways, and the finest angle the eye can resolve is least where they balance, at D ≈ √(cλR).

The plate measures each facet's blur from the far field of its circular opening, a sum over strips of the disk, and bisects for the first dark ring or for half intensity. It sweeps the facet size from 1 µm to half a millimetre, combines the spacing and the blur by the rule you choose, and refines the best size by golden section. Three checks read it: the measured Airy constant against Bessel's first zero over π from J₁'s power series, the sweep's best facet against √(cλR) of the controls, and the finest angle against its closed form.

**A still.** Nothing in it moves: the sweep runs once when a control changes and is drawn as it stands, a section of the eye with your facets and their blur cones on the left, and the finest angle against the facet size on the right. The radius runs from 0.2 mm to 10 mm, the eyes of the smallest insects to those of the largest dragonflies, and the wavelength from 300 nm to 700 nm, from the near ultraviolet that bees see to red. Your facet runs from 2 µm to 200 µm, past both ends of the facets real eyes carry; the cost, under two milliseconds a sweep, sets none of these ends.

**Data.** The plate takes no data of a reader's: its inputs are three numbers, all on the sliders; a table of measured eyes would be a set of presets, and the honeybee is one.
