---
schema: adr/v1
id: adr-0044
kind: adr
title: One modem, a row for each modulation, and capabilities split by what a receiver answers
status: proposed
date: 2026-12-26
tags:
  - dsp
  - capability
  - modulation
provenance:
  origin: authored
---

# 44. One modem, a row for each modulation, and capabilities split by what a receiver answers

## Context

The owner asked on 2026-12-26 for all modulations and demodulations to live here, complete, and for
the receiver application to use them. The list names more than eighty: analogue, keyed, pulsed and the
waveforms made of these. Most differ in one number or one table. Written one by one they would repeat
the same filter, slicer, page and test, and drift apart.

## Decision

1. **A modulation is data.** `dsp/modem/variants.rs` holds one row for each: its id, name, aliases,
   family, source and recipe. A recipe names a mechanism and its numbers. A new order is a new row; a
   new mechanism is new code with its own tests.
2. **Mechanisms are layers.** Each file of `dsp/modem/` uses only the files before it in one list, and
   a test reads the sources and refuses a use that goes back.
3. **Three capabilities, by the answer.** A receiver answers with symbols, with audio or with an echo.
   These need different questions and give different measures, so each has its own typed contract:
   `modem-symbols`, `modem-audio` and `modem-echo`. `algoglyph.dsp.modulations` lists the rows and
   says which of the three takes each. One capability a family would have repeated the first contract
   ten times; one for all would have had a union for its input.
4. **"M" is a closed list.** Amplitude, phase and frequency keying go to 64 and QAM to 4096, in powers
   of two. 8-QAM is refused because no one shape is meant by it. APSK takes the tables of DVB-S2 and
   DVB-S2X, since a count of points does not say where they stand; other rings are open to Rust only.
5. **A receiver that finds its carrier is told apart from one that is given it.** An impairment the
   receiver cannot follow is refused, never ignored, and a lost lock is an answer of its own.
6. **Theory stands beside every measured rate with its kind:** exact, near, an upper bound, or unknown
   with the reason. A test holds every row to it at a rate near two in a hundred.
7. **No capability takes or gives a live stream.** They make a bounded synthetic clip. A stream goes
   through the C ABI. Nothing here sends to a radio.
8. **What a live receiver may be told is data too.** `live.rs` lists each setting with its words,
   unit, limits and default, every value a number, so a program draws its controls from the list and
   the C ABI needs no call of its own for each. A row is live only when a stream receives it.
9. **The page has no list of its own.** The plate reads the kernel's list, so a new row appears there.

## Alternatives rejected

- A folder and a page for every order: more than eighty near-copies, each with its own proof and bench
  to keep. A mechanism worth its own explanation gets its own entry and links here.
- An outside modem library: the common ones are under the GPL or are not in Rust for wasm.

## Consequences

- The contracts carry the row as text. A caller reads the list first; an unknown id is a typed refusal.
- `qam-modulation` and `ofdm-modulation` stay planned entries of their own: each wants an explanation
  this page does not give.
- Systems (DMR, DAB+, LoRa and the like) are not decoded. They need framing, codes and rights that no
  modulation decides.
