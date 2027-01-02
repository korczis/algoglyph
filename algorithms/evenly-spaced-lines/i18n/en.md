---
schema: algoglyph.i18n/v1
id: evenly-spaced-lines
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Plug in a cheap charger and a quiet radio band fills with carriers that say nothing. Each of them alone could be a
station. Together they give themselves away: the supply switches on and off some hundred thousand times a second, and
every multiple of that rate lands in the spectrum, so the lines stand evenly. A receiver that sees the row can name
the trouble, and need not stop at each of its lines.

## steps

1. Take two of the `lines` and a number of steps between them; that gives a guess of where all places are.
2. Count the places that the lines from the one to the other take; with too few taken drop the guess.
3. Put a straight line through all lines on places, which gives a new start and spacing, and do so once more.
4. Of the lines within `tolerance` of a place keep the nearest, one to a place, without those far outside, and ask
   whether they are a row: enough places taken, four of five from the first to the last, and no raster of channels.
5. Of two rows keep the one with more lines, and of two as full the wider: `spacing`, `start`, `at`, `places`.

## complexity-interpretation

Every two lines are tried with every number of steps that leaves enough places taken, and each guess looks at the
lines between the two. That is the fourth power of the number of lines at worst. Most guesses end after a few lines,
so 42 random lines take about two million steps of the script. The worst request a search for costly
ones found takes about 3.5 million, and the page allows five.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/evenly-spaced-lines) and run the request below.
Five lines stand on six places 96 kHz apart; the fifth place is empty. Take 288000 out of the list and run again:
four lines are left, and nothing is marked. Put it back and add 12000 to `rasters`: every line is now a channel of
that raster, and again there is no row. Empty `rasters`, take 288000 out again and add 95000 instead: five lines
are there, two of them on one place, and that is still four places.

The picture of the plate is another test: its strangers can bend the answer. With its own settings the spacing found
is within half a kilohertz of the one sent for 397 of the seeds 1 to 400, and up to 0.7 kHz off for the other three.

```json input
{"lines":[0,96000,192000,288000,480000],"tolerance":3000,"rasters":[]}
```

## teaching

Write the eight lines of a supply on the board with four strangers between them and ask for the spacing. Most people
try the smallest gap first, and it is wrong. Then ask how many lines would convince them, and let them find evenly
spaced ones among twelve random numbers. The first broken exercise does just that. Say aloud that the proof is about
what is marked, and that how seldom chance does it was counted, not proved.

## accessibility

The IDE shows the trace as a table, one line per row found, with the two lines that suggested it, its spacing, its
first place and its lines. In the drawing the lines of the row are longer than the others, so nothing depends on colour alone. The Step
slider moves through the rows with the arrow keys, and each has a sentence a screen reader announces.

## objective.two-lines-suggest-a-row

Explain why two lines and a number of steps between them are enough to suggest a whole row.

## objective.how-many-lines-are-enough

Judge how many places a row must take when more lines are in view, and why chance sets that number.

## objective.what-spacing-cannot-tell

Name what even spacing alone cannot tell, such as channels from interference.

## misconception.even-means-a-supply

An even row is not proof of a power supply; stations on a channel raster stand as evenly.

## misconception.smallest-gap

The smallest gap between two lines is not the spacing; a strange line between two places makes a smaller one.

## misconception.fullest-there-is

The fullest row the search meets need not be the fullest there is; the search takes only what two lines suggest.
