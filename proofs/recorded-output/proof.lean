/-!
# A recorded output schema is the computed one

Models `crates/algoglyph-runtime/build.rs` (`recorded`) and
`crates/algoglyph-runtime/src/script.rs` (`Packaged::recorded`): the build embeds the output
schema `public/capabilities.json` holds for a package when the digest beside it is the digest of
the package's source, and a package with no such record computes its schema from its examples.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `described_eq_computed`: whatever packages an export was made from, today's or older ones, a
  package is described exactly as computing its schema would, if equal digests mean equal sources.
- `exported_is_recorded`: a package that was exported with its present source has a record, so
  listing it computes nothing.
- `changed_source_computes`: when no record of the name carries the source's digest, the schema is
  computed, whatever the records say.

Not proved:
- That `build.rs` and `script.rs` compute these definitions: they are Rust, and no proof connects
  them; the test `every_package_of_the_build_is_described_without_running_and_as_its_examples_describe_it`
  compares the two descriptions of every package.
- That SHA-256 is injective, which it is not: `described_eq_computed` takes it as a hypothesis on
  the sources, and a collision would be needed to break it.
- That computing a schema is a function of the source alone. The runtime's own code is an input
  too; `capabilities export --check` reads no record and refuses one an older runtime made.
-/

namespace Algoglyph.RecordedOutput

variable {Name Source Digest Schema : Type}

/-- One line of the export: a package's name, its source's digest and its output schema. -/
structure Record (Name Digest Schema : Type) where
  name : Name
  digest : Digest
  schema : Schema

/-- What `capabilities export` writes: every package computed, no record read. -/
def exported (digest : Source → Digest) (compute : Source → Schema)
    (packages : List (Name × Source)) : List (Record Name Digest Schema) :=
  packages.map fun p => ⟨p.1, digest p.2, compute p.2⟩

variable [DecidableEq Name] [DecidableEq Digest]

/-- The record the build embeds for a package: the first of its name with its source's digest. -/
def recorded (digest : Source → Digest) (records : List (Record Name Digest Schema))
    (name : Name) (source : Source) : Option (Record Name Digest Schema) :=
  records.find? fun r => decide (r.name = name ∧ r.digest = digest source)

/-- The schema a package is described with: the recorded one, else the computed one. -/
def described (digest : Source → Digest) (compute : Source → Schema)
    (records : List (Record Name Digest Schema)) (name : Name) (source : Source) : Schema :=
  match recorded digest records name source with
  | some r => r.schema
  | none => compute source

theorem described_eq_computed (digest : Source → Digest) (compute : Source → Schema)
    (injective : ∀ a b, digest a = digest b → a = b)
    (packages : List (Name × Source)) (name : Name) (source : Source) :
    described digest compute (exported digest compute packages) name source = compute source := by
  unfold described
  split
  · next r h =>
    have holds := List.find?_some h
    have member := List.mem_of_find?_eq_some h
    obtain ⟨p, _, rfl⟩ := List.mem_map.mp member
    have same := (of_decide_eq_true holds).2
    exact congrArg compute (injective _ _ same)
  · rfl

theorem exported_is_recorded (digest : Source → Digest) (compute : Source → Schema)
    (packages : List (Name × Source)) (name : Name) (source : Source)
    (member : (name, source) ∈ packages) :
    (recorded digest (exported digest compute packages) name source).isSome = true := by
  unfold recorded
  rw [List.find?_isSome]
  exact ⟨_, List.mem_map.mpr ⟨(name, source), member, rfl⟩, decide_eq_true ⟨rfl, rfl⟩⟩

theorem changed_source_computes (digest : Source → Digest) (compute : Source → Schema)
    (records : List (Record Name Digest Schema)) (name : Name) (source : Source)
    (changed : ∀ r ∈ records, r.name = name → r.digest ≠ digest source) :
    described digest compute records name source = compute source := by
  have none : recorded digest records name source = none := by
    unfold recorded
    rw [List.find?_eq_none]
    intro r member holds
    exact changed r member (of_decide_eq_true holds).1 (of_decide_eq_true holds).2
  unfold described
  rw [none]

end Algoglyph.RecordedOutput
