---
schema: feature/v1
id: verified-delivery
kind: feature
title: Production is proved to serve the commit that was pushed
short_title: Verified delivery
headline: A push to main is validated, deployed to GitHub Pages and then checked against what the live site actually serves.
summary: pages.yml runs the CI gate, deploys the validated dist with actions/deploy-pages and runs verify.yml, which requires revision.txt on the live site to equal the pushed commit; the jobs run on the dedicated lundra-algoglyph runner.
status: stable
weight: 50
domain: gallery
adrs: [adr-0002, adr-0003]
docs: [README.md]
related: [browser-gate]
tags: [deployment, github-pages, ci]
---

## What it does

Each stage runs only if the previous one passed: CI, deploy, verify production. By hand,
`scripts/deploy.sh deploy` runs the same workflow and `scripts/deploy.sh verify [sha]`
checks production at any time.

A merge never cancels a running deploy: the `pages` concurrency group keeps the running run and
holds only the newest pending one, so production trails `main` by at most one deploy however
often merges land. `test/pages-concurrency.test.ts` refuses `cancel-in-progress: true`.

A merged or closed pull request leaves no CI behind to hold runners in front of the deploy: CI
also runs on `closed`, joins the branch's `ci-<branch>` group and cancels the branch's unfinished
run, and every job skips on that event, so the cancelling run needs no runner itself. It cancels
by its action, since a merged pull request's run carries `refs/heads/main` as its ref. The same
test file refuses a missing `closed` type and any job without the skip.

## What it does not do

It states no status of the live site: the plan's I003 and I004 hold the evidence of the first
verified deployment, and `scripts/deploy.sh verify` answers for any later one.
