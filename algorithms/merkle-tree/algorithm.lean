/-!
# Merkle tree and hash chain, in Lean 4

The tree over 2ᵏ blocks and the chain over a log, in Lean 4 core (no Mathlib), over any type of
digests `D` and any two functions that pair them. `level node f k` is row k above the leaves'
digests `f`, built bottom up as `fn run` builds it; its entry 0 is the root over the first 2ᵏ
leaves. `climb` folds a proof, a list of sibling digests, from a leaf up to the root, taking the
sides from the bits of the leaf's index. `descend` is the repair: compare two digests and, only
where they differ, the two children. `head` is a chain's digest after each entry.

The assumption, written out as a hypothesis wherever it is used: the pairing function is
injective (`Injective2`), equal digests come from equal pairs. No function from pairs of
fixed-width digests to digests of the same width is injective, SHA-256 cut to 128 bits included.
A real hash meets the assumption only computationally: collisions exist, and none is known to be
findable in feasible work. `forged_proof_collides` therefore assumes nothing about the pairing
and says what a forged proof hands over: two different pairs with one digest.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `free_pairing_injective`: the assumption can be met, by digests that keep the whole tree, so the
  theorems that use it are not empty.
- `level_succ`: the row built bottom up satisfies the top-down recursion by which `fn check`
  recomputes the root.
- `proof_climbs`: the listed siblings of any leaf climb to the root (every honest proof is valid,
  for any pairing function).
- `forged_proof_collides`: for any pairing function, a path of length k that climbs from a digest
  other than leaf i's to the root contains a step at which the verifier and the tree pair two
  different pairs into the same digest.
- `valid_proof_membership`: with an injective pairing, a path of length k that climbs from `d` at
  index i < 2ᵏ to the root proves `d` is leaf i's digest; `valid_proof_block` carries it to the
  block itself when the leaf hash is injective too.
- `mem_descend`: with an injective pairing, the descent from the root reaches leaf j exactly when
  j < 2ᵏ and the two leaves differ, so equal roots mean equal leaves (`equal_roots`).
- `asked_le`: for any pairing function, the descent compares at most 1 + 2·k·d digests, d the
  number of leaves it reaches.
- `head_agree`, `head_differ`: two logs that first differ at entry e have the same chain digests
  before e and, with an injective link function, different ones from e on, so the anchored heads
  expose a rewritten log at exactly e.

Not proved:
- That `algorithm.rhai` computes these functions: the script holds rows as arrays of eight-word
  digests and no theorem connects it to this model. The tests hold it to the plate's kernel and
  to a tree written over a library's SHA-256.
- Anything about SHA-256: neither that the script computes it, nor that collisions are hard to
  find. The injectivity above is an assumption, not a property of the hash used.
- The exact count of digests compared (`asked_le` is the bound), and that an entry edited in place
  is found by recomputation alone.
-/

namespace Algoglyph.MerkleTree

variable {D : Type}

/-- Equal results come from equal pairs: the assumption a real hash meets only computationally. -/
def Injective2 {A B C : Type} (h : A → B → C) : Prop :=
  ∀ a b c d, h a b = h c d → a = c ∧ b = d

/-- Digests that are the pairings themselves, never shortened. -/
inductive Free
  | leaf (n : Nat)
  | pair (l r : Free)

theorem free_pairing_injective : Injective2 Free.pair := by
  intro a b c d h
  exact ⟨(Free.pair.inj h).1, (Free.pair.inj h).2⟩

/-- One row up: node i pairs entries 2i and 2i + 1. -/
def up (node : D → D → D) (f : Nat → D) : Nat → D :=
  fun i => node (f (2 * i)) (f (2 * i + 1))

/-- Row k above the leaves' digests `f`, bottom up; `level node f k 0` is the root over 2ᵏ. -/
def level (node : D → D → D) (f : Nat → D) : Nat → Nat → D
  | 0 => f
  | k + 1 => level node (up node f) k

/-- The sibling of node i. -/
def sib (i : Nat) : Nat := if i % 2 = 1 then i - 1 else i + 1

/-- Pair a digest with its sibling, on the side the parity of its index gives. -/
def join (node : D → D → D) (i : Nat) (d s : D) : D :=
  if i % 2 = 1 then node s d else node d s

/-- The sibling digests of leaf i, from the leaf up. -/
def proof (node : D → D → D) (f : Nat → D) : Nat → Nat → List D
  | 0, _ => []
  | k + 1, i => f (sib i) :: proof node (up node f) k (i / 2)

/-- The digest a proof leads to from `d` at index i. -/
def climb (node : D → D → D) : Nat → D → List D → D
  | _, d, [] => d
  | i, d, s :: p => climb node (i / 2) (join node i d s) p

theorem level_succ (node : D → D → D) (f : Nat → D) (k i : Nat) :
    level node f (k + 1) i = node (level node f k (2 * i)) (level node f k (2 * i + 1)) := by
  induction k generalizing f with
  | zero => rfl
  | succ k ih => exact ih (up node f)

theorem join_sib (node : D → D → D) (f : Nat → D) (i : Nat) :
    join node i (f i) (f (sib i)) = up node f (i / 2) := by
  unfold join sib up
  by_cases h : i % 2 = 1
  · have h₁ : 2 * (i / 2) = i - 1 := by omega
    have h₂ : i - 1 + 1 = i := by omega
    simp [h, h₁, h₂]
  · have h₁ : 2 * (i / 2) = i := by omega
    simp [h, h₁]

theorem climb_proof (node : D → D → D) (k : Nat) :
    ∀ (f : Nat → D) (i : Nat),
      climb node i (f i) (proof node f k i) = level node f k (i / 2 ^ k) := by
  induction k with
  | zero => intro f i; simp [climb, proof, level]
  | succ k ih =>
    intro f i
    have h := ih (up node f) (i / 2)
    rw [Nat.div_div_eq_div_mul, ← Nat.pow_succ'] at h
    simpa [climb, proof, level, join_sib] using h

theorem proof_climbs (node : D → D → D) (f : Nat → D) (k i : Nat) (hi : i < 2 ^ k) :
    climb node i (f i) (proof node f k i) = level node f k 0 := by
  rw [climb_proof, Nat.div_eq_of_lt hi]

/-- Somewhere on the way up from `d` at index i, the pair the verifier hashes and the pair the
tree holds at that node differ and have the same digest. -/
def Collides (node : D → D → D) : (Nat → D) → Nat → D → List D → Prop
  | _, _, _, [] => False
  | f, i, d, s :: p =>
    ((d, s) ≠ (f i, f (sib i)) ∧ join node i d s = join node i (f i) (f (sib i))) ∨
      Collides node (up node f) (i / 2) (join node i d s) p

theorem forged_proof_collides (node : D → D → D) (p : List D) :
    ∀ (f : Nat → D) (i : Nat) (d : D), i < 2 ^ p.length →
      climb node i d p = level node f p.length 0 → d ≠ f i → Collides node f i d p := by
  induction p with
  | nil =>
    intro f i d hi h hd
    have h₀ : i = 0 := by simpa using hi
    subst h₀
    exact absurd h hd
  | cons s p ih =>
    intro f i d hi h hd
    by_cases hj : join node i d s = join node i (f i) (f (sib i))
    · exact Or.inl ⟨fun e => hd (Prod.mk.inj e).1, hj⟩
    · refine Or.inr (ih (up node f) (i / 2) (join node i d s) ?_ h ?_)
      · have : i < 2 ^ p.length * 2 := by simpa [Nat.pow_succ] using hi
        omega
      · rwa [join_sib] at hj

theorem join_injective {node : D → D → D} (inj : Injective2 node) {i : Nat} {d s e t : D}
    (h : join node i d s = join node i e t) : d = e ∧ s = t := by
  unfold join at h
  by_cases hi : i % 2 = 1
  · simp only [hi, ite_true] at h
    exact (inj _ _ _ _ h).symm
  · simp only [hi, ite_false] at h
    exact inj _ _ _ _ h

theorem not_collides {node : D → D → D} (inj : Injective2 node) (p : List D) :
    ∀ (f : Nat → D) (i : Nat) (d : D), ¬ Collides node f i d p := by
  induction p with
  | nil => intro f i d h; exact h
  | cons s p ih =>
    intro f i d h
    rcases h with ⟨hne, heq⟩ | h
    · have := join_injective inj heq
      exact hne (by rw [this.1, this.2])
    · exact ih _ _ _ h

theorem valid_proof_membership {node : D → D → D} (inj : Injective2 node) (f : Nat → D)
    (k i : Nat) (d : D) (p : List D) (hi : i < 2 ^ k) (hp : p.length = k)
    (h : climb node i d p = level node f k 0) : d = f i := by
  subst hp
  exact Classical.byContradiction fun hd =>
    not_collides inj p f i d (forged_proof_collides node p f i d hi h hd)

theorem valid_proof_block {B : Type} {node : D → D → D} (inj : Injective2 node)
    {leaf : Nat → B → D} (leafInj : Injective2 leaf) (blocks : Nat → B)
    (k i : Nat) (b : B) (p : List D) (hi : i < 2 ^ k) (hp : p.length = k)
    (h : climb node i (leaf i b) p = level node (fun j => leaf j (blocks j)) k 0) :
    b = blocks i :=
  (leafInj _ _ _ _ (valid_proof_membership inj _ k i _ p hi hp h)).2

theorem level_equal_leaves {node : D → D → D} (inj : Injective2 node) (f g : Nat → D) (k : Nat) :
    ∀ i j, level node f k i = level node g k i → j / 2 ^ k = i → f j = g j := by
  induction k with
  | zero => intro i j h hj; have : j = i := by simpa using hj
            subst this; exact h
  | succ k ih =>
    intro i j h hj
    rw [level_succ, level_succ] at h
    have ⟨hl, hr⟩ := inj _ _ _ _ h
    rw [Nat.pow_succ, ← Nat.div_div_eq_div_mul] at hj
    by_cases hs : j / 2 ^ k = 2 * i
    · exact ih _ j hl hs
    · exact ih _ j hr (by omega)

theorem equal_roots {node : D → D → D} (inj : Injective2 node) (f g : Nat → D) (k : Nat)
    (h : level node f k 0 = level node g k 0) (j : Nat) (hj : j < 2 ^ k) : f j = g j :=
  level_equal_leaves inj f g k 0 j h (Nat.div_eq_of_lt hj)

section Repair

variable [DecidableEq D]

/-- The leaves reached from node i of row k by descending only where the two trees differ. -/
def descend (node : D → D → D) (f g : Nat → D) : Nat → Nat → List Nat
  | 0, i => if f i = g i then [] else [i]
  | k + 1, i =>
    if level node f (k + 1) i = level node g (k + 1) i then []
    else descend node f g k (2 * i) ++ descend node f g k (2 * i + 1)

/-- The digests that descent compares. -/
def asked (node : D → D → D) (f g : Nat → D) : Nat → Nat → Nat
  | 0, _ => 1
  | k + 1, i =>
    if level node f (k + 1) i = level node g (k + 1) i then 1
    else 1 + asked node f g k (2 * i) + asked node f g k (2 * i + 1)

theorem mem_descend_node {node : D → D → D} (inj : Injective2 node) (f g : Nat → D) (k : Nat) :
    ∀ i j, j ∈ descend node f g k i ↔ j / 2 ^ k = i ∧ f j ≠ g j := by
  induction k with
  | zero =>
    intro i j
    by_cases h : f i = g i
    · simp only [descend, h, ite_true, List.not_mem_nil, false_iff, Nat.pow_zero, Nat.div_one]
      rintro ⟨rfl, hne⟩; exact hne h
    · simp only [descend, h, ite_false, List.mem_singleton, Nat.pow_zero, Nat.div_one]
      constructor
      · rintro rfl; exact ⟨rfl, h⟩
      · exact fun x => x.1
  | succ k ih =>
    intro i j
    have hdiv : j / 2 ^ (k + 1) = j / 2 ^ k / 2 := by
      rw [Nat.pow_succ, Nat.div_div_eq_div_mul]
    by_cases h : level node f (k + 1) i = level node g (k + 1) i
    · simp only [descend, h, ite_true, List.not_mem_nil, false_iff]
      rintro ⟨hj, hne⟩
      exact hne (level_equal_leaves inj f g (k + 1) i j h hj)
    · simp only [descend, h, ite_false, List.mem_append, ih, hdiv]
      constructor
      · rintro (⟨hj, hne⟩ | ⟨hj, hne⟩)
        · exact ⟨by omega, hne⟩
        · exact ⟨by omega, hne⟩
      · rintro ⟨hj, hne⟩
        by_cases hs : j / 2 ^ k = 2 * i
        · exact Or.inl ⟨hs, hne⟩
        · exact Or.inr ⟨by omega, hne⟩

theorem mem_descend {node : D → D → D} (inj : Injective2 node) (f g : Nat → D) (k j : Nat) :
    j ∈ descend node f g k 0 ↔ j < 2 ^ k ∧ f j ≠ g j := by
  rw [mem_descend_node inj, Nat.div_eq_zero_iff_lt (Nat.two_pow_pos k)]

theorem descend_nil (node : D → D → D) (f g : Nat → D) (k : Nat) :
    ∀ i, descend node f g k i = [] → level node f k i = level node g k i := by
  induction k with
  | zero =>
    intro i h
    by_cases e : f i = g i
    · exact e
    · simp [descend, e] at h
  | succ k ih =>
    intro i h
    by_cases e : level node f (k + 1) i = level node g (k + 1) i
    · exact e
    · simp only [descend, e, ite_false, List.append_eq_nil_iff] at h
      rw [level_succ, level_succ, ih _ h.1, ih _ h.2]

theorem asked_le (node : D → D → D) (f g : Nat → D) (k : Nat) :
    ∀ i, asked node f g k i ≤ 1 + 2 * k * (descend node f g k i).length := by
  induction k with
  | zero => intro i; simp [asked]
  | succ k ih =>
    intro i
    by_cases e : level node f (k + 1) i = level node g (k + 1) i
    · simp [asked, e]
    · have hpos : 0 < (descend node f g (k + 1) i).length :=
        List.length_pos_iff.mpr fun h => e (descend_nil node f g (k + 1) i h)
      have hl := ih (2 * i)
      have hr := ih (2 * i + 1)
      simp only [descend, e, ite_false, List.length_append] at hpos ⊢
      simp only [asked, e, ite_false]
      generalize (descend node f g k (2 * i)).length = a at *
      generalize (descend node f g k (2 * i + 1)).length = b at *
      have hx : 2 * (k + 1) * (a + b) = 2 * k * a + 2 * k * b + 2 * (a + b) := by
        rw [Nat.mul_add 2 k 1, Nat.add_mul, Nat.mul_add (2 * k)]
      omega

end Repair

/-- The chain's digest after entry i: the previous digest linked with the entry. -/
def head {E : Type} (link : D → E → D) (zero : D) (log : Nat → E) : Nat → D
  | 0 => link zero (log 0)
  | i + 1 => link (head link zero log i) (log (i + 1))

theorem head_agree {E : Type} (link : D → E → D) (zero : D) (p q : Nat → E) (i : Nat)
    (h : ∀ j, j ≤ i → p j = q j) : head link zero p i = head link zero q i := by
  induction i with
  | zero => simp [head, h 0 (Nat.le_refl 0)]
  | succ i ih =>
    simp only [head]
    rw [ih fun j hj => h j (by omega), h (i + 1) (Nat.le_refl _)]

theorem head_differ {E : Type} {link : D → E → D} (inj : Injective2 link) (zero : D)
    (p q : Nat → E) (e : Nat) (he : p e ≠ q e) (i : Nat) (hi : e ≤ i) :
    head link zero p i ≠ head link zero q i := by
  induction i with
  | zero =>
    have h₀ : e = 0 := by omega
    subst h₀
    exact fun h => he (inj _ _ _ _ h).2
  | succ i ih =>
    intro h
    have ⟨hprev, hentry⟩ := inj _ _ _ _ h
    by_cases hs : e = i + 1
    · subst hs; exact he hentry
    · exact ih (by omega) hprev

/-! ## The repair on lists of blocks

The digest that keeps the blocks themselves: a node is the blocks below it, so two nodes of one row
are equal exactly when their blocks are, and the descent can be computed on a reference case with no
hash at all. -/

/-- A leaf's digest: its block. -/
def blockAt (blocks : List (List Nat)) (i : Nat) : List (List Nat) := [blocks.getD i []]

/-- A parent's digest: the blocks of its children, side by side. -/
def beside (l r : List (List Nat)) : List (List Nat) := l ++ r

/-- The blocks the repair transfers in trees of depth `k`. -/
def repair (a b : List (List Nat)) (k : Nat) : List Nat := descend beside (blockAt a) (blockAt b) k 0

/-- The digests it compares. -/
def questions (a b : List (List Nat)) (k : Nat) : Nat := asked beside (blockAt a) (blockAt b) k 0

end Algoglyph.MerkleTree
