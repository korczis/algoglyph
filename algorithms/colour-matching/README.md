---
id: colour-matching
title: Colour Matching and Metamers
taxonomy: physics/optics
status: live
engine: custom
schema: algoglyph.entry/v2
aliases:
  - metamerism
  - CIE 1931 standard observer
  - tristimulus values
  - chromaticity diagram
  - colour matching functions
sources:
  - id: feynman-lectures
    ref: 'Vol. I, ch. 35 (colour vision: three numbers for every colour, and the matching of a colour by three lights, one of them sometimes on the other side)'
    purpose: further-reading
  - id: wyman-sloan-shirley-2013
    ref: 'eq. 4 and table 1, the multi-lobe piecewise Gaussian fit of the CIE 1931 2° observer; table 2, its squared errors against the 1 nm curves'
    purpose: data
  - id: abramowitz-stegun
    ref: '7.1.6 and 7.1.14 (erf as a series of positive terms, and erfc as Laplace''s continued fraction)'
    purpose: proof
tags:
  - colour
  - vision
  - metamer
  - XYZ
  - chromaticity
  - linear algebra
complexity: O(6001) per spectrum for its XYZ, O(27) for the 3×3 solve; per change, nothing per frame
interaction: Build a target spectrum from two lights, two boxes, a lit surface or equal energy, attach a measured one, or take one camera frame of a surface and match its mean colour; place three primaries; let the plate find the weights that match the target, or set them by hand.
motivation: Two lights can look exactly alike and share almost nothing in their spectra; seeing why takes three integrals and one linear solve, and it is the whole reason three primaries can paint a screen.
relations:
  - type: uses
    target: gaussian-elimination
    reason: 'Finding a metamer is a 3×3 linear system, M w = t, with the primaries'' XYZ as the columns of M; the plate solves it by elimination with partial pivoting, and checks the weights against Cramer''s rule.'
  - type: uses
    target: point-in-polygon
    reason: 'A primary''s weight is negative exactly when the target''s chromaticity lies outside the triangle of the primaries'' chromaticities; the plate decides inside or outside with the cross-product test for a triangle, never from the weights.'
pedagogy:
  difficulty: intermediate
  objectives:
    - Compute a spectrum's tristimulus values X, Y, Z as three integrals against the observer's colour-matching functions, and its chromaticity as X and Y over their sum.
    - Find the three weights of primaries that match a target by solving a 3×3 system, and see the matched mixture's spectrum differ from the target's everywhere while its XYZ agree.
    - Read a negative weight as a target outside the primaries' triangle, a colour no mixture of those three lights can show.
  misconceptions:
    - A colour is not a wavelength; a yellow from a single 580 nm line and a yellow from a red and a green light are one colour to the eye and two quite different spectra.
    - The CIE functions x̄, ȳ, z̄ are not the eye's three cone sensitivities; they are a linear transform of them, chosen so that none of the three is ever negative and ȳ is the eye's sense of brightness.
    - Matching XYZ does not mean matching for every observer or every illuminant; a metamer pair under one light can part under another.
  questions:
    - Why does a narrow cyan light at 500 nm need a negative amount of the red primary to be matched, and what does that mean at the matching bench?
    - Doubling one light of the target doubles its contribution to X, Y and Z. Which of the plate's readouts says that, and how small is it?
    - Where on the chromaticity diagram does a spectrum of equal energy at every wavelength land, and why there?
algorithm:
  paradigm: transform
  properties:
    deterministic: true
  limitations:
    - The observer is Wyman, Sloan and Shirley's fit, not the CIE table; its squared error against the 1 nm table is at most 2.0e−4, 6.4e−5 and 4.9e−4 for x̄, ȳ and z̄, so chromaticities differ from the table's in the third decimal.
bounds:
  model: three trapezoid sums of 6001 terms per spectrum, five spectra per change, and one 3×3 elimination
  worst: 'a measured spectrum of 2048 rows, sorted and interpolated onto the 6001 nodes, then the same sums'
experiments:
  - id: blue-and-orange
    title: Blue and orange matched by three primaries
    params: { target: lights, c1: 480, w1: 20, c2: 600, w2: 30, mix: 0.8 }
    observe: The solve finds three positive weights, and the mixture's spectrum, three bumps at 450, 530 and 620 nm, has the target's XYZ to sixteen digits though the two spectra differ by about half their power.
  - id: cyan-outside
    title: A narrow cyan light, outside the triangle
    params: { target: lights, c1: 500, w1: 8, mix: 0 }
    observe: The target's chromaticity lies outside the primaries' triangle and the red primary's weight comes out negative; the XYZ still match, but only with red added to the target's side.
  - id: equal-energy
    title: Equal energy lands at the white point
    params: { target: equal }
    observe: The spectrum flat at every wavelength has chromaticity within a few thousandths of (1/3, 1/3), where the CIE normalised the observer to put it; the fit's own lobes put it at (0.33294, 0.33367).
  - id: lit-surface
    title: A surface under illuminant A
    params: { target: lit, c1: 620, w1: 40, c2: 450, w2: 20, mix: 0.3 }
    observe: The warm light of Planck's 2856 K pulls the surface's chromaticity toward red; three primaries still match it.
  - id: by-hand
    title: Match by hand
    params: { match: manual, k1: 0.3, k2: 0.6, k3: 0.6 }
    observe: Move the three weights until the ring sits on the dot; the verdict turns to a match only when all three XYZ agree to a part in a thousand.
claims:
  - id: metamer-match
    statement: >-
      The solve's mixture of three primaries, integrated afresh through the observer, has the
      target's XYZ: the largest difference, over the size of the terms (the target's largest value
      plus each weight times its primary's), is rounding, below 1e−13.
    readout: mixture XYZ against the target's, over the terms' sizes
    expect: { below: 1.0e-13 }
  - id: metamer-match-outside
    statement: >-
      The same holds for a narrow cyan target that needs a negative weight: below 1e−13.
    readout: mixture XYZ against the target's, over the terms' sizes
    expect: { below: 1.0e-13 }
    setup:
      params: { target: lights, c1: 500, w1: 8, mix: 0 }
  - id: equal-energy-x
    statement: >-
      A spectrum of equal energy at every wavelength lands at x = 1/3, where the CIE's
      normalisation puts it, within the fit's accuracy band: its mean squared errors of 3.1e−5,
      7.1e−6 and 1.6e−5 over the 471 nodes of the 1 nm table bound each integral's error by 471
      times their root, and so x's by 0.0089.
    readout: target chromaticity x, y
    expect: { value: 0.333333, tolerance: 0.0089 }
    setup:
      params: { target: equal }
  - id: equal-energy-y
    statement: >-
      And y = 1/3 within the same band's bound for y, 0.0075.
    readout: target chromaticity x, y
    expect: { value: 0.333333, tolerance: 0.0075, number: 2 }
    setup:
      params: { target: equal }
  - id: equal-energy-lobe-areas
    statement: >-
      The equal-energy chromaticity, summed on the grid, meets the fit's own white point, the ratio
      of its lobes' areas a√(π/2)(1/γ + 1/δ) in closed form, within 1e−8: what the grid's ends at
      300 and 900 nm cut from ȳ's widest lobe.
    readout: target chromaticity against the lobes' areas
    expect: { below: 1.0e-8 }
    setup:
      params: { target: equal }
  - id: gaussian-light-erf
    statement: >-
      Two Gaussian lights' XYZ, summed on the grid, meet the closed form, each light times each
      half of each lobe a Gaussian on a half-line and so a value of erfc, within 1e−11 of the
      largest.
    readout: target XYZ against the closed form (erf)
    expect: { below: 1.0e-11 }
  - id: linearity-lights
    statement: >-
      Linearity: the XYZ of the two lights summed into one spectrum equal the sum of the two
      lights' XYZ, to rounding, below 1e−13 of the terms' sizes.
    readout: XYZ of the sum against the sum of XYZs, over their sizes
    expect: { below: 1.0e-13 }
  - id: linearity-lit
    statement: >-
      The same for a surface lit by illuminant A, the floor and the two bands each integrated
      alone: below 1e−13.
    readout: XYZ of the sum against the sum of XYZs, over their sizes
    expect: { below: 1.0e-13 }
    setup:
      params: { target: lit, c1: 620, w1: 40, c2: 450, w2: 20, mix: 0.3 }
  - id: weights-cramer
    statement: >-
      The elimination's weights meet Cramer's rule applied to the closed-form XYZ of the Gaussian
      primaries and lights, within 1e−9 of the largest weight.
    readout: weights against Cramer's rule on the closed forms
    expect: { below: 1.0e-9 }
  - id: negative-outside
    statement: >-
      A deep red light at 644 nm of spread 35 nm lies just outside the triangle of primaries at
      450, 530 and 620 nm, beyond its edge from blue to red, by the cross-product test on their
      closed-form chromaticities; the blue weight the solve finds is negative, by about a
      thousandth.
    readout: least weight
    expect: { below: 0 }
    setup:
      params: { target: lights, c1: 644, w1: 35, mix: 0 }
  - id: positive-inside
    statement: >-
      The default target of blue and orange lies inside the triangle by the same test, and every
      weight is positive.
    readout: least weight
    expect: { above: 0 }
  - id: signs-agree-outside
    statement: >-
      Just outside: a weight is negative exactly when the triangle test says outside, so the two
      disagree nowhere, though the weight is only a thousandth below zero.
    readout: weights' signs against the triangle test, disagreements
    expect: { value: 0 }
    setup:
      params: { target: lights, c1: 644, w1: 35, mix: 0 }
  - id: signs-agree-near-edge
    statement: >-
      Near an edge of the triangle, a light at 560 nm of spread 40 nm and half as much at
      430 nm: the signs and the triangle still agree.
    readout: weights' signs against the triangle test, disagreements
    expect: { value: 0 }
    setup:
      params: { target: lights, c1: 560, w1: 40, c2: 430, w2: 10, mix: 0.5 }
data:
  - id: spectrum
    title: Your measured spectrum
    kind: table
    accepts: [csv, json]
    columns:
      - { key: nm, unit: 'wavelength (nm)', min: 300, max: 900 }
      - { key: power, unit: 'spectral power, any unit per nm', min: 0, max: 1000000 }
    rows: { min: 2, max: 2048 }
    bytes: 65536
    replaces: target
    ignores: [c1, w1, c2, w2, mix]
    url_bytes: 1800
    note: The power is taken as a straight line between the rows, sorted by wavelength, and as zero outside them; its XYZ, chromaticity and a metamer from the three primaries are computed as for any target.
---

Two spectra the eye cannot tell apart. The reader builds a target from lights, boxes, a lit surface or a measured file; three primaries are mixed to match it; the plate integrates both through the CIE 1931 observer and says whether they make a metamer pair, different spectra with the same three numbers.

**Three numbers.** Light reaching the eye is a spectrum, a power at each wavelength, but what the eye reports is three numbers. The CIE's X, Y and Z are the spectrum's integrals against three colour-matching functions x̄, ȳ and z̄; two spectra with equal X, Y and Z match for the standard observer, whatever else they differ in. The integrals are linear in the spectrum, so a mixture of lights has the sum of their XYZ, and matching a target with three primaries is a 3×3 linear system: the primaries' XYZ as columns, the weights unknown, the target's XYZ on the right. The plate solves it by elimination with partial pivoting and integrates the mixture's spectrum afresh to show that it lands on the target.

**The observer without the table.** The CIE publishes x̄, ȳ and z̄ as tables; the plate embeds none of them. It uses Wyman, Sloan and Shirley's analytic fit instead, seven Gaussian lobes, each with one width left of its centre and another right of it, 28 coefficients from their paper. That sidesteps the question of redistributing the tables, and it makes the oracles possible: a Gaussian light times half a Gaussian lobe is a Gaussian on a half-line, so the XYZ of Gaussian lights and primaries have closed forms in erfc, and the area under every lobe is a√(π/2)(1/γ + 1/δ). The fit's squared error against the 1 nm table is at most 2.0e−4, 6.4e−5 and 4.9e−4; chromaticities from it agree with the table's to about the third decimal, the band the equal-energy claims carry.

**Outside the triangle.** The mixture's chromaticity is an average of the primaries' chromaticities, weighted by each weight times its primary's X + Y + Z. A target inside their triangle gets three positive weights; one outside gets a negative weight, which at a matching bench means that primary shone on the target's side instead. The plate decides inside or outside by the signs of three cross products on the closed-form chromaticities, which never see the weights, and the readouts compare the two verdicts.

**A still.** Nothing moves: both spectra, their XYZ and the weights are computed when a control changes, on 6001 wavelengths from 300 to 900 nm, 0.1 nm apart, so that every lobe's centre is a node and the trapezoid rule never straddles a kink. The state travels in the URL.

**Your spectrum.** A measured spectrum, a table of wavelength and power, replaces the target; it is taken as straight between its rows and zero outside them. Its XYZ, chromaticity and a metamer from the primaries are computed as for any target. The table stays in the browser.

**Your camera.** Take a camera frame, in the same card, and the plate matches the colour of what the camera sees. A camera reports three numbers per pixel, not a spectrum, so the plate builds one spectrum of that colour: each pixel's sRGB values decoded to linear light by the sRGB transfer function (IEC 61966-2-1), averaged over the frame, turned into XYZ by the standard's matrix, and then three broad bands of light at 460, 530 and 615 nm, written at rows 5 nm apart, weighed by a 3×3 solve so that the spectrum has exactly those XYZ. The bands' triangle holds sRGB's, so no frame needs a negative band. That spectrum is one metamer among many, and the primaries then find another. The camera is asked for only when the button is pressed, one frame is taken and the camera is switched off at once; the frame never leaves the tab and is not kept, only the 81 rows derived from its colour, which run, and travel in a link, like an attached file. A refused permission, a missing camera, a page without one, a black frame or a camera that sends nothing each say so, and the plate keeps its input.
