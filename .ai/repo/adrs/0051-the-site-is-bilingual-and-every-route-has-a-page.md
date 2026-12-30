---
schema: adr/v1
id: adr-0051
kind: adr
title: The site is bilingual and every route has a page and a preview card
status: accepted
date: 2026-12-27
tags:
  - i18n
  - seo
  - social
  - pages
provenance:
  origin: authored
---

# 51. The site is bilingual and every route has a page and a preview card

## Context

The site was in English; only the documents of some packages had a Czech version (ADR 0032). Its
routes are fragments, which no server, crawler or link preview sees, so every shared plate showed the
home page's title, text and picture. On 2026-12-27 the owner asked for everything in English and
Czech, metadata included, with a language selector, for tags and a preview of its own on every page,
and for a rule that enforces both.

## Decision

1. **One application, two documents.** `/` is English and `/cs/` is derived from the built
   `index.html`: the same bundle, its texts replaced, `<html lang="cs" data-root="../">`, and the
   catalogue's Czech as an overlay loaded before the module. No second build and no second code path.
2. **English is the key.** A text of the page is keyed by the English itself; a catalogue unit pins the
   fingerprint of the English it translates. Changing the English takes its translation away.
3. **Every route has a static page in each language** (`p/`, `c/`, `lab/`, `s/`), derived in
   `scripts/lib/site-pages.mjs`. It is readable without JavaScript and leads into the app; an address
   with a query opens the app at once. The pages are listed in the sitemap and are not precached.
4. **Every page has a preview card of its own**, drawn by `crates/algoglyph-cards` in Rust with
   embedded open-licence fonts: social platforms take no SVG. The picture is derived from the page's
   key, so no two pages share one, and a letter no font has fails the build.
5. **The build refuses what the gate refuses** (rule project.bilingual-site).

## Rejected

- **A language stored in the browser**, one address for both: a crawler and a preview would see English only.
- **A headless browser for the cards**: thousands of screenshots per deploy.
- **A framework for translations**: keys that are not the text need a second file to be readable.

## Consequences

- A new catalogue entry or page text owes its Czech in the same change; `node scripts/site-i18n.mjs --todo` prints it.
- Texts built in TypeScript, entry notes, papers and the blog are still English; the rule names them as owed.
- The build writes about 4,900 more pages and as many cards.
