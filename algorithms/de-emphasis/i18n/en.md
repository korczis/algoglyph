---
schema: algoglyph.i18n/v1
id: de-emphasis
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Listen to a weak FM station and what disturbs is a hiss, not a hum: the noise of FM lies in the treble.
In the 1930s stations began to send the treble louder than it is, so that a receiver could turn it down
again together with the hiss. Every FM receiver has had this filter since, a resistor and a capacitor
then, three lines of code now.

## steps

1. Work out d, the time constant in samples: `tau` times `sample_rate` over a million.
2. Take the sample and d times the output before, and divide by 1 + d; that is the `value`.
3. Remember it for the next sample.
4. For the station's side, set `boost`: the sample and d times its difference from the last one.
5. Read off `keep`, how much of the past stays each time, and the `corner` in hertz.

```math
d = \frac{\tau f_s}{10^6}, \qquad y_n = \frac{x_n + d\,y_{n-1}}{1 + d}
```

The time constant τ, given in microseconds, becomes d samples. The receiver adds d times its last output
to the sample and divides by one plus d.

```math
y_n = x_n + d\,(x_n - x_{n-1})
```

The station does the reverse: it adds to the sample d times its difference from the last one.

## complexity-interpretation

Two multiplications and one number to remember are as cheap as a filter gets. Even so it is run at the high
rate of the discriminator, four or eight times above the audio, because there the difference is a good
stand-in for the slope.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/de-emphasis) and run the request
below, the station's side of a step. The edge leaps to 4 and the step stands at 1. Copy the values into
`samples`, set `boost` to false and run again: the step is back, to the last digit.

```json input
{"samples":[0,1,1,1,0,0],"sample_rate":60000,"tau":50,"boost":true}
```

## teaching

Start from the two equations side by side and let learners solve the second for y; no transform is needed.
Then ask where the noise came in, before or after the station's filter, and what follows. The broken
exercise remembers the wrong number; ask why a long constant tone would not show it. Say aloud that the
Lean file proves the pair exact for every signal, and says nothing of how much noise there is.

## accessibility

The IDE shows the trace as a table, one row per sample with the change and the value, so the approach to a
step reads as changes that shrink by the same factor. `keep` and `corner` are single values a screen reader
announces. The Step slider moves through the samples with the arrow keys.

## objective.solve-the-equation

Derive the receiver's recursion from the station's equation.

## objective.noise-not-music

Explain why the noise falls and the music does not change.

## objective.three-names-of-tau

Turn the time constant into a corner frequency and into a share kept a sample.

## misconception.dulls-the-music

De-emphasis does not dull the music; it takes back what the station added.

## misconception.matter-of-taste

The constant is not a matter of taste; it is 50 µs in Europe and 75 µs in America, and the wrong one changes the treble.

## misconception.studio-noise

It wins nothing against noise that was in the studio already; that went through both filters.
