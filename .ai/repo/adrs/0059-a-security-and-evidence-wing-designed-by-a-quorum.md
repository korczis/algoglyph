---
schema: adr/v1
id: adr-0059
kind: adr
title: "A security and evidence wing, designed by a quorum of three, and wings of up to 300 entries"
status: accepted
date: 2026-12-31
tags:
  - catalogue
  - taxonomy
  - sources
provenance:
  origin: authored
---

# 0059. A security and evidence wing

## Context

The owner, in session 80def2c6-677e-407c-b43c-08a6345b2a1b on 2026-12-31, verbatim:

- "slo by analyzovat vsechny pages, vsecjmy reference, vsechny knihy, materialy odkazovane a as
  destiloat z nich ultra detailni seznam alogoritmu do algoglyph https://github.com/korczis/weapon"
- "založ nové křídlo pro bezpečnost a důkazy - pores v quorum, nebojte se zemnit limity a rozsirit"

The pages, code and 266 cited works of that public repository were read. Each work has one
verdict: 152 hold algorithms, 39 only computable rules, 75 neither. The text was open for 212
(long statutes, standards and manuals were read by section), 16 were read as abstracts, 26
through another source, and 12 could not be read. The reading gave 725 candidate ids that the
catalogue did not hold, and 59 algorithms that it already did.

No shelf held access control, tamper-evident logs as protocols, record linkage, partial
identification, capture-recapture, corporate control or software testing. The wing nearest to
most of them, `inference`, stood at 246 entries of at most 250.

## Decision

Three voters, each without sight of the others' ballots, voted on the design and on every
candidate (keep, merge into a named entry, drop with a reason). A script counted the majority. The
voters were agents started by one session on one model, so their agreement is weaker evidence than
that of three people.

1. **One wing, `security`, "Security and evidence"** (one wing: 3 of 3; this title: 2 of 3, the third
   vote was "Security and forensic evidence"), with fourteen shelves. Thirteen were unanimous.
   `hidden-populations` had two votes. `authentication` and `program-safety` had one each and were
   not created.
2. **`wing.max` is 300** (2 of 3). The third voter kept 250 for the new wing and asked for about 300
   for `inference`; there is one bound for every wing.
3. **Nothing moves** out of `systems/integrity` or `strings/cryptology` (3 of 3): ids, routes and
   plan batches of those shelves stay as they are. The cost is that `history-tree` stands in another
   wing than `merkle-tree`.
4. **Software testing belongs to this wing** (3 of 3), as evidence about programs.
5. **Dual use** (3 of 3 in substance): a method that can expose or attack people is kept only at
   textbook level, on invented or recorded data, with its countermeasure on the same page. Three
   candidates were dropped as harmful.
6. **Contents:** 271 kept, 208 merged, 229 dropped, 17 without a majority and so not added. Where
   the voters agreed to keep an entry but not on its shelf, the session chose among the shelves they
   had named. Three kept candidates were then held back, because no source was found for their steps:
   redaction of a sliding output tail, ownership bounds under unknown shares, and grammar induction
   by description length. 268 entries were written and
   267 added, all `planned`: `rds-syndrome-sync` left when `rds-block-sync` became live with the same
   method.

## Consequences

- Entries carry a starting reference whose bibliographic record was seen; that does not mean the
  work was read. `docs/evidence/security-wing-sources.md` lists where the draft and the source
  disagree and what is still to be checked, and each such entry points to it.
- The Czech was written with the entries and had one reading by an agent, none by a person.
- The strongest argument against the design came from its own voters: entity resolution, bounds and
  capture-recapture are inference, and a reader who looks for RSA or Merkle trees in the security
  wing finds them elsewhere.
- Adding entries reshaped the derived plan of every wing that received some.
