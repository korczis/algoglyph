#!/usr/bin/env bash
# The one local gate, in the same order as CI (.github/workflows/ci.yml); stops at the first
# failure. --fast skips the browser gate.
set -euo pipefail
cd "$(dirname "$0")/.."
fast=0
[ "${1:-}" = "--fast" ] && fast=1

step() { printf '\n== %s\n' "$*"; }

step "trunk-owned outputs derived for this tree (ADR 0035; planted defects refused; never committed on a package branch)"
# rule project.trunk-derived: the gates below judge the derivation, as CI does. The regenerated
# files stay out of a package commit: node scripts/trunk-derived.mjs --restore puts main's back.
node scripts/trunk-derived.mjs --write
node scripts/trunk-derived.mjs --negative-control
step "catalogue (schema, references, live and code agree, derived plan current)"
node scripts/catalogue.mjs --check

step "algorithm folders (ADR 0021: layout, derived manifests, the ratchet of those not yet moved)"
node scripts/algo.mjs check

step "algorithm completeness (ADR 0042: tests, Rhai with every line run, a check that judges, Lean, contract, docs, benchmarks; what is owed only shrinks; planted gaps refused)"
cargo test --release --quiet -p algoglyph-rhai-coverage --locked
node scripts/algo.mjs complete
node scripts/algo.mjs complete --negative-control

step "algorithm contracts (registry ids, derived README, cases, Lean, contract.json; planted defects refused)"
node scripts/contract.mjs --base "$(git merge-base HEAD origin/main)"
node scripts/contract.mjs --negative-control

step "algorithm inventory and migration ledger (derived, fresh; planted defects refused)"
node scripts/inventory.mjs
node scripts/inventory.mjs --negative-control

step "bilingual docs (CS/EN complete, fingerprints fresh, links and examples real, derived pages current; planted defects refused)"
node scripts/i18n.mjs
node scripts/i18n.mjs --self-test

step "bilingual site (every text of the page and the catalogue in Czech, fresh; every page head its own; planted defects refused)"
node scripts/site-i18n.mjs --negative-control
node scripts/site-i18n.mjs

step "derived facts (no hand-typed counts, plate numbers or dangling links)"
node scripts/check-facts.mjs

step "UI doctrine (no autoplay, no CSS 3D, no dead link, one UI kit; planted defects refused)"
node scripts/check-doctrine.mjs
node scripts/check-doctrine.mjs --negative-control

step "capability coverage matrix (every cell derived; a column never gets more gaps; every algorithm folder has an MCP tool or a reason; files current)"
node scripts/labs.mjs --check
node scripts/capability-matrix.mjs --check
node scripts/capability-matrix.mjs --negative-control
node scripts/capability-matrix.mjs --callable

step "Lean 4 proofs (the pinned toolchain; no sorry, admit or axiom; a planted sorry refused)"
node scripts/lean.mjs
node scripts/lean.mjs --negative-control
node scripts/lean-debt.mjs --base "$(git merge-base origin/main HEAD)"
node scripts/lean-debt.mjs --negative-control
node scripts/lean-review.mjs --base "$(git merge-base origin/main HEAD)"
node scripts/lean-review.mjs --negative-control

step "Rust kernels (native tests, wasm32 build)"
scripts/wasm.sh

step "Mode S against noise (five minutes with 512 aircraft known, a bound reckoned beforehand)"
cargo test --quiet --release -p algoglyph-kernels --no-default-features --features dsp-capability --locked --lib -- --ignored --nocapture --test-threads=1 long_noise

step "Rust runtime and CLI (every capability on every interface; the manifest current)"
scripts/kernel-alone.sh
cargo test -p algoglyph-cli -p algoglyph-runtime -p algoglyph-lab -p algoglyph-cards --locked
cargo run --quiet --locked -p algoglyph-cli -- capabilities export --check
cargo run --quiet --locked -p algoglyph-cli -- algorithms readme --check
node examples/pathfinding/mcp-client.mjs target/debug/algoglyph
node examples/workflow/mcp-client.mjs target/debug/algoglyph
node examples/output-schema/mcp-client.mjs target/debug/algoglyph
node scripts/mcp-contract.mjs target/debug/algoglyph
node scripts/mcp-contract.mjs --negative-control

step "Rust coverage of the modem (a line no test ran is refused; planted gaps refused)"
node scripts/rust-coverage.mjs --negative-control
node scripts/rust-coverage.mjs

step "typecheck"
npx tsc --noEmit

step "unit tests"
npm test

step "every benchmark runs (two samples each; the numbers are not judged)"
node scripts/algo.mjs bench --all --smoke

step "README derived sections are current"
node scripts/build-readme.mjs --check

step "build"
npx vite build

step "bilingual build (each route's page in both languages, with its preview card)"
node scripts/site-i18n.mjs --dist dist
node scripts/site-i18n-browser.mjs --dist dist

step "robots.txt, sitemap.xml, llms.txt and 404.html (derived, every address resolves; planted defects refused)"
node scripts/site-files-check.mjs --negative-control
node scripts/site-files-check.mjs --static
node scripts/papers.mjs --negative-control
node scripts/papers.mjs

flowbite="$HOME/.claude/skills/flowbite-pro/verify.mjs"
if [ -f "$flowbite" ]; then
  step "flowbite pro (owner-level verifier)"
  node "$flowbite" .
else
  step "flowbite pro: verifier not on this machine, skipped (CI runs without it)"
fi

if [ "$fast" = 1 ]; then
  step "browser gate skipped (--fast)"
else
  step "browser gate (axe WCAG 2.2 AA, console, overflow, every plate)"
  # Playwright's own Chromium unless AUDIT_CHANNEL names another; the install is a no-op once
  # this playwright-core's revision is in the user cache, and installs nothing system-wide.
  [ -n "${AUDIT_CHANNEL:-}" ] || npx playwright-core install chromium
  rm -rf coverage/v8
  AUDIT_COVERAGE=coverage/v8 node scripts/audit-ui.mjs
  step "reference cases of every contracted package, certified in the browser (scripts/contract-cases-check.mjs)"
  AUDIT_COVERAGE=coverage/v8 node scripts/contract-cases-check.mjs --dist dist
  step "an algorithm graph code opened, checked and run in the browser (scripts/graph-route-check.mjs)"
  node scripts/graph-route-check.mjs --dist dist
  step "papers and blog in the browser (scripts/papers.mjs)"
  AUDIT_COVERAGE=coverage/v8 node scripts/papers.mjs --dist dist
  step "every changed line of src/ ran in the browser gate (scripts/coverage.mjs)"
  node scripts/coverage.mjs --base "$(git merge-base origin/main HEAD)"
  step "the 404 page in the browser (scripts/site-files-check.mjs)"
  node scripts/site-files-check.mjs --dist dist
  step "WebMCP in the page (every tool answers as the native MCP server, byte for byte)"
  # Playwright's Chromium with --enable-features=WebMCP: Google Chrome needs the origin trial
  AUDIT_CHANNEL='' node scripts/webmcp-check.mjs --dist dist --native target/debug/algoglyph
  step "MCP routes (derived files, POST /mcp in the service worker, the #/mcp page)"
  AUDIT_CHANNEL='' node scripts/mcp-routes-check.mjs --dist dist --native target/debug/algoglyph
  step "one algorithm through every MCP path, against an independent oracle (scripts/mcp-proof.mjs)"
  url="$(mktemp)"
  target/debug/algoglyph serve dist > "$url" & srv=$!
  until [ -s "$url" ]; do kill -0 $srv; sleep 0.2; done
  AUDIT_CHANNEL='' node scripts/mcp-proof.mjs --url "$(cat "$url")" --native target/debug/algoglyph || { kill $srv; exit 1; }
  kill $srv
  step "certified labs evidence is current (scripts/lab-evidence.mjs --check, native server too)"
  node scripts/lab-evidence.mjs --check --native target/debug/algoglyph
fi

if command -v majordomus >/dev/null 2>&1; then
  step "majordomus doctor"
  majordomus doctor
fi

printf '\nverify: ok\n'
