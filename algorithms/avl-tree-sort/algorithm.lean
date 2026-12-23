/-!
# AVL tree sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`avlTreeSort_sorted`), and each key comes out exactly as often as it went in
(`avlTreeSort_count`).

The keys go one by one into an AVL tree: down to a leaf, smaller keys left and the rest right,
then back up, every node rebalanced by a single or a double rotation when the heights of its two
subtrees differ by two (`balance`). A rotation keeps the in-order sequence (`toList_balance`), so
inserting into the tree is inserting into its in-order list (`toList_insert`), and the in-order
walk of the finished tree is the sorted list. Equal keys go right: the walk keeps their order.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `avlTreeSort_sorted`: the result is ascending, `Sorted (avlTreeSort l)`, for every list `l`.
- `avlTreeSort_perm`: the result is a permutation of the input.
- `avlTreeSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `avlTreeSort_eq_of`: the result is the only ascending rearrangement of the input, so a
  reference case is settled by deciding that its expected list is ascending and a permutation of
  its input (`cases.lean` states every case of `cases.json` this way).

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`aux_writes`, `comparisons`, `height`, `rotations`, `writes`): no
  theorem here states them.
-/

namespace AvlTreeSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- Slide `x` into the ascending list from the left, past every key not greater than it: equal
keys keep their order (the sort is stable). -/
def insert (x : Nat) : List Nat → List Nat
  | [] => [x]
  | y :: ys => if x < y then x :: y :: ys else y :: insert x ys

theorem insert_perm (x : Nat) (l : List Nat) : (insert x l).Perm (x :: l) := by
  induction l with
  | nil => exact List.Perm.refl _
  | cons y ys ih =>
    unfold insert
    split
    · exact List.Perm.refl _
    · exact (ih.cons y).trans (List.Perm.swap x y ys)

theorem insert_sorted (x : Nat) (l : List Nat) (h : Sorted l) : Sorted (insert x l) := by
  induction l with
  | nil => simp [insert, Sorted]
  | cons y ys ih =>
    simp only [Sorted, List.pairwise_cons] at h
    unfold insert
    split
    · rename_i hxy
      simp only [Sorted, List.pairwise_cons]
      refine ⟨?_, h.1, h.2⟩
      intro z hz
      simp only [List.mem_cons] at hz
      rcases hz with rfl | hz
      · omega
      · have := h.1 z hz; omega
    · rename_i hxy
      simp only [Sorted, List.pairwise_cons]
      refine ⟨?_, ih h.2⟩
      intro z hz
      have hz' := (insert_perm x ys).mem_iff.1 hz
      simp only [List.mem_cons] at hz'
      rcases hz' with rfl | hz'
      · omega
      · exact h.1 z hz'

theorem foldl_insert_perm (l acc : List Nat) :
    (l.foldl (fun acc x => insert x acc) acc).Perm (acc ++ l) := by
  induction l generalizing acc with
  | nil => simp
  | cons x xs ih =>
    simp only [List.foldl]
    refine (ih (insert x acc)).trans ?_
    refine ((insert_perm x acc).append (List.Perm.refl xs)).trans ?_
    exact List.perm_middle.symm

theorem foldl_insert_sorted (l acc : List Nat) (h : Sorted acc) :
    Sorted (l.foldl (fun acc x => insert x acc) acc) := by
  induction l generalizing acc with
  | nil => exact h
  | cons x xs ih => exact ih _ (insert_sorted x acc h)

/-- A binary tree whose nodes carry their key and their height. -/
inductive Tree where
  | leaf
  | node (l : Tree) (k : Nat) (h : Nat) (r : Tree)

/-- The height a node carries, 0 for a leaf. -/
def Tree.height : Tree → Nat
  | .leaf => 0
  | .node _ _ h _ => h

/-- A node with its height computed from its subtrees. -/
def mk (l : Tree) (k : Nat) (r : Tree) : Tree := .node l k (max l.height r.height + 1) r

/-- The keys in order: left subtree, node, right subtree. -/
def Tree.toList : Tree → List Nat
  | .leaf => []
  | .node l k _ r => l.toList ++ k :: r.toList

/-- The left child up, the node down to its right. -/
def rotateRight : Tree → Tree
  | .node (.node a x _ b) y _ c => mk a x (mk b y c)
  | t => t

/-- The right child up, the node down to its left. -/
def rotateLeft : Tree → Tree
  | .node a x _ (.node b y _ c) => mk (mk a x b) y c
  | t => t

/-- The node `l, k, r` with its balance restored: a left-heavy node turns right (after turning a
right-heavy left child left), a right-heavy one the mirror way. -/
def balance (l : Tree) (k : Nat) (r : Tree) : Tree :=
  if l.height > r.height + 1 then
    match l with
    | .node ll _ _ lr =>
      if ll.height < lr.height then rotateRight (mk (rotateLeft l) k r) else rotateRight (mk l k r)
    | .leaf => mk l k r
  else if r.height > l.height + 1 then
    match r with
    | .node rl _ _ rr =>
      if rr.height < rl.height then rotateLeft (mk l k (rotateRight r)) else rotateLeft (mk l k r)
    | .leaf => mk l k r
  else mk l k r

/-- Insert `x`: left of a larger key, right otherwise, rebalancing every node on the way up. -/
def Tree.insert (x : Nat) : Tree → Tree
  | .leaf => mk .leaf x .leaf
  | .node l k _ r => if x < k then balance (l.insert x) k r else balance l k (r.insert x)

/-- Insert the keys in input order, then walk the tree in order. -/
def avlTreeSort (l : List Nat) : List Nat :=
  (l.foldl (fun (t : Tree) x => t.insert x) Tree.leaf).toList

theorem toList_rotateRight (t : Tree) : (rotateRight t).toList = t.toList := by
  unfold rotateRight
  split <;> simp [mk, Tree.toList]

theorem toList_rotateLeft (t : Tree) : (rotateLeft t).toList = t.toList := by
  unfold rotateLeft
  split <;> simp [mk, Tree.toList]

theorem toList_balance (l : Tree) (k : Nat) (r : Tree) :
    (balance l k r).toList = l.toList ++ k :: r.toList := by
  unfold balance
  split
  · split
    · split <;> simp [toList_rotateRight, toList_rotateLeft, mk, Tree.toList]
    · simp [mk, Tree.toList]
  · split
    · split
      · split <;> simp [toList_rotateRight, toList_rotateLeft, mk, Tree.toList]
      · simp [mk, Tree.toList]
    · simp [mk, Tree.toList]

/-- Inserting before a larger key `k` leaves `k` and what follows it in place. -/
theorem insert_append_lt (x k : Nat) (A B : List Nat) (h : x < k) :
    insert x (A ++ k :: B) = insert x A ++ k :: B := by
  induction A with
  | nil => simp [insert, h]
  | cons y ys ih =>
    simp only [List.cons_append, insert]
    split <;> simp [ih]

/-- Inserting after keys not larger than `x` leaves them in place. -/
theorem insert_append_ge (x : Nat) (A B : List Nat) (h : ∀ a ∈ A, a ≤ x) :
    insert x (A ++ B) = A ++ insert x B := by
  induction A with
  | nil => rfl
  | cons y ys ih =>
    simp only [List.cons_append, insert]
    have hy := h y (List.mem_cons_self ..)
    have hn : ¬x < y := by omega
    simp only [hn, ↓reduceIte, ih (fun a ha => h a (List.mem_cons_of_mem _ ha))]

/-- Inserting into a tree whose in-order walk is ascending inserts into the walk. -/
theorem toList_insert (x : Nat) (t : Tree) (h : Sorted t.toList) :
    (t.insert x).toList = insert x t.toList := by
  induction t with
  | leaf => simp [Tree.insert, mk, Tree.toList, insert]
  | node l k hk r ihl ihr =>
    simp only [Tree.toList, Sorted, List.pairwise_append, List.pairwise_cons] at h
    simp only [Tree.insert, Tree.toList]
    split
    · rename_i hx
      rw [toList_balance, ihl h.1, insert_append_lt x k _ _ hx]
    · rename_i hx
      rw [toList_balance, ihr h.2.1.2]
      have hA : ∀ a ∈ l.toList ++ [k], a ≤ x := by
        intro a ha
        simp only [List.mem_append, List.mem_singleton] at ha
        rcases ha with ha | rfl
        · have := h.2.2 a ha k (List.mem_cons_self ..); omega
        · omega
      have := insert_append_ge x (l.toList ++ [k]) r.toList hA
      simpa using this.symm

theorem foldl_toList (l : List Nat) (t : Tree) (h : Sorted t.toList) :
    (l.foldl (fun (t : Tree) x => t.insert x) t).toList =
      l.foldl (fun acc x => insert x acc) t.toList := by
  induction l generalizing t with
  | nil => rfl
  | cons x xs ih =>
    simp only [List.foldl]
    have hs : Sorted (t.insert x).toList := by
      rw [toList_insert x t h]; exact insert_sorted x _ h
    rw [ih (t.insert x) hs, toList_insert x t h]

/-- The walk of the finished tree is insertion of the keys, in input order, into a list. -/
theorem avlTreeSort_eq (l : List Nat) :
    avlTreeSort l = l.foldl (fun acc x => insert x acc) [] := by
  unfold avlTreeSort
  rw [foldl_toList l Tree.leaf List.Pairwise.nil]
  rfl

/-- What `fn check` asserts first: the result is ascending. -/
theorem avlTreeSort_sorted (l : List Nat) : Sorted (avlTreeSort l) := by
  rw [avlTreeSort_eq]
  exact foldl_insert_sorted l [] List.Pairwise.nil

/-- The result is a rearrangement of the input. -/
theorem avlTreeSort_perm (l : List Nat) : (avlTreeSort l).Perm l := by
  rw [avlTreeSort_eq]
  simpa using foldl_insert_perm l []

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem avlTreeSort_count (l : List Nat) (x : Nat) : (avlTreeSort l).count x = l.count x :=
  (avlTreeSort_perm l).count_eq x

/-- The result is the one ascending rearrangement of the input: any ascending `s` that is a
permutation of `l` is it. The reference cases are proved through this theorem, by deciding the two
hypotheses on concrete lists, never by evaluating the model. -/
theorem avlTreeSort_eq_of (l s : List Nat) (hs : s.Pairwise (· ≤ ·)) (hp : s.Perm l) :
    avlTreeSort l = s :=
  List.Perm.eq_of_pairwise (fun _ _ _ _ h₁ h₂ => Nat.le_antisymm h₁ h₂)
    (avlTreeSort_sorted l) hs ((avlTreeSort_perm l).trans hp.symm)

end AvlTreeSort
