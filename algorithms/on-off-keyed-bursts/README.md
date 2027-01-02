---
id: on-off-keyed-bursts
title: On-off keyed bursts
aliases:
  - OOK burst detection
  - pulse and gap timing
taxonomy: signals/radio
status: live
engine: custom
capability: algoglyph.dsp.ook-bursts
sources:
  - id: urkowitz-1967
    purpose: further-reading
  - id: lyons-udsp-2010
    purpose: further-reading
tags:
  - ook
  - ask
  - burst
  - envelope
  - iq
  - threshold
complexity: 'O(N log F) over N samples to look at the band in frames of F, and O(N) per burst followed to keep its envelope'
interaction: Lower the pulse towards the noise, shorten the unit, move the opening threshold or change the code; the kernel receives the band again in the worker, and every run adds its worst and mean error to the chart.
related:
  - am-envelope-detector
  - ca-cfar
  - fm-quadrature-demodulation
  - adsb-cpr
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
    - am-envelope-detector
  objectives:
    - Tell the two decisions apart, that something is there (a level over the noise of its bin) and where each pulse begins and ends (a cut halfway up the envelope).
    - Say why a cut at half height leaves a pulse its length although the filter has rounded its edges.
    - Set the opening too low and too high, and name what is lost each way.
  misconceptions:
    - The opening threshold does not decide the lengths; moving it changes which bursts are heard, and a burst heard at both settings has nearly the same pulses and gaps, most often within a tenth of a microsecond and now and then some microseconds apart.
    - A lower threshold is not a better receiver; noise then takes every place the receiver can follow, and the burst is followed only from a place noise opened near it, often off its frequency.
algorithm:
  paradigm: transform
  properties:
    deterministic: true
    online: true
experiments:
  - id: opened-by-noise
    title: The opening set too low
    params: { opens_db: 6 }
    observe: Noise stands 6 dB out of its own mean in some bin of every frame. It takes all eight places the receiver follows at once. The burst, as strong as before, gets none of its own; it is followed from whichever noise place lies near, often tens of kilohertz off its carrier, and in most runs its code is read wrong.
  - id: too-deaf
    title: The opening set too high
    params: { opens_db: 40 }
    observe: No frame reaches the dashed line, so nothing opens; the envelope still shows every pulse.
  - id: near-the-noise
    title: A pulse as strong as the band's whole noise
    params: { over_db: 0 }
    observe: The frames still stand well over the noise of their one bin, because a bin holds a small part of the band. The runs are read, with larger errors than at the default.
---

A short burst of pulses found in a noisy band, then measured: how long each pulse and each gap was, in microseconds.

Cheap remotes, door contacts and thermometers switch a carrier on and off and put their message in the lengths: here a long pulse and a short gap are a one, a short pulse and a long gap a zero. Such a message, on-off keying, is read in two separate steps. First something has to be noticed at all, at a frequency and a time nobody announced; then each edge has to be placed.

The top strip is the first step. The receiver looks at the band in frames of a Hann-windowed Fourier transform, 256 samples or 256 µs each at this rate, and knows the noise of every bin from the frames before. The staircase is the level of the bin near the carrier that stands out most, the dashed line the level it must pass to open a burst, as that frame was judged: that bin's own noise plus the opening threshold. Passing it is needed, not enough: what a stronger signal's splatter explains opens nothing, and neither does what lies near a burst already followed, so a burst passes the line in many frames and is opened once. The strip shows only the bins within about 19 kHz of the carrier, though. With a low opening, noise can open a place farther off, and what it gives is still taken for the burst below when it lies within 75 kHz: then the line may be passed in no frame at all, and the lengths are those of noise. Nothing opens during the first sixteen frames, while the noise is learnt. This is energy detection, a decision on received power alone, with no knowledge of the signal's shape.

The second strip is the envelope. The receiver mixes the frequency it opened to zero, beginning two frames earlier so that the first pulse is whole, averages the samples over steps of 5 µs and twice more over four steps, and keeps the amplitude. The averaging rounds every edge, but symmetrically, so the envelope crosses half its height where the carrier was switched. The cut halfway between the two levels the amplitude keeps to therefore leaves a pulse its length. The crossing is placed between two samples by a straight line.

Below lie the runs as they were sent and as they were received, a filled block for a pulse and an empty one for a gap, and under them the error of each received run in microseconds. The two are compared run by run only when their numbers agree; when a run was lost or split no error is given, because no pairing would be honest. The code is then read back from the received lengths alone.

What is compared is the kernel's answer with what this page asked it to send. The burst is synthetic: the kernel of the capability algoglyph.dsp.ook-bursts puts a described transmitter on the air in seeded Gaussian noise and receives the band without being told of it, the same code the command line, scripts, the local HTTP host and the MCP server call. The runs are answered to 0.1 µs. The pulse's level over the noise is set against the noise of the whole band, 1 MHz wide here; the filter keeps about 45 kHz of it, which is why a pulse no stronger than all the noise together can still be read.
