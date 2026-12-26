---
schema: adr/v1
id: adr-0017
kind: adr
title: "The site installs its MCP server into Claude Code with one line"
status: accepted
date: 2026-12-09
tags:
  - runtime
  - capabilities
  - mcp
  - install
  - claude-code
provenance:
  origin: authored
---

# 17. The site installs its MCP server into Claude Code with one line

## Context

The owner, on 2026-12-09 (recorded verbatim in the decision of that day and in issue #47): a
Homebrew-style copyable line with the install script, pasted once, registers algoglyph as an MCP
server, and after a restart of Claude Code it is registered, loaded, verified and working out of
the box; all of it documented and shown on the home page, the app page, the README and Pages.

What existed: `algoglyph capabilities mcp` (ADR 0013) needs a Rust toolchain and a checkout. The
page runs the capabilities in wasm: the kernels module through one prefix per capability, and the
lab module (ADR 0015) with the whole registry. A rescued draft (`refs/rescue/capability-dist`)
sketched a per-capability distribution manifest; it did not compile and is superseded by this.

## Decision

1. **The protocol stays in Rust.** `mcp::reply(registry, line)` is the one function that answers a
   stdio line; `serve` writes it, and the lab answers it as `{"op":"mcp","line":…}`. The MCP module
   needs no socket and is in every build of the runtime.
2. **The host is the lab plus a line pump.** `src/core/capability-host.ts` wraps the lab's exports
   for any JavaScript runtime; `src/mcp/host.ts` reads lines and writes replies on Node 18 or
   newer, with no dependency. The page's WebMCP uses the same module.
3. **The site's build emits the channel**: the host bundle, its manifest (revision, digests, tools,
   the self-test's expected answers) and `install.sh`, from the lab asset the page itself serves.
   The tested build is the deployed build.
4. **install.sh verifies before it registers**: digests, then a self-test of the installed host
   in its own process, then `claude mcp add -s user`, then `claude mcp get` must say connected
   and must have fetched the tools.
5. **Checked in production**: after every deploy, the line runs against production in a fresh
   HOME and the official MCP SDK compares the installed host's answers with the native fixtures.

## Alternatives rejected

- **A prefix table and a JavaScript MCP server over the kernels module.** It serves only the
  capabilities with a prefix, and serde's sorted maps (the native server) against struct order
  (the kernels' envelopes) would make every result differ in its bytes; a second protocol would
  drift.
- **Shipping the native binary per platform.** It needs a release pipeline per OS and
  architecture; Node is already there wherever Claude Code is.
- **An npm package (`npx`).** A registry account and a second release channel, and the installed
  version would not be the deployed site's.
- **A Majordomus deployment object.** The `deployment/v1` contract describes a container service
  (port, binary, image); the channel is static files of the Pages site, which the feature
  `verified-delivery` already covers.

## Consequences

- Production serves `install.sh`, `mcp/manifest.json` and `mcp/algoglyph-mcp.mjs` beside the page;
  the lab module is served once, for both.
- Rule `project.install-channel` holds the channel; the browser gate, the unit and end-to-end
  tests and `verify.yml` check it.
- A change to the registry reaches installed hosts when their owner runs the line again.
