// The delivery chain's facts, read from the repository (ADR 0025, rule project.delivery-chain):
// the Rust crates, the capabilities by kernel kind, the WebAssembly modules scripts/wasm.sh builds
// and the workflows that deploy to GitHub Pages. Nothing here is typed by hand; src/landing/chain.ts
// turns these facts into the four stages the README and the home page show.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** `[package] name` and `[lib] name` of one Cargo.toml. */
function cargoNames(text) {
  const section = (name) => {
    const m = new RegExp(`^\\[${name}\\]\\s*$([\\s\\S]*?)(?=^\\[|(?![\\s\\S]))`, 'm').exec(text);
    return m ? /^name\s*=\s*"([^"]+)"/m.exec(m[1])?.[1] ?? null : null;
  };
  const pkg = section('package');
  return { pkg, lib: section('lib') ?? pkg?.replaceAll('-', '_') ?? null };
}

/**
 * The local action a deploy is gated on: the step whose id the `actions/deploy-pages` step's `if`
 * reads, when that step runs `./.github/actions/<name>`. Null when the deploy is not gated.
 */
function guardOf(text) {
  const steps = text.split(/\n(?=\s*- )/);
  const deploy = steps.find((s) => /uses:\s*actions\/deploy-pages@/.test(s));
  const id = deploy && /if:\s*steps\.([\w-]+)\.outputs/.exec(deploy)?.[1];
  const step = id && steps.find((s) => new RegExp(`\\bid:\\s*${id}\\s*$`, 'm').test(s));
  return (step && /uses:\s*\.\/(\.github\/actions\/[\w-]+)/.exec(step)?.[1]) || null;
}

/**
 * @param {string} root  the repository
 * @returns {import('../../src/landing/chain').ChainFacts}
 */
export function chainFacts(root) {
  const dirs = readdirSync(join(root, 'crates'), { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(root, 'crates', d.name, 'Cargo.toml')))
    .map((d) => d.name).sort();
  const crates = dirs.map((d) => cargoNames(readFileSync(join(root, 'crates', d, 'Cargo.toml'), 'utf8')));
  // the modules the wasm build writes under src/wasm/, kept only when a crate's library is their source
  const script = readFileSync(join(root, 'scripts/wasm.sh'), 'utf8');
  const built = [...script.matchAll(/^\w+=src\/wasm\/([\w.-]+\.wasm)\s*$/gm)].map((m) => m[1]);
  const wasm = built.filter((f) => crates.some((c) => `${c.lib}.wasm` === f));
  const manifest = JSON.parse(readFileSync(join(root, 'public/capabilities.json'), 'utf8'));
  const kinds = manifest.capabilities.map((c) => c.cell?.origin?.kind);
  const wf = join(root, '.github/workflows');
  const deploy = readdirSync(wf).filter((f) => /\.ya?ml$/.test(f)).sort()
    .filter((f) => /uses:\s*actions\/deploy-pages@/.test(readFileSync(join(wf, f), 'utf8')))
    .map((f) => `.github/workflows/${f}`);
  const guards = [...new Set(deploy.map((w) => guardOf(readFileSync(join(root, w), 'utf8'))).filter(Boolean))]
    .sort().map((path) => ({ path,
      name: /^name:\s*(.+?)\s*$/m.exec(readFileSync(join(root, path, 'action.yml'), 'utf8'))?.[1] ?? path }));
  return {
    crates: crates.map((c) => c.pkg).filter(Boolean),
    rust: kinds.filter((k) => k === 'rust').length,
    rhai: kinds.filter((k) => k === 'rhai').length,
    wasm,
    deploy,
    guards,
  };
}
