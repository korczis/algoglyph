---
# Derived by `node scripts/i18n.mjs --write` from algorithms/adsb-cpr (i18n/*.md, algorithm.rhai, contract.json), algorithms/adsb-cpr/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: adsb-cpr
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# ADS-B position decoding

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/adsb-cpr?file=algorithms%2Fadsb-cpr%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Two position reports an aircraft sent, one even and one odd, as hexadecimal: their parity, the height, the zones they lie in and the latitude and longitude they give together.

## Motivation

Every airliner calls out its position about twice a second on 1090 MHz, and anybody with a cheap receiver
can listen. The message has room for 17 bits of latitude and 17 of longitude, too few to name a place on
Earth to a few metres. So the aircraft sends only where it is inside a zone, and cuts the Earth in two
slightly different ways by turns. Two messages together then say what neither says alone.

## How it works

A frame is 88 bits and a CRC-24 (generator 0x1FFF409) that must leave no remainder. A report gives its place inside a zone as 17 bits of latitude and of longitude, not which zone: 60 zones of latitude for the even report and 59 for the odd, and as many of longitude as fit the latitude, one fewer for the odd. Where the two places lie near each other, floor((n − 1)·a − n·b + ½), with a and b as parts of a zone, tells both zones. `latitude_zones` and `longitude_zones` are those of the even and of the odd report. The height is in steps of 25 ft, or of 100 ft in Gillham's code. The position is the odd report's when `newest_odd`, else the even one's. Longitudes run from -180 up to but not 180.

`steps` holds the two rounds of this, latitude first, because it says how many zones of longitude there are: the zones of an even report, the two parts of 17 bits, `index` (the rounded difference), the zone of each report, and where each report alone then lies, in degrees.

### Step by step

1. Check both frames: 28 hexadecimal digits, a parity that holds, one address, the first report even and the second odd.
2. Take the 17 bits of latitude of both and round the difference, 59 times the even part less 60 times the odd one; this `index` gives both zones of latitude.
3. Read each latitude, and count how many zones of longitude it has. If the two counts differ, there is no position.
4. Do the same with the bits of longitude and that count of zones.
5. Answer the place of the newest report, in its zone.

## Assumptions

- even and odd are each 28 hexadecimal digits of an airborne position report: format 17, type 9 to 18, its parity whole. Its latitude and its longitude may be any numbers of 17 bits, 0 to 131071.
- even is an even report and odd an odd one, both of the same aircraft.
- The two latitudes lie between the poles and have the same count of longitude zones. A pair past a pole, or across one of the 58 latitudes where that count changes, has no position and is refused.
- newest_odd is true or false.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `even` | text | `"8D40621D58C382D690C8AC2863A7"` |  | an airborne position report (format 17, type 9 to 18) with an even position |
| `newest_odd` | yes or no | `false` |  | the odd report came last |
| `odd` | text | `"8D40621D58C386435CC412692AD6"` |  | one of the same aircraft with an odd position, at most 10 s apart |

## Output

| Field | Type |
|---|---|
| `address` | text |
| `altitude_ft` | integer |
| `latitude` | number |
| `latitude_zones` | list of integers |
| `longitude` | number |
| `longitude_zones` | list of integers |
| `steps` | list of records (even, even_at, even_zone, index, odd, odd_at, odd_zone, of, zones) |
| `zones_of_longitude` | integer |

## Complexity

**O(1) per frame: a CRC over 88 bits and a few divisions**

The work is the same for every pair: two remainders over 88 bits, two rounded differences and one cosine.
A receiver that hears a thousand frames a second spends its time on finding them in the noise, not here.

## Learning objectives

- Find the preamble by correlation and decide each bit from its two half-microsecond halves.
- Check the CRC-24 parity over the first 88 bits, and flip back a single-bit error its syndrome locates, when that bit was heard doubtfully.
- Combine one even and one odd compact position report into a global latitude and longitude.
- Say for which pairs there is no position, and why a pair flown too far apart gives a wrong one without a warning.

## Common misconceptions

- One report alone does not say where an aircraft is; its 17 bits give a place inside a zone, and some thirty latitudes share it.
- The position is not the average of the two reports; it is the newest report's own place, and the other only tells which zone.
- A parity that holds does not make a position right; two whole reports flown too far apart decode to a place hundreds of kilometres off.

## Exercises

- **round-down** · Leave out the half that is added before the floor, so that the difference is cut off and not rounded. Run the published pair: 7.92 becomes 7, and the aircraft moves to another zone. Read which property the independent oracle names.
- **as-many-zones-for-the-odd** · Give the odd report as many zones of longitude as the even one has. The zones are still right and the longitude is not; say why the error grows with the distance from Greenwich.
- **check-lies** · Forget the 1000 ft below the ground that a height counts from, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/adsb-cpr) and run the request below.
The aircraft was at 50° north and 14° east when it sent the first report, and 6.7 km further north when it
sent the second. That is too far: the index rounds to the next whole number, and the answer is 44° north
and 12.4° east, some 680 km away. Nothing in the two frames shows the mistake, which is why a receiver
pairs only reports at most 10 seconds apart.

```json input
{"even":"8DABC12358A1015556F49FE99ECB","odd":"8DABC12358A104D12EE0B61206A0","newest_odd":false}
```

## What the independent oracle checks

- `address-and-height-of-the-reports`: the answer holds its eight fields and no other, the address both reports name and the height the newest one says, or none
- `nearest-zones-of-both-reports`: of all pairs of zones, those named lay the two places nearest to each other, in latitude and in longitude, and index is the rounded difference
- `longitude-zones-of-the-latitude`: zones_of_longitude is the count the table gives for the latitude, and the second step uses it
- `place-of-the-newest-report`: each report lies at its part of its zone, the longitude from -180 up to but not 180, and the answer is the place of the newest

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for a model of its own on whole numbers, that the rounded difference finds the zones of both reports whenever the two places lie less than half of 1/(n(n − 1)) of a turn apart, that no other zones lay them so near, that two reports of one place always lie so near for 2 to 60 zones, and two of an aircraft that moved as long as it moved less than a stated part of a turn, and that in its zone a report gives back the place sent to half a step of its 17 bits. It proves that what damage adds to the remainder of a frame depends on the damage alone, that one wrong bit in a whole frame is found and two are never taken for one, and that Gillham's code has one code for each of its 1280 heights. For every reference case it proves the parities, the address, the height, the zones and the place as parts of a turn counted from 0; that half a turn is −180 degrees is not stated. How many zones of longitude a latitude has is given to Lean and not proved, so nothing is proved of the refusals past a pole and across a change of that count. Nothing proves that an aircraft flew little enough between two reports, anything about degrees or rounding in floating point, or that the Rhai script computes this model.

## Teaching notes

Draw a circle twice, cut once into six parts and once into five. One pupil hides a mark somewhere and
tells only how far into its part it lies, on both circles. The class finds the two parts. Then let the mark
move a little between the two hints, and a little more, until the class finds a wrong part without noticing.

## Accessibility

The IDE shows the trace as a table with one row for latitude and one for longitude: the number of zones,
both parts, the index, both zones and both places in degrees. The picture repeats the zones in words, and
the found zone is marked by a line as well as by its colour. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"even":"8D40621D58C382D690C8AC2863A7","newest_odd":false,"odd":"8D40621D58C386435CC412692AD6"}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.adsb-cpr) · [its plate](https://korczis.github.io/algoglyph/#/p/adsb-cpr) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/adsb-cpr?file=algorithms%2Fadsb-cpr%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"even":"8D40621D58C382D690C8AC2863A7","newest_odd":false,"odd":"8D40621D58C386435CC412692AD6"}' \| just capabilities invoke algoglyph.adsb-cpr -` |
| HTTP | `POST /capabilities/algoglyph.adsb-cpr/invoke` (`just capabilities http`) |
| MCP | `algoglyph_adsb-cpr` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:34e51a6db1f795bb34b0619bccc001d0aaab7f8a07bcb32abdbcac654fbaa66f` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/adsb-cpr/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:3731ef48bfd841ab79d93023371bee6b667d281b17cf907cf7a2aa9b13bae413` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
