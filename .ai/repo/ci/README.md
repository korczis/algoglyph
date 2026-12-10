---
schema: context/v1
id: ai.repo.ci
kind: context
title: CI model
description: The CI model Majordomus reads (gates.yaml) for the UI doctrine and the capability coverage matrix.
status: active
scope: subtree
providers: ["*"]
audience: [human, agent]
composition: extend
order: 100
---

# CI model

`gates.yaml` names the gates that enforce `project.doctrine-gate` and `project.capability-coverage`
and the job of `.github/workflows/ci.yml` that runs each, so `majordomus check` and `finish`
plan them for a change under the paths of its class. It does not list the rest of CI, which stays
in `ci.yml` and `scripts/verify-all.sh`; the browser half of the doctrine runs inside the browser
gate (`scripts/audit-ui.mjs`, section `doctrine`). A job renamed in `ci.yml` is renamed here in
the same commit.
