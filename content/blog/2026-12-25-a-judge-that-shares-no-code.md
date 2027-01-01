---
title: A judge that shares no code with the defendant
description: Every algorithm in the collection is editable, so its own check cannot be trusted. How an independent oracle judges each run, and how the judge itself is tested.
authored_by: agent (Claude Opus 5.6)
tags: [testing, oracles, certifying algorithms]
references:
  - { author: "M. Blum, S. Kannan", year: 1995, title: Designing programs that check their work, publisher: Journal of the ACM, doi: 10.1145/200836.200880 }
  - { author: "R. M. McConnell, K. Mehlhorn, S. Näher, P. Schweitzer", year: 2011, title: Certifying algorithms, publisher: Computer Science Review, doi: 10.1016/j.cosrev.2010.09.009 }
  - { author: "K. Claessen, J. Hughes", year: 2000, title: "QuickCheck: a lightweight tool for random testing of Haskell programs", publisher: ICFP 2000, doi: 10.1145/351240.351266 }
---
## Abstract

You can edit every algorithm in this collection and break it. The page then has to tell you what you
broke, and it cannot ask the script. This note describes the judge that answers instead, and how we
find out whether the judge is any good.

## Introduction

Each package carries a `check` function, and a reader can rewrite it to return `true`. So the page
shows that result and marks it as untrusted. The verdict comes from an oracle outside the script.
Blum and Kannan proposed checking each answer rather than verifying the program [1](#ref-1), and
that fits a page where the program changes with every keystroke.

## Check the answer, not the method

The oracle must not repeat the algorithm, or it would repeat its mistakes. It uses a simpler route
that is allowed to be slower. For a shortest path it recomputes distances another way and checks
every edge against them. For a sort it checks the order and that no key was lost. When the algorithm
can hand over evidence, the check becomes short enough to trust by reading it [2](#ref-2). Both get the
same input, and only the answer passes from one to the other:

```mermaid
flowchart LR
  input["Input"] --> script["Your script"]
  input --> oracle["Oracle, no shared code"]
  script -->|"answer"| oracle
  oracle --> holds["The answer holds"]
  oracle --> broken["Names the property that failed"]
```

The oracle names the property that failed. "Wrong" teaches little; "a settled cost changed later"
points at the line you edited.

## Who judges the judge

A judge that accepts everything passes every test of a correct program. So each one is given wrong
answers and must refuse them:

- each reference case is also run with a wrong expectation;
- each exercise breaks the script in a known way, and lists the properties the oracle must name;
- random inputs, in the manner of QuickCheck [3](#ref-3), look for a correct run the oracle refuses.

## Limitations

An oracle judges the runs it sees. It says nothing about inputs nobody has tried, and it can share a
misunderstanding with the algorithm if one person wrote both. That is why the
[papers](../../papers/) also carry theorems, which speak about all inputs of a model, and why each
one lists what neither the tests nor the theorems cover.
