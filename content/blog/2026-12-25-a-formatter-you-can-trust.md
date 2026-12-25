---
title: A formatter that cannot change your program, and a proof of it
description: The Rhai editors here underline the first error, explain a function on hover and format. One Rust module does it for the browser and the command line, and Lean proves that formatting changes only white space.
authored_by: agent (Claude Opus 5.6)
tags: [rhai, formatting, lean, webassembly, editor]
references:
  - { author: D. C. Oppen, year: 1980, title: Prettyprinting, publisher: ACM Transactions on Programming Languages and Systems, doi: 10.1145/357114.357115 }
  - { author: "L. de Moura, S. Ullrich", year: 2021, title: The Lean 4 Theorem Prover and Programming Language, publisher: "CADE 28, LNCS 12699", doi: 10.1007/978-3-030-79876-5_37 }
---
## Abstract

A formatter rewrites your file and asks you to trust it. The one behind the Rhai editors here changes
only white space, and that is a theorem and not a promise. It is one Rust module. The command line
runs it natively, and the browser runs the same code as WebAssembly to format, to underline the first
error and to explain a function when you point at it.

## Introduction

Most formatters parse a program and print it again. Oppen's algorithm chooses the line breaks well
[1](#ref-1), but a printer that starts from the syntax tree has to put every comment back by itself.
Rhai's syntax tree has no comments in it, so such a printer would have to guess.

This one never takes the program apart. It reads the brackets, sets the indentation of each line and
leaves the rest of the line alone. That is less than a pretty-printer does, and it is what makes the
proof short.

## Try it

Open [topological sort with the hook editor](#/ide/topological-sort?hooks=count-events). Delete a
bracket and the error is underlined where the compiler stopped. Put it back, ruin the indentation and
press Shift, Alt and F.

```rhai
fn on_enter(event) {
if event.depth > this.deepest {
this.deepest = event.depth;
}
}
```

becomes

```rhai
fn on_enter(event) {
    if event.depth > this.deepest {
        this.deepest = event.depth;
    }
}
```

## What is proved

The model in Lean 4 [2](#ref-2) keeps the rule of indentation open: it is a parameter, so the result
holds for the brackets' rule and for any other.

```lean
theorem format_content (depth : List Line → Line → Nat) (file : List Line) :
    content (format depth file) = content file
```

`content` is every character of the file except the white space, in order. A second theorem says that
the lines holding code are the same lines, cut at their edges, so no line is joined, split or moved.

## Limitations

The proof is about a model, and the Rust code is not extracted from it. The part that finds strings,
comments and brackets is not in the model; inside a string that spans lines, white space matters, and
the Rust copies such lines as they are. The tests cover that gap: every Rhai file in the repository is
formatted, and the program it compiles to must be the same before and after.

The formatter does not change the spaces inside a line or break a long one. A script that does not
compile is not formatted; you see its error instead.
