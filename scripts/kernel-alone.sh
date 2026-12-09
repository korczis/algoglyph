#!/usr/bin/env bash
# The One Euro filter taken alone, as another crate takes it (default-features = false, features =
# ["one-euro"]): it builds natively and for wasm32, its tests pass, it has no dependency, and its
# wasm module exports none of this crate's C ABI.
set -euo pipefail
cd "$(dirname "$0")/.."
only=(-p algoglyph-kernels --no-default-features --features one-euro --locked)
deps=$(cargo tree "${only[@]}" --edges normal,build --prefix none | tail -n +2)
[ -z "$deps" ] || { echo "kernel-alone: one-euro brings dependencies:" >&2; echo "$deps" >&2; exit 1; }
cargo test --quiet "${only[@]}" --lib
cargo rustc --quiet "${only[@]}" --lib --release --target wasm32-unknown-unknown --crate-type cdylib
wasm="${CARGO_TARGET_DIR:-target}/wasm32-unknown-unknown/release/algoglyph_kernels.wasm"
node -e '
  const names = WebAssembly.Module.exports(new WebAssembly.Module(require("fs").readFileSync(process.argv[1])))
    .map((e) => e.name).filter((n) => n.startsWith("ag_"));
  if (names.length) { console.error(`kernel-alone: one-euro exports ${names.join(", ")}`); process.exit(1); }
' "$wasm"
echo "kernel-alone: one-euro builds alone, with no dependency and no export"
