---
schema: algoglyph.i18n/v1
id: raised-cosine-pulse-shaping
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Neighbours who talk at the same time can still be understood, if each falls silent at the moment the other says the
word that matters. This is how symbols share a narrow channel.

## steps

1. Work out the pulse: the sine of pi t over pi t, times the factor for the slope, for every sample as far as it reaches.
2. Start with an empty line, long enough for all symbols and half a pulse at either end.
3. For every symbol add the pulse, times the symbol, one symbol further on than the last.
4. Read the line once per symbol, at the middle of its pulse.

```math
h(t) = \frac{\sin \pi t}{\pi t} \cdot \frac{\cos \pi \alpha t}{1 - (2 \alpha t)^2}
```

The pulse at the time t, counted in symbols, is the sine of pi t over pi t, times the factor that the
roll-off α gives its slope.

## complexity-interpretation

Every symbol costs one multiplication for each sample of the pulse. A low roll-off needs a long pulse to keep inside
its band, so a narrow channel is paid for with work as well as with a better clock.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/raised-cosine-pulse-shaping) and run the request
below, the widest slope with two samples a symbol. The pulse is a half, one and a half, so halfway between two symbols
the line has their mean. Set `rolloff` to 0 and the values between change, but not those at the instants.

```json input
{"symbols":[1,-1,-1,1],"per_symbol":2,"reach":2,"rolloff":1}
```

## teaching

Draw one pulse on tracing paper for every symbol, shift them by one symbol each, and let the class add them up at the
instants first and in between afterwards.

## accessibility

The IDE shows the trace as a table, one row per symbol with the sample of its instant, what stood there before and what
stands there now, so nothing depends on colour. The Step slider moves through the symbols with the arrow keys.

## objective.zero-at-the-others

Say what a pulse must be at the instants of the other symbols, and why the rest of it does not matter there.

## objective.cost-of-rolloff

Explain what the roll-off costs and what it buys.

## objective.read-the-eye

Read an eye diagram and find the instant at which to read the symbols.

## misconception.they-overlap

The pulses do overlap, and strongly; they only leave one another alone at the instants.

## misconception.cutting-off

Cutting the pulse off does no harm at the instants; it lets energy out of the band.

## misconception.narrowest-not-best

A roll-off of nought is not the best because it is the narrowest; a small error in the clock then costs most.
