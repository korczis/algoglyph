---
schema: context/v1
id: ai.repo.ci
kind: context
title: The CI model
description: The gates majordomus must know about, read by doctor and finish from gates.yaml.
status: active
scope: subtree
providers: ["*"]
audience: [human, agent]
composition: extend
order: 100
---

# The CI model

`gates.yaml` lists the gates Majordomus reads: `majordomus doctor` checks the model, and
`majordomus finish` runs every gate marked `at-finish: true` live. The gate `deployed`
(`scripts/deployed.mjs`, ADR 0033) is how `finish --outcome completed` refuses work that is not on
main, not served by production, or not verified there. The rest of CI stays in
`.github/workflows/ci.yml` and `scripts/verify-all.sh`, which this model does not repeat.

The gates `doctrine`, `doctrine-negative-control`, `coverage`, `coverage-negative-control` and `callable` enforce
`project.doctrine-gate` and `project.capability-coverage`; a change under the paths of the class
`ui-and-catalogue` plans them in `majordomus check`. The browser half of the doctrine runs inside the
browser gate (`scripts/audit-ui.mjs`, section `doctrine`). A job renamed in `ci.yml` is renamed here in
the same commit.

On a pull request the browser gate runs two of its parts at a time and the doctrine gate three
(`max-parallel` in `ci.yml`), so one run holds at most 5 of the hosted runners this account shares
with its other repositories. A deploy of main runs every part at once. The bound is held by
`test/pages-concurrency.test.ts`.
