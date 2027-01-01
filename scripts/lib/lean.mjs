// The Lean 4 proofs of the algorithm packages, read without Lean (rule project.lean-proofs):
// which files there are, what each says it proves, and the tokens no proof may contain. Pure
// functions over text and a directory walk; scripts/lean.mjs runs Lean itself, and
// scripts/build-readme.mjs derives the README's list of proofs from the same reading.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';

/** The directories a proof lives under, each a glob of the Lake library (lakefile.lean): an
 * algorithm's proof in its folder, and `proofs/<subject>/` or `proofs/<tool>.lean` for one about
 * the runtime or a tool. */
export const PROOF_ROOTS = Object.freeze(['algorithms', 'proofs']);
/**
 * The open goals: theorems stated and checked by Lean whose proof is still an explicit `sorry`,
 * each with its reason. The gate passes a listed goal, refuses any other `sorry`, and refuses an
 * entry whose theorem has been proved, so the list only shrinks.
 */
export const OPEN_GOALS_FILE = 'config/lean-open-goals.yaml';
/** The line that marks an open goal in its file, so that `sorry` does not fail the strict build. */
export const OPEN_GOAL_MARKER = 'set_option warn.sorry false in';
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
  { re: /(?<![.\w])sorry\b/, why: '`sorry` leaves a goal unproved', open: true },
  { re: /\badmit\b/, why: '`admit` leaves a goal unproved' },
  { re: /\baxiom\b/, why: 'a declared `axiom` is assumed, not proved' },
  { re: /\bnative_decide\b/, why: '`native_decide` trusts the compiler (axiom Lean.ofReduceBool)' },
  { re: /\bset_option\s+(warningAsError|debug\.|maxRecDepth\s+\d{6,})/, why: 'an option that weakens the build' },
  { re: /@\[\s*(extern|implemented_by)\b/, why: 'a declaration whose code is not its definition' },
]);

/** Every `.lean` file under the proof roots, as repository paths, sorted in each: what Lake builds. */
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
  PROOF_ROOTS.forEach(walk);
  return out;
}

/** The Lean module a proof file is, as Lake names it: `algorithms.«euclid-gcd».algorithm`. */
export function moduleOf(path) {
  return path.replace(/\.lean$/, '').split('/')
    .map((s) => (/^[A-Za-z_][\w']*$/.test(s) ? s : `«${s}»`)).join('.');
}

/** The algorithm (or, under `proofs/`, the subject or the tool) a proof belongs to: its folder, or its file. */
export const algorithmOf = (path) => path.split('/')[1].replace(/\.lean$/, '');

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

/** The declaration keywords a body starts at: what `enclosing` and `declared` read. */
const DECL = /^\s*(?:@\[[^\]]*\]\s*)?(?:private\s+|protected\s+|noncomputable\s+)*(?:def|theorem|lemma|abbrev|structure|inductive|instance|example)\s+([^\s(:{[]+)/;

/**
 * For each line of `text` (comments and strings blanked), the name of the declaration it belongs
 * to: the nearest declaration at or above it, or null before the first.
 */
export function enclosing(text) {
  let current = null;
  return code(text).split('\n').map((l) => {
    const m = DECL.exec(l);
    if (m) current = m[1];
    else if (/^\S/.test(l) && !/^set_option\b/.test(l)) current = null;
    return current;
  });
}

/** The declaration a marker line opens: the next declaration below line index `i`, or null. */
function markedDecl(lines, i) {
  for (let j = i + 1; j < lines.length; j++) {
    const m = DECL.exec(lines[j]);
    if (m) return m[1];
    if (lines[j].trim() !== '') return null;
  }
  return null;
}

/** An open goal's theorem as the file declares it: the last component of its full name. */
export const shortName = (theorem) => theorem.split('.').at(-1);

/**
 * The findings of the token scan: `{ path, line, why }` for each refused token. A `sorry` inside,
 * and the open-goal marker in front of, a theorem `open` lists for this file are its open goal and
 * pass; the same anywhere else is refused.
 */
export function scan(path, text, open = []) {
  const listed = new Set(open.filter((g) => g.file === path).map((g) => shortName(g.theorem)));
  const owner = enclosing(text);
  const lines = code(text).split('\n');
  const findings = [];
  lines.forEach((l, i) => {
    for (const f of FORBIDDEN) {
      if (!f.re.test(l)) continue;
      if (f.open && listed.has(owner[i])) continue;
      findings.push({ path, line: i + 1, why: f.why });
    }
    if (/\bset_option\s+warn\.sorry\b/.test(l)) {
      const target = markedDecl(lines, i);
      if (!l.includes(OPEN_GOAL_MARKER) || !target || !listed.has(target)) {
        findings.push({
          path, line: i + 1,
          why: `\`${OPEN_GOAL_MARKER}\` marks only a theorem ${OPEN_GOALS_FILE} lists as an open goal`,
        });
      }
    }
  });
  return findings;
}

/**
 * The open goals `OPEN_GOALS_FILE` lists, `{ file, theorem, reason }` each, and the errors of the
 * list itself. A missing file is an empty list.
 */
export function readOpenGoals(root) {
  const abs = join(root, OPEN_GOALS_FILE);
  if (!existsSync(abs)) return { goals: [], errors: [] };
  return parseOpenGoals(readFileSync(abs, 'utf8'));
}

/** `parseOpenGoals(yamlText)`: the list and its errors, without the filesystem. */
export function parseOpenGoals(text) {
  const doc = parseYaml(text) ?? {};
  const errors = [];
  const goals = Array.isArray(doc.open) ? doc.open : [];
  if (doc.open !== undefined && !Array.isArray(doc.open)) errors.push('`open` is not a list');
  const seen = new Set();
  goals.forEach((g, i) => {
    const at = `${OPEN_GOALS_FILE} open[${i}]`;
    for (const k of ['file', 'theorem', 'reason']) {
      if (typeof g?.[k] !== 'string' || !g[k].trim()) errors.push(`${at}: no \`${k}\``);
    }
    const key = `${g?.file}\t${g?.theorem}`;
    if (seen.has(key)) errors.push(`${at}: ${g.theorem} is listed twice`);
    seen.add(key);
  });
  return { goals: goals.filter((g) => g && typeof g === 'object'), errors };
}

/**
 * What the list says against the files: every entry names a proof file and a theorem it declares,
 * still open (a `sorry` in its body; one without is proved, and its entry goes), marked as an open
 * goal, cited in the file's "Not proved" list and not in its "Proved" list. `texts` maps a path to
 * its text.
 */
export function checkOpenGoals(goals, texts) {
  const findings = [];
  for (const g of goals) {
    const at = `${OPEN_GOALS_FILE}: ${g.theorem}`;
    const text = texts.get(g.file);
    if (text === undefined) { findings.push(`${at}: ${g.file} is not a proof file`); continue; }
    const name = shortName(g.theorem);
    const lines = code(text).split('\n');
    const owner = enclosing(text);
    const at0 = owner.findIndex((n, i) => n === name && DECL.test(lines[i]));
    if (at0 < 0) { findings.push(`${at}: ${g.file} declares no \`${name}\``); continue; }
    const open = lines.some((l, i) => owner[i] === name && /(?<![.\w])sorry\b/.test(l));
    if (!open) findings.push(`${at}: proved (no \`sorry\` left in it): delete its entry, the list only shrinks`);
    let k = at0 - 1;
    while (k >= 0 && lines[k].trim() === '') k--;
    if (open && !(k >= 0 && lines[k].includes(OPEN_GOAL_MARKER))) {
      findings.push(`${g.file}:${at0 + 1}: the open goal \`${name}\` needs \`${OPEN_GOAL_MARKER}\` on the line before it`);
    }
    const d = describe(g.file, text);
    if (!d.notProved?.some((s) => s.includes(`\`${name}\``))) {
      findings.push(`${g.file}: the "Not proved" list does not name the open goal \`${name}\``);
    }
    if (d.proved?.some((s) => s.includes(`\`${name}\``))) {
      findings.push(`${g.file}: the "Proved" list cites the open goal \`${name}\``);
    }
  }
  return findings;
}

/** Why the audit's run ended badly: what stopped it, and what it said beside the axioms. */
export function auditFailure(r) {
  const said = `${r.stdout ?? ''}\n${r.stderr ?? ''}`.split('\n').filter((l) => l && !l.startsWith('AXIOMS\t'));
  return [r.error?.message ?? (r.signal ? `stopped by ${r.signal}` : `exit ${r.status}`), ...said].join('\n');
}

/**
 * The declarations the axiom audit refuses, given the open goals: any axiom beyond Lean's three,
 * except `sorryAx` behind a listed theorem (or a declaration Lean generated inside it); and every
 * listed theorem that no longer depends on `sorryAx`, since it is proved.
 */
export function auditFindings(decls, goals) {
  const listed = new Set(goals.map((g) => g.theorem));
  const ownedBy = (name) => [...listed].find((t) => name === t || name.startsWith(`${t}.`));
  const out = [];
  for (const d of decls) {
    const bad = d.axioms.filter((a) => !ALLOWED_AXIOMS.includes(a) && !(a === 'sorryAx' && ownedBy(d.name)));
    if (bad.length) out.push(`${d.name} (${d.module}) uses ${bad.join(', ')}`);
  }
  for (const t of listed) {
    const d = decls.find((x) => x.name === t);
    if (!d) out.push(`${t}: listed as an open goal, but no module declares it`);
    else if (!d.axioms.includes('sorryAx')) out.push(`${t}: listed as an open goal, but it is proved: delete its entry`);
  }
  return out;
}

/** The leading module docstring (`/-! … -/`, after any `import` lines), or null. */
export function moduleDoc(text) {
  const m = /^\s*(?:import\s+\S+\s*)*\/-!([\s\S]*?)-\//.exec(text);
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
  // what the model stands for: the package's script, or the Rust or TypeScript file for a proof in proofs/
  const [models, named] = path.startsWith('proofs/') ? [/`[\w./-]+\.(?:rs|ts)`/, 'the source it models (a .rs or .ts file)'] : [/algorithm\.rhai/, '`algorithm.rhai`'];
  if (notProved && !notProved.some((s) => models.test(s))) {
    errors.push(`the "Not proved" list does not say how ${named} relates to the Lean definition`);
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

/**
 * What a proof stands beside. An algorithm's proof models its Rhai package; an algorithm that still
 * owes the package may be proved first, and its header then names the engine it models by a
 * repository path in backticks, each of which must be there.
 */
export function modelErrors(root, path, text) {
  if (!path.startsWith('algorithms/') || existsSync(join(root, 'algorithms', algorithmOf(path), 'algorithm.rhai'))) return [];
  const engines = [...(moduleDoc(text) ?? '').matchAll(/`((?:crates|src|algorithms)\/[\w./-]+\.(?:rs|ts))`/g)].map((m) => m[1]);
  if (!engines.length) return ['no algorithm.rhai beside it, and the header names no engine file it models (`src/…`, `crates/…`)'];
  return engines.filter((f) => !existsSync(join(root, f))).map((f) => `the header names the engine ${f}, which is not there`);
}

/** Every proof under `root`, read and described, with the open goals the list names in it. */
export function proofs(root, goals = readOpenGoals(root).goals) {
  return discover(root).map((p) => {
    const text = readFileSync(join(root, p), 'utf8');
    const said = describe(p, text);
    return {
      ...said,
      errors: [...said.errors, ...modelErrors(root, p, text)],
      id: algorithmOf(p),
      module: moduleOf(p),
      open: goals.filter((g) => g.file === p).map((g) => shortName(g.theorem)),
    };
  });
}
