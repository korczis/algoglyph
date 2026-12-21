import algorithms.«rabin-karp».algorithm

/-!
# Rabin–Karp, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/rabin-karp/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_reference_request`: rkMatches 256 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been") = [[11, 33, 56]] ∧ (rkHits 256 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been")).length = 4 ∧ rollHashes 256 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been").length = windowHashes 256 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been").length
- `case_radix_two`: rkMatches 2 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been") = [[11, 33, 56]] ∧ (rkHits 2 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been")).length = 7 ∧ rollHashes 2 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been").length = windowHashes 2 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been").length
- `case_large_prime_modulus`: rkMatches 31 1000003 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "it") = [[0, 26, 44]] ∧ (rkHits 31 1000003 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "it")).length = 3 ∧ rollHashes 31 1000003 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "it").length = windowHashes 31 1000003 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "it").length
- `case_overlapping_matches`: rkMatches 256 101 (codes "aaaaaa") (codes "aa") = [[0, 1, 2, 3, 4]] ∧ (rkHits 256 101 (codes "aaaaaa") (codes "aa")).length = 5 ∧ rollHashes 256 101 (codes "aaaaaa") (codes "aa").length = windowHashes 256 101 (codes "aaaaaa") (codes "aa").length
- `case_no_match`: rkMatches 256 101 (codes "the cat sat") (codes "dog") = [[]] ∧ (rkHits 256 101 (codes "the cat sat") (codes "dog")).length = 0 ∧ rollHashes 256 101 (codes "the cat sat") (codes "dog").length = windowHashes 256 101 (codes "the cat sat") (codes "dog").length
- `case_whole_text`: rkMatches 256 101 (codes "abc") (codes "abc") = [[0]] ∧ (rkHits 256 101 (codes "abc") (codes "abc")).length = 1 ∧ rollHashes 256 101 (codes "abc") (codes "abc").length = windowHashes 256 101 (codes "abc") (codes "abc").length
- `case_pattern_longer_than_text`: rkMatches 256 101 (codes "ab") (codes "abc") = [[]] ∧ (rkHits 256 101 (codes "ab") (codes "abc")).length = 0 ∧ rollHashes 256 101 (codes "ab") (codes "abc").length = windowHashes 256 101 (codes "ab") (codes "abc").length
- `case_modulus_two_collisions`: rkMatches 256 2 (codes "abracadabra") (codes "abra") = [[0, 7]] ∧ (rkHits 256 2 (codes "abracadabra") (codes "abra")).length = 5 ∧ rollHashes 256 2 (codes "abracadabra") (codes "abra").length = windowHashes 256 2 (codes "abracadabra") (codes "abra").length
- `case_unicode_code_points`: rkMatches 256 101 (codes "žluťoučký kůň úpěl ďábelské ódy, kůň") (codes "kůň") = [[10, 33]] ∧ (rkHits 256 101 (codes "žluťoučký kůň úpěl ďábelské ódy, kůň") (codes "kůň")).length = 2 ∧ rollHashes 256 101 (codes "žluťoučký kůň úpěl ďábelské ódy, kůň") (codes "kůň").length = windowHashes 256 101 (codes "žluťoučký kůň úpěl ďábelské ódy, kůň") (codes "kůň").length

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.RabinKarp

theorem case_reference_request : rkMatches 256 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been") = [[11, 33, 56]] ∧ (rkHits 256 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been")).length = 4 ∧ rollHashes 256 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been").length = windowHashes 256 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been").length := by decide +kernel

theorem case_radix_two : rkMatches 2 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been") = [[11, 33, 56]] ∧ (rkHits 2 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been")).length = 7 ∧ rollHashes 2 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been").length = windowHashes 2 13 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "been").length := by decide +kernel

theorem case_large_prime_modulus : rkMatches 31 1000003 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "it") = [[0, 26, 44]] ∧ (rkHits 31 1000003 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "it")).length = 3 ∧ rollHashes 31 1000003 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "it").length = windowHashes 31 1000003 (codes "it has not been easy, but it has been worth it: we have been here before") (codes "it").length := by decide +kernel

theorem case_overlapping_matches : rkMatches 256 101 (codes "aaaaaa") (codes "aa") = [[0, 1, 2, 3, 4]] ∧ (rkHits 256 101 (codes "aaaaaa") (codes "aa")).length = 5 ∧ rollHashes 256 101 (codes "aaaaaa") (codes "aa").length = windowHashes 256 101 (codes "aaaaaa") (codes "aa").length := by decide +kernel

theorem case_no_match : rkMatches 256 101 (codes "the cat sat") (codes "dog") = [[]] ∧ (rkHits 256 101 (codes "the cat sat") (codes "dog")).length = 0 ∧ rollHashes 256 101 (codes "the cat sat") (codes "dog").length = windowHashes 256 101 (codes "the cat sat") (codes "dog").length := by decide +kernel

theorem case_whole_text : rkMatches 256 101 (codes "abc") (codes "abc") = [[0]] ∧ (rkHits 256 101 (codes "abc") (codes "abc")).length = 1 ∧ rollHashes 256 101 (codes "abc") (codes "abc").length = windowHashes 256 101 (codes "abc") (codes "abc").length := by decide +kernel

theorem case_pattern_longer_than_text : rkMatches 256 101 (codes "ab") (codes "abc") = [[]] ∧ (rkHits 256 101 (codes "ab") (codes "abc")).length = 0 ∧ rollHashes 256 101 (codes "ab") (codes "abc").length = windowHashes 256 101 (codes "ab") (codes "abc").length := by decide +kernel

theorem case_modulus_two_collisions : rkMatches 256 2 (codes "abracadabra") (codes "abra") = [[0, 7]] ∧ (rkHits 256 2 (codes "abracadabra") (codes "abra")).length = 5 ∧ rollHashes 256 2 (codes "abracadabra") (codes "abra").length = windowHashes 256 2 (codes "abracadabra") (codes "abra").length := by decide +kernel

theorem case_unicode_code_points : rkMatches 256 101 (codes "žluťoučký kůň úpěl ďábelské ódy, kůň") (codes "kůň") = [[10, 33]] ∧ (rkHits 256 101 (codes "žluťoučký kůň úpěl ďábelské ódy, kůň") (codes "kůň")).length = 2 ∧ rollHashes 256 101 (codes "žluťoučký kůň úpěl ďábelské ódy, kůň") (codes "kůň").length = windowHashes 256 101 (codes "žluťoučký kůň úpěl ďábelské ódy, kůň") (codes "kůň").length := by decide +kernel

end Algoglyph.RabinKarp
