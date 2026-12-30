---
id: project.install-channel
version: 1
kind: rule
title: The site installs exactly its own capabilities, verified, and registers nothing that failed a check
description: The install channel (install.sh, the Node MCP host and its manifest) is derived by the site's build from the lab module the page serves; the host answers through the registry's own MCP code; the line refuses to register a server whose files or answers differ from the manifest; and every surface that shows the line derives it.
statement: Serve MCP from the site only through `algoglyph_runtime::mcp::reply` in the lab module (src/core/capability-host.ts, never a second protocol in JavaScript), derive install.sh, the host bundle and mcp/manifest.json in the site's build (scripts/lib/vite-install.mjs) from the lab asset that build emits, so the host exposes exactly the registry's capabilities; let install.sh register a server only after every file matched its SHA-256 and size and the installed host passed its self-test, and only report success when Claude Code says it is connected; derive the line on every page and in the README from installLine (src/mcp/manifest.ts) and the site's URL (src/core/site.ts); and keep the native parity test, the end-to-end test, the browser gate's install section and the production check green.
status: active
class: blocking
depends_on: [project.capability-contract@1, project.derived-facts@1, project.ui-quality-gate@1]
tags: [runtime, capabilities, mcp, install, distribution, claude-code]
---

# Rationale

The owner asked, on 2026-12-09, for one copyable line that leaves Claude Code with a working,
verified algoglyph MCP server after a restart (issue #47, ADR 0017). An install channel fails in
quiet ways: a host that answers a little differently from the native server, a file served from
another build than the page, a script that registers a server it never started, a line on the
page that names another URL than the README. Each is named here as a defect.

# Required behaviour

- One protocol: the host and the page call the lab's `{"op":"mcp","line":…}`, which runs
  `algoglyph_runtime::mcp::reply`, the function `algoglyph capabilities mcp` writes with. No tool
  list, schema, result or refusal is assembled in JavaScript.
- Derived by the build that is deployed: `install.sh`, `mcp/algoglyph-mcp.mjs` and
  `mcp/manifest.json` are emitted by the site's own build; the manifest names the lab asset the
  page emits (not a copy), each file's SHA-256 and size, the tools and the self-test's expected
  answers, computed by the host's code over that lab. A placeholder of the template the build does
  not derive stops the build.
- Verified before registered: install.sh checks every file against the manifest and runs the
  installed host's self-test as a separate process; any failure leaves nothing installed and
  nothing registered. It reports success only when `claude mcp get` says connected and fetched the
  tools; "Connected · tools fetch failed" is a failure. From a folder Claude Code does not trust it
  checks nothing: the line then says the server is registered and self-tested, never connected.
- Listed in time: `tools/list` runs no package's examples. The build embeds each package's recorded
  output schema for the digest of its source, and what writes or checks the record computes it anew.
- Idempotent and reversible: running the line again installs the manifest's revision and keeps
  only it; `--uninstall` removes the registration and the files. Registration is at user scope
  only; no other configuration is touched.
- Derived wherever shown: the home page and the workflow screen derive the line from the URL they
  were served from, the README from the site's URL, both through `installLine`.

# Verification

`test/capability-host.test.ts` (with the native binary in CI: one session, every capability, byte
for byte), `test/install-channel.test.ts` (the line end to end against a local copy of the site,
and every refusal), the browser gate's `install` section (`scripts/audit-ui.mjs --only install`),
`node scripts/build-readme.mjs --check`, and `scripts/install-check.mjs` against production in
`verify.yml` after every deploy, with the deployed commit.
