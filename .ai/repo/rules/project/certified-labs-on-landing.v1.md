---
id: project.certified-labs-on-landing
version: 1
kind: rule
title: The certified MCP tools are live, deep-linkable labs on the landing page, shown from evidence the build regenerates
description: Every lab in config/certified-labs.yaml renders on the home page from one component, calls the page's own wasm MCP, shows CERTIFIED or REFUSED with its certificate and a Lie toggle, and every number it shows is read from docs/evidence/certified-labs.json, which a gate refuses when stale.
statement: Keep the labs of the certified tools in config/certified-labs.yaml, one entry per tool of CERTIFIED that the page shows, and render them only through src/landing/labs (a new tool is data, a new certificate kind one renderer); show every figure from docs/evidence/certified-labs.json, regenerate it with scripts/lab-evidence.mjs and let `node scripts/lab-evidence.mjs --check` refuse it on every commit; never record or check a latency; link each lab with its plate, its comparison labs, its tool, ADR 0026, ADR 0027 and these rules, and link each plate and comparison lab back; cover the labs in the browser gate's `certified` section, on the built site and on production.
status: active
class: blocking
depends_on: [project.mcp-answers-certified@1, project.delivery-chain@1]
tags: [mcp, webmcp, landing, proof, testing, certificates]
---

# Rationale

ADR 0027. The certified tools were proved in a paper and in tests, and a visitor of the home page saw
none of it. The owner asked that the live labs be on the landing page at the paper's quality or
better, generic, deep-linkable, tested, derived and refreshed on every commit.

# Required behaviour

- `config/certified-labs.yaml` has an entry per lab; `checkSpec` (scripts/lib/certified-labs.mjs)
  refuses an entry whose tool is not in `CERTIFIED`, is not served, has no live plate, or whose
  presets, chart measures or bounds are unknown. The first preset of a lab is answered, not refused.
- The landing shows the labs (`[data-landing-labs]`), one tab per entry, each with the evidence line
  read from the evidence file, and the proof section shows a "Certified labs" card.
- A lab calls the tool through the service worker's `POST mcp` or the in-page worker, shows the wire
  in the terminal shell, and says CERTIFIED, REFUSED (a forged answer, its reason shown) or INPUT
  REFUSED (the kernel's reason). The Lie toggle is off by default and is in the link.
- `docs/evidence/certified-labs.json` is written by `node scripts/lab-evidence.mjs` and holds only
  load-independent facts: counts, bytes, one SHA-256 per tool, the chart's points. `--check` runs in
  CI's validate job (with `--native` where the binary is built) and in `scripts/verify-all.sh`.
- The build publishes `certified.json` at the site's root (`published()` in scripts/lib/certified-labs-data.mjs): the evidence, the labs and the decision (certified, candidate, none) for every served tool. The section explains in one line what certified means and links it.
- The property test in the page uses the same function as the evidence run and compares its SHA-256
  with the committed one.
- Each lab links its plate, code and docs, comparison labs, catalogue entry, tool file, ADR 0026,
  ADR 0027 and both rules; a plate or comparison lab page that a lab certifies links back
  (`[data-certified-link]`). `test/certified-labs.test.ts` resolves every one of these links.
- The browser gate's `certified` section (scripts/lib/audit-certified.mjs) passes on the built site,
  and the post-deploy verification runs it against production.
