---
id: symmetry-mirror
title: A Helix in the Mirror
taxonomy: physics/mechanics
status: live
engine: custom
schema: algoglyph.entry/v2
aliases:
  - parity
  - chirality
  - polar and axial vectors
  - pseudovectors and pseudoscalars
  - mirror symmetry
sources:
  - id: feynman-lectures
    ref: 'Vol. I, ch. 52 (symmetry in physical laws: reflections, polar and axial vectors, handedness)'
    purpose: further-reading
  - id: horn-1987
    ref: 'The nearest rotation of one labelled point set onto another, from the largest eigenvector of a 4 × 4 matrix'
    purpose: implementation
tags:
  - symmetry
  - reflection
  - parity
  - chirality
  - axial vector
  - quaternion
complexity: O(beads), a reflection, a few sums, a Biot–Savart sum over the wire and a 4 × 4 Jacobi eigenproblem; up to 384 beads
interaction: The sliders set the helix (its rise per turn and handedness, turns and beads) and the mirror (its normal and its distance from the centre); the last one only turns the view.
motivation: Every law of mechanics and electromagnetism looks the same in a mirror, yet the mirror image of a corkscrew is not a corkscrew one can buy; the plate shows which quantities a reflection keeps, which it turns inside out, and why a handed shape can never be turned into its image.
relations:
  - type: related_to
    target: currents-and-magnetic-fields
    reason: The helix's field is the Biot–Savart sum over straight segments that plate checks against Ampère's law; here it is the axial vector whose image is the negative of its reflection.
  - type: related_to
    target: pca-svd
    reason: How near a rotation brings a labelled shape to its mirror image is set by its least principal variance; the image is 2√(λ₃/N) away, zero exactly when the shape is flat.
pedagogy:
  difficulty: intermediate
  objectives:
  - Reflect positions and velocities, and see momentum come out as the reflection of the helix's momentum, a polar vector.
  - Compute angular momentum and a current's field on the image afresh, and find each the negative of its reflection, an axial vector.
  - See that the triple product of three bonds, a pseudoscalar, changes sign, so no rotation can bring a handed helix onto its image, and that a flat one superposes exactly.
  misconceptions:
  - A mirror is not a half turn about its normal; a half turn is a rotation, keeps every handedness, and leaves the triple product's sign where it was.
  - An axial vector does not simply flip; it is reflected and then negated, so a component along the mirror's normal keeps its sign and the components in the mirror's plane reverse.
algorithm:
  paradigm: transform
bounds:
  model: one reflection and sums over the beads
  worst: 'O(beads + wire segments) per change of the controls, at most 384 beads; the 4 × 4 eigenproblem is a fixed handful of Jacobi sweeps'
experiments:
  - id: left-handed
    title: A left-handed helix
    params: { pitch: -0.8 }
    observe: The helix's own triple product is negative now and the image's positive; every sign rule holds the other way round with nothing else changed.
  - id: flat-coil
    title: A flat coil
    params: { pitch: 0 }
    observe: With no rise the helix is a flat coil, its own mirror image up to a rotation; the nearest rotation lands on the image to rounding, and the triple product is zero on both.
  - id: mirror-along-the-axis
    title: A mirror across the axis
    params: { elevation: 90, offset: 2 }
    observe: The mirror's normal along the helix's axis reverses the momentum but keeps the angular momentum along the axis, the opposite of what a naive flip of every vector would say.
  - id: mirror-containing-the-axis
    title: A mirror containing the axis
    params: { elevation: 0 }
    observe: A mirror that contains the axis keeps the momentum along it but reverses the angular momentum about it, and so the current's circulation.
  - id: tight-helix
    title: A tight, finely beaded helix
    params: { pitch: 4, turns: 8, beads: 48 }
    observe: A long, steep helix of 384 beads; the triple product of its bonds is small, but its sign and size on the image still follow the closed form.
claims:
  - id: momentum-is-polar
    statement: >-
      The image's momentum, summed over its reflected velocities, is the reflection M·P of the
      helix's momentum, which for full turns of unit speed is (0, 0, Nc/√(1 + c²)) in closed form;
      they agree within 1e−12.
    readout: momentum of the image against M·P, relative
    expect: { below: 1.0e-12 }
  - id: angular-momentum-is-axial
    statement: >-
      The image's angular momentum about its centroid, computed afresh from its reflected positions
      and velocities, is −M·L, minus the reflection of the helix's; they agree within 1e−12.
    readout: angular momentum of the image against −M·L, relative
    expect: { below: 1.0e-12 }
  - id: angular-momentum-is-axial-left-handed
    statement: >-
      On a left-handed helix of one turn and six beads, in a mirror tilted below the horizontal and
      on the other side of the centre, the image's angular momentum is still −M·L within 1e−12.
    readout: angular momentum of the image against −M·L, relative
    expect: { below: 1.0e-12 }
    setup:
      params: { pitch: -0.6, turns: 1, beads: 6, azimuth: 110, elevation: -40, offset: -1.1 }
  - id: field-is-axial
    statement: >-
      The field of the image's current, summed by Biot–Savart at the image of the probe, is −M·B,
      minus the reflection of the helix's field at the probe; they agree within 1e−12.
    readout: field of the image at the mirrored probe against −M·B, relative
    expect: { below: 1.0e-12 }
  - id: flat-coil-field
    statement: >-
      A flat coil of T turns of a regular n-gon of unit radius has the field 2Tn·tan(π/n) in units
      of μ₀I/4π at its centre, in closed form; the Biot–Savart sum matches it within 1e−12.
    readout: axial field at the centre against a flat coil's 2Tn·tan(π/n), relative
    expect: { below: 1.0e-12 }
    setup:
      params: { pitch: 0 }
  - id: handedness-flips
    statement: >-
      The triple product of three consecutive bonds of a helix of unit radius is 16cδ·sin δ·sin⁴(δ/2)
      in closed form, positive for a right-handed helix; on the image it is the negative of that
      within 1e−12, a pseudoscalar.
    readout: bond triple product of the image against minus the helix's closed form, relative
    expect: { below: 1.0e-12 }
  - id: handedness-flips-tight
    statement: >-
      On the steepest, longest and most finely beaded helix the bonds are nearly in one plane and
      the triple product is small; on the image it is still minus the closed form within 1e−10.
    readout: bond triple product of the image against minus the helix's closed form, relative
    expect: { below: 1.0e-10 }
    setup:
      params: { pitch: 4, turns: 8, beads: 48 }
  - id: chiral-helix-is-not-its-image
    statement: >-
      No rotation brings the helix onto its image bead for bead: Horn's nearest rotation leaves
      2√(λ₃/N), with λ₃ the least eigenvalue of the helix's scatter matrix from the closed form for
      a symmetric 3 × 3 matrix; they agree within 1e−10.
    readout: nearest rotation against 2√(λ₃/N), relative
    expect: { below: 1.0e-10 }
  - id: flat-coil-is-its-image
    statement: >-
      A flat coil is its own mirror image: the nearest rotation brings it onto its image bead for
      bead to within 1e−12 radii.
    readout: nearest rotation of the helix onto its image, rms distance
    expect: { below: 1.0e-12 }
    setup:
      params: { pitch: 0 }
---

A helix of beads, moving along it and carrying a current, and its image in a mirror you place: which quantities does the reflection keep, and which does it turn inside out?

A reflection takes every position x to x − 2((x − p₀)·n)n and every velocity v to M·v = v − 2(v·n)n. Those are polar vectors, and so is anything added up from them, such as the momentum. But angular momentum L = r × p, and the magnetic field of a current, are built with one cross product, and on the image they come out as −M·L: reflected, then negated. Those are axial vectors. A triple product of three vectors, a pseudoscalar, changes sign outright, and a helix's bonds have a triple product whose sign is its handedness: right-handed positive, left-handed negative.

The plate builds the image by reflecting the beads' positions and velocities and nothing else, then computes every quantity on the image afresh. The checks come from the controls: the momentum of full turns in closed form, the bonds' triple product 16cδ·sin δ·sin⁴(δ/2), the field at the centre of a flat polygonal coil, and the distance 2√(λ₃/N) that the nearest rotation must leave between the helix and its image, from the least eigenvalue of the helix's scatter matrix. The rotation itself is found by Horn's quaternion method, a different computation. A handed helix is never its image; a flat one is, to rounding.

**A still.** Nothing in it moves: the beads carry velocities only so that momentum and angular momentum have something to be, and the image is reflected and measured once when a control changes. The sliders run from a flat coil to a steep spring of eight turns, and from three beads a turn, the coarsest polygon, to 48; the ends are set by the drawing, not the cost, which stays under a millisecond: past 48 beads a turn and eight turns the beads merge at a phone's width, past a rise of four radii a turn the helix is all but a straight wire, and a plane more than three radii out puts the image off the canvas.

**Data.** The plate takes no data of a reader's: its shape is a helix set by four numbers, and a molecule's coordinates would need a labelled file format and an upload slice of their own.
