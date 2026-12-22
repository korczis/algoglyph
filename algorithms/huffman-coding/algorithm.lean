/-!
# Huffman coding: prefix codes, their decoding and the cost of the merges, in Lean 4

Binary code trees over any type of symbols, in Lean 4 core (no Mathlib). `Tree.codes` lists each
leaf's symbol and weight with its path, `false` (0) for left and `true` (1) for right; `encode`
puts the codes of a message end to end and `decode` walks the tree bit by bit, back to the root at
every leaf, as `algorithm.rhai` does. `build` joins the two trees at the front of a list kept in
order of weight until one is left, and `mergeSum` is the same process on bare weights, with no
tree: the number `fn check` compares the encoded length with.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `unique_decoding`: for any code whose words are not empty and of which none is a prefix of
  another symbol's, two messages with the same encoding are the same message.
- `codes_prefix_free`: in any tree, a leaf whose path is a prefix of another leaf's path is that
  same leaf, so the code of a tree with distinct symbols is prefix-free.
- `decode_encode`: in any tree with at least two leaves, decoding the encoding of a message
  returns the message.
- `kraft_eq`: Kraft's sum of a tree is exactly 1, stated in integers: the sum of 2^(h − length)
  over the leaves is 2^h for every h that is at least the tree's height.
- `cost_eq_inner`: the encoded length, the sum of weight times code length over the leaves, is the
  sum of the weights of the inner nodes, each the sum of the leaves below it.
- `build_leaves`: `build` keeps every symbol with its weight, each as often as it was given.
- `build_cost`: the encoded length of the tree `build` makes from the symbols is `mergeSum` of
  their weights, found without a tree.
- `reference_cost`: `mergeSum` of the package's reference weights, sorted, is 10,704, the encoded
  length the script reports for them, by `decide`.

Not proved:
- Optimality: no theorem here says that no prefix code is shorter. That is Huffman's theorem;
  the tests compare the script with the least cost over every binary tree on up to 9 symbols.
- That `algorithm.rhai` computes `build`: the script's queue is a binary heap in an array, this
  model's is a sorted list, and trees of equal weight may leave the two in another order. No proof
  connects them; the tests hold the script to the plate's kernel, code by code.
- That `fn check` computes `mergeSum`: it takes the two smallest from two queues, where `mergeSum`
  inserts each sum into the sorted list.
- That the joined trees are the two lightest: `build_cost` holds for any order of the list.
- The count of comparisons, and the bounds that keep 64-bit integers from overflowing.
-/

namespace Algoglyph.Huffman

variable {α β : Type}

/-! ## Any prefix-free code -/

/-- The codes of a message's symbols, end to end. -/
def encodeWith (code : α → List Bool) (msg : List α) : List Bool := msg.flatMap code

theorem unique_decoding (code : α → List Bool) (nonempty : ∀ a, code a ≠ [])
    (prefixFree : ∀ a b, code a <+: code b → a = b) :
    ∀ m₁ m₂ : List α, encodeWith code m₁ = encodeWith code m₂ → m₁ = m₂ := by
  intro m₁
  induction m₁ with
  | nil =>
    intro m₂ h
    cases m₂ with
    | nil => rfl
    | cons b m₂ =>
      have h' : code b ++ encodeWith code m₂ = [] := by simpa [encodeWith] using h.symm
      exact absurd (List.append_eq_nil_iff.mp h').1 (nonempty b)
  | cons a m₁ ih =>
    intro m₂ h
    cases m₂ with
    | nil =>
      have h' : code a ++ encodeWith code m₁ = [] := by simpa [encodeWith] using h
      exact absurd (List.append_eq_nil_iff.mp h').1 (nonempty a)
    | cons b m₂ =>
      have h' : code a ++ encodeWith code m₁ = code b ++ encodeWith code m₂ := by
        simpa [encodeWith] using h
      have hab : a = b := by
        have pa : code a <+: code b ++ encodeWith code m₂ := ⟨_, h'⟩
        have pb : code b <+: code b ++ encodeWith code m₂ := ⟨_, rfl⟩
        rcases Nat.le_total (code a).length (code b).length with hl | hl
        · exact prefixFree a b (List.prefix_of_prefix_length_le pa pb hl)
        · exact (prefixFree b a (List.prefix_of_prefix_length_le pb pa hl)).symm
      subst hab
      rw [ih m₂ (List.append_cancel_left h')]

/-! ## The code of a tree -/

/-- A code tree: symbols with their weights at the leaves, two children everywhere else. -/
inductive Tree (α : Type) where
  | leaf (a : α) (w : Nat)
  | node (l r : Tree α)

namespace Tree

/-- Each leaf, left to right: its symbol, its weight and its path from the root. -/
def codes : Tree α → List ((α × Nat) × List Bool)
  | leaf a w => [((a, w), [])]
  | node l r =>
    l.codes.map (fun e => (e.1, false :: e.2)) ++ r.codes.map (fun e => (e.1, true :: e.2))

/-- The leaves' symbols and weights. -/
def leaves (t : Tree α) : List (α × Nat) := t.codes.map (·.1)

def weight : Tree α → Nat
  | leaf _ w => w
  | node l r => l.weight + r.weight

def height : Tree α → Nat
  | leaf _ _ => 0
  | node l r => max l.height r.height + 1

/-- The sum of the weights of the inner nodes: one merge each. -/
def inner : Tree α → Nat
  | leaf _ _ => 0
  | node l r => l.inner + r.inner + (l.weight + r.weight)

/-- The encoded length: weight times code length, summed over the leaves. -/
def cost (t : Tree α) : Nat := (t.codes.map (fun e => e.1.2 * e.2.length)).sum

/-- Whether the tree has at least two leaves. -/
def isNode : Tree α → Bool
  | leaf _ _ => false
  | node _ _ => true

end Tree

open Tree

theorem codes_prefix_free (t : Tree α) :
    ∀ e ∈ t.codes, ∀ f ∈ t.codes, e.2 <+: f.2 → e = f := by
  induction t with
  | leaf a w =>
    intro e he f hf _
    simp only [codes, List.mem_singleton] at he hf
    rw [he, hf]
  | node l r ihl ihr =>
    intro e he f hf h
    simp only [codes, List.mem_append, List.mem_map] at he hf
    rcases he with ⟨e', he', rfl⟩ | ⟨e', he', rfl⟩ <;>
      rcases hf with ⟨f', hf', rfl⟩ | ⟨f', hf', rfl⟩ <;>
      simp only [List.cons_prefix_cons] at h
    · rw [ihl e' he' f' hf' h.2]
    · exact absurd h.1 (by decide)
    · exact absurd h.1 (by decide)
    · rw [ihr e' he' f' hf' h.2]

/-! ## Decoding -/

/-- The walk from the node `cur`: a bit leads to a child, a leaf gives its symbol and leads back to
the root. Bits that end inside a code (`fresh` is false) are no message. -/
def walk (root : Tree α) : Tree α → Bool → List Bool → Option (List α)
  | _, fresh, [] => if fresh then some [] else none
  | leaf _ _, _, _ :: _ => none
  | node l r, _, b :: bits =>
    match (if b then r else l) with
    | leaf a _ => (walk root root true bits).map (a :: ·)
    | node l' r' => walk root (node l' r') false bits

def decode (t : Tree α) (bits : List Bool) : Option (List α) := walk t t true bits

/-- The paths of a message's leaves, end to end. -/
def encode (msg : List ((α × Nat) × List Bool)) : List Bool := msg.flatMap (·.2)

theorem walk_code (root : Tree α) (rest : List Bool) :
    ∀ (l r : Tree α) (fresh : Bool), ∀ e ∈ (node l r).codes,
      walk root (node l r) fresh (e.2 ++ rest) = (walk root root true rest).map (e.1.1 :: ·) := by
  have step : ∀ (c : Tree α),
      (∀ l r, c = node l r → ∀ fresh, ∀ e ∈ c.codes,
        walk root c fresh (e.2 ++ rest) = (walk root root true rest).map (e.1.1 :: ·)) →
      ∀ e ∈ c.codes,
        (match c with
          | leaf a _ => (walk root root true (e.2 ++ rest)).map (a :: ·)
          | node l' r' => walk root (node l' r') false (e.2 ++ rest))
        = (walk root root true rest).map (e.1.1 :: ·) := by
    intro c ih e he
    cases c with
    | leaf a w =>
      simp only [codes, List.mem_singleton] at he
      subst he
      rfl
    | node l r => exact ih l r rfl false e he
  have all : ∀ (c : Tree α) (l r : Tree α), c = node l r → ∀ fresh, ∀ e ∈ c.codes,
      walk root c fresh (e.2 ++ rest) = (walk root root true rest).map (e.1.1 :: ·) := by
    intro c
    induction c with
    | leaf a w => intro l r h; cases h
    | node cl cr ihl ihr =>
      intro _ _ _ fresh e he
      simp only [codes, List.mem_append, List.mem_map] at he
      rcases he with ⟨e', he', rfl⟩ | ⟨e', he', rfl⟩
      · exact step cl ihl e' he'
      · exact step cr ihr e' he'
  intro l r fresh e he
  exact all (node l r) l r rfl fresh e he

theorem decode_encode (t : Tree α) (two : t.isNode = true) (msg : List ((α × Nat) × List Bool))
    (known : ∀ e ∈ msg, e ∈ t.codes) : decode t (encode msg) = some (msg.map (·.1.1)) := by
  cases t with
  | leaf a w => simp [isNode] at two
  | node l r =>
    induction msg with
    | nil => rfl
    | cons e msg ih =>
      have h := walk_code (node l r) (encode msg) l r true e (known e (by simp))
      have ih' := ih (fun f hf => known f (by simp [hf]))
      simp only [decode] at ih'
      simp only [decode, encode, List.flatMap_cons, List.map_cons] at h ⊢
      rw [h]
      simp only [encode] at ih'
      rw [ih']
      rfl

/-! ## Kraft's sum -/

theorem sum_map_add (xs : List β) (f g : β → Nat) :
    (xs.map (fun x => f x + g x)).sum = (xs.map f).sum + (xs.map g).sum := by
  induction xs with
  | nil => rfl
  | cons x xs ih => simp only [List.map_cons, List.sum_cons, ih]; omega

theorem kraft_eq (t : Tree α) :
    ∀ h, t.height ≤ h → (t.codes.map (fun e => 2 ^ (h - e.2.length))).sum = 2 ^ h := by
  induction t with
  | leaf a w => intro h _; simp [codes]
  | node l r ihl ihr =>
    intro h hh
    simp only [height] at hh
    obtain ⟨k, rfl⟩ : ∃ k, h = k + 1 := ⟨h - 1, by omega⟩
    have hl := ihl k (by omega)
    have hr := ihr k (by omega)
    simp only [codes, List.map_append, List.map_map, List.sum_append, Function.comp_def,
      List.length_cons, Nat.add_sub_add_right]
    rw [hl, hr, Nat.pow_succ]
    omega

/-! ## The cost of the merges -/

theorem weight_eq (t : Tree α) : (t.codes.map (fun e => e.1.2)).sum = t.weight := by
  induction t with
  | leaf a w => simp [codes, weight]
  | node l r ihl ihr =>
    simp only [codes, weight, List.map_append, List.map_map, List.sum_append, Function.comp_def]
    rw [ihl, ihr]

theorem cost_eq_inner (t : Tree α) : t.cost = t.inner := by
  induction t with
  | leaf a w => simp [cost, codes, inner]
  | node l r ihl ihr =>
    simp only [cost] at ihl ihr
    simp only [cost, codes, inner, List.map_append, List.map_map, List.sum_append,
      Function.comp_def, List.length_cons, Nat.mul_add, Nat.mul_one, sum_map_add]
    rw [ihl, ihr, weight_eq, weight_eq]
    omega

/-- `x` before the first element whose weight is larger. -/
def insertBy (wt : β → Nat) (x : β) : List β → List β
  | [] => [x]
  | y :: ys => if wt x < wt y then x :: y :: ys else y :: insertBy wt x ys

/-- Join the two trees at the front, `fuel` times at most, until one is left. -/
def merge : Nat → List (Tree α) → List (Tree α)
  | fuel + 1, a :: b :: ts => merge fuel (insertBy weight (node a b) ts)
  | _, ts => ts

/-- The same merges on the weights alone, their sums added up. -/
def mergeSumWith : Nat → List Nat → Nat
  | fuel + 1, a :: b :: ws => (a + b) + mergeSumWith fuel (insertBy id (a + b) ws)
  | _, _ => 0

/-- The sum of the merge weights, from the weights in ascending order. -/
def mergeSum (ws : List Nat) : Nat := mergeSumWith ws.length ws

/-- Huffman's tree from the symbols in ascending order of weight; none when there is no symbol. -/
def build (syms : List (α × Nat)) : Option (Tree α) :=
  (merge syms.length (syms.map (fun s => leaf s.1 s.2))).head?

theorem insertBy_perm (wt : β → Nat) (x : β) (ys : List β) : (insertBy wt x ys).Perm (x :: ys) := by
  induction ys with
  | nil => exact .refl _
  | cons y ys ih =>
    simp only [insertBy]
    split
    · exact .refl _
    · exact (ih.cons y).trans (.swap x y ys)

theorem insertBy_map (x : Tree α) (ts : List (Tree α)) :
    (insertBy weight x ts).map weight = insertBy id x.weight (ts.map weight) := by
  induction ts with
  | nil => rfl
  | cons y ys ih =>
    simp only [insertBy, List.map_cons, id]
    split
    · rfl
    · simp only [List.map_cons, ih]

theorem merge_length (fuel : Nat) :
    ∀ ts : List (Tree α), ts ≠ [] → ts.length ≤ fuel + 1 → (merge fuel ts).length = 1 := by
  induction fuel with
  | zero =>
    intro ts h0 h1
    have : 0 < ts.length := List.length_pos_iff.mpr h0
    simp only [merge]
    omega
  | succ fuel ih =>
    intro ts h0 h1
    match ts, h0 with
    | [_], _ => simp [merge]
    | a :: b :: ts, _ =>
      have hl := (insertBy_perm weight (node a b) ts).length_eq
      simp only [List.length_cons] at h1 hl
      simp only [merge]
      exact ih _ (fun h => by simp [h] at hl) (by omega)

theorem merge_inner (fuel : Nat) : ∀ ts : List (Tree α),
    ((merge fuel ts).map inner).sum = (ts.map inner).sum + mergeSumWith fuel (ts.map weight) := by
  induction fuel with
  | zero => intro ts; simp [merge, mergeSumWith]
  | succ fuel ih =>
    intro ts
    match ts with
    | [] => simp [merge, mergeSumWith]
    | [_] => simp [merge, mergeSumWith]
    | a :: b :: ts =>
      have hp := ((insertBy_perm weight (node a b) ts).map inner).sum_nat
      simp only [merge, ih, insertBy_map, hp, List.map_cons, List.sum_cons, mergeSumWith, inner,
        weight]
      omega

theorem merge_leaves (fuel : Nat) : ∀ ts : List (Tree α),
    ((merge fuel ts).flatMap leaves).Perm (ts.flatMap leaves) := by
  induction fuel with
  | zero => intro ts; simp [merge]
  | succ fuel ih =>
    intro ts
    match ts with
    | [] => simp [merge]
    | [_] => simp [merge]
    | a :: b :: ts =>
      simp only [merge]
      refine (ih _).trans (((insertBy_perm weight (node a b) ts).flatMap_right leaves).trans ?_)
      simp [leaves, codes, Function.comp_def]

/-- `build` gives one tree, the only one `merge` leaves. -/
theorem merge_build (syms : List (α × Nat)) (t : Tree α) (h : build syms = some t) :
    merge syms.length (syms.map (fun s => leaf s.1 s.2)) = [t] := by
  have hne : syms ≠ [] := by
    intro h0
    subst h0
    simp [build, merge] at h
  have hl := merge_length syms.length (syms.map (fun s => leaf s.1 s.2)) (by simpa using hne)
    (by simp)
  obtain ⟨u, hu⟩ := List.length_eq_one_iff.mp hl
  simp only [build, hu, List.head?_cons, Option.some.injEq] at h
  rw [hu, h]

theorem build_leaves (syms : List (α × Nat)) (t : Tree α) (h : build syms = some t) :
    t.leaves.Perm syms := by
  have hp := merge_leaves syms.length (syms.map (fun s => leaf s.1 s.2))
  rw [merge_build syms t h] at hp
  simpa [List.flatMap_map, leaves, codes] using hp

theorem build_cost (syms : List (α × Nat)) (t : Tree α) (h : build syms = some t) :
    t.cost = mergeSum (syms.map (·.2)) := by
  have hi := merge_inner syms.length (syms.map (fun s => leaf s.1 s.2))
  have zero : ∀ xs : List (α × Nat), (xs.map (fun _ => 0)).sum = 0 := by
    intro xs
    induction xs with
    | nil => rfl
    | cons x xs ih => simp [ih]
  rw [merge_build syms t h] at hi
  simp only [List.map_map, Function.comp_def, inner, weight, zero, List.map_cons, List.map_nil,
    List.sum_cons, List.sum_nil] at hi
  rw [cost_eq_inner, mergeSum, List.length_map]
  omega

theorem reference_cost :
    mergeSum [71, 77, 83, 91, 100, 111, 125, 143, 167, 200, 250, 333, 500, 1000] = 10704 := by
  decide

end Algoglyph.Huffman
