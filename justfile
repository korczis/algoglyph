# algoglyph's task entry point (ADR 0005 §6). `just --list` is the documentation: every recipe
# says what it does, and each delegates to the npm script or tool that does it, so the two
# cannot behave differently. test/justfile.test.ts derives the npm scripts from package.json
# and refuses one that no recipe runs.

set positional-arguments := true
set shell := ["bash", "-euo", "pipefail", "-c"]

[doc('List the recipes by group')]
default:
    @just --list

# ---- gates --------------------------------------------------------------------------------

[group('gates')]
[doc("Everything CI runs, in CI's order, browser gate included (npm run verify)")]
verify:
    npm run verify

[group('gates')]
[doc('The gate without the browser: for changes outside src/, index.html and public/')]
verify-fast:
    npm run verify -- --fast

[group('gates')]
[doc('Unit tests, then the main-thread budget and the pacing drive, each alone (builds the wasm first)')]
test:
    npm test

[group('gates')]
[doc('The main-thread budget of every live plate and lab, run alone (config/budgets.yaml)')]
budget:
    npm run test:budget

[group('gates')]
[doc('Every default run of every live plate and lab driven to its end, run alone (config/pacing.yaml)')]
pacing:
    npm run test:pacing

[group('gates')]
[doc('Type-check the site and the tests')]
typecheck:
    npm run typecheck

[group('gates')]
[doc('The browser gate: axe WCAG 2.2 AA, console, overflow, every plate and thumbnail')]
audit *args:
    npm run test:ui -- "$@"

[group('gates')]
[doc('The derived-facts gate: no hand-typed count, plate number or dangling link (--json)')]
facts *args:
    npm run facts -- "$@"

[group('gates')]
[doc('The UI doctrine gate: no autoplay, no CSS 3D, no dead link, one UI kit, variant ratchets (--negative-control plants each defect)')]
doctrine *args:
    npm run doctrine -- "$@"

[group('gates')]
[doc('The capability coverage matrix: tests, docs, route, UI, MCP, API and landing per capability and lab (--check, --negative-control)')]
capability-matrix *args:
    npm run capability-matrix -- "$@"

[group('gates')]
[doc('The Lean 4 proofs (algorithms/*/algorithm.lean, pinned by lean-toolchain): build and axiom audit by default; check (pin, scan, headers; no build), control (a planted sorry, an unlisted open goal and a proved listed goal must be refused); open goals: config/lean-open-goals.yaml')]
lean mode='':
    case "$1" in '') npm run lean ;; check) npm run lean -- --check ;; control) npm run lean -- --negative-control ;; *) echo "usage: just lean [check|control]" >&2; exit 2 ;; esac

# ---- catalogue ----------------------------------------------------------------------------

[group('catalogue')]
[doc('Validate the catalogue; verbs: --check, stats, list, new <id> (see scripts/catalogue.mjs)')]
catalogue *args:
    npm run catalogue -- "$@"

[group('catalogue')]
[doc('Derive what every live plate takes by running it (catalogue/inputs.json); after a plate changes its inputs or controls')]
inputs:
    npm run inputs

[group('catalogue')]
[doc('The algorithm folders (ADR 0021): check [id] (the default), sync [id], new <id>, migrate <id> [--dry-run] [--guard <ref>], complete [id] (what each still owes), baseline, bench <id>|--all [--smoke], schema-doc')]
algo *args:
    npm run algo -- "$@"

[group('catalogue')]
[doc('The MC-*/IC-* plan derived from the planned entries; a dry run without --write')]
plan *args:
    npm run catalogue -- plan "$@"

[group('catalogue')]
[doc("Regenerate the README's derived regions (--check refuses stale ones)")]
readme *args:
    npm run readme -- "$@"

[group('catalogue')]
[doc('The typed flow headless: nodes, coverage, check, run, kernel <id> on your data, serve (see scripts/flow.mjs)')]
flow *args:
    npm run flow -- "$@"

[group('catalogue')]
[doc('Compile every algorithm contract into algorithms/<id>/contract.json (ADR 0031)')]
contract *args:
    npm run contract -- "$@"

[group('catalogue')]
[doc('Drive every contracted algorithm through a real MCP client (needs the built algoglyph binary)')]
mcp-contract bin='target/debug/algoglyph':
    npm run mcp:contract -- {{bin}}

[group('catalogue')]
[doc('Open an algorithm graph code in a real browser and run it (needs a build in dist/)')]
graph-check:
    npm run graph:check

[group('catalogue')]
[doc('Rewrite the derived algorithm inventory and migration ledger (ADR 0032)')]
inventory:
    npm run inventory

[group('catalogue')]
[doc('Regenerate every trunk-owned derived output (config/trunk-derived.yaml, ADR 0035)')]
derive:
    npm run derive

[group('catalogue')]
[doc('Render the CS/EN pages of every opted-in algorithm, algorithms/<id>/i18n/README.<locale>.md (rule project.bilingual-algorithm-docs)')]
i18n *args:
    npm run i18n -- "$@"

# ---- site ---------------------------------------------------------------------------------

[group('site')]
[doc('The dev server (builds the wasm first)')]
dev *args:
    npm run dev -- "$@"

[group('site')]
[doc('The production build into dist/ (builds the wasm first)')]
build:
    npm run build

[group('site')]
[doc('Serve dist/ as production would')]
preview:
    npm run preview

[group('site')]
[doc("Point git at the repository's hooks (.githooks); npm ci does it too")]
hooks:
    npm run prepare

# ---- rust ---------------------------------------------------------------------------------

[group('rust')]
[doc('The Rust kernels: native tests, then the wasm32 module (--build: the module only)')]
wasm *args:
    npm run wasm -- "$@"

[group('rust')]
[doc('The algoglyph CLI (crates/algoglyph-cli); e.g. just cli facts --json')]
cli *args:
    cargo run --quiet -p algoglyph-cli -- "$@"

[group('rust')]
[doc('Format every Rhai file (ADR 0040); --check names each that is not formatted')]
fmt-rhai *args:
    cargo run --quiet --locked -p algoglyph-cli -- fmt "$@"

[group('rust')]
[doc('The derived-facts gate, Rust port with the Rhai checks of tools/checks')]
facts-rs *args:
    cargo run --quiet -p algoglyph-cli -- facts "$@"

[group('rust')]
[doc('The runtime capabilities (crates/algoglyph-runtime): export public/capabilities.json by default; list, describe, invoke, rhai, http, mcp, export --check')]
capabilities *args='export':
    cargo run --quiet -p algoglyph-cli -- capabilities {{args}}

[group('rust')]
[doc('The algorithm packages (algorithms/<name>/algorithm.rhai): derive every README by default; list, readme --check, new <name> --entry <id> --title <t>')]
algorithms *args='readme':
    cargo run --quiet -p algoglyph-cli -- algorithms {{args}}

[group('catalogue')]
[doc('Rewrite the shipped livebooks (livebooks/*.livemd) canonically, pinned to the contracts this build has')]
livebooks:
    LIVEBOOK_WRITE=1 npx vitest run test/livebook.test.ts -t 'pins every shipped'

[group('rust')]
[doc('Rewrite the pathfinding reference outputs (crates/algoglyph-kernels/fixtures/pathfinding) after changing the engine')]
pathfinding-fixtures:
    cargo test --quiet -p algoglyph-kernels --lib pathfinding::tests::write_fixtures -- --ignored

[group('rust')]
[doc('Rewrite the One Euro reference output (crates/algoglyph-kernels/fixtures/one-euro) after changing the filter')]
one-euro-fixtures:
    cargo test --quiet -p algoglyph-kernels --lib filter::capability::tests::write_fixtures -- --ignored

[group('rust')]
[doc('Rewrite the workflow reference plans and runs (crates/algoglyph-kernels/fixtures/workflow) after changing the planner or a step')]
workflow-fixtures:
    cargo test --quiet -p algoglyph-kernels --lib workflow::tests::write_fixtures -- --ignored

[group('rust')]
[doc('Rewrite the maze reference outputs (crates/algoglyph-kernels/fixtures/maze) after changing the kernel')]
maze-fixtures:
    cargo test --quiet -p algoglyph-kernels --lib maze::tests::write_fixtures -- --ignored

[group('rust')]
[doc('Rewrite the reference outputs of the dsp capabilities (crates/algoglyph-kernels/fixtures/dsp-*) after changing a radio kernel')]
dsp-fixtures:
    cargo test --quiet -p algoglyph-kernels --lib dsp::capability -- --ignored write_fixtures

[group('rust')]
[doc('Time the FFT, the spectrum analyser and the Mode S receiver (with its decode rates) at opt-level 3, as waveglass builds them')]
dsp-bench:
    CARGO_PROFILE_RELEASE_OPT_LEVEL=3 CARGO_TARGET_DIR=target/dsp-bench cargo test --quiet --release -p algoglyph-kernels --no-default-features --features dsp-capability --lib -- --ignored --nocapture --test-threads=1 throughput

[group('rust')]
[doc('How many aircraft the Mode S receiver makes up in five minutes of noise, against a bound reckoned beforehand (CI runs it)')]
dsp-noise:
    cargo test --quiet --release -p algoglyph-kernels --no-default-features --features dsp-capability --locked --lib -- --ignored --nocapture --test-threads=1 long_noise

[group('rust')]
[doc('Time what MCP tools/list asks of the packages: described from the recorded schemas, and from running every example')]
describe-bench:
    cargo test --quiet --release -p algoglyph-runtime --lib -- --ignored --nocapture --test-threads=1 describing_every_package

[group('rust')]
[doc('Time deriving a function block from its source and one checked run of it (ADR 0045)')]
block-bench:
    cargo test --quiet --release -p algoglyph-runtime --lib -- --ignored --nocapture --test-threads=1 deriving_and_running_a_block

[group('rust')]
[doc('Carve a maze in the terminal, with the flags of maze-rs; e.g. just maze -x 20 -y 10 -a wilson -s')]
maze *args:
    cargo run --quiet -p algoglyph-cli -- maze "$@"

[group('rust')]
[doc('Time the four maze generators on a 1000-by-1000 grid, as the maze-rs README did')]
maze-bench:
    cargo build --quiet --release -p algoglyph-cli
    for a in aldous-broder binary sidewinder wilson; do target/release/algoglyph maze -x 1000 -y 1000 -a $a --seed 1 -vv > /dev/null; done

[group('rust')]
[doc("Every crate's tests, the CLI's equivalence with the Node gate included")]
test-rs *args:
    cargo test --workspace "$@"

[group('rust')]
[doc('The MCP acceptance with nothing stood in: the native server, the browser (service worker, WebMCP) and the real claude CLI on the built site')]
mcp-e2e-real native='target/debug/algoglyph':
    #!/usr/bin/env bash
    set -euo pipefail
    command -v claude >/dev/null || { echo "mcp-e2e-real: the real claude CLI is required (no stand-in)" >&2; exit 2; }
    [ -x "{{native}}" ] || { echo "mcp-e2e-real: no native server at {{native}} (cargo build -p algoglyph-cli)" >&2; exit 2; }
    rev="$(git rev-parse HEAD)"
    [ "$(tr -d '[:space:]' < dist/revision.txt 2>/dev/null)" = "$rev" ] || { echo "mcp-e2e-real: dist/ is not the build of $rev (npm run build)" >&2; exit 2; }
    at="$(mktemp)"
    "{{native}}" serve dist > "$at" & srv=$!
    trap 'kill $srv; rm -f "$at"' EXIT
    until [ -s "$at" ]; do kill -0 $srv; sleep 0.2; done
    url="$(cat "$at")"
    node examples/pathfinding/mcp-client.mjs "{{native}}"
    node examples/workflow/mcp-client.mjs "{{native}}"
    node examples/output-schema/mcp-client.mjs "{{native}}"
    AUDIT_CHANNEL='' node scripts/webmcp-check.mjs --dist dist --native "{{native}}"
    AUDIT_CHANNEL='' node scripts/mcp-routes-check.mjs --dist dist --native "{{native}}"
    AUDIT_CHANNEL='' node scripts/mcp-proof.mjs --url "$url" --native "{{native}}"
    node scripts/install-check.mjs --base "$url" --revision "$rev" --real-claude
    echo "mcp-e2e-real: ok ($rev)"

# ---- delivery -----------------------------------------------------------------------------

[group('delivery')]
[doc('Run CI on a ref through gh, default the current branch')]
deploy-validate *args:
    npm run deploy:validate -- "$@"

[group('delivery')]
[confirm('Deploy main to GitHub Pages (validate, deploy, verify)?')]
[doc('Validate, deploy and verify main on GitHub Pages through gh')]
deploy:
    npm run deploy

[group('delivery')]
[doc('Prove production serves a commit (default origin/main) and answers')]
deploy-verify *args:
    npm run deploy:verify -- "$@"

[group('delivery')]
[doc('Is HEAD done: on main, served by production, verified there? 0 done, 10 not yet, 12 cannot tell (ADR 0033)')]
deployed *args:
    npm run deployed -- "$@"
