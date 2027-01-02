---
id: cors-preflight
title: CORS preflight with a cache
taxonomy: security/access-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - web-security
  - http
  - cross-origin
  - caching
---

Asks a server by an OPTIONS request whether a non-simple cross-origin request is allowed, checks the method and headers in the reply, and caches the permission for a limited time.

Reference to start from: WHATWG, Fetch Living Standard, sections CORS-preflight fetch and CORS-preflight cache. <https://fetch.spec.whatwg.org/>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
