---
id: iq-correction
title: Blind IQ correction
aliases:
  - I/Q imbalance compensation
  - image rejection
  - DC offset removal
taxonomy: signals/radio
status: live
engine: custom
capability: algoglyph.dsp.iq-correction
sources:
  - id: valkama-2001-iq
    purpose: further-reading
  - id: anttila-2008-iq
    purpose: further-reading
  - id: lyons-udsp-2010
    purpose: further-reading
tags:
  - iq
  - image
  - dc-offset
  - calibration
  - blind-estimation
complexity: 'O(1) per IQ sample for the correction; one N-point FFT, O(N log N), for each frame looked at'
interaction: Drag the station along the band, change the radio's gain, phase and DC, or put a real station where the image falls; the kernel finds the faults in the worker and draws the band before and after.
related:
  - fm-quadrature-demodulation
  - hilbert-analytic
  - window-leakage
schema: algoglyph.entry/v2
pedagogy:
  difficulty: advanced
  prerequisites:
    - hilbert-analytic
  objectives:
    - Say why a gain or phase difference between I and Q puts a weak copy of every station at the opposite frequency.
    - Read that copy's strength and phase from the product of two opposite frequency bins.
    - Tell the images a blind look can find from the ones it must leave alone.
  misconceptions:
    - A copy on the other side of the centre is not always the radio's; a real station may stand there, and only the way the two move together tells them apart.
    - A corrected band is not a filtered one; the station keeps its strength, and nothing that was really received is removed.
algorithm:
  paradigm: transform
  properties:
    deterministic: true
    online: true
  invariants:
    - With the radio's own w, y − w y* holds no image of any signal.
experiments:
  - id: a-real-neighbour
    title: A real station on the mirror frequency
    params: { neighbour: true }
    observe: The other station stays at its level while the image under it goes; the two do not move together, so it is not mistaken for one.
  - id: nothing-to-learn
    title: A station on the centre
    params: { offset_khz: 0 }
    observe: Its image lies under it and nothing else is in the band; no pair of bins is trusted, and the radio's mismatch stays as it is.
  - id: too-poor-a-radio
    title: A mismatch past the rule
    params: { gain_db: 2, phase_deg: 10 }
    observe: The image stands less than 20 dB under its station, so the rule takes it for a station of its own; lower the contrast asked for and it goes.
---

A radio's own DC and the mirror image of every station, measured from the received samples alone and taken out of them.

A radio that gives complex samples has two paths, I and Q, which should be equally strong and a quarter of a turn apart. Where Q is g times as strong and p degrees off, the samples are not x but a·x + b·x*: beside every station stands a weak, conjugated copy of it at minus its frequency. The radio adds a constant as well, a spike in the middle of the band. With w = b / a*, the samples y less w times their own conjugate hold no copy of anything, whatever the stations send; algorithm.lean proves it. The division by 1 − |w|² gives the station its strength back.

What has to be found is w. Take two opposite frequency bins, k and −k. If one station stands at k and nothing at −k, the product Y(k)·Y(−k) is w times the station's power in every frame, whatever its phase, so the mean of the products over the mean of the power is w exactly. The kernel looks at a frame of 1024 samples now and then, keeps those means for every pair of bins, and believes a pair only if one side stands 20 dB above the other, if the weaker side moves with the stronger, and if it is not beside the centre. A station that lies on both sides of the centre, or a real one on the mirror frequency, fails one of those, and is left alone. The constant is the mean of the middle bin, as long as that bin holds still.

The plate draws the band as the radio gives it and, below, corrected; the kernel of the capability algoglyph.dsp.iq-correction makes the station, spoils it as told and corrects it, in the page's worker. The image levels follow from the faults put in and the correction found, so they say how good the estimate was, not how it looks.

It fails where the samples do not say. With no strong station away from the centre there is nothing to learn from, and the last correction stays. A steady carrier within a few hertz of the centre is the same thing as a constant, and goes with it. Two bare carriers at exactly opposite frequencies are the same thing as a station and its image; one more station that changes tells them apart, and so does a correction learnt before. A mismatch that changes along the band has no single w: the strongest station decides, and spread_db says how far the others disagree. Copies at three or five times a station's frequency come from distortion, not from this mismatch, and stay.
