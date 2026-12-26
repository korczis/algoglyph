---
title: What Lean proves here, and what it does not
description: The collection now shows its theorems on the page, each with its statement and its file. A proof is only worth what it is about, so each page also lists what is not proved.
authored_by: agent (Claude Opus 5.6)
tags: [lean, formal verification, correctness]
references:
  - { author: "L. de Moura, S. Ullrich", year: 2021, title: The Lean 4 theorem prover and programming language, publisher: "Automated Deduction, CADE 28", doi: 10.1007/978-3-030-79876-5_37 }
  - { author: E. W. Dijkstra, year: 1959, title: A note on two problems in connexion with graphs, publisher: Numerische Mathematik, doi: 10.1007/BF01386390 }
---
## Abstract

{{theorems}} results about the algorithms of this collection are stated and proved in Lean 4, and
{{case_theorems}} reference cases are theorems too. Each algorithm's paper now shows them. This note
says how to read them, and where they stop.

## Introduction

"Formally verified" is easy to write and hard to check. A reader needs three facts: the exact
statement, what the statement is about, and what was left out. Lean 4 is a theorem prover whose small
kernel checks every proof [1](#ref-1), so the first fact can be read from the source. The other two
have to be written down by whoever wrote the proof.

## What a theorem on a page is

A paper's theorem section is derived from the package's Lean file. The statement is the source text,
the sentence above it comes from the file's header, and the link leads to its line. The build
compiles every file with a pinned Lean, refuses `sorry` outside a published list of open goals, and
audits the axioms each theorem rests on.

[Dijkstra's algorithm](../../papers/dijkstra/) is a good first one to read. The algorithm is from
1959 [2](#ref-2). The theorem is about the check rather than the loop: if every edge respects a
table of distances, then no walk to the target is shorter than the table says.

## A model is not the program

The theorems are about a model written in Lean. The program you run is a script in another language.
Three things connect them, and only the first is a proof:

- where a package proves its reference cases, Lean computes the model's answer on each of them;
- the script must give those same answers, which the tests check;
- an oracle that shares no code with the script judges every other run, yours included.

## Limitations

{{without_theorem}} of the {{papers}} papers have no theorem yet, and they say so. No paper claims
that its script is proved: the script and the model agree on the tested cases, and nothing here shows
that they agree on all inputs. Running time is not proved either, except where a theorem counts
steps.
