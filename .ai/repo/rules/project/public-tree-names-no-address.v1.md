---
id: project.public-tree-names-no-address
version: 1
kind: rule
title: The public tree names no address of the owner's network
description: This repository is public, so no tracked file names a private or tailnet address or host, the mesh declaration lists trust keys labelled by node id only, and every lockfile resolves from a public registry.
statement: Commit no private IPv4 (10/8, 172.16/12, 192.168/16), no tailnet address (100.64/10), no tailnet (.ts.net) or mDNS (.local) host name in any tracked file; keep `.ai/repo/mesh/mesh.yaml` at `rendezvous.endpoints: []` with every `trust.allow` key labelled `# node <id>` and nothing else; install from public registries only, so every lockfile source is public; report a finding by file and line, never its value.
status: active
class: blocking
depends_on: []
tags: [privacy, mesh, supply-chain]
---

# Rationale

The mesh declaration of this public repository published two LAN and five tailnet addresses and
four host names until PR #121. Discovery needs none of them: multicast on the local segment and
the Tailscale provider find every peer without an address written down. An install through a
machine-local npm mirror writes that mirror's host into `package-lock.json` in the same way, and
a public CI log would repeat any value a check printed.

# Required behaviour

- No tracked text file names a private or tailnet IPv4, a `.ts.net` host or a `.local` host.
- `.ai/repo/mesh/mesh.yaml` has `rendezvous.endpoints: []`; each `trust.allow` key carries the
  comment `# node <8 hex>` and nothing more. A machine that needs a rendezvous endpoint keeps it
  outside this repository.
- Every source in `package-lock.json`, `Cargo.lock` and `lake-manifest.json` is a public
  registry or a public GitHub URL. Install with `--registry https://registry.npmjs.org`.
- A finding names the file and line only.

# Failure behaviour

A tracked address or host, a non-empty rendezvous list, a key labelled with a host name, or a
lockfile entry from a private mirror is a blocking finding. Scrubbing an address from earlier
history is the owner's decision; the trunk stops carrying it at once.

# Verification

- `test/public-tree-no-address.test.ts` (unit suite, every CI run): scans every tracked text
  file, the mesh declaration and every lockfile, and its negative control plants each defect and
  proves it is refused.
