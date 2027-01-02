---
schema: algoglyph.i18n/v1
id: critical-path
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A house cannot get its roof before its walls, but the garden can wait. In the late 1950s DuPont planned
the shutdowns of its plants with this question: which of the hundreds of jobs decide the date, and which
may slip without anyone noticing? Morgan Walker and James Kelley answered it with two sweeps over the plan.

## steps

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

## complexity-interpretation

Each pass looks at every task and every wait once, so a plan twice as large takes twice as long. That is why
the plan can be worked out again after each small change instead of being kept up by hand.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/critical-path) and run the request
below. Both ways from task 0 to task 3 take the same time, so all four tasks are critical. Shorten task 1
and the length stays; its slack is all you gain. Shorten task 2 as well and the end moves.

```json input
{"durations":[1,3,3,1],"edges":[[0,1],[0,2],[1,3],[2,3]]}
```

## teaching

Plan a breakfast: tea, eggs, toast, table. Learners find the critical chain by feel and then check it with
the two passes. The first broken exercise lets a task start before one of its predecessors is over. The
second keeps the starts right and invents slack where there is none, which is the costlier mistake.

## accessibility

The trace is a table with one row per task and pass: its start and its finish. Critical tasks are listed by
number and have the slack 0, never a colour alone. The plate states the length of the project and the
number of critical tasks as text, and its sliders work from the keyboard.

## objective.two-passes

Run the forward pass that fixes each task's earliest start and the backward pass that gives each task its slack.

## objective.find-the-critical

Identify the critical tasks, those with no slack, and the tight dependencies between them.

## objective.why-a-delay-spreads

Explain why delaying a critical task delays the whole project by as much, while every other task can slip by its slack.

## misconception.most-tasks

The critical path is the one with the most tasks; it is the one that takes longest, and a single long task can outweigh many short ones.

## misconception.any-critical-task

Shortening any critical task shortens the project; when another chain is just as long, that one still holds the end where it was.

## misconception.slack-of-its-own

The slack of a task is its own; tasks on one chain share it, and what the first uses up the later ones no longer have.
