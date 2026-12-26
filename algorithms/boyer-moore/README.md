---
id: boyer-moore
title: Boyer–Moore
taxonomy: strings/search
status: live
engine: string
labs:
  - string-search
sources:
  - id: sedgewick-aic-1990
    ref: String Processing
tags:
  - string search
  - skips
  - right to left
complexity: "O(n m) worst case as written here; about n / m comparisons on large alphabets"
interaction: 'The Input menu picks the text and the Pattern length menu the pattern under it. On English words a longer pattern can jump further at a mismatch, while on Repetitive input most mismatches move it a single place; the Text length slider sets how far it has to go.'
related:
  - knuth-morris-pratt
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
  - Compare from the right end of the pattern and slide by the larger of the bad-character and good-suffix shifts.
  - Build the good-suffix shifts from the pattern's borders before the search.
  - See English words end most alignments after one comparison, while DNA's four letters keep the shifts short.
algorithm:
  paradigm: search
bounds:
  model: character comparisons, the good-suffix table's included
  average: about n / m on large alphabets
  worst: O(n m) as written here
claims:
  - id: pattern-4-dna-matches-indexof
    statement: >-
      With a pattern of 4 DNA letters in n = 512 the search finds 3 matches, the count
      String.prototype.indexOf finds in the same seeded text, however far the shifts jump.
    readout: Matches
    expect: { value: 3 }
    setup:
      params: { shape: dna, n: 512, m: '4' }
  - id: pattern-64-repetitive-matches
    statement: >-
      On Repetitive input of n = 512 with m = 64 the search finds the 4 occurrences of a…ab that
      String.prototype.indexOf finds in the same seeded text, one ending at each lone b.
    readout: Matches
    expect: { value: 4 }
    setup:
      params: { shape: repetitive, n: 512, m: '64' }

---

Compare from the right end of the pattern and jump by the mismatched character: sublinear in practice.

The pattern is compared from its right end. On a mismatch the slide is the larger of two shifts: the bad-character shift brings the last occurrence of the mismatched text character in the pattern under it (the Last occurrence chips), and the good-suffix shift brings the next copy of the already matched suffix, or its longest border, under it (the Good-suffix shift row, built from the pattern's borders before the search).

On English words most alignments end after one comparison and slide by nearly the whole pattern; the Alignments skipped readout counts the text positions the pattern was never tried at. On DNA the four-letter alphabet keeps the bad-character shift short.
