---
id: project.site-files
version: 1
kind: rule
title: Every build serves derived robots.txt, sitemap.xml, llms.txt and a 404 page
description: The files crawlers and language models read, and the page a wrong address gets, are derived by the build from its own output, the route layer and the catalogue; a build without one, or with an address that does not resolve, is refused.
statement: Derive robots.txt, sitemap.xml, llms.txt and 404.html only in scripts/lib/site-files.mjs, from the build's files, index.html's sidebar and the catalogue model; list in the sitemap every HTML page of the build and no fragment route; describe a new machine-readable output in its ABOUT table; and keep `node scripts/site-files-check.mjs` and its `--negative-control` green, on the build before a deploy and on production after it.
status: active
class: blocking
depends_on: [project.derived-facts@1, project.doctrine-gate@1]
tags: [seo, derived, routes, documentation, pages]
---

# Rationale

Production answered 404 for all of them, and a wrong address showed GitHub's own error page (issue
#159). A file typed by hand would name a route or an output that the next change removes.

# Required behaviour

- **No route in the sitemap.** A route is a fragment, which no server sees: every route would be the
  site root again. The sitemap lists the root and the other HTML pages; `llms.txt` lists the routes
  beside the JSON files that hold the catalogue without running the page.
- **robots.txt rules nothing here.** Crawlers read it only at the root of a host, and this site lives
  under a project path. The file says so itself. A sitemap is found through the host's own
  `robots.txt` or by submitting it.
- **The 404 page never loops.** It forwards only to the site root, only for a path that is a route
  without its `#/` or that carries a route in its fragment, and never from the root itself.
- **Not answered is not missing.** On a deployed site only 404 and 410 say that an address does not
  resolve. A 429, a 5xx or a dropped connection is asked again within a bound, and an address never
  answered is a finding that names its status: no page counts as seen that was not.

# Failure behaviour

A missing file, a file that differs from what the build derives, an address that does not resolve, a
page the sitemap leaves out, a described output that is not emitted, or a 404 page that is unstyled,
overflows, fails axe or forwards wrongly is a finding, and a finding blocks the merge.

# Verification

`node scripts/site-files-check.mjs` (`--static` without the browser, `--url <base>` for a deployed
site), `node scripts/site-files-check.mjs --negative-control`, `test/site-files.test.ts`,
`test/production-fetch.test.ts`.
