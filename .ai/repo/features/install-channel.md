---
schema: feature/v1
id: install-channel
kind: feature
title: One line installs algoglyph's capabilities into Claude Code as a verified MCP server
short_title: MCP install channel
headline: Paste `curl -fsSL https://korczis.github.io/algoglyph/install.sh | sh` into a terminal, restart Claude Code, and every capability is an `algoglyph_*` tool.
summary: The site's build emits install.sh, a Node MCP host and its manifest from the lab module the page serves; the line checks every file's SHA-256, self-tests the host, registers it at user scope with claude mcp add and confirms it connected; the host answers through the registry's own MCP code, byte for byte the native server's.
status: stable
weight: 5
featured: true
domain: backend
rules: [project.install-channel, project.capability-contract]
docs: [docs/ARCHITECTURE.md, README.md]
adrs: [adr-0017, adr-0013]
related: [flow-command-line, verified-delivery]
tags: [mcp, claude-code, install, wasm, capabilities]
---

## What it does

Installs into `${XDG_DATA_HOME:-~/.local/share}/algoglyph/<revision>/`, switches `current` in one
rename and registers `algoglyph` for the user. Running the line again updates it; `--uninstall`
removes the registration and the files; without the `claude` command it prints the configuration
to add by hand.

## What it does not do

It installs nothing a check refused, reads and writes no configuration but Claude Code's user-scope
MCP entry through `claude mcp`, and gives the host no file, network or process access: the tools
compute.
