---
id: project.modules-take-hooks
version: 1
kind: rule
title: Every contracted algorithm takes a reader's Rhai hooks at run time, and no hook reaches the judge
description: A reader extends any contracted algorithm with Rhai functions called before the run, on its events and after it, without a rebuild; a hook file is found by its folder and listed nowhere; the oracle judges the answer the hooks could not change; tests run every shipped hook file on every contracted package.
statement: Keep the hooks (before, start, on_event, on_<kind>, after) optional and run them only through src/paper/hooks.ts; add a hook file as hooks/<name>.rhai for every algorithm or algorithms/<id>/hooks/<name>.rhai for one, never in a list; judge the request before the algorithm runs and the package's own output after it, never a hook's report; and keep test/hooks.test.ts green for every contracted package.
status: active
class: blocking
depends_on: [project.algorithm-contract@1, project.user-data-stays-local@1]
tags: [rhai, extensibility, hooks, contract]
---

# Rationale

The owner asked on 2026-12-25 that every module be easy to use and, optionally, extended through
Rhai: pluggable, with callbacks and events, and with no recompilation (ADR 0041).

# Required behaviour

- A new contracted package takes hooks with no work of its own: the hooks read the trace its
  contract already names.
- A hook that would replace one of the algorithm's functions is refused. Rhai keeps the last
  definition of a name, so it would change the algorithm without saying so.
- A hook for an event the run never had is noted beside the report, because it may be a typing error.
- Hooks and their results stay in the browser.

# Failure behaviour

A package on which a shipped hook file fails, or a hook that changes the judged answer, fails the
tests. A panel that does not run a linked hook file, or does not refuse a wrong one, fails the
browser gate.

# Verification

`test/hooks.test.ts`; the hooks walk of `scripts/lib/audit-contract.mjs`, whose judge
`test/contract-audit.test.ts` proves against doctored observations.
