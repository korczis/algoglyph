---
id: adsb-cpr
title: ADS-B position decoding
taxonomy: signals/radio
status: live
engine: signal
capability: algoglyph.dsp.mode-s
sources:
  - id: practice-geo
tags:
  - ads-b
  - cpr
  - crc-24
  - aircraft
complexity: 'O(1) per frame: a CRC over 88 bits and a few divisions'
interaction: 'Lower the Receiver SNR slider and more bits arrive damaged: one is repaired, more nearly always drop the frame. The Seconds between even and odd slider spaces the reports along the track; from 4 up, a dropped frame leaves the next one without a partner recent enough to pair with.'
motivation: Crisis maps and geospatial analysis are built from it.
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - crc-division
  objectives:
  - Find the preamble by correlation and decide each bit from its two half-microsecond halves.
  - Check the CRC-24 parity over the first 88 bits, and flip back a single-bit error its syndrome locates.
  - Combine one even and one odd compact position report into a global latitude and longitude.
bounds:
  model: CRC bit steps
  best: '88 per parity check: the CRC-24 over the first 88 of the 112 bits'
  worst: '88 per parity check: the CRC-24 over the first 88 of the 112 bits'
claims:
  - id: global-position-to-about-five-metres
    statement: >-
      Combining an even and an odd report gives a global position to about 5 m: the mean error
      over the decoded fixes stays below 5 m.
    readout: Mean error over decoded fixes
    expect: { below: 5 }
  - id: five-metres-at-one-second
    statement: >-
      The pair only picks the zone; the fix is the newest frame's own 17-bit position, off by at
      most half a step of the odd zones, 2.59 m in latitude and at most 2.73 m in longitude on
      this track (35° to 61°), 3.77 m together, whatever the gap. The zone is right while the two
      reports lie within 5654 m in latitude (3/59°) and 6951 m in longitude (180/(NL(NL − 1))°), less
      some 5 m for their own rounding:
      1 s apart they lie 240 m apart, so the mean error stays below 5 m.
    readout: Mean error over decoded fixes
    expect: { below: 5 }
    setup:
      params: { gap: 1 }
  - id: five-metres-at-ten-seconds
    statement: >-
      At the 10 s pairing limit the reports lie 2400 m apart, still inside the 5654 m and 6951 m
      within which the pair picks the right zone, so each fix is again off by its own quantisation,
      at most 3.77 m, and the mean error stays below 5 m.
    readout: Mean error over decoded fixes
    expect: { below: 5 }
    setup:
      params: { gap: 10 }
---

Compact position reports from two frames combined into a latitude and longitude.

An extended squitter is 112 bits sent by pulse-position modulation at 1 Mbit/s after an 8 µs preamble; the last 24 bits are a CRC-24 parity over the first 88, with generator polynomial 0x1FFF409. The receiver here finds the preamble by correlation, decides each bit by comparing its two half-microsecond halves, and checks the parity; a remainder that matches the syndrome of a single-bit error locates that bit, which is flipped back. Two wrong bits never leave such a remainder; three or more rarely do, and then the repair makes a wrong frame.

A compact position report encodes latitude and longitude as 17-bit fractions of a zone. Even frames divide latitude into 60 zones and odd frames into 59, and longitude zones depend on the latitude band NL(lat); combining one even and one odd report resolves which zone the aircraft is in, and gives a global position to about 5 m. The plate's aircraft is time-lapsed, a few seconds of flight between reports, set by a control up to the 10 s within which a receiver pairs two reports; a report left older than that by a dropped frame is not paired, since the two could lie in different zones. Without that limit a single dropped frame at the default 8 s gap decoded a fix 681 km off (seed 1); the plate's test checks every decoded fix against its own quantisation over forty seeds at gaps of 8 and 10 s, with frames dropped. `algorithm.lean` proves the bound for any track of pairs near enough, on a flat square; that half a step of longitude is at most 2.73 m on this track is assumed there. That the pairs the plate makes are such pairs is tested, not proved: the test holds each fix to the bound of its own latitude.

**Data.** The plate takes no data of a reader's. A position needs an even and an odd report up to 10 s apart, so a capture of the received pulses at 2 samples per microsecond would run to some twenty million samples, far beyond what a series holds; and the error of each fix is measured against the track the plate flew.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `even` | string | "8D40621D58C382D690C8AC2863A7" |  |
| `newest_odd` | boolean | false |  |
| `odd` | string | "8D40621D58C386435CC412692AD6" |  |

## Result of the reference request

| Field | Value |
|---|---|
| `address` | "40621D" |
| `altitude_ft` | 38000 |
| `latitude` | 52.2572021484375 |
| `latitude_zones` | [8, 8] |
| `longitude` | 3.91937255859375 |
| `longitude_zones` | [0, 0] |
| `zones_of_longitude` | 36 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `address`, `altitude_ft`, `latitude`, `longitude`, `zones_of_longitude`
- a chart of `latitude_zones`
- a chart of `longitude_zones`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.adsb-cpr) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/adsb-cpr) |
| CLI | `echo '{"even":"8D40621D58C382D690C8AC2863A7","newest_odd":false,"odd":"8D40621D58C386435CC412692AD6"}' \| just capabilities invoke algoglyph.adsb-cpr -` |
| Rhai | `adsb_cpr(#{ … })` or `invoke("algoglyph.adsb-cpr", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.adsb-cpr/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_adsb-cpr` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
