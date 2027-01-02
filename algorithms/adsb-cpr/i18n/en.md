---
schema: algoglyph.i18n/v1
id: adsb-cpr
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Every airliner calls out its position about twice a second on 1090 MHz, and anybody with a cheap receiver
can listen. The message has room for 17 bits of latitude and 17 of longitude, too few to name a place on
Earth to a few metres. So the aircraft sends only where it is inside a zone, and cuts the Earth in two
slightly different ways by turns. Two messages together then say what neither says alone.

## steps

1. Check both frames: 28 hexadecimal digits, a parity that holds, one address, the first report even and the second odd.
2. Take the 17 bits of latitude of both and round the difference, 59 times the even part less 60 times the odd one; this `index` gives both zones of latitude.
3. Read each latitude, and count how many zones of longitude it has. If the two counts differ, there is no position.
4. Do the same with the bits of longitude and that count of zones.
5. Answer the place of the newest report, in its zone.

## complexity-interpretation

The work is the same for every pair: two remainders over 88 bits, two rounded differences and one cosine.
A receiver that hears a thousand frames a second spends its time on finding them in the noise, not here.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/adsb-cpr) and run the request below.
The aircraft was at 50° north and 14° east when it sent the first report, and 6.7 km further north when it
sent the second. That is too far: the index rounds to the next whole number, and the answer is 44° north
and 12.4° east, some 680 km away. Nothing in the two frames shows the mistake, which is why a receiver
pairs only reports at most 10 seconds apart.

```json input
{"even":"8DABC12358A1015556F49FE99ECB","odd":"8DABC12358A104D12EE0B61206A0","newest_odd":false}
```

## teaching

Draw a circle twice, cut once into six parts and once into five. One pupil hides a mark somewhere and
tells only how far into its part it lies, on both circles. The class finds the two parts. Then let the mark
move a little between the two hints, and a little more, until the class finds a wrong part without noticing.

## accessibility

The IDE shows the trace as a table with one row for latitude and one for longitude: the number of zones,
both parts, the index, both zones and both places in degrees. The picture repeats the zones in words, and
the found zone is marked by a line as well as by its colour. The Step slider moves with the arrow keys.

## objective.find-the-preamble

Find the preamble by correlation and decide each bit from its two half-microsecond halves.

## objective.check-the-parity

Check the CRC-24 parity over the first 88 bits, and flip back a single-bit error its syndrome locates, when that bit was heard doubtfully.

## objective.combine-two-reports

Combine one even and one odd compact position report into a global latitude and longitude.

## objective.when-there-is-no-position

Say for which pairs there is no position, and why a pair flown too far apart gives a wrong one without a warning.

## misconception.one-report-is-enough

One report alone does not say where an aircraft is; its 17 bits give a place inside a zone, and some thirty latitudes share it.

## misconception.average-of-two

The position is not the average of the two reports; it is the newest report's own place, and the other only tells which zone.

## misconception.parity-makes-it-right

A parity that holds does not make a position right; two whole reports flown too far apart decode to a place hundreds of kilometres off.
