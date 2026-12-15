---
id: window-method-fir
title: Window-method FIR design
aliases:
  - Kaiser window design
  - windowed sinc
taxonomy: signals/filters
status: live
engine: custom
capability: algoglyph.dsp.fir-design
sources:
  - id: kaiser-1974
    purpose: algorithm-reference
  - id: harris-1978-windows
    purpose: further-reading
tags:
  - fir
  - sinc
  - window
  - kaiser
  - low-pass
complexity: 'O(N) to design N taps; O(N·M) to measure the response at M frequencies'
interaction: Drag the pass edge, the stop edge and the dashed attenuation floor, on the response or on the sliders; the kernel redesigns and measures the filter in the worker.
related:
  - window-leakage
  - biquad-filters
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
    - window-leakage
  objectives:
    - Build a low-pass from the ideal filter's sinc, truncated and shaped by a window.
    - Read Kaiser's two formulas, the taps from the attenuation and the transition, beta from the attenuation alone.
    - See that the transition's width, not the cutoff, sets how long the filter is.
  misconceptions:
    - Moving both edges together does not change the filter's length; only the gap between them and the attenuation do.
    - The window method gives the same ripple in both bands; a deep stopband therefore also buys a flat passband, it is not a separate choice.
algorithm:
  paradigm: transform
  properties:
    deterministic: true
  invariants:
    - The taps are symmetric and sum to 1, so the filter has linear phase and unity gain at 0 Hz.
experiments:
  - id: narrow-transition
    title: A narrow transition
    params: { pass_khz: 4, stop_khz: 4.5 }
    observe: The gap is a quarter of the default's, and the filter needs about four times the taps; beta has not changed.
  - id: shallow
    title: Only 30 dB
    params: { atten_db: 30 }
    observe: Few taps and a small beta; the passband ripple grows to a visible fraction of a dB, as large as the stopband's in amplitude.
  - id: edges-crossed
    title: The stop edge below the pass edge
    params: { pass_khz: 8, stop_khz: 6 }
    observe: The kernel refuses the band and says which edge is wrong; the plate keeps the last design it measured.
---

A low-pass filter made from the ideal one: a sinc, cut to a finite length and shaped by a Kaiser window, with the length and the shape read off the specification.

The ideal low-pass passes everything below its cutoff and nothing above it; its impulse response is a sinc that never ends. The window method cuts it to N taps centred on the delay (N − 1)/2 and multiplies it by a window, which trades the sudden edge of the cut, and the ripple it leaves, for a gradual one. Kaiser's window has one parameter, beta, that moves along that trade continuously, and Kaiser gave two formulas that read a design off a specification: beta from the stopband attenuation A in dB (0.1102 (A − 8.7) above 50 dB), and N from A and the transition's width Δf as a fraction of the sample rate, N ≈ (A − 7.95) / (14.36 Δf) + 1.

The plate designs for audio at 48 kHz. The shaded region at the top right is forbidden by the specification: above the floor, beyond the stop edge. The curve is the response the kernel measured at 241 frequencies, and the taps below are the filter itself, symmetric about the delay. Drag either edge or the floor and the kernel designs and measures a new filter; the readouts say whether the worst stopband level met the attenuation asked for.

The design is the kernel of the capability algoglyph.dsp.fir-design, the same code the command line, scripts, the local HTTP host and the MCP server call, and the receiver of fm-quadrature-demodulation uses for its channel filter. Its taps are rounded to 32-bit floats and its levels to 1e-4 dB, as the contract says, so the same request reads the same on every machine. Measuring the response costs N times the frequencies counted, so a filter of hundreds of taps takes seconds in the browser; the page runs it in the capability worker and keeps drawing the last design meanwhile.

Kaiser's formula for N is an estimate: a design can miss its attenuation by a fraction of a dB, and the readout says so when it does. The kernel refuses a transition that needs more than 1025 taps rather than truncating it.
