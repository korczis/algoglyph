---
id: project.bilingual-site
version: 1
kind: rule
title: The whole public site is in English and Czech, and every page has its own address, head and preview card
description: Every text a reader or a crawler meets (the page, its head, the catalogue's titles and summaries) has a Czech translation pinned to the English it translates; a language switch keeps the open route; every plate, wing, shelf, lab and section has a static page in each language with its own title, description, canonical, hreflang, Open Graph, Twitter and JSON-LD data and its own preview card. A missing, stale or shared one is refused.
statement: Write every new text of index.html and of the catalogue in both languages in the same change (catalogue/i18n/cs/, `node scripts/site-i18n.mjs --todo` prints what is owed with its pin); derive every page only through scripts/lib/site-pages.mjs and its card only through crates/algoglyph-cards; never let two pages of a language share a title, a description or a card; never label machine text reviewed; and keep `node scripts/site-i18n.mjs`, its `--negative-control` and its `--dist` green.
status: active
class: blocking
depends_on: [project.bilingual-algorithm-docs@1, project.derived-facts@1, project.site-files@1]
tags: [i18n, seo, derived, social, pages]
---

# Rationale

The owner asked on 2026-12-27 for everything to be bilingual, English and Czech, with the metadata and
a language selector, enforced from then on, and for every page to have its own SEO, social and Open
Graph tags with a preview on every platform. Until then only the packages' documents were in Czech, and
every route was a fragment: a shared link to any plate showed the home page's title and picture.

# Required behaviour

- **English is the pivot.** A catalogue unit pins the fingerprint of the English title and summary it
  translates (`of`); a page text is keyed by the English itself. A changed English text therefore has
  no valid translation until someone writes one.
- **One title.** Where an algorithm's package has a Czech title, the catalogue uses the same one.
- **The switch keeps the route.** `EN | CS` are links to the twin page, the fragment kept, so the
  plate, its seed and its parameters stay.
- **A route has an address.** `p/<id>/`, `c/<path>/`, `lab/<id>/` and `s/<facet>/`, and the same under
  `cs/`. Such a page is readable without JavaScript and leads into the app; an address with a query
  (a seed, parameters) opens the app at once.
- **A card per page.** 1200 x 630, drawn from the page's own title, text and key. A letter the font
  lacks fails the build.
- **Honest provenance.** Agent text stays `method: machine-translated`, `review: draft`.

# Not covered yet

Texts built in TypeScript (`src/`), the notes and pedagogy of an entry without a package document, the
papers and the blog are still English on a Czech page. They are owed, and a page that shows them is not
counted as Czech.

# Failure behaviour

The gate names each defect as `[code] file: message` and exits 1. The build itself refuses an
untranslated text of the page and a head that is not whole, so neither can be deployed.

# Verification

`node scripts/site-i18n.mjs`, `node scripts/site-i18n.mjs --negative-control`,
`node scripts/site-i18n.mjs --dist dist`, `node scripts/site-i18n-browser.mjs --dist dist` (and `--url`
on production), `test/site-i18n.test.ts`, `cargo test -p algoglyph-cards`.
