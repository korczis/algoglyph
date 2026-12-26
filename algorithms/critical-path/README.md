---
id: critical-path
title: Critical path
taxonomy: systems/scheduling
status: live
engine: graph
sources:
  - id: practice-systems
tags:
  - longest path
  - scheduling
  - slack
motivation: Coordinating many workers and machines without a shared clock depends on it.
complexity: "O(V + E)"
interaction: 'The Vertices slider sets the number of tasks. The Longest task duration slider stretches or evens out their durations, and with them move the project''s length and the marked tasks that cannot slip.'
related:
  - kahn-waves
  - dag-shortest-paths
  - topological-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Run the forward pass that fixes each task's earliest start and the backward pass that gives each task its slack.
    - Identify the critical tasks, those with no slack, and the tight dependencies between them.
    - Explain why delaying a critical task delays the whole project by as much, while every other task can slip by its slack.
  misconceptions:
    - The critical path is the one with the most tasks; it is the one that takes longest, and a single long task can outweigh many short ones.
    - Shortening any critical task shortens the project; when another chain is just as long, that one still holds the end where it was.
    - The slack of a task is its own; tasks on one chain share it, and what the first uses up the later ones no longer have.
  exercises:
    - id: trust-the-last-predecessor
      prompt: Let a task start when the predecessor looked at last is over, whatever the others say, then run it and read which properties the independent oracle names. Which wait is broken here?
      input: { durations: [5, 1, 2], edges: [[0, 2], [1, 2]] }
      mutations:
        - { find: 'if before[w] == -1 || finish > earliest[w] {', replace: 'if true {' }
      violates: [starts-are-longest-waits, a-path-explains-the-length, two-passes-replay]
    - id: finish-with-the-last-successor
      prompt: In the backward pass let the successor looked at last decide the latest finish. Which task now believes that it can slip?
      input: { durations: [1, 5, 1], edges: [[0, 1], [0, 2]] }
      mutations:
        - { find: 'if start < latest[u] {', replace: 'if true {' }
      violates: [slack-is-what-does-no-harm, two-passes-replay]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { durations: [5, 1, 2], edges: [[0, 2], [1, 2]] }
      mutations:
        - { find: 'if before[w] == -1 || finish > earliest[w] {', replace: 'if true {' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [starts-are-longest-waits, a-path-explains-the-length, two-passes-replay]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: tasks-that-wait-without-a-cycle, statement: 'durations is a list of 1 to 300 integers from 0 to 1,000,000, and edges is a list of at most 3,000 pairs [before, after] of tasks numbered from 0, without a cycle.' }
  oracle: critical-path-reference
  properties:
  - starts-are-longest-waits
  - slack-is-what-does-no-harm
  - a-path-explains-the-length
  - two-passes-replay
  trace:
    path: steps
    adapter: task-passes
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that a chain of waiting tasks bounds the length of every schedule from below, so that a schedule as long as such a chain is the shortest and the tasks of the chain cannot slip in it, and checks that certificate for each reference case; nothing proves that such a chain always exists, or that algorithm.rhai computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.CriticalPath
      title: Critical path, the certificates of the reference cases checked by Lean
      statement: 'onLists {durations} {edges} {earliest} {path} {length} = true'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if before[w] == -1 || finish > earliest[w] {', replace: 'if true {' }
    editViolates: starts-are-longest-waits
    editLabel: which predecessor a task waits for
    stepWord: Task
    lieViolates: [starts-are-longest-waits]
claims:
  - id: no-slack-tasks-are-the-marked-ones
    statement: >-
      Tasks with no slack are the ones marked: the marked tasks equal the critical tasks the
      backward pass found, exactly.
    readout: Critical (no slack)
    expect: { against: Critical tasks, tolerance: 0 }
  - id: unit-durations-give-the-longest-chain
    statement: >-
      With every task lasting 1 (longest task duration 1) the project lasts as many steps as the
      longest dependency chain has tasks. On the default 40-task layered DAG at seed 4242 that
      chain has 6 tasks, counted from the edges alone and equal to the 6 waves kahn-waves removes
      from the same graph (n 40, seed 4242), so the project length is exactly 6.
    readout: Project length
    expect: { value: 6 }
    setup:
      params: { maxDuration: 1 }
  - id: no-slack-tasks-are-the-marked-ones-at-unit-durations
    statement: >-
      At unit durations many chains tie for the longest, and still the marked tasks equal the
      critical tasks the backward pass found, exactly.
    readout: Critical (no slack)
    expect: { against: Critical tasks, tolerance: 0 }
    setup:
      params: { maxDuration: 1 }
  - id: no-slack-tasks-are-the-marked-ones-at-the-longest-durations
    statement: >-
      With durations up to 20 the marked tasks still equal the critical tasks, exactly.
    readout: Critical (no slack)
    expect: { against: Critical tasks, tolerance: 0 }
    setup:
      params: { maxDuration: 20 }
  - id: long-durations-bound-the-project
    statement: >-
      The 6-task longest chain of the same graph, each task lasting 1 to 20, bounds the project:
      it lasts at least 6 (that chain at one step a task) and at most 6 · 20 = 120 (every chain
      has at most 6 tasks), a hard range.
    readout: Project length
    expect: { range: [6, 120] }
    setup:
      params: { maxDuration: 20 }
---

The longest chain through a task graph, and the slack every other task has.

Each vertex is a task with a duration from 1 to the longest task duration, 9 by default. The forward pass rings each task as its earliest start is fixed and colours it by that start; the backward pass fills each task and recolours it by its slack.

Tasks with no slack are marked in the foreground colour, with the tight dependencies between them: delaying one of them delays the whole project by as much, while every other task can slip by its slack.

**Data.** The plate measures tasks whose durations sit on the vertices, joined by dependencies on the edges; an edge list carries one number per edge and none per vertex, so every task would last the same and the critical path would only count tasks. Its passes also need dependencies without a cycle, which an edge list need not keep.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `durations` | json | [3, 2, 4, 1, … 7 items] | at most 300 items |
| `edges` | json | [[0, 2], [1, 2], [1, 3], [2, 4], … 8 items] | at most 3000 items |

## Result of the reference request

| Field | Value |
|---|---|
| `critical` | [0, 2, 4, 6] |
| `earliest` | [0, 0, 3, 2, … 7 items] |
| `latest` | [3, 3, 7, 7, … 7 items] |
| `length` | 15 |
| `path` | [0, 2, 4, 6] |
| `slack` | [0, 1, 0, 4, … 7 items] |
| `steps` | [{"finish":3,"pass":"forward","start":0,"task":0}, {"finish":2,"pass":"forward","start":0,"task":1}, {"finish":7,"pass":"forward","start":3,"task":2}, {"finish":3,"pass":"forward","start":2,"task":3}, … 14 items] |
| `tasks` | 7 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `length`, `tasks`
- a chart of `critical`
- a chart of `earliest`
- a chart of `latest`
- a chart of `path`
- a chart of `slack`
- a table of `steps` (["finish", "pass", "start", "task"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.critical-path) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/critical-path) |
| CLI | `echo '{"durations":[3,2,4,1,5,2,3],"edges":[[0,2],[1,2],[1,3],[2,4],[3,4],[3,5],[4,6],[5,6]]}' \| just capabilities invoke algoglyph.critical-path -` |
| Rhai | `critical_path(#{ … })` or `invoke("algoglyph.critical-path", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.critical-path/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_critical-path` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
