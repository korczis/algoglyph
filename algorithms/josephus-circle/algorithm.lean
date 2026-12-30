/-!
# The Josephus problem, in Lean 4

`play` is the elimination on the circle itself, a list that starts at the person the count starts
from: turn it by m − 1 places and drop the head, until one person is left. `place` is the
recurrence `fn check` computes: 0 for one person, and (place m n + m) mod (n + 1) for one more.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `play` terminates on every circle: each round leaves one person fewer.
- `play_eq_place`: for every circle and every m ≥ 1, the person `play` leaves is the one at index
  `place m n`, for n people and one more. The recurrence that never walks the circle names the same
  survivor as the elimination.
- `survivor_eq`: with the people numbered from 1, the survivor is number `place m n + 1`.
- `place_lt`: that index is always inside the circle.
- `place_two`: for m = 2 and 2^a + l people with l < 2^a, the index is 2·l, so person 2l + 1 survives.

Not proved:
- That `algorithm.rhai` computes `play`: the script relinks an array of next indices on 64-bit
  integers, and no proof connects it to this definition; the tests and the independent oracle
  compare its results instead.
- The order in which the people leave, and the count of links followed.
-/

namespace Algoglyph.JosephusCircle

/-- One round: the count passes m − 1 people, who move to the back, and the next one leaves. -/
def round (m : Nat) (l : List Nat) : List Nat :=
  (l.drop ((m - 1) % l.length) ++ l.take ((m - 1) % l.length)).tail

theorem round_length (m : Nat) (l : List Nat) : (round m l).length = l.length - 1 := by
  simp only [round, List.length_tail, List.length_append, List.length_drop, List.length_take]
  omega

/-- The elimination: rounds until one person is left; `none` for an empty circle. -/
def play (m : Nat) (l : List Nat) : Option Nat :=
  if _h : l.length ≤ 1 then l.head? else play m (round m l)
termination_by l.length
decreasing_by rw [round_length]; omega

/-- The survivor's index in a circle of n + 1 people, by the recurrence on the number of people. -/
def place (m : Nat) : Nat → Nat
  | 0 => 0
  | n + 1 => (place m n + m) % (n + 2)

theorem place_lt (m n : Nat) : place m n < n + 1 := by
  cases n with
  | zero => simp [place]
  | succ n => exact Nat.mod_lt _ (by omega)

/-- After a round, index i of the new circle is index (i + m) mod n of the old one. -/
theorem round_getElem? {m : Nat} (hm : 1 ≤ m) {l : List Nat} {i : Nat} (hi : i + 1 < l.length) :
    (round m l)[i]? = l[(i + m) % l.length]? := by
  have hn : 0 < l.length := by omega
  have hk : (m - 1) % l.length < l.length := Nat.mod_lt _ hn
  have hs : (i + m) % l.length = (i + 1 + (m - 1) % l.length) % l.length := by
    rw [Nat.add_mod_mod]; congr 1; omega
  rw [round, List.getElem?_tail, hs]
  generalize (m - 1) % l.length = k at hk
  by_cases h : i + 1 < l.length - k
  · rw [List.getElem?_append_left (by rw [List.length_drop]; exact h), List.getElem?_drop,
      Nat.mod_eq_of_lt (by omega)]
    congr 1; omega
  · rw [List.getElem?_append_right (by rw [List.length_drop]; omega), List.length_drop,
      List.getElem?_take_of_lt (by omega), Nat.mod_eq_sub_mod (by omega),
      Nat.mod_eq_of_lt (by omega)]
    congr 1; omega

theorem play_eq_place {m : Nat} (hm : 1 ≤ m) (n : Nat) :
    ∀ l : List Nat, l.length = n + 1 → play m l = l[place m n]? := by
  induction n with
  | zero =>
    intro l h
    rw [play, dite_eq_left (by omega), place, List.head?_eq_getElem?]
  | succ n ih =>
    intro l h
    have hr : (round m l).length = n + 1 := by rw [round_length]; omega
    rw [play, dite_eq_right (by omega), ih _ hr,
      round_getElem? hm (by have := place_lt m n; omega), place, h]

/-- The survivor among people numbered 1 to n. -/
def survivor (n m : Nat) : Nat := ((play m (List.range' 1 n)).getD 0)

theorem survivor_eq {m : Nat} (hm : 1 ≤ m) (n : Nat) : survivor (n + 1) m = place m n + 1 := by
  rw [survivor, play_eq_place hm n _ (by simp), List.getElem?_range' (place_lt m n)]
  simp; omega

/-- For m = 2: a power of two brings the count back to the first person, and each further person
moves the survivor on by two. -/
theorem place_two (a l : Nat) (h : l < 2 ^ a) : place 2 (2 ^ a + l - 1) = 2 * l := by
  induction a generalizing l with
  | zero => have : l = 0 := by simpa using h
            subst this; rfl
  | succ a iha =>
    have hp : 1 ≤ 2 ^ a := Nat.one_le_two_pow
    induction l with
    | zero =>
      have e : 2 ^ (a + 1) + 0 - 1 = (2 ^ a + (2 ^ a - 1) - 1) + 1 := by rw [Nat.pow_succ]; omega
      rw [e, place, iha (2 ^ a - 1) (by omega)]
      have : 2 * (2 ^ a - 1) + 2 = 2 ^ a + (2 ^ a - 1) - 1 + 2 := by omega
      rw [this, Nat.mod_self]
    | succ l ihl =>
      have e : 2 ^ (a + 1) + (l + 1) - 1 = (2 ^ (a + 1) + l - 1) + 1 := by omega
      rw [e, place, ihl (by omega), Nat.mod_eq_of_lt (by omega)]
      omega

end Algoglyph.JosephusCircle
