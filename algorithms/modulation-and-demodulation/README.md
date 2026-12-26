---
id: modulation-and-demodulation
title: Modulation and demodulation
aliases:
  - modem
  - AM, SSB, FM, PSK, QAM, FSK, OFDM
taxonomy: signals/radio
status: live
engine: custom
capability: algoglyph.dsp.modem-symbols
also_calls:
  - algoglyph.dsp.modulations
  - algoglyph.dsp.modem-audio
  - algoglyph.dsp.modem-echo
  - algoglyph.dsp.spectrum
sources:
  - id: proakis-salehi-2008
    ref: "Chapter 3: Digital Modulation Schemes; Chapter 4: Optimum Receivers for AWGN Channels"
    purpose: algorithm-reference
  - id: etsi-en-302-307-2
    purpose: algorithm-reference
  - id: lyons-udsp-2010
    ref: "Chapter 8: Quadrature Signals"
    purpose: further-reading
tags:
  - modulation
  - demodulation
  - constellation
  - iq
  - error-rate
complexity: 'O(N) samples each way; a symbol costs O(1) to decide on a square lattice, O(M) on any other table and O(states) for the likeliest sequence'
interaction: Choose a family and one of its modulations, then raise the noise or push the carrier or the clock off; the kernel sends, disturbs and receives it in the worker, and the chart holds the measured error rate against theory.
related:
  - fm-quadrature-demodulation
  - window-method-fir
  - hilbert-analytic
  - digital-pll
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
    - fm-quadrature-demodulation
  objectives:
    - Read a modulation as a table of points, a step of the phase, a tone, a pulse or a waveform made of these.
    - Say what more points a symbol cost, by the noise at which each table reaches the same error rate.
    - Tell a receiver that is given its carrier and clock from one that finds them, and a lost one from a poor one.
  misconceptions:
    - The number of points alone does not define a modulation; 16-QAM, 16-PSK and 16-APSK stand the noise differently.
    - Spreading a signal does not make it stronger against white noise; DSSS at the same energy a symbol errs as BPSK does.
  exercises:
  - id: plain-labels
    prompt: Let the sender number the levels in plain binary while the receiver still reads Gray labels, then run it and read which property the independent oracle names. Every point is read right, yet four bits come back wrong; the two sides must agree on the names, not only on the points.
    input: { bits_per_axis: 2, bits: [0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0], push_i: 60, push_q: -80 }
    mutations:
    - { find: '2 * level_of(label) - (2 ** count - 1)', replace: '2 * label - (2 ** count - 1)' }
    violates: [points-are-gray-labelled]
  - id: check-lies
    prompt: The same plain labels with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { bits_per_axis: 2, bits: [0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0], push_i: 60, push_q: -80 }
    mutations:
    - { find: '2 * level_of(label) - (2 ** count - 1)', replace: '2 * label - (2 ** count - 1)' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [points-are-gray-labelled]
algorithm:
  paradigm: transform
  properties:
    deterministic: true
    online: true
  invariants:
    - Every constellation has mean energy 1, so tables are compared at the same energy a symbol.
experiments:
  - id: sixteen-phases
    title: Sixteen points on a circle
    params: { family: phase-shift, phase-shift: psk-16 }
    observe: At the same noise as 16-QAM the points on the circle lie nearer to each other, and more of them are read wrong.
  - id: carrier-off
    title: The carrier two thousandths of a turn off
    params: { offset: 2 }
    observe: The receiver finds the carrier; the points stand still although the signal turns, and the readout says it holds.
  - id: carrier-lost
    title: The carrier too far off
    params: { family: quadrature, quadrature: qam-64, noise_db: 26, offset: 50 }
    observe: The loop does not catch it. The readout says so, and the error rate is that of guessing, not a number to trust.
  - id: spread-spectrum
    title: A signal under the noise
    params: { family: spread, spread: dsss, noise_db: 8 }
    observe: A sample is 22 dB weaker than the noise and no plot of the signal shows it; added up over the code's 1023 chips it is read.
  - id: minimum-shift
    title: Minimum-shift keying
    params: { family: frequency-shift, frequency-shift: msk, noise_db: 6 }
    observe: The signal never leaves the circle, and the likeliest sequence is read about as well as BPSK at the same energy.
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: message-in-whole-symbols, statement: 'bits_per_axis is a whole number from 1 to 5, and bits a list of 1 to 640 zeros and ones whose length is a multiple of two times bits_per_axis.' }
  - { id: push-within-the-plane, statement: 'push_i and push_q are whole numbers from -6400 to 6400, hundredths of half the distance between two levels.' }
  oracle: reflected-gray-table
  properties:
  - points-are-gray-labelled
  - decisions-are-the-nearest-points
  - received-bits-name-the-decisions
  - table-energy-is-the-mean
  trace:
    path: steps
    adapter: constellation-decisions
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over whole numbers, that the folds undo every Gray label the tables use, that two neighbouring labels differ in one bit, that the level read is no farther than any other for every push, that a push below half the distance between two levels changes no decision, and that each reference case has the table, the energy, the number of wrong bits and the last point stated. Nothing proves anything about filters, clock or carrier recovery or error rates under noise, or that the Rhai script or the kernel computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.Modulation
      title: Modulation and demodulation, the reference cases stated to Lean
      statement: 'Answers {bits_per_axis} {bits} ({push_i}) ({push_q}) {levels} {mean_energy} {bit_errors} ({last_i}) ({last_q})'
      proof: 'by decide +kernel'
  cases: cases.json
  walk:
    edit: { find: '2 * level_of(label) - (2 ** count - 1)', replace: '2 * label - (2 ** count - 1)' }
    editViolates: points-are-gray-labelled
    editLabel: the labels
    stepWord: Symbol
    lieViolates: [points-are-gray-labelled]
---

A message put on a carrier and read back: every modulation the kernel knows, sent, disturbed and received, with its error rate held against theory.

A radio wave says nothing until something about it changes. An analogue modulation lets the message change its height or its angle all the time. A digital one changes it once a symbol, to one of M states, and the receiver has to say which one it was. What is drawn as a table of points is the height and the phase of the carrier in each state. The receiver's filter gathers one symbol's energy into one point, noise moves that point, and the nearest entry of the table is the answer.

The families differ in what they change. Amplitude, phase and quadrature keying choose a point and hold it; differential phase keying says the message by the step from the point before, so it needs no carrier phase and pays for that in noise. Frequency keying turns the phase at one of M rates and never jumps. A pulse carries its value in its height, width or place. The waveforms are made of these: OFDM puts a point on each of many carriers, spread spectrum multiplies each by a code, a hop or a chirp, and a satellite's subcarrier splits it to both sides of the carrier. A radar's waveform carries no message at all, and its receiver answers with an estimate: how far and how fast.

With the carrier and the clock at 0 the receiver is given both, and the measured rate can be held to theory's, which assumes the same: exact for the square tables, the phases and orthogonal tones, a bound from above for crosses and rings. Push either off and the receiver has to find the level, the clock (Gardner's detector) and the carrier (a loop driven by its own decisions). A table that looks the same after a turn leaves that turn open; a known word of 64 symbols settles it. The word is sent again after the message; when it is not where it should be, or turned, the plate says that the receiver did not hold.

Choose the figure. The decision points show what the receiver judged. The eye diagram lays every two symbols of the received signal over each other, I above and Q below, before any filter of the receiver: noise closes it and a clock that is off smears it. The spectrum, computed by `algoglyph.dsp.spectrum`, shows the width the scheme takes, in symbol rates for a digital one and in hertz for audio and radar.

The tables of 16 to 256 APSK are those of DVB-S2 and DVB-S2X, read from the standards, because a number of points does not say where they stand. There is no 8-QAM here for the same reason: no one shape is meant by it. AFSK is always named with what carries it. A name such as GMSK is used by whole systems with their own framing, filters and codes; nothing here receives those systems.

The script of this page is the square table alone, in whole numbers: bits to Gray labels, labels to a point, a push by the channel and the nearest point back to bits. It runs in the IDE, where a step is a symbol, and an independent judge writes the table out and searches every level. The kernel's square tables, among all its others, have the same points and the same nearest-point decision, but name them as 3GPP TS 38.211 does: the bits of the two axes take turns and a leading 0 is the positive side. A label read here is therefore not the kernel's label of the same point.

The signals are synthetic, white noise and a steady offset are all that disturbs them, and nothing is sent to a radio. The computation is the kernel of the capabilities algoglyph.dsp.modulations and algoglyph.dsp.modem-symbols, -audio and -echo, the same code the command line, scripts, the local HTTP host and the MCP server call.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `bits` | json | [0, 0, 0, 0, … 16 items] | at most 640 items |
| `bits_per_axis` | integer | 2 | 1 to 5 |
| `push_i` | integer | 60 | -6400 to 6400 |
| `push_q` | integer | -80 | -6400 to 6400 |

## Result of the reference request

| Field | Value |
|---|---|
| `bit_errors` | 0 |
| `levels` | 4 |
| `mean_energy` | 10 |
| `received` | [0, 0, 0, 0, … 16 items] |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `bit_errors`, `levels`, `mean_energy`
- a chart of `received`
- a table of `steps` (["i", "n", "q", "read_i", "read_q"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.modulation-and-demodulation) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/modulation-and-demodulation) |
| CLI | `echo '{"bits":[0,0,0,0,0,1,1,1,1,0,0,1,1,1,1,0],"bits_per_axis":2,"push_i":60,"push_q":-80}' \| just capabilities invoke algoglyph.modulation-and-demodulation -` |
| Rhai | `modulation_and_demodulation(#{ … })` or `invoke("algoglyph.modulation-and-demodulation", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.modulation-and-demodulation/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_modulation-and-demodulation` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
