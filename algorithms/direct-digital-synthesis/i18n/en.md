---
schema: algoglyph.i18n/v1
id: direct-digital-synthesis
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

To move a radio channel to the middle of the band you need a sine of just the right frequency, for
hours, without drift, and you must be able to change it at once when the listener turns the dial. An
analogue oscillator does neither well. A register of whole numbers does both: the frequency is the
number added at every sample, so it is exact, it is repeatable on every machine, and a new number
takes effect at the next sample with no jump in the wave.

## steps

1. Give the register `accumulator_bits` bits, so its range is `2^accumulator_bits`, one whole cycle.
2. Read the `frequency` off the word: the share of the range it adds is the share of the sample rate.
3. At every sample take the top `table_bits` bits of the phase as an address and read the sine there.
4. Add `tuning_word` to the phase and drop the carry.
5. The register is back at its start after `period` samples, the range divided by the powers of two the word shares with it.

```math
f = \frac{M f_s}{2^a}, \qquad \varphi_{n+1} = (\varphi_n + M) \bmod 2^a
```

The frequency f is the tuning word M times the sample rate over the range of a register of a bits. At
every sample the phase φ grows by M and wraps at the end of the range.

```math
P = \frac{2^a}{\gcd(2^a, M)}
```

The register repeats after P samples: its range over the greatest divisor it shares with the word.

## complexity-interpretation

A sample costs an addition and a look-up whatever the frequency, so a synthesiser runs at the full
rate of a radio. The memory doubles with every address bit while the strongest false tone falls by
six decibels, which is why real designs store a quarter of the sine and mirror it. Widening the
register costs almost nothing and halves the frequency step with every bit.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/direct-digital-synthesis) and run
the request below. Read `phase` and `address` side by side: the phase grows by 3000 every time, the
address by two or three. Then set `tuning_word` to 3072, whose low ten bits are zero, and see the
address grow by exactly 3 at every sample.

```json input
{"accumulator_bits":16,"table_bits":6,"output_bits":8,"tuning_word":3000,"sample_rate":48000,"samples":32}
```

## teaching

Ask learners how a register that only holds whole numbers can make a frequency that does not divide
the sample rate: the wave is sampled at a different place in every cycle, and the register remembers
where. The broken exercise drops the bits the table does not use, which seems harmless because they
never reach the output; the frequency goes wrong at once, because those bits are what the next cycles
are made of. Say aloud that the Lean file proves the register exact and its period, not the purity of
the sine.

## accessibility

The IDE shows the trace as a table, one row per sample with the phase, the address and the value, so
the climb and the wrap read as numbers. `frequency`, `resolution` and `period` are single values a
screen reader announces. The Step slider moves through the samples with the arrow keys.

## objective.word-to-frequency

Read a frequency off a tuning word, and the finest step off the register's width.

## objective.no-drift

Explain why the wave never drifts, though its frequency is a fraction of the sample rate.

## objective.bits-to-purity

Relate the table's address bits to the strongest false tone, six decibels a bit.

## misconception.table-tunes

A larger table does not tune finer; the register's width sets the step, and the table only the purity.

## misconception.error-is-noise

Cutting phase bits off does not add noise evenly; the error repeats, so it gathers into a few false tones.

## misconception.two-periods

The period of the register is not the period of the wave; the wave may cross zero anywhere between two samples and still repeat exactly only much later.
