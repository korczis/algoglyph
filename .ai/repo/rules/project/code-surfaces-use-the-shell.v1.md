---
id: project.code-surfaces-use-the-shell
version: 1
kind: rule
title: Every code or Markdown surface is the terminal shell
description: Code and Markdown are shown only through src/ui/shell.ts (the interactive shell) or its static block, highlighted by the IDE's grammars and rendered by the one Markdown renderer; a second implementation is refused by file and line, and the shell is proven live in the browser wherever it is reused.
statement: Show code or Markdown only through src/ui/shell.ts (mountShell, codeBlock, renderDoc) and src/ui/shell-model.ts (codeBlockHtml); never make a <pre>, call highlightToHtml or renderMarkdown, or import marked or another highlighting or Markdown library outside them; keep test/ui-shell-boundary.test.ts and the browser gate's ide section (the shell on the plate page, in the IDE and on the MCP page) green in verify and in CI before every deploy.
status: active
class: blocking
depends_on: [project.plate-code-and-docs@1, project.ui-quality-gate@1, project.derived-facts@1]
tags: [ui, ide, docs, mcp, provenance]
---

# Rationale

The owner asked, on 2026-12-09, for one sleek terminal-shell component, functional and reused,
through which derived, dynamic and generic code connects to the IDE, the API and MCP, with
Markdown and highlighting of top quality, and for it to be enforced (ADR 0024). A second code
surface fails quietly: unhighlighted, unlinked, without the provenance badge, in the page's
theme only, and nothing runs in it.

# Required behaviour

- **One component.** `src/ui/shell.ts` and `src/ui/shell-model.ts` are the only code that makes a
  `<pre>` (the papers, the blog and the tools' index use the same block, ADR 0055), calls `highlightToHtml`, or renders Markdown for a reader (`renderDoc`; the pages of `docs/` call the same renderer in the build, `scripts/lib/records.mjs`); the grammars
  stay in `src/ide/languages.ts` and the renderer in `src/ide/markdown.ts`, whose fences are the
  shell's `codeBlockHtml`.
- **No second library, no parser of its own.** No highlighting or Markdown library beside `marked`
  and the CodeMirror grammars, in `package.json` or imported in `src/`, and no Markdown parser
  written by hand. A livebook's prose is `renderDoc` too, as `untrusted`: no script, no image
  fetched, links only to http(s) and the site's routes.
- **Reused.** The IDE (`src/ide/page.ts`), the plate page (`src/ide/try.ts`), the MCP page
  (`src/mcp-routes/page.ts`) and the landing's certified labs (`src/landing/labs/mount.ts`, ADR
  0027) mount the shell; the livebooks, the workflow screen and the flow studio's type schema use
  its block.
- **Interactive and derived.** A shell with a runner runs what is typed at its prompt, shows the
  output highlighted with the check, and keeps a history; a file tab shows the provenance and the
  links (`fileLinks`) the build derived, never typed per plate.
- **Its state in the link.** Tab, theme and maximised state are `shell=<tab>.<theme>.max` in the
  host's route; Escape restores a maximised shell without leaving the page.
- **JSON is the JSON view.** Every JSON a reader sees is `src/ui/json-view.ts` (over
  `src/ui/json-model.ts` and `src/ui/json-paths.ts`): Compact, Pretty and Tree, the path of the
  caret or node (through ⟨JSON⟩ into a string that holds JSON), Maximize with Escape, the navbar's
  remembered global switch with a view's own switch winning, editable inputs that stay inputs; a
  JSON value is never cut for display. JSON shown as a static block (`codeBlock`,
  `codeBlockHtml` or `codeLinesHtml` with `json`) outside the shell is refused.
- **A tool's arguments follow its schema** (korczis/algoglyph#55). Where a reader edits a tool's
  arguments (`#/mcp`, `#/workflow`), completion and marks are derived by `src/ui/schema-model.ts`
  from the `inputSchema` the server publishes, never from a list typed for a tool. A mark agrees
  with the tool's own refusal; the editor never stops a call, and a marked request the tool takes is
  answered; a tool with no usable schema gets the plain editor, which says so. The editor's code
  loads when the reader comes to the field (`src/ui/schema-field.ts`), and where it does not load a
  textarea does the same work. On a phone its text is 16 px and its controls 44 px. A livebook's Smart
  Cell holds its request to the same schema, less what its bindings supply (`bound`); a Rhai cell offers
  every capability as the function the lab registers, and inside its argument map the schema's names
  and values (`src/livebook/calls.ts`).
- **Exemptions** are `{path, what, count, because}` in `test/ui-shell-boundary.test.ts`, printed
  on every run; a finding beyond an exemption's count is refused.

# Failure behaviour

A `<pre>`, a highlighter or Markdown call or a library outside the shell fails the unit suite. A
shell that does not mount, a prompt that does not run or whose output differs from the tool's
reference, a check not passed, a history that does not recall, a tab not highlighted or not
rendered, a provenance or link that differs from the record, a theme toggle that changes no colour
or is not in the link, a maximised shell that does not fill the viewport or that Escape does not
restore, an axe violation or an overflow fails the browser gate, and the deploy waits for it.

# Verification

- `test/ui-shell-boundary.test.ts`: the scan of `src/`, `scripts/lib` and `index.html`, the dependencies, the
  four mounts and the block's users, and the negative controls (a planted `<pre>`, highlighter,
  renderer call, `marked` import, hand-written parser, library import and an exemption exceeded are each refused).
- `test/ui-shell-model.test.ts`: the state in the link, the block, the links, the prompt's grammar
  and history, the status line, and the Lean 4 and shell grammars.
- `test/ui-json-model.test.ts`: the JSON view's pure helpers and its paths in a CodeMirror
  document, with negative cases; `node scripts/audit-ui.mjs --only json`
  (`scripts/lib/audit-json.mjs`): the JSON view on the landing, `#/mcp`, the workflow inspector, a
  livebook and the IDE, by keyboard and pointer, at 390 and 1440 px in both themes.
- `test/schema-model.test.ts`: every published schema, judged against the real tools in the lab
  module, with negative controls; the `json` and `workflow` sections
  (`scripts/lib/audit-schema-editor.mjs`): both editors by keyboard and by touch, each check
  refused on a page whose schema was taken away, the phone's sizes refused once its rules are undone,
  and the textarea on a page whose editor code is broken.
- `test/livebook-calls.test.ts`: every capability's function called in the lab module, its arguments
  offered where they are missing, every shipped Smart Cell's request held to its schema; the `book`
  section (`auditCells`): both kinds of cell driven by keyboard and by touch, with the same control.
- `node scripts/audit-ui.mjs --only ide` (in `scripts/verify-all.sh` and CI's browser gate,
  `--url https://korczis.github.io/algoglyph/` after a deploy): the shell on every sampled Rhai
  plate's page, in the IDE and on the MCP page, at 390 and 1440 px in both themes, as
  `scripts/lib/audit-ide.mjs` describes.
