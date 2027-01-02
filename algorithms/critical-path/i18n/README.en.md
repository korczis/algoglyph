---
# Derived by `node scripts/i18n.mjs --write` from algorithms/critical-path (i18n/*.md, algorithm.rhai, contract.json), algorithms/critical-path/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: critical-path
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Critical path

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/critical-path?file=algorithms%2Fcritical-path%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Schedule tasks that wait for each other: a forward pass gives every task its earliest start, a backward pass the latest one that delays nothing, and the tasks for which the two agree decide how long the project takes.

## Motivation

A house cannot get its roof before its walls, but the garden can wait. In the late 1950s DuPont planned
the shutdowns of its plants with this question: which of the hundreds of jobs decide the date, and which
may slip without anyone noticing? Morgan Walker and James Kelley answered it with two sweeps over the plan.

## How it works

An edge [a, b] says that task b starts only after task a has finished. The forward pass takes the tasks in a topological order and starts each when its last predecessor finishes; `length` is the latest finish. The backward pass goes the other way and lets each task finish when the first of its successors has to start. `slack` is the time between the two starts, `critical` lists the tasks without any, and `path` is one chain of them, back to back from the start of the project to its end. Each row of `steps` is one task in one of the passes, with the start and the finish the pass gives it.

### Step by step

1. Write the tasks in a row so that each stands after all the tasks it waits for.
2. Go from left to right. A task starts when the last of the tasks it waits for is over, or at 0 when it waits for none.
3. The latest finish is the length of the project.
4. Go from right to left. A task may finish as late as the first of the tasks waiting for it has to start, or at the end of the project when none waits.
5. Subtract the two starts. The tasks with nothing between them are critical.

```math
s_v = \max_{u \to v} (s_u + t_u), \qquad l_v = \min_{v \to w} l_w - t_v, \qquad r_v = l_v - s_v
```

The earliest start s of a task is the latest finish among the tasks it waits for, each with its time t.
The latest start l is the first latest start among the tasks that wait for it, less its own time. The
reserve r is what lies between the two.

## Assumptions

- durations is a list of 1 to 300 integers from 0 to 1,000,000, and edges is a list of at most 3,000 pairs [before, after] of tasks numbered from 0, without a cycle.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `durations` | list of integers | `[3, 2, 4, 1, … 7 items]` | at most 300 items | how long each task takes, 0 to 1,000,000; the tasks are numbered from 0 |
| `edges` | [array] | `[[0,2], [1,2], [1,3], [2,4], … 8 items]` | at most 3000 items | [a, b]: task b waits for task a; no cycle |

## Output

| Field | Type |
|---|---|
| `critical` | list of integers |
| `earliest` | list of integers |
| `latest` | list of integers |
| `length` | integer |
| `path` | list of integers |
| `slack` | list of integers |
| `steps` | list of records (finish, pass, start, task) |
| `tasks` | integer |

## Complexity

**O(V + E)**

Each pass looks at every task and every wait once, so a plan twice as large takes twice as long. That is why
the plan can be worked out again after each small change instead of being kept up by hand.

## Learning objectives

- Run the forward pass that fixes each task's earliest start and the backward pass that gives each task its slack.
- Identify the critical tasks, those with no slack, and the tight dependencies between them.
- Explain why delaying a critical task delays the whole project by as much, while every other task can slip by its slack.

## Common misconceptions

- The critical path is the one with the most tasks; it is the one that takes longest, and a single long task can outweigh many short ones.
- Shortening any critical task shortens the project; when another chain is just as long, that one still holds the end where it was.
- The slack of a task is its own; tasks on one chain share it, and what the first uses up the later ones no longer have.

## Exercises

- **trust-the-last-predecessor** · Let a task start when the predecessor looked at last is over, whatever the others say, then run it and read which properties the independent oracle names. Which wait is broken here?
- **finish-with-the-last-successor** · In the backward pass let the successor looked at last decide the latest finish. Which task now believes that it can slip?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/critical-path) and run the request
below. Both ways from task 0 to task 3 take the same time, so all four tasks are critical. Shorten task 1
and the length stays; its slack is all you gain. Shorten task 2 as well and the end moves.

```json input
{"durations":[1,3,3,1],"edges":[[0,1],[0,2],[1,3],[2,3]]}
```

## What the independent oracle checks

- `starts-are-longest-waits`: every task starts as soon as the longest chain of tasks it waits for is over
- `slack-is-what-does-no-harm`: every task may finish as late as the longest chain after it allows, its slack is the time between, and the critical tasks are those without any
- `a-path-explains-the-length`: the length is the longest chain of tasks, and the path is such a chain, each task waiting for the one before
- `two-passes-replay`: the steps are the forward pass in the documented order and the backward pass in the opposite one, a row per task in each

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that a chain of waiting tasks bounds the length of every schedule from below, so that a schedule as long as such a chain is the shortest and the tasks of the chain cannot slip in it, and checks that certificate for each reference case; nothing proves that such a chain always exists, or that algorithm.rhai computes this model.

## Teaching notes

Plan a breakfast: tea, eggs, toast, table. Learners find the critical chain by feel and then check it with
the two passes. The first broken exercise lets a task start before one of its predecessors is over. The
second keeps the starts right and invents slack where there is none, which is the costlier mistake.

## Accessibility

The trace is a table with one row per task and pass: its start and its finish. Critical tasks are listed by
number and have the slack 0, never a colour alone. The plate states the length of the project and the
number of critical tasks as text, and its sliders work from the keyboard.

## Run it

The reference request, as the package runs it:

```json input
{"durations":[3,2,4,1,5,2,3],"edges":[[0,2],[1,2],[1,3],[2,4],[3,4],[3,5],[4,6],[5,6]]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.critical-path) · [its plate](https://korczis.github.io/algoglyph/#/p/critical-path) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/critical-path?file=algorithms%2Fcritical-path%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"durations":[3,2,4,1,5,2,3],"edges":[[0,2],[1,2],[1,3],[2,4],[3,4],[3,5],[4,6],[5,6]]}' \| just capabilities invoke algoglyph.critical-path -` |
| HTTP | `POST /capabilities/algoglyph.critical-path/invoke` (`just capabilities http`) |
| MCP | `algoglyph_critical-path` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:84214d03bb53247a15ec7f16f49664186d8ae6e25635060708add1f74e0a2aa2` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/critical-path/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:6206e2635792fac76f17990661ef471f661b62f9944a0cafade0dc825ec556c5` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
