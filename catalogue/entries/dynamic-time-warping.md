---
id: dynamic-time-warping
title: Grading a movement with dynamic time warping
aliases:
  - DTW
  - time warping
  - Sakoe–Chiba band
  - template matching
taxonomy: motion/grading
status: live
engine: custom
schema: algoglyph.entry/v2
sources:
  - id: sakoe-chiba-1978
    purpose: algorithm-reference
  - id: flash-hogan-1985
    ref: 'the minimum-jerk profile of the template jab'
    purpose: data
tags:
  - human motion
  - dynamic programming
  - dynamic time warping
  - alignment
  - technique grading
  - seeded
complexity: O(M · N) cells without a band, O((M + N) · r) inside a band of radius r
interaction: The sliders set the attempt's length against the template's, how unevenly its time runs, how far it extends, its noise and the band's radius. Each change aligns the two again; the matrix fills column by column and the path is then traced back from its far corner.
motivation: A trainer that grades a jab against a coach's template cannot compare them frame by frame, because nobody punches at the template's exact tempo. Dynamic time warping pairs each moment of the attempt with the moment of the template it corresponds to, so a slower or uneven punch with the right shape grades well and a punch that stops short grades badly. The plate builds the attempt from a known warp, so the alignment can be checked, not only admired.
relations:
  - type: compares_with
    target: levenshtein-matrix
    reason: Both fill a matrix by dynamic programming over two sequences with steps right, up and diagonally; edit distance counts discrete edits, time warping adds up the distance between the values it pairs.
  - type: related_to
    target: xcorr-alignment
    reason: Cross-correlation finds one shift that aligns two signals; time warping finds a shift for every sample, so it can follow a tempo that changes along the way.
  - type: related_to
    target: kinetic-chain
    reason: The template is the elbow angle of a straight punch, the movement that plate builds from the hips out.
pedagogy:
  difficulty: intermediate
  objectives:
    - Fill a time-warping matrix by its recurrence and trace the optimal path back from the far corner.
    - Explain why a frame-for-frame comparison punishes tempo and time warping does not, and read both off the same pair.
    - Use a Sakoe–Chiba band to save work, and recognise the cost it adds when the true warp leaves it.
    - Tell an error of form (a short extension) from an error of timing by which distance it raises.
  misconceptions:
    - A small warping distance does not mean the attempt had the same rhythm; time warping removes the rhythm before it measures.
    - The path is not unique where two curves are flat; along a held guard every pairing costs the same and the path is free to wander.
    - A band is not only a speed-up; it is an assumption about how far the tempo may drift, and a wrong assumption grades a good movement badly.
  questions:
    - With no noise, why is the warping cost per step not exactly zero although the attempt is the template, re-timed?
    - Set the band's radius to 3. Where does the true warp leave the band, and what does the path do there?
    - Which grade should a trainer show the athlete for a slow but complete jab, and which for a quick one that stops short?
algorithm:
  paradigm: dynamic-programming
  properties:
    deterministic: true
  invariants:
    - The path starts at the two first frames, ends at the two last and never goes back in either sequence.
    - The accumulated cost of a cell is its own distance plus the least of its three predecessors'.
  limitations:
    - Time warping can pair one frame with many, so it cannot tell a held pose from a stall; a grade of rhythm needs the path's shape as well as its cost.
    - Noise raises the cost per step, by less than its own mean size because the path picks the pairings that hide some of it, so a cost is only comparable between recordings with the same noise.
experiments:
  - id: short-extension
    title: A jab that stops short
    params: { reach: 0.8, noise: 0 }
    observe: The tempo is the same as the default's, the extension a fifth shorter. Which distance notices?
  - id: tight-band
    title: A band of three frames
    params: { band: 3 }
    observe: The alignment may stray only three template frames from the diagonal. Compare the path with the true warp, and the cells computed with the default's.
  - id: even-tempo
    title: The template, only slower
    params: { warp: 0, tempo: 1.5, noise: 0 }
    observe: An even tempo. The path should be a straight line; is it?
  - id: hurried
    title: A hurried attempt
    params: { tempo: 0.6 }
    observe: The attempt is shorter than the template. How does the path pair one attempt frame with several template frames?
claims:
  - id: warping-forgives-tempo
    statement: >-
      Re-timed by a strong warp and 30 % longer, with no noise, the attempt is the template's shape:
      time warping pairs them at 0.92° a step, the residue of sampling two curves at different
      instants, where a frame-for-frame comparison reads 21.42°.
    readout: DTW cost per step
    expect: { below: 1.5 }
    setup:
      params: { noise: 0 }
  - id: frame-for-frame-punishes-tempo
    statement: >-
      The same pair compared frame for frame, after resampling the attempt to the template's 45
      frames, differs by 21.42° on average: it grades the rhythm, not the form.
    readout: Frame for frame, after resampling
    expect: { above: 15 }
    setup:
      params: { noise: 0 }
  - id: a-short-jab-costs
    statement: >-
      An attempt that reaches only 80 % of the template's extension costs 3.49° a step, almost four
      times the clean attempt's 0.92: the error of form shows through the warping.
    readout: DTW cost per step
    expect: { above: 2.5 }
    setup:
      params: { reach: 0.8, noise: 0 }
  - id: the-warp-is-recovered
    statement: >-
      Without noise the path pairs each attempt frame with the template frame the warp truly maps
      it to within 0.51 frames on average.
    readout: Warp recovered, mean error
    expect: { below: 1 }
    setup:
      params: { noise: 0 }
  - id: a-tight-band-cannot-follow
    statement: >-
      A band of 3 frames computes 345 of the 2655 cells, but the strong warp leaves it: the path
      must cut across the movement and costs 12.73° a step.
    readout: DTW cost per step
    expect: { above: 8 }
    setup:
      params: { band: 3 }
  - id: band-cells
    statement: >-
      The band of radius 3 around the diagonal of a 45 × 59 matrix holds exactly 345 cells, the sum
      over the attempt's frames of the template frames within 3 of the diagonal.
    readout: Cells computed
    expect: { value: 345 }
    setup:
      params: { band: 3 }
---

A jab graded against a coach's template whatever its tempo: dynamic time warping pairs every frame of the attempt with the frame of the template it corresponds to, so a slow or uneven punch of the right shape scores well and a quick one that stops short scores badly.

The template is the elbow angle of a straight punch at 30 frames a second: 45 frames from the guard at 90° out to the lockout at 170° on a minimum-jerk profile, a short hold, and back. The attempt is the same movement played back through a known time warp: it lasts the chosen multiple of the template's length, and its time runs as s raised to the power 1 + warp, a slow start and a quick finish. It can stop short of the template's extension and carries Gaussian noise. Because the attempt was built from a known warp, the plate knows which template frame each attempt frame truly shows, and can check the alignment it finds.

The left panel is the accumulated cost matrix: the attempt's frames run to the right, the template's upwards, and each cell holds the cheapest way to pair the first frames of both up to that cell, further along the palette where it is more expensive (lighter, in the default one). Each cell adds its own distance, the absolute difference of the two angles, to the cheapest of its three neighbours below, to the left and diagonally below-left. The columns fill one by one; then the optimal path, the thick line, is traced back from the far corner along the cheapest predecessors. The dashed warm line is the true warp; the dim dashed lines, when the band is narrower than the matrix, are the band's edges. The right panel draws the template and the attempt, and once the path is traced, thin lines join every second pair it makes.

Two distances are reported side by side. The time-warping cost per step is the path's total cost over its number of steps: the mean angle by which paired frames differ. The frame-for-frame difference resamples the attempt to the template's length and compares frame k with frame k: it is what a grader without warping would measure. The chart sweeps the warp's strength from 0 to 1 with the other settings as they are and plots both. A warp makes the frame-for-frame difference grow and leaves the warping cost where the shape puts it.

The Sakoe–Chiba band limits the path to cells within a radius of the diagonal. It saves work, (M + N) times the radius instead of M times N, and it encodes an assumption: that the tempo never drifts by more than that many frames. When the true warp leaves the band, the path must cut across the movement, pairing frames that do not correspond, and the cost rises for an attempt that was perfect. The default radius of 60 frames leaves the path free.

What a grader should take from it: report the warping cost as the grade of form, read the tempo from the path (its slope is the speed of the attempt against the template's), and choose the band from how much a real athlete's tempo varies. The cost depends on the noise: 2° of it, whose mean absolute size is 1.6°, raises the cost per step from 0.92° to 1.68° on average over 200 seeds (1.30 to 2.11), so compare costs only between recordings of similar quality. The pair is seeded: the same seed and settings give the same noise and the same alignment.
