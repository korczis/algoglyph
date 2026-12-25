/-!
# Damerau–Levenshtein distance, in Lean 4

`Script free a b n` says that `n` edits, read from the front, turn `a` into `b`: keep, replace,
delete, insert, and a swap of two characters around `u` and `v`, which are deleted and inserted
between them. With `free` false a swap stands only where nothing lies between. `dist` tries every
edit, a swap at every crosswise pair, and takes the least; it recurses instead of filling a table,
so it takes exponential time. `fuel` bounds the recursion by the two lengths.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `dist_script` and `dist_least`: some script costs `dist`, and none costs less, in both variants.
- `dist_self`, `eq_of_dist_zero` and `dist_comm`: the distance is 0 exactly for equal strings, and
  the same in both directions.
- `length_le_add_dist`: it is at least the difference of the lengths; `dist_le_max`: it is at most
  the longer length.
- `unrestricted_le_restricted`: the unrestricted distance is never larger.
- `edits_of_script`: a script of cost `n` is `n` single edits of the string itself, one after another:
  a character replaced, deleted or inserted, or two neighbours swapped.
- `restricted_is_no_metric`: the restricted distance breaks the triangle inequality.
- The reference cases of `cases.json`, stated in the derived `cases.lean`.

Not proved:
- That `algorithm.rhai` computes this distance: it fills a table over the prefixes and looks only at
  the last crosswise places. The package tests and the independent oracle compare it with a
  shortest way over every edit instead.
- That no sequence of single edits, free to come back to a place, is shorter than the unrestricted
  distance. That is Lowrance and Wagner's theorem; the tests compare it with a breadth-first search
  over whole strings on short words.
- Which script the traceback picks, and the counts `swaps` and `cells`.
-/

namespace Algoglyph.DamerauLevenshtein

/-- The characters of a string, as the script's `to_chars()` reads them. -/
def chars (s : String) : List Char := s.toList

/-- `n` edits, read from the front, turn the first list into the second. -/
inductive Script (free : Bool) : List Char → List Char → Nat → Prop
  | done : Script free [] [] 0
  | keep (x : Char) {a b n} : Script free a b n → Script free (x :: a) (x :: b) n
  | replace (x y : Char) {a b n} : Script free a b n → Script free (x :: a) (y :: b) (n + 1)
  | delete (x : Char) {a b n} : Script free a b n → Script free (x :: a) b (n + 1)
  | insert (y : Char) {a b n} : Script free a b n → Script free a (y :: b) (n + 1)
  | swap (x y : Char) (u v : List Char) {a b n} : (free = true ∨ u = [] ∧ v = []) →
      Script free a b n →
      Script free (x :: (u ++ y :: a)) (y :: (v ++ x :: b)) (n + (u.length + 1 + v.length))

/-- Every place of `c` in a list: how many characters stand before it, and what stands after. -/
def places (c : Char) : List Char → List (Nat × List Char)
  | [] => []
  | x :: xs =>
    let later := (places c xs).map fun p => (p.1 + 1, p.2)
    if x = c then (0, xs) :: later else later

/-- The places a swap may reach: all of them, or only the very next. -/
def reach (free : Bool) (c : Char) (l : List Char) : List (Nat × List Char) :=
  (places c l).filter fun p => free || p.1 == 0

/-- The least of a number and a list of numbers. -/
def least (n : Nat) (l : List Nat) : Nat := l.foldr min n

/-- The least cost with `fuel` steps left. -/
def distF (free : Bool) : Nat → List Char → List Char → Nat
  | 0, a, b => a.length + b.length
  | _ + 1, [], b => b.length
  | _ + 1, x :: a, [] => (x :: a).length
  | k + 1, x :: a, y :: b =>
    least (distF free k a b + if x = y then 0 else 1)
      ((distF free k a (y :: b) + 1) :: (distF free k (x :: a) b + 1) ::
        (reach free y a).flatMap fun p => (reach free x b).map fun q =>
          distF free k p.2 q.2 + (p.1 + 1 + q.1))

/-- The distance of two lists of characters. -/
def dist (free : Bool) (a b : List Char) : Nat := distF free (a.length + b.length) a b

/-- The distance of two strings under a variant's name. -/
def distance (variant a b : String) : Nat := dist (variant == "unrestricted") (chars a) (chars b)

theorem mem_places {c : Char} {l r : List Char} {n : Nat} :
    (n, r) ∈ places c l ↔ ∃ u, l = u ++ c :: r ∧ u.length = n := by
  induction l generalizing n with
  | nil => simp [places]
  | cons x xs ih =>
    have later : (n, r) ∈ ((places c xs).map fun p => (p.1 + 1, p.2)) ↔
        ∃ u, xs = u ++ c :: r ∧ u.length + 1 = n := by
      simp only [List.mem_map, Prod.mk.injEq, Prod.exists]
      constructor
      · rintro ⟨m, s, h, rfl, rfl⟩
        obtain ⟨u, hu, rfl⟩ := ih.mp h
        exact ⟨u, hu, rfl⟩
      · rintro ⟨u, hu, rfl⟩
        exact ⟨u.length, r, ih.mpr ⟨u, hu, rfl⟩, rfl, rfl⟩
    constructor
    · intro h
      simp only [places] at h
      split at h
      · next hx =>
        subst hx
        rcases List.mem_cons.mp h with h | h
        · cases h
          exact ⟨[], rfl, rfl⟩
        · obtain ⟨u, hu, hn⟩ := later.mp h
          exact ⟨x :: u, by simp [hu], by simpa using hn⟩
      · obtain ⟨u, hu, hn⟩ := later.mp h
        exact ⟨x :: u, by simp [hu], by simpa using hn⟩
    · rintro ⟨u, hu, hn⟩
      simp only [places]
      match u with
      | [] =>
        simp only [List.nil_append, List.cons.injEq] at hu
        simp only [List.length_nil] at hn
        obtain ⟨rfl, rfl⟩ := hu
        subst hn
        simp
      | z :: u =>
        simp only [List.cons_append, List.cons.injEq] at hu
        have := later.mpr ⟨u, hu.2, by simpa using hn⟩
        split
        · exact List.mem_cons_of_mem _ this
        · exact this

theorem mem_reach {free : Bool} {c : Char} {l r : List Char} {n : Nat} :
    (n, r) ∈ reach free c l ↔ (∃ u, l = u ++ c :: r ∧ u.length = n) ∧ (free = true ∨ n = 0) := by
  simp [reach, List.mem_filter, mem_places]

theorem least_le (n : Nat) (l : List Nat) : least n l ≤ n ∧ ∀ m ∈ l, least n l ≤ m := by
  induction l with
  | nil => simp [least]
  | cons x xs ih =>
    have e : least n (x :: xs) = min x (least n xs) := rfl
    rw [e]
    refine ⟨by omega, fun m hm => ?_⟩
    rcases List.mem_cons.mp hm with rfl | h
    · omega
    · have := ih.2 m h
      omega

theorem least_mem (n : Nat) (l : List Nat) : least n l = n ∨ least n l ∈ l := by
  induction l with
  | nil => simp [least]
  | cons x xs ih =>
    have e : least n (x :: xs) = min x (least n xs) := rfl
    rw [e]
    rcases Nat.le_total x (least n xs) with h | h
    · rw [Nat.min_eq_left h]
      simp
    · rw [Nat.min_eq_right h]
      rcases ih with h | h
      · exact .inl h
      · exact .inr (List.mem_cons_of_mem _ h)

theorem script_insert_all (free : Bool) (b : List Char) : Script free [] b b.length := by
  induction b with
  | nil => exact .done
  | cons y b ih => exact .insert y ih

theorem script_delete_all (free : Bool) (a : List Char) : Script free a [] a.length := by
  induction a with
  | nil => exact .done
  | cons x a ih => exact .delete x ih

theorem distF_script (free : Bool) (k : Nat) (a b : List Char) (hk : a.length + b.length ≤ k) :
    Script free a b (distF free k a b) := by
  induction k generalizing a b with
  | zero =>
    have ha : a = [] := List.eq_nil_of_length_eq_zero (by omega)
    have hb : b = [] := List.eq_nil_of_length_eq_zero (by omega)
    subst ha hb
    exact .done
  | succ k ih =>
    match a, b with
    | [], b => simpa [distF] using script_insert_all free b
    | x :: a, [] => simpa [distF] using script_delete_all free (x :: a)
    | x :: a, y :: b =>
      simp only [List.length_cons] at hk
      simp only [distF]
      rcases least_mem (distF free k a b + if x = y then 0 else 1)
        ((distF free k a (y :: b) + 1) :: (distF free k (x :: a) b + 1) ::
          (reach free y a).flatMap fun p => (reach free x b).map fun q =>
            distF free k p.2 q.2 + (p.1 + 1 + q.1)) with h | h
      · rw [h]
        split
        · next e =>
          subst e
          exact .keep x (ih a b (by omega))
        · exact .replace x y (ih a b (by omega))
      · rcases List.mem_cons.mp h with h | h
        · rw [h]
          exact .delete x (ih a (y :: b) (by simp only [List.length_cons]; omega))
        · rcases List.mem_cons.mp h with h | h
          · rw [h]
            exact .insert y (ih (x :: a) b (by simp only [List.length_cons]; omega))
          · obtain ⟨⟨m, a'⟩, hp, h⟩ := List.mem_flatMap.mp h
            obtain ⟨⟨n, b'⟩, hq, h⟩ := List.mem_map.mp h
            obtain ⟨⟨u, rfl, rfl⟩, hu⟩ := mem_reach.mp hp
            obtain ⟨⟨v, rfl, rfl⟩, hv⟩ := mem_reach.mp hq
            rw [← h]
            simp only [List.length_append, List.length_cons] at hk
            refine .swap x y u v ?_ (ih a' b' (by omega))
            rcases hu with hu | hu
            · exact .inl hu
            · rcases hv with hv | hv
              · exact .inl hv
              · exact .inr ⟨List.eq_nil_of_length_eq_zero hu, List.eq_nil_of_length_eq_zero hv⟩

theorem lengths_of_script {free : Bool} {a b : List Char} {n : Nat} (h : Script free a b n) :
    a.length ≤ b.length + n ∧ b.length ≤ a.length + n := by
  induction h <;> simp only [List.length_cons, List.length_append, List.length_nil] at * <;> omega

theorem distF_least (free : Bool) {a b : List Char} {n : Nat} (h : Script free a b n) (k : Nat)
    (hk : a.length + b.length ≤ k) : distF free k a b ≤ n := by
  induction h generalizing k with
  | done => cases k <;> simp [distF]
  | @keep x a b n _ ih =>
    match k with
    | 0 => simp at hk
    | k + 1 =>
      simp only [List.length_cons] at hk
      have := ih k (by omega)
      simp only [distF]
      refine Nat.le_trans (least_le _ _).1 ?_
      simpa using this
  | @replace x y a b n _ ih =>
    match k with
    | 0 => simp at hk
    | k + 1 =>
      simp only [List.length_cons] at hk
      have := ih k (by omega)
      simp only [distF]
      refine Nat.le_trans (least_le _ _).1 ?_
      split <;> omega
  | @delete x a b n s ih =>
    match k, b with
    | 0, _ => simp at hk
    | k + 1, [] =>
      have := (lengths_of_script s).1
      simp only [distF, List.length_cons, List.length_nil] at *
      omega
    | k + 1, y :: b =>
      simp only [List.length_cons] at hk
      have := ih k (by simp only [List.length_cons]; omega)
      simp only [distF]
      refine Nat.le_trans ((least_le _ _).2 _ (List.mem_cons_self ..)) ?_
      omega
  | @insert y a b n s ih =>
    match k, a with
    | 0, _ => simp at hk
    | k + 1, [] =>
      have := (lengths_of_script s).2
      simp only [distF, List.length_cons, List.length_nil] at *
      omega
    | k + 1, x :: a =>
      simp only [List.length_cons] at hk
      have := ih k (by simp only [List.length_cons]; omega)
      simp only [distF]
      refine Nat.le_trans ((least_le _ _).2 _ (List.mem_cons_of_mem _ (List.mem_cons_self ..))) ?_
      omega
  | @swap x y u v a b n free_or s ih =>
    match k with
    | 0 => simp at hk
    | k + 1 =>
      simp only [List.length_cons, List.length_append] at hk
      have := ih k (by omega)
      have hu : (u.length, a) ∈ reach free y (u ++ y :: a) :=
        mem_reach.mpr ⟨⟨u, rfl, rfl⟩, free_or.imp id fun e => by simp [e.1]⟩
      have hv : (v.length, b) ∈ reach free x (v ++ x :: b) :=
        mem_reach.mpr ⟨⟨v, rfl, rfl⟩, free_or.imp id fun e => by simp [e.2]⟩
      simp only [distF]
      refine Nat.le_trans ((least_le _ _).2 (distF free k a b + (u.length + 1 + v.length)) ?_) ?_
      · refine List.mem_cons_of_mem _ (List.mem_cons_of_mem _ (List.mem_flatMap.mpr ⟨_, hu, ?_⟩))
        exact List.mem_map.mpr ⟨_, hv, rfl⟩
      · omega

/-- Some script costs the distance. -/
theorem dist_script (free : Bool) (a b : List Char) : Script free a b (dist free a b) :=
  distF_script free _ a b (Nat.le_refl _)

/-- No script costs less than the distance. -/
theorem dist_least {free : Bool} {a b : List Char} {n : Nat} (h : Script free a b n) :
    dist free a b ≤ n :=
  distF_least free h _ (Nat.le_refl _)

theorem script_self (free : Bool) (a : List Char) : Script free a a 0 := by
  induction a with
  | nil => exact .done
  | cons x a ih => exact .keep x ih

theorem dist_self (free : Bool) (a : List Char) : dist free a a = 0 :=
  Nat.le_zero.mp (dist_least (script_self free a))

theorem eq_of_script_zero {free : Bool} {a b : List Char} {n : Nat} (h : Script free a b n)
    (hn : n = 0) : a = b := by
  induction h with
  | done => rfl
  | keep x _ ih => rw [ih hn]
  | _ => omega

theorem eq_of_dist_zero {free : Bool} {a b : List Char} (h : dist free a b = 0) : a = b :=
  eq_of_script_zero (dist_script free a b) h

theorem script_symm {free : Bool} {a b : List Char} {n : Nat} (h : Script free a b n) :
    Script free b a n := by
  induction h with
  | done => exact .done
  | keep x _ ih => exact .keep x ih
  | replace x y _ ih => exact .replace y x ih
  | delete x _ ih => exact .insert x ih
  | insert y _ ih => exact .delete y ih
  | @swap x y u v a b n f _ ih =>
    have := Script.swap y x v u (f.imp id fun e => ⟨e.2, e.1⟩) ih
    rwa [show v.length + 1 + u.length = u.length + 1 + v.length by omega] at this

theorem dist_comm (free : Bool) (a b : List Char) : dist free a b = dist free b a :=
  Nat.le_antisymm (dist_least (script_symm (dist_script free b a)))
    (dist_least (script_symm (dist_script free a b)))

theorem length_le_add_dist (free : Bool) (a b : List Char) :
    a.length ≤ b.length + dist free a b ∧ b.length ≤ a.length + dist free a b :=
  lengths_of_script (dist_script free a b)

theorem script_max (free : Bool) (a b : List Char) :
    ∃ n, Script free a b n ∧ n ≤ max a.length b.length := by
  induction a generalizing b with
  | nil => exact ⟨b.length, script_insert_all free b, by simp⟩
  | cons x a ih =>
    match b with
    | [] => exact ⟨_, script_delete_all free (x :: a), by simp⟩
    | y :: b =>
      obtain ⟨n, s, h⟩ := ih b
      exact ⟨n + 1, .replace x y s, by simp only [List.length_cons]; omega⟩

theorem dist_le_max (free : Bool) (a b : List Char) : dist free a b ≤ max a.length b.length := by
  obtain ⟨n, s, h⟩ := script_max free a b
  exact Nat.le_trans (dist_least s) h

theorem script_free {a b : List Char} {n : Nat} (h : Script false a b n) : Script true a b n := by
  induction h with
  | done => exact .done
  | keep x _ ih => exact .keep x ih
  | replace x y _ ih => exact .replace x y ih
  | delete x _ ih => exact .delete x ih
  | insert y _ ih => exact .insert y ih
  | swap x y u v _ _ ih => exact .swap x y u v (.inl rfl) ih

theorem unrestricted_le_restricted (a b : List Char) : dist true a b ≤ dist false a b :=
  dist_least (script_free (dist_script false a b))

/-- One edit somewhere in a string. -/
inductive Edit : List Char → List Char → Prop
  | replace (p s : List Char) (x y : Char) : Edit (p ++ x :: s) (p ++ y :: s)
  | delete (p s : List Char) (x : Char) : Edit (p ++ x :: s) (p ++ s)
  | insert (p s : List Char) (y : Char) : Edit (p ++ s) (p ++ y :: s)
  | swap (p s : List Char) (x y : Char) : Edit (p ++ x :: y :: s) (p ++ y :: x :: s)

/-- That many edits, one after another. -/
inductive Edits : List Char → List Char → Nat → Prop
  | none (a : List Char) : Edits a a 0
  | more {a b c : List Char} {n : Nat} : Edit a b → Edits b c n → Edits a c (n + 1)

theorem Edit.after (x : Char) {a b : List Char} (h : Edit a b) : Edit (x :: a) (x :: b) := by
  cases h with
  | replace p s y z => exact .replace (x :: p) s y z
  | delete p s y => exact .delete (x :: p) s y
  | insert p s y => exact .insert (x :: p) s y
  | swap p s y z => exact .swap (x :: p) s y z

theorem Edits.after (x : Char) {a b : List Char} {n : Nat} (h : Edits a b n) :
    Edits (x :: a) (x :: b) n := by
  induction h with
  | none a => exact .none _
  | more e _ ih => exact .more (e.after x) ih

theorem Edits.after_all (u : List Char) {a b : List Char} {n : Nat} (h : Edits a b n) :
    Edits (u ++ a) (u ++ b) n := by
  induction u with
  | nil => exact h
  | cons x u ih => exact ih.after x

theorem Edits.trans {a b c : List Char} {m n : Nat} (h : Edits a b m) (g : Edits b c n) :
    Edits a c (m + n) := by
  induction h with
  | none a => simpa using g
  | @more a b c k e _ ih =>
    rw [show k + 1 + n = k + n + 1 by omega]
    exact .more e (ih g)

theorem edits_delete_all (u s : List Char) : Edits (u ++ s) s u.length := by
  induction u with
  | nil => exact .none _
  | cons x u ih => exact .more (.delete [] (u ++ s) x) ih

theorem edits_insert_all (v s : List Char) : Edits s (v ++ s) v.length := by
  induction v with
  | nil => exact .none _
  | cons y v ih =>
    have := ih.trans (.more (.insert [] (v ++ s) y) (.none _))
    simpa using this

/-- A script of cost `n` is `n` single edits of the string. -/
theorem edits_of_script {free : Bool} {a b : List Char} {n : Nat} (h : Script free a b n) :
    Edits a b n := by
  induction h with
  | done => exact .none _
  | keep x _ ih => exact ih.after x
  | @replace x y a b n _ ih => exact .more (.replace [] a x y) (ih.after y)
  | @delete x a b n _ ih => exact .more (.delete [] a x) ih
  | @insert y a b n _ ih => exact .more (.insert [] a y) (ih.after y)
  | @swap x y u v a b n _ _ ih =>
    -- delete what lies between, swap the neighbours, insert what shall lie between, go on
    have first : Edits (x :: (u ++ y :: a)) (x :: y :: a) u.length :=
      (edits_delete_all u (y :: a)).after x
    have second : Edits (x :: y :: a) (y :: x :: a) 1 := .more (.swap [] a x y) (.none _)
    have third : Edits (y :: x :: a) (y :: (v ++ x :: a)) v.length :=
      (edits_insert_all v (x :: a)).after y
    have rest : Edits (y :: (v ++ x :: a)) (y :: (v ++ x :: b)) n :=
      ((ih.after x).after_all v).after y
    have := ((first.trans second).trans third).trans rest
    rwa [show u.length + 1 + v.length + n = n + (u.length + 1 + v.length) by omega] at this

/-- From ca to ac to abc takes two edits in the restricted variant, straight to abc three. -/
theorem restricted_is_no_metric :
    ∃ a b c, dist false a b + dist false b c < dist false a c :=
  ⟨['c', 'a'], ['a', 'c'], ['a', 'b', 'c'], by decide⟩

end Algoglyph.DamerauLevenshtein
