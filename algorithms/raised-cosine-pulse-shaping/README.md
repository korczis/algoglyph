---
id: raised-cosine-pulse-shaping
title: Raised-cosine pulse shaping
taxonomy: signals/radio
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: nyquist-telegraph-1928
    ref: 'The conditions for a wave that is not distorted at the instants it is read, and the spectra that meet them'
    purpose: history
  - id: proakis-salehi-2008
    ref: 'The chapter on digital communication through band-limited channels'
    purpose: algorithm-reference
tags:
  - nyquist
  - isi
  - pulse
complexity: O(k · r · s) for k symbols, a reach of r symbols and s samples a symbol
interaction: Read the line a little late and watch the eye close. Then turn the roll-off up, and it opens again, for a wider band.
motivation: A hard switch from one symbol to the next splashes over the whole band. A smooth pulse stays in its channel but runs into its neighbours. This pulse does both, stays in the band and leaves the neighbours alone where it matters.
bounds:
  model: multiplications of k symbols with a pulse of r symbols to either side at s samples a symbol
  best: k · (2 · r · s + 1)
  worst: k · (2 · r · s + 1)
relations:
  - type: related_to
    target: rds-block-sync
    reason: RDS sends its bits through this shape with the widest slope, half of it in the sender and half in the receiver.
  - type: related_to
    target: window-method-fir
    reason: A pulse with no slope is the ideal low pass cut off, and the factor for the slope calms it as a window does.
pedagogy:
  difficulty: intermediate
  objectives:
    - Say what a pulse must be at the instants of the other symbols, and why the rest of it does not matter there.
    - Explain what the roll-off costs and what it buys.
    - Read an eye diagram and find the instant at which to read the symbols.
  misconceptions:
    - The pulses do overlap, and strongly; they only leave one another alone at the instants.
    - Cutting the pulse off does no harm at the instants; it lets energy out of the band.
    - A roll-off of nought is not the best because it is the narrowest; a small error in the clock then costs most.
  exercises:
  - id: wrong-slope
    prompt: Leave the roll-off out of the factor for the slope, run it and read which properties the independent oracle names. The symbols are still read well, so the instants alone do not tell whether the band is kept.
    input: { symbols: [1, -1, -1, 1], per_symbol: 4, reach: 3, rolloff: 0.35 }
    mutations:
    - { find: 'let u = 2.0 * input.rolloff * t;', replace: 'let u = 2.0 * t;' }
    violates: [pulse-has-its-spectrum, nothing-left-of-line]
  - id: check-lies
    prompt: Say that no symbol was sent, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { symbols: [1, -1, -1, 1], per_symbol: 4, reach: 3, rolloff: 0.35 }
    mutations:
    - { find: 'steps: steps }', replace: 'steps: [] }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [symbols-read-back]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - There is at least one symbol, and the pulse reaches at least one symbol to either side.
  invariants:
    - After every symbol the line holds that symbol and all before it at their instants, and nothing at the instants still to come.
  limitations:
    - The symbols are clean only at their instants. Whoever reads early or late reads the neighbours as well.
    - The channel must not bend the pulse. An echo brings the interference back, and an equaliser has to take it out.
    - With half of the shape in the sender the line on the air is not clean at the instants; only the receiver's half makes it so.
experiments:
  - id: narrow-and-late
    title: The narrowest band, read a tenth of a symbol late
    params: { rolloff: 0, late: 0.1 }
    observe: The eye is only about three fifths open. The long tails of many neighbours add up as soon as the instant is missed.
  - id: wide-and-late
    title: The widest band, read as late
    params: { rolloff: 1, late: 0.1 }
    observe: Nine tenths of the eye stay open, for twice the band.
  - id: cut-short
    title: A pulse cut off after one symbol
    params: { rolloff: 0, reach: 1 }
    observe: The readings are still right to the last digit. The price is energy outside the band, several hundredths of the whole.
claims:
  - id: no-interference
    statement: Read at the instants, every symbol is what was sent, whatever its neighbours are.
    readout: Furthest a reading is off
    expect: { below: 0.0001 }
  - id: stays-in-the-band
    statement: At the roll-off chosen first, 0.35, less than a thousandth of a hundredth of the energy of the pulse, cut off after five symbols, lies beyond its band; with no roll-off it is nearly a hundredth.
    readout: Energy beyond the band
    expect: { below: 0.001 }
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: symbols-to-send, statement: 'symbols holds 1 to 64 numbers within ±1e6.' }
  - { id: pulse-to-send-with, statement: 'per_symbol is a whole number from 1 to 16, reach one from 1 to 8, and rolloff from 0 to 1.' }
  oracle: line-taken-apart
  properties:
  - pulse-has-its-spectrum
  - nothing-left-of-line
  - symbols-read-back
  trace:
    path: steps
    adapter: symbols-at-their-instants
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over any ordered field, so for the real numbers too, that builds the pulse by the script's formula from the roll-off and the reach and adds it once for every symbol: that the pulse is one in its middle and nothing at the instants of all other symbols, whatever the roll-off; that every symbol finds its instant empty, stands there after, and still stands there at the end; that every value of the line is the sum over the symbols of each times the pulse in its own place; that the pulse is the same to both sides, and which it is with one sample to a symbol, and with two at the widest roll-off; that the spectrum usually stated for it adds up to one with its mirror image about the edge of the narrowest band; and that every reference case has the pulse, the line and the steps stated. The model is given pi and a sine by the properties it needs. Nothing proves that this spectrum is the one of the pulse, how much of a cut-off pulse lies outside the band, anything between the instants or about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.RaisedCosinePulseShaping
      title: Raised-cosine pulse shaping, the reference cases stated to Lean
      statement: 'Answers {symbols} {per_symbol} {reach} {rolloff_of} {taps} {tap_dens} {values} {value_dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'let u = 2.0 * input.rolloff * t;', replace: 'let u = 2.0 * t;' }
    editViolates: pulse-has-its-spectrum
    editLabel: the roll-off in the slope
    stepWord: Symbol
    lieViolates: [symbols-read-back]
---

Send a one as a high level and a nought as a low one, switch between them at once, and the signal needs a band without end. A real channel has an edge. What gets through is rounded, and every symbol runs into the next.

**Zero where it counts.** Harry Nyquist saw in 1928 that the running over does no harm if it is planned. The receiver looks at the line only once per symbol. So let the pulse be one at its own instant and zero at the instants of all others. In between it may do what it likes. Then every reading holds one symbol and nothing else.

**The narrowest pulse.** The sine of pi t over pi t does this, and it fits into half the symbol rate, the least there is. But its tails die slowly. Read a little late and many of them add up.

**The slope.** Instead of ending the band in a cliff, let it fall like half a wave of a cosine. What is missing below the old edge is there above it, so the zeros stay where they were. The tails now die much sooner. The width of the slope is the roll-off: with 0.35 the band is a third wider than the least, with 1 it is twice as wide.

**The eye.** Cut the line into pieces and lay them over one another. At the right instant all the lines go through a few points, and there is an opening between them. How high it is says how much noise is allowed, and how wide it is says how far the clock may be off.

**Two halves.** In a radio the shape is mostly split. The sender takes the root of the spectrum and the receiver takes it again, so that the receiver's filter is matched to the pulse as well. Only both together leave the neighbours alone.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `per_symbol` | integer | 4 | 1 to 16 |
| `reach` | integer | 3 | 1 to 8 |
| `rolloff` | number | 0.35 | 0.0 to 1.0 |
| `symbols` | json | [1.0, -1.0, -1.0, 1.0] | at most 64 items |

## Result of the reference request

| Field | Value |
|---|---|
| `steps` | [{"at":12,"before":0.0,"symbol":0,"value":1.0}, {"at":16,"before":3.470064663165326e-17,"symbol":1,"value":-1.0}, {"at":20,"before":-5.856822906837241e-17,"symbol":2,"value":-1.0}, {"at":24,"before":4.577829272513288e-19,"symbol":3,"value":1.0}] |
| `taps` | [1.1290847122185442e-17, 0.030040974732186136, 0.05703369480556633, 0.05305819773754377, … 25 items] |
| `values` | [1.1290847122185442e-17, 0.030040974732186136, 0.05703369480556633, 0.05305819773754377, … 37 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a table of `steps` (["at", "before", "symbol", "value"])
- a chart of `taps`
- a chart of `values`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.raised-cosine-pulse-shaping) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/raised-cosine-pulse-shaping) |
| CLI | `echo '{"per_symbol":4,"reach":3,"rolloff":0.35,"symbols":[1.0,-1.0,-1.0,1.0]}' \| just capabilities invoke algoglyph.raised-cosine-pulse-shaping -` |
| Rhai | `raised_cosine_pulse_shaping(#{ … })` or `invoke("algoglyph.raised-cosine-pulse-shaping", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.raised-cosine-pulse-shaping/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_raised-cosine-pulse-shaping` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
