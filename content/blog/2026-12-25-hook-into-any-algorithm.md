---
title: Hook into any algorithm, without a build
description: Every contracted algorithm in the collection calls functions you write in Rhai, before the run, on every event and after it. Nothing is compiled, and the answer is still judged.
authored_by: agent (Claude Opus 5.6)
tags: [rhai, extensibility, webassembly, events]
references:
  - { author: D. L. Parnas, year: 1972, title: On the criteria to be used in decomposing systems into modules, publisher: Communications of the ACM, doi: 10.1145/361598.361623 }
  - { author: "R. M. McConnell, K. Mehlhorn, S. Näher, P. Schweitzer", year: 2011, title: Certifying algorithms, publisher: Computer Science Review, doi: 10.1016/j.cosrev.2010.09.009 }
---
## Abstract

An algorithm on a page is usually a film: you watch it, and you cannot ask it anything its author
did not think of. Here {{papers}} algorithms take questions. You write a few lines of Rhai, press
one button, and your functions are called on the events of the real run. Nothing is compiled or
uploaded, and the answer is still checked by a judge your code cannot reach.

## Introduction

Suppose you want to know how many times a topological sort enters a vertex, or what a sort looks
like on your own list. The usual way is to copy the source, add a counter and hope that the counter
did not change the algorithm. Parnas argued that a module should hide the decisions that are likely
to change [1](#ref-1). The question a reader asks is the decision most likely to change of all, so
it should not live inside the algorithm.

## The five hooks

Every hook is optional, and an empty file is a valid one.

| Function | When it is called |
|---|---|
| `before(input)` | first; what it returns is the request the algorithm gets |
| `start()` | once; the map it returns is `this` in the other hooks |
| `on_event(event)` | on every row of the trace, in order |
| `on_<kind>(event)` | only on rows whose `event` is that kind, such as `on_enter` |
| `after(input, output)` | last; what it returns is the report |

This one counts the vertices a topological sort enters:

```rhai
fn start() { #{ entered: 0 } }
fn on_enter(event) { this.entered += 1; }
```

Open [topological sort with this hook panel](#/ide/topological-sort?hooks=count-events), replace
the text and press Run hooks.

## Why nothing has to be recompiled

The algorithm is a Rhai script, and the site carries the Rhai interpreter as WebAssembly. Your hook
file is appended to the script and both are read again on every run. A hook file dropped into
`hooks/` in the repository is offered for every algorithm, and one in `algorithms/<id>/hooks/` for
that algorithm. No list names them, so none can be forgotten.

## Why a hook cannot cheat

A result is accepted because of a check that is simpler than the algorithm, an idea known as
certifying algorithms [2](#ref-2). The check runs outside the script. `after` receives a copy of the
output, so a hook that rewrites it changes your report and not the verdict. A request made by
`before` must pass the algorithm's own preconditions before the algorithm sees it. A hook that takes
the name of one of the algorithm's functions is refused, because Rhai would let it replace the
original.

## Limitations

The events are the ones the algorithm records. A hook reads them after the run has finished, so it
cannot pause the run or steer it halfway; to change a decision inside the algorithm, edit the script
beside the panel. Long traces are thinned by some algorithms, and a hook sees the thinned trace. A
hook runs under the limits of the module: a loop that never ends is stopped, and there is no clock,
network or storage.
