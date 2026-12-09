// The Lean 4 proofs of the algorithm packages, read without Lean (rule project.lean-proofs):
// which files there are, what each says it proves, and the tokens no proof may contain. Pure
// functions over text and a directory walk; scripts/lean.mjs runs Lean itself, and
// scripts/build-readme.mjs derives the README's list of proofs from the same reading.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** The directory every proof lives under; the Lake library's one glob (lakefile.lean) is its name. */
export const PROOF_ROOT = 'algorithms';
/** The toolchain pin elan reads, and the gate compares with the running compiler. */
export const TOOLCHAIN_FILE = 'lean-toolchain';
/** The only axioms a theorem may depend on: Lean's own (propositional extensionality, choice,
 * quotient soundness). `sorryAx`, `Lean.ofReduceBool` (native_decide) and any declared axiom are
 * refused. */
export const ALLOWED_AXIOMS = Object.freeze(['propext', 'Classical.choice', 'Quot.sound']);

/**
 * Tokens refused anywhere outside comments and strings, each with the reason a reader sees. The
 * build would catch some of them too (a `sorry` warns, and warnings are errors); the scan refuses
 * them before Lean runs and names the line.
 */
export const FORBIDDEN = Object.freeze([
  { re: /\bsorry\b/, why: '`sorry` leaves a goal unproved' },
  { re: /\badmit\b/, why: '`admit` leaves a goal unproved' },
  { re: /\baxiom\b/, why: 'a declared `axiom` is assumed, not proved' },
  { re: /\bnative_decide\b/, why: '`native_decide` trusts the compiler (axiom Lean.ofReduceBool)' },
  { re: /\bset_option\s+(warningAsError|debug\.|maxRecDepth\s+\d{6,})/, why: 'an option that weakens the build' },
  { re: /@\[\s*(extern|implemented_by)\b/, why: 'a declaration whose code is not its definition' },
]);

/** Every `.lean` file under `algorithms/`, as repository paths, sorted: what the Lake glob builds. */
export function discover(root) {
  const out = [];
  const walk = (rel) => {
    const abs = join(root, rel);
    if (!existsSync(abs)) return;
    for (const name of readdirSync(abs).sort()) {
      const r = `${rel}/${name}`;
      if (statSync(join(root, r)).isDirectory()) walk(r);
      else if (name.endsWith('.lean')) out.push(r);
    }
  };
  walk(PROOF_ROOT);
  return out;
}

/** The Lean module a proof file is, as Lake names it: `algorithms.«euclid-gcd».algorithm`. */
export function moduleOf(path) {
  return path.replace(/\.lean$/, '').split('/')
    .map((s) => (/^[A-Za-z_][\w']*$/.test(s) ? s : `«${s}»`)).join('.');
}

/** The algorithm a proof belongs to: the folder under `algorithms/`. */
export const algorithmOf = (path) => path.split('/')[1];

/**
 * `text` with every comment and string replaced by spaces (newlines kept, so line numbers hold).
 * Lean's block comments nest; `--` runs to the end of the line.
 */
export function code(text) {
  let out = '';
  let depth = 0;
  let str = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const two = text.slice(i, i + 2);
    const blank = (s) => s.replace(/[^\n]/g, ' ');
    if (depth > 0) {
      if (two === '/-') { depth++; out += '  '; i++; } else if (two === '-/') { depth--; out += '  '; i++; } else out += blank(c);
    } else if (str) {
      if (c === '\\') { out += blank(text.slice(i, i + 2)); i++; } else { if (c === '"') str = false; out += blank(c); }
    } else if (two === '/-') { depth = 1; out += '  '; i++; } else if (two === '--') {
      const end = text.indexOf('\n', i);
      const stop = end < 0 ? text.length : end;
      out += blank(text.slice(i, stop));
      i = stop - 1;
    } else if (c === '"') { str = true; out += ' '; } else out += c;
  }
  return out;
}

/** The findings of the token scan: `{ path, line, why }` for each refused token. */
export function scan(path, text) {
  const findings = [];
  code(text).split('\n').forEach((l, i) => {
    for (const f of FORBIDDEN) if (f.re.test(l)) findings.push({ path, line: i + 1, why: f.why });
  });
  return findings;
}

/** The leading module docstring (`/-! … -/`), or null. */
export function moduleDoc(text) {
  const m = /^\s*\/-!([\s\S]*?)-\//.exec(text);
  return m ? m[1] : null;
}

/** The bullets under a header line that starts with `label` (e.g. "Proved", "Not proved"). */
function section(doc, label) {
  const lines = doc.split('\n');
  const at = lines.findIndex((l) => l.startsWith(label));
  if (at < 0) return null;
  const items = [];
  for (const l of lines.slice(at + 1)) {
    if (/^- /.test(l)) items.push(l.slice(2));
    else if (/^\s+\S/.test(l) && items.length) items[items.length - 1] += ` ${l.trim()}`;
    else if (l.trim() === '' || /^\S/.test(l)) break;
  }
  return items;
}

/** The names a file declares as theorems (and lemmas), in order. */
export function theorems(text) {
  return [...code(text).matchAll(/^\s*(?:private\s+|protected\s+)?(?:theorem|lemma)\s+([^\s(:{[]+)/gm)].map((m) => m[1]);
}

/** The names a file declares (def, theorem, lemma, abbrev, structure, inductive, instance). */
function declared(text) {
  return new Set([...code(text).matchAll(/^\s*(?:@\[[^\]]*\]\s*)?(?:private\s+|protected\s+|noncomputable\s+)*(?:def|theorem|lemma|abbrev|structure|inductive|instance)\s+([^\s(:{[]+)/gm)].map((m) => m[1]));
}

/**
 * What a proof file says about itself, from its module docstring: its title, what it proves and
 * what it does not. Every theorem-like name the "Proved" section cites in backticks must be
 * declared in the file, so the header cannot outlive a renamed or deleted theorem.
 */
export function describe(path, text) {
  const errors = [];
  const doc = moduleDoc(text);
  if (doc === null) return { path, errors: ['no leading module docstring (/-! … -/) saying what is proved'] };
  const title = /^\s*#\s+(.+)$/m.exec(doc)?.[1]?.trim() ?? null;
  if (!title) errors.push('the module docstring has no `# Title` line');
  const proved = section(doc, 'Proved');
  const notProved = section(doc, 'Not proved');
  if (!proved?.length) errors.push('the module docstring has no "Proved" list');
  if (!notProved?.length) errors.push('the module docstring has no "Not proved" list (no-fake-science: say what is not)');
  if (notProved && !notProved.some((s) => s.includes('algorithm.rhai'))) {
    errors.push('the "Not proved" list does not say how `algorithm.rhai` relates to the Lean definition');
  }
  const names = declared(text);
  for (const item of proved ?? []) {
    for (const [, n] of item.matchAll(/`([a-z][A-Za-z0-9]*(?:_[A-Za-z0-9']+)+'?)`/g)) {
      if (!names.has(n)) errors.push(`the "Proved" list cites \`${n}\`, which the file does not declare`);
    }
  }
  return { path, title, proved: proved ?? [], notProved: notProved ?? [], theorems: theorems(text), errors };
}

/** The pinned toolchain's version, `4.36.0` from `leanprover/lean4:v4.36.0`. */
export function pinnedVersion(pin) {
  const m = /^leanprover\/lean4:v(\S+)\s*$/.exec(pin.trim());
  return m ? m[1] : null;
}

/** The version a `lean --version` line names, `4.36.0`, or null. */
export function runningVersion(line) {
  return /Lean \(version ([^,\s]+)/.exec(line)?.[1] ?? null;
}

/** Every proof under `root`, read and described. */
export function proofs(root) {
  return discover(root).map((p) => ({ ...describe(p, readFileSync(join(root, p), 'utf8')), id: algorithmOf(p), module: moduleOf(p) }));
}
