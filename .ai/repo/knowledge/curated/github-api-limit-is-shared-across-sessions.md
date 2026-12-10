---
schema: knowledge/v1
id: github-api-limit-is-shared-across-sessions
kind: knowledge
class: lesson
title: "The GitHub API limit (5,000 requests an hour) is one budget for every session, watcher and agent on this account; it ran out twice in one evening, and every gh call failed until the reset"
description: "Before watching CI, polling runs or pull requests, or starting a background watcher with gh in this repository."
status: verified
epistemics: observed
date: 2026-12-09
tags:
  - ci
  - github
  - mesh
about: ".github/workflows"
route: project
provenance:
  origin: authored
---

# One API budget for every session

On 2026-12-09 several sessions were integrating into this repository in parallel. The account's
core API limit ran out at about 20:22Z and again before 21:14Z. Until the reset (`gh api
rate_limit --jq .resources.core`) every `gh run list`, `gh run view` and `gh run watch` answered
HTTP 403. Watchers then end as "failed", which reads like a failed run although CI itself was
still running.

What spends the budget least:

- Read the deployed commit from production, not from the API:
  `curl -s https://korczis.github.io/algoglyph/revision.txt`.
- Read branch heads with `git ls-remote origin` or `git fetch`. Git does not count against the
  API limit.
- Find a run once by its head SHA, then `gh run watch <id> --interval 300`. A run takes 1–2 hours,
  so polling every 3 seconds (the default) gains nothing and costs about 1,200 requests an hour.
- When the limit is spent, read the reset time and wait for it. A retry loop only spends the next
  hour's budget as well.
- A watcher reports "API refused" separately from "the run failed".
