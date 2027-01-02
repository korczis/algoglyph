---
id: adsb-cpr
title: ADS-B position decoding
taxonomy: signals/radio
status: live
engine: signal
capability: algoglyph.dsp.mode-s
sources:
  - id: sun-2021-1090-riddle
    ref: 'Airborne position: the globally unambiguous decoding and its worked example; error control: the CRC-24; altitude: 25 ft steps and the Gray code'
    purpose: algorithm-reference
  - id: practice-geo
tags:
  - ads-b
  - cpr
  - crc-24
  - aircraft
complexity: 'O(1) per frame: a CRC over 88 bits and a few divisions'
interaction: 'Lower the Receiver SNR slider and more bits arrive damaged: a single one is repaired when it was among the most doubtful of its frame, else the frame is dropped, and more than one nearly always drop it. The Seconds between even and odd slider spaces the reports along the track; from 4 up, one dropped frame leaves the next one without a partner recent enough to pair with, and below 4 several in a row can.'
motivation: Crisis maps and geospatial analysis are built from it.
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - crc-division
  objectives:
  - Find the preamble by correlation and decide each bit from its two half-microsecond halves.
  - Check the CRC-24 parity over the first 88 bits, and flip back a single-bit error its syndrome locates, when that bit was heard doubtfully.
  - Combine one even and one odd compact position report into a global latitude and longitude.
  - Say for which pairs there is no position, and why a pair flown too far apart gives a wrong one without a warning.
  misconceptions:
  - One report alone does not say where an aircraft is; its 17 bits give a place inside a zone, and some thirty latitudes share it.
  - The position is not the average of the two reports; it is the newest report's own place, and the other only tells which zone.
  - A parity that holds does not make a position right; two whole reports flown too far apart decode to a place hundreds of kilometres off.
  exercises:
  - id: round-down
    prompt: "Leave out the half that is added before the floor, so that the difference is cut off and not rounded. Run the published pair: 7.92 becomes 7, and the aircraft moves to another zone. Read which property the independent oracle names."
    input: { even: 8D40621D58C382D690C8AC2863A7, odd: 8D40621D58C386435CC412692AD6, newest_odd: false }
    mutations:
    - { find: '- n * b + 65536, 131072)', replace: '- n * b, 131072)' }
    violates: [nearest-zones-of-both-reports]
  - id: as-many-zones-for-the-odd
    prompt: "Give the odd report as many zones of longitude as the even one has. The zones are still right and the longitude is not; say why the error grows with the distance from Greenwich."
    input: { even: 8DABCDEF58A6215E89275F9316DC, odd: 8DABCDEF58A625BF18505D78A744, newest_odd: true }
    mutations:
    - { find: 'angle(fewer, columns[1]', replace: 'angle(n, columns[1]' }
    violates: [place-of-the-newest-report]
  - id: check-lies
    prompt: "Forget the 1000 ft below the ground that a height counts from, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it."
    input: { even: 8D40621D58C382D690C8AC2863A7, odd: 8D40621D58C386435CC412692AD6, newest_odd: false }
    mutations:
    - { find: '* 25 - 1000;', replace: '* 25;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [address-and-height-of-the-reports]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The two reports come from one aircraft and at most 10 s apart; the frames carry no time, so the caller has to see to it.
  invariants:
    - The newest report alone sets the position inside its zone; the other report only chooses the zone.
  limitations:
    - A pair flown more than some 5 km apart can decode to a wrong zone, hundreds of kilometres off, and nothing in the two frames shows it.
    - Beside one of the 58 latitudes where the count of longitude zones changes, two reports of one aircraft can fall on both sides; such a pair gives no position, and the next one may.
    - Reports from the ground and heights from satellites are other messages and are refused.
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
      most half a step of the odd zones, 2.59 m in latitude and at most 2.731 m in longitude on
      this track (34.4° to 60.6°), 3.77 m together, whatever the gap. The zone is right while the two
      reports lie within 5654 m in latitude (3/59°) and 6951 m in longitude (180/(NL(NL − 1))°), less
      some 5 m for their own rounding:
      with reports 1 s apart the two of a pair lie 240 m apart when they follow each other and, after dropped
      frames, at most 2160 m (9 s at 240 m/s; along the great circle it can come out under a metre more), so the mean error stays below 5 m.
    readout: Mean error over decoded fixes
    expect: { below: 5 }
    setup:
      params: { gap: 1 }
  - id: five-metres-at-ten-seconds
    statement: >-
      At the 10 s pairing limit the two reports of a pair lie 2400 m apart (10 s at 240 m/s, along the great circle under a metre
      more), the most at any gap, still inside the 5654 m and 6951 m
      within which the pair picks the right zone, so each fix is again off by its own quantisation,
      at most 3.77 m, and the mean error stays below 5 m.
    readout: Mean error over decoded fixes
    expect: { below: 5 }
    setup:
      params: { gap: 10 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: two-whole-position-reports, statement: "even and odd are each 28 hexadecimal digits of an airborne position report: format 17, type 9 to 18, its parity whole. Its latitude and its longitude may be any numbers of 17 bits, 0 to 131071." }
  - { id: one-aircraft-even-then-odd, statement: "even is an even report and odd an odd one, both of the same aircraft." }
  - { id: one-count-of-longitude-zones, statement: "The two latitudes lie between the poles and have the same count of longitude zones. A pair past a pole, or across one of the 58 latitudes where that count changes, has no position and is refused." }
  - { id: newest-odd-yes-or-no, statement: "newest_odd is true or false." }
  oracle: every-two-zones-tried
  properties:
  - address-and-height-of-the-reports
  - nearest-zones-of-both-reports
  - longitude-zones-of-the-latitude
  - place-of-the-newest-report
  trace:
    path: steps
    adapter: two-rounds-of-zones
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for a model of its own on whole numbers, that the rounded difference finds the zones of both reports whenever the two places lie less than half of 1/(n(n − 1)) of a turn apart, that no other zones lay them so near, that two reports of one place always lie so near for 2 to 60 zones, and two of an aircraft that moved as long as it moved less than a stated part of a turn, and that in its zone a report gives back the place sent to half a step of its 17 bits. It proves that what damage adds to the remainder of a frame depends on the damage alone, that one wrong bit in a whole frame is found and two are never taken for one, and that Gillham's code has one code for each of its 1280 heights. For every reference case it proves the parities, the address, the height, the zones and the place as parts of a turn counted from 0; that half a turn is −180 degrees is not stated. How many zones of longitude a latitude has is given to Lean and not proved, so nothing is proved of the refusals past a pole and across a change of that count. Nothing proves that an aircraft flew little enough between two reports, anything about degrees or rounding in floating point, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      grounds: "The kernel computes both sides of each statement (`decide`): no general theorem of the model is used."
      namespace: Algoglyph.ModeS
      title: ADS-B position decoding, the reference cases stated to Lean
      statement: 'let e := ({even_bytes} : List Nat).foldl (256 * · + ·) 0; let o := ({odd_bytes} : List Nat).foldl (256 * · + ·) 0; let f := if {newest} = 1 then o else e; syndrome (bits 88 (e >>> 24)) (BitVec.ofNat 24 e) = 0#24 ∧ syndrome (bits 88 (o >>> 24)) (BitVec.ofNat 24 o) = 0#24 ∧ [field e 53 1, field o 53 1, field e 8 24, field o 8 24] = [0, 1, {aircraft}, {aircraft}] ∧ (if field f 47 1 = 1 then some (squitterHeight (field f 40 12)) else height (field f 40 6 * 128 + field f 46 6)) = {height?} ∧ ({rows} : List Int) = [index 60 (field e 54 17) (field o 54 17) % 60, index 60 (field e 54 17) (field o 54 17) % 59] ∧ ({columns} : List Int) = [index {zones} (field e 71 17) (field o 71 17) % {zones}, index {zones} (field e 71 17) (field o 71 17) % max ({zones} - 1) 1] ∧ ({latitude_turn} : List Int) = [fix (60 - {newest}) (({rows} : List Int)[{newest}]!) (field f 54 17), (60 - {newest}) * parts] ∧ ({longitude_turn} : List Int) = [fix (max ({zones} - {newest}) 1) (({columns} : List Int)[{newest}]!) (field f 71 17), max ({zones} - {newest}) 1 * parts]'
      proof: 'by decide +kernel'
  cases: cases.json
  walk:
    edit: { find: "- n * b + 65536, 131072)", replace: "- n * b, 131072)" }
    editViolates: nearest-zones-of-both-reports
    editLabel: the rounding of the difference
    stepWord: Round
    lieViolates: [address-and-height-of-the-reports]
---

Compact position reports from two frames combined into a latitude and longitude.

An extended squitter is 112 bits sent by pulse-position modulation at 1 Mbit/s after an 8 µs preamble; the last 24 bits are a CRC-24 parity over the first 88, with generator polynomial 0x1FFF409. The receiver here finds the preamble by correlation, decides each bit by comparing its two half-microsecond halves, and checks the parity; a remainder that matches the syndrome of a single-bit error locates that bit, which is flipped back. Two wrong bits never leave such a remainder; three or more rarely do, and then the repair would make up a frame. So a bit is flipped only when no more than six were as doubtful, as in the Mode S receiver, and a frame that is then no airborne position report (format 17, type 9 to 18) is dropped: without that, one frame of seven damaged bits once became a position 5,244 km off (seed 1697118406 at 8 dB, 1 s apart).

A compact position report encodes latitude and longitude as 17-bit fractions of a zone. Even frames divide latitude into 60 zones and odd frames into 59, and longitude zones depend on the latitude band NL(lat); combining one even and one odd report resolves which zone the aircraft is in, and gives a global position to about 5 m. An even longitude zone is 360°/NL wide and an odd one 360°/max(1, NL − 1); NL falls from 59 on the equator to 1 past 87°. Where the two latitudes fall on two sides of a change of NL the pair is refused, and so is one of which either report would lie past a pole. A longitude runs from −180° up to but not 180°: half a turn is −180°, decided on whole numbers, because 360/39 · 19.5 comes out just below 180 in floating point.

The worked example of "The 1090 Megahertz Riddle" is the package's reference request: 8D40621D58C382D690C8AC2863A7 and 8D40621D58C386435CC412692AD6 give j = 8, NL = 36 and, the even report newest, 52.25720 N and 3.91937 E at 38,000 ft. The package's contract judges every answer without that formula: it tries every two zones and keeps the nearest, and reads NL from the table of 58 latitudes that receivers carry.

The plate's aircraft is time-lapsed, a few seconds of flight between reports, set by a control up to the 10 s within which a receiver pairs two reports; a report left older than that by a dropped frame is not paired, since the two could lie in different zones. Without that limit a single dropped frame at the default 8 s gap decoded a fix 681 km off (seed 1); the plate's test checks every decoded fix against its own quantisation over forty seeds at gaps of 8 and 10 s, with frames dropped. Over 85,000 seeds at 8 to 10 dB, measured once, the worst of some 517,000 fixes was 3.73 m off. That is a measurement and no guarantee: three or more damaged bits can still, very rarely, be mended into a whole position report of the same aircraft. `algorithm.lean` proves the bound for any track of pairs near enough, on a flat square; that half a step of longitude is at most 2.731 m on this track, and that the two places of each fix are rounded to 17 bits and so near, is assumed there (`Fix.Good`, which holds no frame and no parity). The widest half step is 2.7306 m, at 59.9546° where the count of zones falls from 30 to 29. That the pairs the plate makes are such pairs is tested, not proved: the test holds each fix to the bound of its own latitude.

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
| `steps` | [{ 9 fields }, { 9 fields }] |
| `zones_of_longitude` | 36 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `address`, `altitude_ft`, `latitude`, `longitude`, `zones_of_longitude`
- a chart of `latitude_zones`
- a chart of `longitude_zones`
- a table of `steps` (["even", "even_at", "even_zone", "index", … 9 items])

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
