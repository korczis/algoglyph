#!/usr/bin/env bash
# The kernels other crates take alone (default-features = false, features = [<kernel>]): each
# builds natively and for wasm32, its tests pass, it has no dependency, and its wasm module
# exports none of this crate's C ABI; a kernel's own ABI feature exports its calls and nothing
# else. Held for:
#   one-euro   the One Euro filter
#   geo        the signed margin to a geofence (meant for Grand Finale)
#   civil      days from a civil date and back (meant for Grand Finale)
#   cover      does a union of intervals cover a window (meant for Grand Finale)
#   prototypes the nearest known pattern by cosine similarity, or a refusal
#   evidence   what a measured result is worth: intervals, false discovery, ranking, calibration
#   dsp        the radio's signal processing (waveglass takes it); dsp-abi exports only ag_dsp_*
set -euo pipefail
cd "$(dirname "$0")/.."
wasm="${CARGO_TARGET_DIR:-target}/wasm32-unknown-unknown/release/algoglyph_kernels.wasm"

# exports <feature> <allowed export prefix, or empty for none>
check() {
  local feature=$1 allowed=$2
  local only=(-p algoglyph-kernels --no-default-features --features "$feature" --locked)
  local deps
  deps=$(cargo tree "${only[@]}" --edges normal,build --prefix none | tail -n +2)
  [ -z "$deps" ] || { echo "kernel-alone: $feature brings dependencies:" >&2; echo "$deps" >&2; exit 1; }
  cargo test --quiet "${only[@]}" --lib
  cargo rustc --quiet "${only[@]}" --lib --release --target wasm32-unknown-unknown --crate-type cdylib
  node -e '
    const [file, feature, allowed] = process.argv.slice(1);
    const names = WebAssembly.Module.exports(new WebAssembly.Module(require("fs").readFileSync(file)))
      .map((e) => e.name).filter((n) => n.startsWith("ag_"));
    const stray = names.filter((n) => !allowed || !n.startsWith(allowed));
    if (stray.length) { console.error(`kernel-alone: ${feature} exports ${stray.join(", ")}`); process.exit(1); }
    if (allowed && !names.length) { console.error(`kernel-alone: ${feature} exports nothing`); process.exit(1); }
  ' "$wasm" "$feature" "$allowed"
  if [ -n "$allowed" ]; then
    echo "kernel-alone: $feature builds alone, with no dependency, exporting only ${allowed}*"
  else
    echo "kernel-alone: $feature builds alone, with no dependency and no export"
  fi
}

check one-euro ""
check geo ""
check components ""
check waves ""
check dominators ""
check path-labels ""
check pcg ""
check segments ""
check edits ""
check prototypes ""
check evidence ""
check civil ""
check cover ""
check dsp ""
check dsp-abi ag_dsp_
