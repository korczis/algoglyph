---
id: fm-quadrature-demodulation
title: FM quadrature demodulation
aliases:
  - FM discriminator
  - broadcast FM reception
taxonomy: signals/radio
status: live
engine: custom
capability: algoglyph.dsp.fm-receive
sources:
  - id: lyons-udsp-2010
    purpose: algorithm-reference
tags:
  - fm
  - demodulation
  - iq
  - stereo
  - rds
  - sinad
complexity: 'O(N) per IQ sample: a channel filter, one phase step, the pilot loop and the audio path'
interaction: Raise the noise, change the tones, switch stereo or RDS; the kernel receives two seconds of the station in the worker, and every run adds its SINAD and separation to the chart.
related:
  - fm-synthesis
  - hilbert-analytic
  - window-method-fir
  - digital-pll
schema: algoglyph.entry/v2
pedagogy:
  difficulty: advanced
  prerequisites:
    - hilbert-analytic
  objectives:
    - Read an FM station's audio as the step of its phase between successive complex samples.
    - Name the parts of the stereo multiplex (L+R, the 19 kHz pilot, L−R on 38 kHz, RDS on 57 kHz) and what the receiver needs each for.
    - Raise the noise and see the measures fall in their order, and say why SINAD follows the separation down in stereo.
  misconceptions:
    - SINAD is not the hiss alone; it counts everything in the audio band that is not the tone, and the other channel's tone leaking in counts too.
    - A locked pilot does not mean clean stereo; a receiver blends towards mono long before the pilot is lost.
algorithm:
  paradigm: transform
  properties:
    deterministic: true
    online: true
experiments:
  - id: towards-the-threshold
    title: Noise near the carrier
    params: { noise_dbfs: -25 }
    observe: The receiver has blended towards mono; SINAD has fallen with the separation, while its own estimate of the audio's SNR is still far higher.
  - id: mono
    title: Mono
    params: { stereo: false }
    observe: No pilot and no L−R; the right channel is not sent and separation has no meaning. Compare the left tone's SINAD with the stereo run's at the same noise.
  - id: tones-too-close
    title: Two tones 100 Hz apart
    params: { left_hz: 1000, right_hz: 1100 }
    observe: The kernel refuses the request and says why; the plate keeps the last run it measured.
---

A broadcast FM station received from its complex samples: the audio is the turning rate of the carrier's phase, and the stereo, the pilot and RDS ride above it.

A frequency-modulated carrier turns at a rate that follows the audio. Mixed down to complex baseband, each IQ sample z[n] is a point on a circle; the angle of z[n] times the conjugate of z[n−1] is how far it turned in one sample, which is the audio, scaled by the deviation. That one product and one arctangent are the discriminator. Before it, a channel filter keeps the station's 200 kHz and drops the rest of the band; after it, the audio is de-emphasised (50 µs here) and taken down to 48 kHz.

What the discriminator gives is the stereo multiplex, drawn at the top. L+R sits below 15 kHz, as a mono receiver hears it. A pilot at 19 kHz tells the receiver the station is in stereo, and its phase, doubled, is the carrier of L−R at 38 kHz. RDS, the station's name and text, is a 1187.5 bit/s stream on 57 kHz, three times the pilot. That drawing is the layout of the standard for the tones on the controls, not a measurement.

Everything below it is measured by the kernel of the capability algoglyph.dsp.fm-receive, the same code the command line, scripts, the local HTTP host and the MCP server call; the page runs it in the capability worker because two seconds of the station take about as long to receive in the browser. SINAD is a tone's power over everything else from 50 Hz to 15 kHz in its own channel, over the last 16384 audio samples; separation is a tone's level in its own channel over its level in the other; the audio SNR is the receiver's own estimate. Every number is rounded as the contract says (0.01 dB), so the same request reads the same on every machine.

Raise the noise and the measures fall in an order. First the receiver blends towards mono to keep the hiss of L−R down: the stereo share drops, the other channel's tone leaks in, and in stereo SINAD follows the separation down while the receiver's SNR estimate stays tens of dB higher. Then RDS loses its blocks and the name is no longer decoded within the two seconds. Near the carrier's own level the pilot loop lets go. Each answered run of one station is a point on the chart, so a sweep of the noise slider draws the receiver's threshold.

The noise is seeded from the plate's seed, so a run is repeatable; a new seed is a new noise, and the readings near the threshold move with it. The station is synthetic (the kernel's own transmitter), so the measures are of this receiver on a clean channel with white noise, not of a real one with multipath.
