---
schema: adr/v1
id: adr-0024
kind: adr
title: "One terminal shell for every code and Markdown surface, reused and interactive"
status: accepted
date: 2026-12-09
tags:
  - ui
  - ide
  - docs
  - mcp
  - provenance
provenance:
  origin: authored
---

# 24. One terminal shell for every code and Markdown surface

## Context

The owner, on 2026-12-09 (verbatim): "at je to poradne nazorne, at to ma komponentu ide ala sleek
terminal shell - ale at je funkcni, reused, opakovane pouzita" (make it properly illustrative,
with an IDE component like a sleek terminal shell, but functional, reused, used again and again);
"ide, chci zkusit a videt interaktivne" (the IDE: I want to try it and see it interactively);
"napojeni derived/inferred/dynamic/generic na ide/api/mcp - tohle napoj na top notch komponentu
pro markdown highlight / ide v browseru (enforce)" (connect derived, inferred, dynamic and generic
to the IDE, the API and MCP, through a top-notch component for Markdown, highlighting and an IDE
in the browser, enforced); "co neni live a pokryto playwright testy neexistuje" (what is not live
and covered by Playwright tests does not exist).

ADR 0019 gave every plate an IDE and one Markdown renderer. Code was still shown by several
hands: the IDE's run output and front matter, the Markdown renderer's fences, the MCP page's
request and response, the livebooks' values and fences, the workflow screen's inspector, each its
own `<pre>` with its own classes, highlighted or not, and none of them could run anything outside
the IDE.

## Decision

1. **One component.** `src/ui/shell.ts` (DOM) with `src/ui/shell-model.ts` (pure, unit tested) is
   the terminal shell: a title bar with traffic-light dots, tabs over files, a terminal with a
   prompt, a dark and a light theme of its own beside the page's (`auto`), Maximise with Escape
   to restore, and its state in the host's link (`shell=<tab>.<theme>.max`). Flowbite Pro classes
   for its buttons, tabs and badges; its palette is CSS variables (`.ag-shell` in
   `src/styles/app.css`), and Tailwind's dark variant yields to a shell set to light.
2. **Files, highlighted or rendered.** A file tab shows its code highlighted by the IDE's
   grammars (`src/ide/languages.ts`: Rhai, Lean 4, TypeScript, Rust, JSON, YAML, WAT, Markdown,
   shell), numbered by CSS so a copy is the source, or a Markdown document rendered by the one
   renderer (`src/ide/markdown.ts`, marked) whose fences are the shell's own block
   (`codeBlockHtml`). No second highlighter and no second Markdown library.
3. **Provenance and links, derived.** A file's tab carries the provenance the build derived
   (hand-written, derived, dynamic, generic, WASM, Lean 4) and the links its facts give
   (`fileLinks`): each MCP tool on `#/mcp` and its API route file (`mcp/tools/<tool>.json`), or
   "Not callable via MCP yet"; the docs; the IDE on that file; the package's Smart Cell; GitHub.
4. **Interactive.** A shell with a runner has a prompt: JSON typed there (or `example`, `run`,
   `examples`, `open`, `theme`, `max`, `clear`, `help`) runs on the runner, the output is shown
   highlighted with the run's check, and ArrowUp and ArrowDown walk the history. Runners: a Rhai
   package in the lab module (`rhaiRunner`, the native runtime compiled to wasm, in a worker), and
   an MCP tool through `POST /mcp` and the service worker.
5. **Reused, never copied.** The IDE's run panel (`#/ide/<id>`: its terminal runs the package as
   edited, the Run button through it); the plate page's "Try it" shell on every live plate a Rhai
   package computes (`src/ide/try.ts`: the package's source and docs as tabs, a prompt that runs
   it); the MCP page (`#/mcp`: the request and response as tabs, the prompt calls the chosen
   tool). The static `codeBlock` is the same frame for the livebooks (values, prints, fences) and
   the workflow screen (sample, inspector).
6. **Enforced.** Rule `project.code-surfaces-use-the-shell`: `test/ui-shell-boundary.test.ts`
   refuses, by file and line, a `<pre>` made outside the shell, the highlighter or the Markdown
   renderer called around it, and another highlighting or Markdown library, with each exemption
   (its reason, its count) printed on every run and the check proven on planted defects; the
   browser gate's `ide` section (`scripts/lib/audit-ide.mjs`) drives the shell in all three places
   at 390 and 1440 px in both themes.

## Alternatives rejected

- **A library highlighter (Shiki, Prism, highlight.js).** The IDE's grammars already highlight
  every language the site shows, the editor and the blocks share them, and a second highlighter
  would give the same file two colourings. Lean 4 and the shell were added to them.
- **A terminal emulator (xterm.js).** The shell runs requests, not a TTY: a log, a prompt and a
  history are what the reader uses, and they stay accessible (a `role="log"`, a labelled input).

## Consequences

- A new code surface is a shell or a `codeBlock`; a new runner (a workflow, a WebMCP tool) plugs
  into the prompt without a new component.
- The landing's install card and demo (owned by a parallel branch on 2026-12-09) and the static
  tool index page (built by Node without the bundle) are the listed exemptions; the first moves
  to the shell when that branch lands.
- ADR 0019 stands: its IDE, its bar and its renderer are unchanged in what they show; their code
  blocks and the run's terminal are now this component.
