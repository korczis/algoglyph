/-!
# Cartesian tree sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`cartesianTreeSort_sorted`), and each key comes out exactly as often as it went in
(`cartesianTreeSort_count`).

The Cartesian tree of the keys has the first smallest key at its root, the Cartesian tree of the
keys before it on the left and of the keys after it on the right (`build`; the kernel builds the
same tree in one pass with a stack). Every node is at most every key below it. The output starts
at the root; a priority queue then holds the roots of the subtrees not yet written, and each step
writes the smallest. The model writes the root, then merges what the two subtrees write
(`flatten`): the queue's choice between them is that merge.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `cartesianTreeSort_sorted`: the result is ascending, `Sorted (cartesianTreeSort l)`, for every list `l`.
- `cartesianTreeSort_perm`: the result is a permutation of the input.
- `cartesianTreeSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `cartesianTreeSort_eq_of`: the result is the only ascending rearrangement of the input, so a
  reference case is settled by deciding that its expected list is ascending and a permutation of
  its input (`cases.lean` states every case of `cases.json` this way).

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`aux_writes`, `comparisons`, `widest_queue`, `writes`): no
  theorem here states them.
-/

namespace CartesianTreeSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- The smallest of `x` and the keys of `l`, by one scan. -/
def minOf (x : Nat) : List Nat → Nat
  | [] => x
  | y :: ys => minOf (if y < x then y else x) ys

theorem minOf_mem (x : Nat) (l : List Nat) : minOf x l ∈ x :: l := by
  induction l generalizing x with
  | nil => simp [minOf]
  | cons y ys ih =>
    simp only [minOf]
    split
    · rcases List.mem_cons.1 (ih y) with h | h <;> simp [h]
    · rcases List.mem_cons.1 (ih x) with h | h <;> simp [h]

theorem minOf_le (x : Nat) (l : List Nat) : ∀ z ∈ x :: l, minOf x l ≤ z := by
  induction l generalizing x with
  | nil => simp [minOf]
  | cons y ys ih =>
    intro z hz
    simp only [minOf]
    simp only [List.mem_cons] at hz
    split
    · rename_i h
      rcases hz with rfl | rfl | hz
      · have := ih y y (by simp); omega
      · exact ih z z (by simp)
      · exact ih y z (by simp [hz])
    · rename_i h
      rcases hz with rfl | rfl | hz
      · exact ih z z (by simp)
      · have := ih x x (by simp); omega
      · exact ih x z (by simp [hz])

/-- The keys before the first `m` and the keys after it. -/
def split (m : Nat) : List Nat → List Nat × List Nat
  | [] => ([], [])
  | y :: ys => if y = m then ([], ys) else (y :: (split m ys).1, (split m ys).2)

theorem split_eq (m : Nat) (l : List Nat) (h : m ∈ l) :
    (split m l).1 ++ m :: (split m l).2 = l := by
  induction l with
  | nil => simp at h
  | cons y ys ih =>
    simp only [split]
    split
    · rename_i hy; simp [hy]
    · rename_i hy
      have : m ∈ ys := by
        simp only [List.mem_cons] at h
        rcases h with rfl | h
        · exact absurd rfl hy
        · exact h
      simp [ih this]

theorem split_length (m : Nat) (l : List Nat) (h : m ∈ l) :
    (split m l).1.length + (split m l).2.length + 1 = l.length := by
  have := congrArg List.length (split_eq m l h)
  simp at this
  omega

/-- A binary tree of keys. -/
inductive Tree where
  | leaf
  | node (l : Tree) (k : Nat) (r : Tree)

/-- The Cartesian tree: the first smallest key at the root, the keys before it on the left and
the keys after it on the right. -/
def build : List Nat → Tree
  | [] => .leaf
  | x :: xs =>
    .node (build (split (minOf x xs) (x :: xs)).1) (minOf x xs)
      (build (split (minOf x xs) (x :: xs)).2)
termination_by l => l.length
decreasing_by
  all_goals
    have := split_length (minOf x xs) (x :: xs) (minOf_mem x xs)
    simp only [List.length_cons] at this ⊢
    omega

/-- Write the root, then the merge of what the two subtrees write, the smaller key first. -/
def flatten : Tree → List Nat
  | .leaf => []
  | .node l k r => k :: (flatten l).merge (flatten r) (fun a b => decide (a ≤ b))

/-- Sort by writing out the Cartesian tree of the keys. -/
def cartesianTreeSort (l : List Nat) : List Nat := flatten (build l)

/-- The result is a rearrangement of the input. -/
theorem flatten_build_perm (l : List Nat) : (flatten (build l)).Perm l := by
  induction l using build.induct with
  | case1 => simp [build, flatten]
  | case2 x xs ih1 ih2 =>
    rw [build, flatten]
    have hs := split_eq (minOf x xs) (x :: xs) (minOf_mem x xs)
    conv => rhs; rw [← hs]
    refine ((List.merge_perm_append _).trans (ih1.append ih2)).cons _ |>.trans ?_
    exact List.perm_middle.symm

/-- What `fn check` asserts first: the result is ascending. -/
theorem flatten_build_sorted (l : List Nat) : Sorted (flatten (build l)) := by
  induction l using build.induct with
  | case1 => simp [build, flatten, Sorted]
  | case2 x xs ih1 ih2 =>
    rw [build, flatten]
    simp only [Sorted, List.pairwise_cons]
    have hs := split_eq (minOf x xs) (x :: xs) (minOf_mem x xs)
    constructor
    · intro z hz
      have hz' := ((List.merge_perm_append _).trans
        ((flatten_build_perm _).append (flatten_build_perm _))).mem_iff.1 hz
      apply minOf_le x xs z
      rw [← hs]
      simp only [List.mem_append, List.mem_cons] at hz' ⊢
      rcases hz' with h | h
      · exact Or.inl h
      · exact Or.inr (Or.inr h)
    · have h := List.pairwise_merge (le := fun a b => decide (a ≤ b))
        (fun a b c hab hbc => by simp at hab hbc ⊢; omega)
        (fun a b => by simp; omega) _ _
        (ih1.imp (fun h => by simpa using h)) (ih2.imp (fun h => by simpa using h))
      exact h.imp (fun h => by simpa using h)

theorem cartesianTreeSort_sorted (l : List Nat) : Sorted (cartesianTreeSort l) :=
  flatten_build_sorted l

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem cartesianTreeSort_count (l : List Nat) (x : Nat) :
    (cartesianTreeSort l).count x = l.count x :=
  (flatten_build_perm l).count_eq x

/-- The result is a rearrangement of the input. -/
theorem cartesianTreeSort_perm (l : List Nat) : (cartesianTreeSort l).Perm l :=
  flatten_build_perm l

/-- The result is the one ascending rearrangement of the input: any ascending `s` that is a
permutation of `l` is it. The reference cases are proved through this theorem, by deciding the two
hypotheses on concrete lists, never by evaluating the model (whose `build` is defined by well-founded
recursion). -/
theorem cartesianTreeSort_eq_of (l s : List Nat) (hs : s.Pairwise (· ≤ ·)) (hp : s.Perm l) :
    cartesianTreeSort l = s :=
  List.Perm.eq_of_pairwise (fun _ _ _ _ h₁ h₂ => Nat.le_antisymm h₁ h₂)
    (cartesianTreeSort_sorted l) hs ((cartesianTreeSort_perm l).trans hp.symm)

end CartesianTreeSort
