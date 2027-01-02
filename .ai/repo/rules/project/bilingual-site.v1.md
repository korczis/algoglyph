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

# Texts the code declares

- **Keyed by the English, translated where it is shown** (ADR 0057). A label, a hint, a stat, a chart's
  title, a caption, a view's sentence and an `aria-label` are declared in English in TypeScript and
  nowhere else: a label is also an identifier. On a page that is not English `src/core/say-page.ts`
  looks every text up as it comes into the document or is drawn on a canvas. Write no `t()` call and
  no translation in a plate.
- **Whole sentences with holes.** `${n} rows left` is the key `{0} rows left`; its Czech places `{0}` and
  picks a form by it, `{0?řádek|řádky|řádků}`. A sentence joined from pieces cannot be translated.
- **A value the page joins to its own words is said by itself:** `'Try: ' + told([x.title])` in `index.html`. The build has
  put `'Try: '` into Czech, so the joined line is no text the lookup knows. `scripts/site-i18n-browser.mjs` refuses a line
  that is its English twin's but for its Czech words.
- **A choice is said whole.** A control's own value (`str(params, 'shape')`) is an identifier of the code, and another
  language inflects the word for it. The static gate reads the options of the control and asks for the whole
  phrase of each, `seeded: box` and `seeded: finite`. Where it cannot read them it refuses the text (`raw-value`):
  give each value its own phrase, in a `<NAME>_LABELS` table or as a choice the text spells out.
- **One word, two meanings.** A key `Body@control` is the text "Body" where the page says `data-say="control"`, as every
  control's label does. It is looked up there even where its letters are another text's Czech ("Body" is Czech for points).
- **The tables** are `catalogue/i18n/cs/texts/*.yaml`; the build derives from the code which algorithm
  or screen a text ships with (`scripts/lib/plate-texts.mjs`), and only the open one's table is loaded, before the
  page is shown; a comparison lab has a table of what the algorithms it runs say. The gate of the build refuses a plate whose tables weigh over `PLATE_TEXTS_MAX`. A text that data brings, and no
  code declares, is in `shown-<area>.yaml`.
- **Figures survive.** Every number with its sign and unit, every mathematical sign and every name of the
  code in the English text stands in its Czech one (`scripts/lib/kept-figures.mjs`); the static gate
  refuses a text that lost one. Recurring terms and the way numbers are written: `docs/CZECH-GLOSSARY.md`.
- **No template is left unfilled.** A `{verts(300)}` or `${n}` in a README, the catalogue, the blog or the
  docs is refused in either language, by file and line (`scripts/lib/unfilled.mjs`); braces of a formula
  and quoted code are not one.
- **What is owed is on a list that only shrinks**: `owed.txt` by text, `owed-catalogue.txt` by entry and
  field (the catalogue's prose; a package's own Czech is taken by its fingerprint), `owed-shown.txt` by
  shape (what a page shows and nothing declares). After a translation run
  `node scripts/site-i18n.mjs --pay`. A new text comes with its Czech.
- **Every page has its twin.** Papers, posts and the MCP index are built in both languages; the build's
  check refuses a page without a counterpart unless `ALONE` in `scripts/site-i18n.mjs` gives its reason.
- **What stays as it is** carries `translate="no"`, and `lang="en"` where it is English: titles of works,
  names, code, a repository file shown as it is. A text without a translation is shown in English
  with `lang="en"`.

# Not covered yet

What the three lists hold is still English on a Czech page, and so are theorem statements, the notes
beside them and the reasons of the reference cases in a paper, which are quoted from the Lean and YAML
sources. The static gate does not read what an `Error` says; the browser gate meets it where a page
shows it.

# Failure behaviour

The gate names each defect as `[code] file: message` and exits 1. The build itself refuses an
untranslated text of the page and a head that is not whole, so neither can be deployed.

# Verification

`node scripts/site-i18n.mjs`, `node scripts/site-i18n.mjs --negative-control`,
`node scripts/site-i18n.mjs --dist dist`, `node scripts/site-i18n-browser.mjs --dist dist` (and `--url`
on production), `test/site-i18n.test.ts`, `test/say.test.ts`, `test/kept-figures.test.ts`,
`test/unfilled.test.ts`, `cargo test -p algoglyph-cards`.
