---
schema: adr/v1
id: adr-0003
kind: adr
title: Pages deploys run on a dedicated lundra runner
status: proposed
date: 2026-11-11
tags:
  - delivery
  - ci
provenance:
  origin: authored
---

# 3. Pages deploys run on a dedicated lundra runner

## Context

GitHub-hosted runners stopped starting jobs for the owner's account on 2026-11-11: algoglyph's
first runs stayed queued for 25+ minutes and prismatic-majordomus validate runs had been queued
since 14:47 UTC, while githubstatus.com reported every component operational. GitHub Pages
with `build_type: workflow` can only deploy through an Actions run. The owner asked to deploy
"asap" (session `c11df473-bd19-4f7f-b5a0-5b2a9396851c`) and was asked via AskUserQuestion,
verbatim:

> GitHub-hosted runners for your account are not starting (algoglyph queued 25+ min;
> prismatic-majordomus validate runs queued since 14:47; githubstatus.com is all green, so it
> looks account-level, e.g. billing/spending limit or concurrency). Pages can only deploy
> through Actions. How do I get algoglyph deployed now?
>
> Options: "Runner on lundra (Recommended)", "Wait for hosted runners", "Runner on this Mac".

Answer, verbatim: "Runner on lundra (Recommended)". The owner then asked (verbatim):
"deploy gh pages, use gh cli, gh itself, add automatded workflow + manual actions / deploy,
validate, verify, continue".

## Decision

- A fourth runner on lundra, `lundra-algoglyph` (label `lundra-algoglyph`, user `ghrunner`,
  install `/home/ghrunner/runner-algoglyph`, `HOME=/home/ghrunner/home-algoglyph`, systemd unit
  `actions.runner.korczis-algoglyph.lundra-algoglyph`), registered to korczis/algoglyph only.
- `pages.yml` (push to main, or by hand) runs every job there: CI through `ci.yml`'s `runner`
  input, then deploy, then `verify.yml`. On lundra the browser gate uses the installed Google
  Chrome and installs nothing system-wide.
- Pull-request CI stays on `ubuntu-latest`, so code from a fork never runs on lundra.
- Manual actions through the gh CLI: `scripts/deploy.sh validate | deploy | verify`
  (`npm run deploy`, `deploy:validate`, `deploy:verify`).

## Alternatives rejected

- Waiting for hosted runners: no known end.
- A temporary runner on the owner's Mac: the Mac's disk is the scarcer resource.

## Consequences

- lundra's capacity is shared with prismatic-majordomus (owner decision 2026-11-01: two heavy
  jobs at most). algoglyph's jobs are Node builds and a headless browser, about 1 GB of disk
  in `home-algoglyph` and `runner-algoglyph/_work`; check `df` there before blaming a failure.
- Removing the runner: `sudo ./svc.sh uninstall` and `./config.sh remove` in its directory.

## Amendment, 2026-12-22: main's CI and deploy run on GitHub-hosted runners

The browser gate has grown to 8 parts and the doctrine gate to 16. On `lundra-algoglyph`, one
runner, each ran as a single part and was stopped at its 90-minute limit (run 50900000780), so no
run of `pages.yml` could deploy and production moved only through `pages-fast.yml`, which runs no
gate. The owner was asked via AskUserQuestion (session `950977e0-c06a-4222-b5df-0a30d753f1e6`),
verbatim:

> The full Pages run (the deploy of record, with all gates) can no longer pass: on the single
> self-hosted runner lundra-algoglyph (ADR 0003) the browser and doctrine gates run as one part
> each and hit the 90-minute limit. Production moves only through 'Pages (fast)', which runs no
> gates. How should main be deployed?
>
> Options: "Hosted runners (Recommended)", "Keep lundra, trust the PR", "Keep lundra, raise
> limits".

Answer, verbatim: "Hosted runners (Recommended)".

`pages.yml` therefore passes no runner: CI, the deploy and the production check run on
GitHub-hosted runners, in the same parts as a pull request. The cost is 24 more hosted jobs per
merge. The `runner` input of `ci.yml` and `verify.yml` stays for a run dispatched by hand.
