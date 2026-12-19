#!/usr/bin/env node
// The files only the Rust CLI writes (public/capabilities.json, each package README's derived
// region), carried as a patch from CI to a machine that cannot afford a cargo build.
//   node scripts/cargo-derived.mjs write <patch>     regenerate them and write their change (CI)
//   node scripts/cargo-derived.mjs fetch <run id>    apply the patch a failed CI run uploaded
// exit 0 done, 1 refused, 2 usage. The logic is scripts/lib/cargo-derived.mjs.
import { main } from './lib/cargo-derived.mjs';

process.exit(main(process.argv.slice(2)));
