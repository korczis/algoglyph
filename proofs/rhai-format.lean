/-!
# The Rhai formatter

A model of `crates/algoglyph-runtime/src/format.rs`. A file is a list of lines, a line a list of
characters. The model keeps what the Rust does to white space: a line is cut at both edges and
indented, blank lines come one at a time and never first. How deep a line is indented is a
parameter, `depth`, so the theorems hold for every rule of indentation, the brackets' included.

Proved for every file and every depth:
- `format_content`: the formatted file has the same characters, white space aside, in the same order.
- `format_cut_lines`: the lines that hold code are the same lines, cut at their edges.
- `format_no_blank_first`: a formatted file does not start with a blank line.

Not proved:
- That `crates/algoglyph-runtime/src/format.rs` computes this model. The tests format every script of
  the repository, compare the result with the source, white space aside, and format it again.
- The reader that finds strings, comments and brackets in a line. A line that starts inside a string
  is copied by the Rust and is not in the model.
-/
namespace RhaiFormat

abbrev Line := List Char

/-- What Rhai does not read between tokens. -/
def white (c : Char) : Bool := c == ' ' || c == '\t' || c == '\r'

/-- A line without the white space in front. -/
def cutLeft (l : Line) : Line := l.dropWhile white

/-- A line without the white space at either edge. -/
def cut (l : Line) : Line := (cutLeft (cutLeft l).reverse).reverse

/-- A line's characters, white space aside. -/
def ink (l : Line) : Line := l.filter (fun c => !white c)

/-- `n` spaces in front of a line. -/
def indent (n : Nat) (l : Line) : Line := List.replicate n ' ' ++ l

/-- The lines written so far decide `depth`; `blank` says a blank line waits to be written. -/
def go (depth : List Line → Line → Nat) : List Line → Bool → List Line → List Line
  | _, _, [] => []
  | done, blank, l :: rest =>
    if cut l = [] then go depth done (!done.isEmpty) rest
    else
      let out := indent (depth done (cut l)) (cut l)
      (if blank then [[], out] else [out]) ++ go depth (done ++ [out]) false rest

def format (depth : List Line → Line → Nat) (file : List Line) : List Line := go depth [] false file

/-- Every character of a file but the white space. -/
def content (file : List Line) : Line := (file.map ink).flatten

theorem ink_cutLeft (l : Line) : ink (cutLeft l) = ink l := by
  induction l with
  | nil => rfl
  | cons c l ih =>
    by_cases h : white c = true
    · simpa [cutLeft, ink, List.dropWhile_cons, h] using ih
    · simp [cutLeft, h]

theorem ink_reverse (l : Line) : ink l.reverse = (ink l).reverse := by
  simp [ink, List.filter_reverse]

/-- Cutting a line's edges keeps every other character. -/
theorem ink_cut (l : Line) : ink (cut l) = ink l := by
  simp [cut, ink_reverse, ink_cutLeft]

theorem ink_indent (n : Nat) (l : Line) : ink (indent n l) = ink l := by
  have h : ink (List.replicate n ' ') = [] := by
    simp [ink, white]
  simp only [ink] at h
  simp [ink, indent, List.filter_append, h]

theorem go_content (depth : List Line → Line → Nat) (file : List Line) :
    ∀ done blank, content (go depth done blank file) = content file := by
  induction file with
  | nil => intros; rfl
  | cons l rest ih =>
    intro done blank
    by_cases h : cut l = []
    · have e : ink l = [] := by rw [← ink_cut l, h]; rfl
      simp only [go, h, ite_true]
      rw [ih]
      simp [content, e]
    · have e := ink_indent (depth done (cut l)) (cut l)
      rw [ink_cut] at e
      have r := ih (done ++ [indent (depth done (cut l)) (cut l)]) false
      simp only [content] at r
      have n : ink ([] : Line) = [] := rfl
      cases blank <;> simp [go, h, content, e, r, n]

/-- The formatted file has the source's characters in the source's order, white space aside. -/
theorem format_content (depth : List Line → Line → Nat) (file : List Line) :
    content (format depth file) = content file :=
  go_content depth file [] false

theorem cutLeft_indent (n : Nat) (l : Line) : cutLeft (indent n l) = cutLeft l := by
  induction n with
  | zero => rfl
  | succ n ih =>
    simpa [indent, cutLeft, List.replicate_succ, List.dropWhile_cons, white] using ih

theorem cutLeft_idem (l : Line) : cutLeft (cutLeft l) = cutLeft l := by
  induction l with
  | nil => rfl
  | cons c l ih =>
    by_cases h : white c = true
    · simpa [cutLeft, List.dropWhile_cons, h] using ih
    · simp [cutLeft, h]

theorem cut_indent (n : Nat) (l : Line) : cut (indent n l) = cut l := by
  simp [cut, cutLeft_indent]

/-- A line cut on the right starts as it did. -/
theorem cutLeft_reverse_fixed (l : Line) (h : cutLeft l = l) :
    cutLeft (cutLeft l.reverse).reverse = (cutLeft l.reverse).reverse := by
  cases l with
  | nil => rfl
  | cons c l =>
    have hc : white c = false := by
      cases hw : white c with
      | false => rfl
      | true =>
        have hl : (cutLeft (c :: l)).length ≤ l.length := by
          simpa [cutLeft, List.dropWhile_cons, hw] using (List.dropWhile_suffix white (l := l)).length_le
        rw [h] at hl
        exact absurd hl (Nat.not_succ_le_self _)
    have key : ∀ a : Line, ∃ b, cutLeft (a ++ [c]) = b ++ [c] := by
      intro a
      induction a with
      | nil => exact ⟨[], by simp [cutLeft, hc]⟩
      | cons x a ih =>
        by_cases hx : white x = true
        · simpa [cutLeft, List.dropWhile_cons, hx] using ih
        · exact ⟨x :: a, by simp [cutLeft, hx]⟩
    obtain ⟨b, hb⟩ := key l.reverse
    rw [List.reverse_cons, hb]
    simp [cutLeft, hc]

/-- Cutting twice is cutting once. -/
theorem cut_idem (l : Line) : cut (cut l) = cut l := by
  have h := cutLeft_reverse_fixed (cutLeft l) (cutLeft_idem l)
  unfold cut
  rw [h, List.reverse_reverse, cutLeft_idem]

/-- The lines of a file that hold more than white space, cut at their edges. -/
def cutLines (file : List Line) : List Line := (file.map cut).filter (fun l => !l.isEmpty)

theorem go_cutLines (depth : List Line → Line → Nat) (file : List Line) :
    ∀ done blank, cutLines (go depth done blank file) = cutLines file := by
  induction file with
  | nil => intros; rfl
  | cons l rest ih =>
    intro done blank
    by_cases h : cut l = []
    · simp only [go, h, ite_true]
      rw [ih]
      simp [cutLines, h]
    · have e : cut (indent (depth done (cut l)) (cut l)) = cut l := by rw [cut_indent, cut_idem]
      have r := ih (done ++ [indent (depth done (cut l)) (cut l)]) false
      simp only [cutLines] at r
      have n : cut ([] : Line) = [] := rfl
      cases blank <;> simp [go, h, cutLines, e, r, n]

/-- The lines that hold code are the same, in the same order, whatever the indentation. -/
theorem format_cut_lines (depth : List Line → Line → Nat) (file : List Line) :
    cutLines (format depth file) = cutLines file :=
  go_cutLines depth file [] false

/-- A formatted file does not start with a blank line. -/
theorem format_no_blank_first (depth : List Line → Line → Nat) (file : List Line) :
    (format depth file).head? ≠ some [] := by
  unfold format
  induction file with
  | nil => simp [go]
  | cons l rest ih =>
    by_cases h : cut l = []
    · simpa [go, h] using ih
    · simp [go, h, indent]

/-- Three lines, one of them blank and one with white space at both edges. -/
example : format (fun done _ => 4 * done.length) [" a".toList, "".toList, "".toList, "b ".toList]
    = ["a".toList, [], "    b".toList] := by decide

end RhaiFormat
