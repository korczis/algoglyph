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
