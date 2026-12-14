---
id: project.bilingual-algorithm-docs
version: 1
kind: rule
title: An algorithm's Czech and English documents are one locale-neutral model, complete in both languages, fresh by fingerprint, honest about who reviewed them, and refused otherwise
description: A package that opts in (algorithms/<id>/i18n/) has every authored unit in every locale, keyed by stable semantic ids; each Czech unit pins the fingerprint of the English it translates, so a changed English unit makes it stale; links, code examples and front matter are checked; a review names a person and covers the current text; the technical reference is derived, never translated; README.<locale>.md is rendered from the model for GitHub and the site's IDE alike; every other package is counted as a gap in a printed ledger, and a fallback to English is never counted as Czech.
statement: Write an algorithm's bilingual prose only as algorithms/<id>/i18n/en.md (prose with no other home, and ids for the entry's id-less objectives and misconceptions) and algorithms/<id>/i18n/cs.md (every unit, one `## <semantic-id>` each, with `translates` pinning the English fingerprint); never edit README.<locale>.md (node scripts/i18n.mjs --write); never mark a text `review: reviewed` unless a named person reviewed it (reviewed_by, reviewed_at, reviewed_digest of the current units), and never label machine or agent text reviewed; never count a page that shows English in place of Czech as Czech; keep `node scripts/i18n.mjs` and its `--self-test` green.
status: active
class: blocking
depends_on: [project.algorithm-package@1, project.algorithm-contract@1, project.derived-facts@1, project.no-fake-science@1]
tags: [i18n, docs, derived, honesty, freshness]
---

# Rationale

The owner, 2026-12-10: every publishable algorithm has complete CS and EN surfaces; translations
are linked by stable semantic ids, not by position; both locales are checked for missing sections
and keys, broken links, stale fingerprints, wrong code examples and invalid front matter; a machine
translation is never labelled human-reviewed; GitHub Markdown and the Pages render come from the
same package source, and derived READMEs stay derived. And (second version of the mission): a
fallback never counts as coverage, and the language switch keeps the algorithm, its parameters,
the execution state and the experiment.

A second copy of English prose would be a second truth, so the English of a unit is read from where
it already lives: the title, summary and notes from the `//!` block of `algorithm.rhai`, the
complexity, exercises, preconditions and formal scope from the catalogue entry, property titles from
`src/contract/registry.mjs`, parameter help from the capability manifest. Only prose with no other
home (motivation, steps, complexity interpretation, experiment, teaching notes, accessibility) is
authored in `en.md`. The entry's objectives and misconceptions carry no ids, so `en.md` names each
one with its exact text; the gate refuses an `en.md` item that no longer matches the entry and an
entry item with no id, so the two cannot drift.

# Required behaviour

- **The model.** `scripts/lib/i18n.mjs` resolves one locale-neutral model per opted-in package:
  authored units keyed by semantic ids (`summary`, `motivation`, `objective.<id>`,
  `exercise.<id>`, `precondition.<id>`, `property.<id>`, `param.<path>` (a path may hold `_`, as
  in `param.max_iterations`; the part before the dot never does), `formal.scope`, …) and a
  derived reference (parameters with types, defaults and ranges, output fields, the reference
  request, CLI, HTTP and MCP names, contract version and digest, evidence) from
  `public/capabilities.json`, `contract.json` and the derived README. Nobody translates a table:
  each locale renders it with its own labels.
- **Pivot and freshness.** English is the pivot. `cs.md` front matter `translates` maps every unit
  to the fingerprint (`sha256:` and 16 hex digits of the whitespace-folded English) it translated;
  a changed English unit is `stale-fingerprint`. The reverse direction is the review: a reviewed
  file pins `reviewed_digest` over its own units, and any later edit of the Czech is `stale-review`.
- **Complete or refused.** An opted-in package has both locale files and every unit in each; a
  missing fixed section is `missing-section`, a missing id-keyed unit or pin `missing-key`, a unit
  or pin with no English counterpart `orphan-key`, a repeated heading `duplicate-key`, text outside
  a unit `malformed-body`, Czech that is the English text `untranslated` (unless listed under
  `identical`, for words that are the same in both languages).
- **Real links and examples.** A relative link must lead to an existing file; a site link to
  `#/p/<id>` or `#/ide/<id>` must name a catalogue entry (`broken-link`). A ```` ```json ```` block
  must parse, a ```` ```json input ```` block must be a request the capability's input schema
  accepts, and every `` `algoglyph.<name>` `` must be a capability the manifest has
  (`broken-code-example`).
- **Front matter.** `schema: algoglyph.i18n/v1`, `id` the folder, `locale` the file name and one of
  the model's locales, `provenance` (`authored_by`, `method` authored or machine-translated,
  `review` draft or reviewed), no unknown key (`bad-frontmatter`).
- **Honest provenance.** `review: reviewed` needs `reviewed_by` naming a person (a model, an agent
  or a bot is refused), `reviewed_at`, and a `reviewed_digest` of the current units
  (`reviewed-without-reviewer`, `stale-review`). Text an agent wrote stays `review: draft` with
  `authored_by` saying so, and the rendered pages show that status to the reader in both languages.
- **Derived, one source.** `algorithms/<id>/i18n/README.<locale>.md` is rendered by
  `node scripts/i18n.mjs --write` (`npm run i18n`) and only from a whole model: no page is rendered
  from a gap (`stale-derived` when it differs). The site's IDE lists the same files
  (`src/ide/sources.ts`) and renders them with the site's Markdown renderer, so GitHub and Pages
  show one source. The Rhai-derived `README.md` is untouched.
- **The switch keeps the state.** In the IDE (`#/ide/<id>`), `lang=<locale>` is part of the URL;
  the language buttons open the other document without remounting the IDE, so the algorithm, the
  input, the run mode, the step and the result stay where they were, and a reload of the link
  restores the language.
- **Ratchet and ledger.** Only packages with an `i18n/` folder are judged; every other package is
  counted as a gap in both locales in the ledger the gate prints on every run (and `--json`), never
  silently excluded. A page that shows English because Czech is missing is a gap, not coverage.

# Failure behaviour

`node scripts/i18n.mjs` exits 1 and names each defect as `[code] file: message`. `--self-test`
plants every defect class in a copy of the first opted-in package and exits 1 unless the untouched
copy is clean and each plant is refused by its own code. ENFORCED by `scripts/i18n.mjs`.

# Verification

`node scripts/i18n.mjs` and `--self-test` in `npm run verify` and CI; `npx vitest run
test/i18n.test.ts test/i18n-audit.test.ts test/ide-model.test.ts test/ide-sources.test.ts`; the
browser gate's `i18n` section (`node scripts/audit-ui.mjs --only i18n`), which switches language
mid-run in a real browser and requires the same algorithm, input, mode, step and result.
