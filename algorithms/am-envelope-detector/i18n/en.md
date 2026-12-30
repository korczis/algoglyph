---
schema: algoglyph.i18n/v1
id: am-envelope-detector
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Aircraft still talk to the tower in AM, and one reason is that it is so easy to receive: the message is
the strength of the carrier and nothing else. A receiver need not know the carrier's phase, and may be
tuned beside it by more than an aircraft's Doppler shift. It takes the length of each sample, and the
voice is there.

## steps

1. Take the length of the sample, the `envelope`.
2. If there is no carrier yet, start it at this envelope.
3. Move the carrier towards the envelope by `1/average` of the difference.
4. The sound, `audio`, is the difference left as a share of the carrier, or nothing where there is no carrier.
5. At the end read the `depth` off the largest and the smallest envelope.

```math
e_n = \sqrt{i_n^2 + q_n^2}, \qquad c_n = c_{n-1} + \frac{e_n - c_{n-1}}{N}, \qquad a_n = \frac{e_n - c_n}{c_n}
```

The envelope e is the length of the sample. The carrier c moves towards it by one part in N of the
difference, where N is `average`. The sound a is how far the envelope stands above the carrier, as a
share of the carrier.

## complexity-interpretation

Four multiplications, a square root and one division a sample cost nothing beside the filter that cut
the channel out of the band. Only one number, the carrier, is kept from sample to sample, so a
receiver can follow many channels at once.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/am-envelope-detector) and run the
request below. Read `envelope` and `carrier` side by side: the envelope swings from 17 down to 1, the
carrier goes after it slowly. Then multiply every value of `i` and `q` by ten: the envelopes and the
carriers grow tenfold and `audio` stays as it was.

```json input
{"i":[4,6,8,6,4,2,0,2,4],"q":[3,8,15,8,3,0,1,0,3],"average":4}
```

## teaching

Let learners guess what a tuning error does to the sound before they move it on the plate; most expect
a whistle, and hear nothing change. The broken exercise shows where the whistle would come from: a
detector on the in-phase wire alone sees the angle too. Then push the depth past 100 % and ask whether
the receiver could undo the damage. Say aloud that the Lean file proves the exact arithmetic, not the
rounded one.

## accessibility

The IDE shows the trace as a table, one row per sample with the envelope, the carrier and the audio, so
the swing reads as numbers. `carrier`, `peak`, `valley` and `depth` are single values a screen reader
announces. The Step slider moves through the samples with the arrow keys.

## objective.length-is-the-message

Read the message off the length of an IQ sample, whatever its angle.

## objective.carrier-is-the-volume

Explain why dividing by the carrier makes a weak and a strong station equally loud.

## objective.when-it-fails

Predict when the envelope stops being the message, from the depth of the modulation.

## misconception.exact-tuning

The receiver need not be tuned exactly; a tuning error turns the samples and leaves their lengths as they are.

## misconception.one-wire

The in-phase part alone is not the envelope; its size also swings with the angle, so a tuning error becomes a whistle.

## misconception.just-loud

Over-modulation is not loudness that can be turned down later; the envelope has folded at zero and the message cannot be read back from it.
