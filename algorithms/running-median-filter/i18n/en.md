---
schema: algoglyph.i18n/v1
id: running-median-filter
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

An old record crackles. Between the crackles the music is whole, and only a few samples in a thousand are
ruined. To average them with their neighbours is to ruin the neighbours too. To ask the neighbours which
value is the ordinary one here repairs the crackle and leaves the rest.

## steps

1. Fill a sorted window with the samples around the first one, the ends repeated.
2. For each next sample take the one that falls out of the window, found by halving.
3. Put the new one in its place, found by halving too.
4. The value in the middle of the window is the answer.

## complexity-interpretation

The searches cost a handful of comparisons. The values shifted to close one gap and open another cost
more, at most the window's width a step; `moved` counts them.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/running-median-filter) and run the
request below, a step from 1 to 9 with one click of 30 and one of -20. Both are gone, and the step is where
it was. Set `width` to 1 and nothing changes at all.

```json input
{"samples":[1,2,30,1,2,9,10,-20,9,10],"width":3}
```

## teaching

Let seven people stand in a row by height and ask for the height of the one in the middle. Then put the
tallest on a chair and ask again. That is `outvoted`, which the Lean file proves for any window. Then let
four of the seven climb on chairs.

## accessibility

The IDE shows the trace as a table, one row per sample with what left the window, what came, its lowest,
highest and median, so nothing depends on colour. `changed` and `moved` are single values a screen reader
announces. The Step slider moves through the samples with the arrow keys.

## objective.one-vote-each

Explain why a value that is far off counts no more in a median than one that is slightly off.

## objective.longest-click

Say how long a click a window of a given width removes.

## objective.keep-it-sorted

Keep a window sorted while it slides, instead of sorting it anew.

## misconception.smooths-everything

The median does not smooth everything; a ramp and an edge pass it unchanged.

## misconception.has-a-response

It is not a filter with a frequency response; two signals added do not give the sum of their medians.

## misconception.wider-is-better

A wider window is not always better; what is shorter than half of it disappears, wanted or not.
