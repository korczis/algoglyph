// The Lean 4 gate's reading of the proofs (scripts/lib/lean.mjs, rule project.lean-proofs): each
// check by a refused and an allowed case, and the repository's own proofs read clean. Lean itself
// runs in `node scripts/lean.mjs` (verify, CI), whose negative control plants a sorry in a copy.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe as group, expect, it } from 'vitest';
import {
  ALLOWED_AXIOMS, algorithmOf, auditFailure, auditFindings, checkOpenGoals, code, describe, discover, enclosing,
  modelErrors, moduleDoc, moduleOf, OPEN_GOAL_MARKER, parseOpenGoals, pinnedVersion, PROOF_ROOTS, proofs, readOpenGoals,
  runningVersion, scan, theorems, TOOLCHAIN_FILE,
  // @ts-expect-error -- plain ESM shared with the node tooling
} from '../scripts/lib/lean.mjs';

const ROOT = resolve(__dirname, '..');

const HEADER = `/-!
# Demo

Proved:
- \`demo_holds\`: it holds,
  on two lines.

Not proved:
- That \`algorithm.rhai\` computes \`demo\`.
-/
`;

group('the token scan', () => {
  it('refuses sorry, admit, a declared axiom, native_decide and a weakening option', () => {
    const text = [
      'theorem a : 1 = 1 := by sorry',
      'theorem b : 1 = 1 := by admit',
      'axiom c : False',
      'theorem d : 2 + 2 = 4 := by native_decide',
      'set_option warningAsError false',
      '@[implemented_by foo] def e := 1',
    ].join('\n');
    const lines = scan('x.lean', text).map((f: { line: number }) => f.line);
    expect(lines).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('allows the words in comments, docstrings and strings, and inside longer names', () => {
    const text = [
      '-- a sorry here is prose',
      '/- block with sorry /- nested axiom -/ still a comment admit -/',
      '/-- doc: no sorry -/',
      'def s := "sorry, axiom"',
      'theorem sorry_free_axiomatic : True := trivial',
    ].join('\n');
    expect(scan('x.lean', text)).toEqual([]);
  });

  it('keeps line numbers when it blanks comments and strings', () => {
    const c = code('/- one\ntwo -/\ndef x := "a\\"b" -- c\nsorry');
    expect(c.split('\n')).toHaveLength(4);
    expect(c.split('\n')[3]).toBe('sorry');
    expect(c).not.toMatch(/one|two|a\\"b|-- c/);
  });
});

const OPEN_FILE = 'algorithms/demo/algorithm.lean';
const OPEN_TEXT = `/-!
# Demo

Proved:
- \`demo_count\`: it holds.

Not proved:
- \`demo_sorted\`: an open goal.
- That \`algorithm.rhai\` computes \`demo\`.
-/

namespace Demo

theorem demo_count : True := trivial

${OPEN_GOAL_MARKER}
/-- The open goal. -/
theorem demo_sorted : 1 = 1 := by
  sorry

end Demo
`;
const GOAL = { file: OPEN_FILE, theorem: 'Demo.demo_sorted', reason: 'a reason' };

group('the open goals', () => {
  it('passes a sorry and its marker only inside a listed theorem', () => {
    expect(scan(OPEN_FILE, OPEN_TEXT, [GOAL])).toEqual([]);
    const unlisted = scan(OPEN_FILE, OPEN_TEXT, []);
    expect(unlisted.map((f: { line: number }) => f.line)).toEqual([16, 19]);
    expect(unlisted[0].why).toMatch(/marks only a theorem/);
    expect(unlisted[1].why).toMatch(/`sorry`/);
    // listed for another file, the same theorem is refused
    expect(scan('algorithms/other/algorithm.lean', OPEN_TEXT, [GOAL])).toHaveLength(2);
    // a sorry in a neighbouring, unlisted theorem is refused though the file has a listed one
    const more = `${OPEN_TEXT}\ntheorem other_t : 2 = 2 := by\n  sorry\n`;
    expect(scan(OPEN_FILE, more, [GOAL]).map((f: { line: number }) => f.line)).toEqual([24]);
    // a marker in front of an unlisted theorem is refused
    const marked = OPEN_TEXT.replace('theorem demo_count', `${OPEN_GOAL_MARKER}\ntheorem demo_count`);
    expect(scan(OPEN_FILE, marked, [GOAL])[0].why).toMatch(/marks only a theorem/);
  });

  it('refuses `sorry` as a term, not as the name of an option', () => {
    expect(scan('x.lean', `${OPEN_GOAL_MARKER}\ntheorem t : True := trivial`, [])).toHaveLength(1);
    expect(scan('x.lean', 'theorem t : True := by exact sorry', [])).toHaveLength(1);
  });

  it('reads each line\'s declaration', () => {
    const owner = enclosing(OPEN_TEXT);
    expect(owner[OPEN_TEXT.split('\n').indexOf('  sorry')]).toBe('demo_sorted');
    expect(owner[OPEN_TEXT.split('\n').indexOf('end Demo')]).toBeNull();
  });

  it('accepts the committed shape and refuses a proved, unmarked, unnamed or missing goal', () => {
    const texts = new Map([[OPEN_FILE, OPEN_TEXT]]);
    expect(checkOpenGoals([GOAL], texts)).toEqual([]);
    const proved = new Map([[OPEN_FILE, OPEN_TEXT.replace('  sorry', '  rfl')]]);
    expect(checkOpenGoals([GOAL], proved).join()).toMatch(/proved .*delete its entry/);
    const unmarked = new Map([[OPEN_FILE, OPEN_TEXT.replace(`${OPEN_GOAL_MARKER}\n`, '')]]);
    expect(checkOpenGoals([GOAL], unmarked).join()).toMatch(/needs `set_option warn\.sorry false in`/);
    const silent = new Map([[OPEN_FILE, OPEN_TEXT.replace('- `demo_sorted`: an open goal.\n', '')]]);
    expect(checkOpenGoals([GOAL], silent).join()).toMatch(/"Not proved" list does not name/);
    const claimed = new Map([[OPEN_FILE, OPEN_TEXT.replace('- `demo_count`: it holds.', '- `demo_sorted`: claimed.')]]);
    expect(checkOpenGoals([GOAL], claimed).join()).toMatch(/"Proved" list cites the open goal/);
    expect(checkOpenGoals([{ ...GOAL, theorem: 'Demo.demo_gone' }], texts).join()).toMatch(/declares no `demo_gone`/);
    expect(checkOpenGoals([{ ...GOAL, file: 'algorithms/x/algorithm.lean' }], texts).join()).toMatch(/not a proof file/);
  });

  it('reads the list and refuses an entry without a file, theorem or reason, or one listed twice', () => {
    const ok = parseOpenGoals('version: 1\nopen:\n  - file: a.lean\n    theorem: A.t\n    reason: why\n');
    expect(ok).toEqual({ goals: [{ file: 'a.lean', theorem: 'A.t', reason: 'why' }], errors: [] });
    const bad = parseOpenGoals('open:\n  - file: a.lean\n    theorem: A.t\n  - file: a.lean\n    theorem: A.t\n    reason: r\n');
    expect(bad.errors.join()).toMatch(/no `reason`/);
    expect(bad.errors.join()).toMatch(/listed twice/);
    expect(parseOpenGoals('open: 3\n').errors).toEqual(['`open` is not a list']);
    expect(parseOpenGoals('').goals).toEqual([]);
  });

  it('lets sorryAx stand only behind a listed theorem, and refuses a listed one that is proved', () => {
    const decls = [
      { module: 'M', name: 'Demo.demo_sorted', axioms: ['propext', 'sorryAx'] },
      { module: 'M', name: 'Demo.demo_sorted.proof_1', axioms: ['sorryAx'] },
      { module: 'M', name: 'Demo.demo_count', axioms: ['propext'] },
      { module: 'M', name: 'Demo.uses_open', axioms: ['sorryAx'] },
      { module: 'M', name: 'Demo.native', axioms: ['Lean.ofReduceBool'] },
    ];
    expect(auditFindings(decls, [GOAL])).toEqual([
      'Demo.uses_open (M) uses sorryAx', 'Demo.native (M) uses Lean.ofReduceBool',
    ]);
    expect(auditFindings(decls, []).length).toBe(4);
    const proved = { ...GOAL, theorem: 'Demo.demo_count' };
    expect(auditFindings(decls.slice(2, 3), [proved])).toEqual(['Demo.demo_count: listed as an open goal, but it is proved: delete its entry']);
    expect(auditFindings([], [GOAL])).toEqual(['Demo.demo_sorted: listed as an open goal, but no module declares it']);
  });
});

group('the header', () => {
  it('reads the title, the lists and the theorems', () => {
    const d = describe('algorithms/demo/algorithm.lean', `${HEADER}theorem demo_holds : True := trivial\n`);
    expect(d.errors).toEqual([]);
    expect(d.title).toBe('Demo');
    expect(d.proved).toEqual(['`demo_holds`: it holds, on two lines.']);
    expect(d.notProved).toHaveLength(1);
    expect(d.theorems).toEqual(['demo_holds']);
  });

  it('refuses a file with no module docstring', () => {
    expect(describe('x.lean', 'theorem t : True := trivial\n').errors[0]).toMatch(/no leading module docstring/);
    expect(moduleDoc('def x := 1')).toBeNull();
  });

  it('refuses a header without a "Not proved" list, or one silent on the Rhai package', () => {
    const noNot = '/-!\n# T\n\nProved:\n- `t_t`: x\n-/\ntheorem t_t : True := trivial\n';
    expect(describe('x.lean', noNot).errors.join()).toMatch(/no "Not proved" list/);
    const silent = HEADER.replace('That `algorithm.rhai` computes `demo`.', 'Nothing else.');
    expect(describe('x.lean', `${silent}theorem demo_holds : True := trivial\n`).errors.join()).toMatch(/algorithm\.rhai/);
  });

  it('holds a proof about the runtime to naming the source it models', () => {
    const at = 'proofs/demo/proof.lean';
    const theorem = 'theorem demo_holds : True := trivial\n';
    expect(describe(at, `${HEADER}${theorem}`).errors.join()).toMatch(/how the source it models \(a \.rs or \.ts file\) relates/);
    for (const source of ['build.rs', 'src/flow/store.ts']) expect(describe(at, `${HEADER.replace('algorithm.rhai', source)}${theorem}`).errors).toEqual([]);
  });

  it('refuses a "Proved" list that cites a theorem the file does not declare', () => {
    const d = describe('x.lean', `${HEADER}theorem demo_renamed : True := trivial\n`);
    expect(d.errors).toEqual(['the "Proved" list cites `demo_holds`, which the file does not declare']);
  });

  it('lists theorems and lemmas, not definitions', () => {
    expect(theorems('def f := 1\ntheorem a_b : True := trivial\nprivate lemma c\' : True := trivial\n'))
      .toEqual(['a_b', "c'"]);
  });
});

group('names and pins', () => {
  it('names a proof module as Lake does, escaping a folder with a hyphen', () => {
    expect(moduleOf('algorithms/euclid-gcd/algorithm.lean')).toBe('algorithms.«euclid-gcd».algorithm');
    expect(moduleOf('algorithms/plain/algorithm.lean')).toBe('algorithms.plain.algorithm');
    expect(algorithmOf('algorithms/euclid-gcd/algorithm.lean')).toBe('euclid-gcd');
  });

  it('reads the pin and the running version, and refuses a pin that is not one release', () => {
    expect(pinnedVersion('leanprover/lean4:v4.36.0\n')).toBe('4.36.0');
    expect(pinnedVersion('stable')).toBeNull();
    expect(pinnedVersion('leanprover/lean4:nightly')).toBeNull();
    expect(runningVersion('Lean (version 4.36.0, arm64-apple-darwin24.6.0, commit 611c, Release)')).toBe('4.36.0');
    expect(runningVersion('Lean (version 4.27.0-rc1, x86_64)')).not.toBe('4.36.0');
  });

  it('allows only Lean\'s own three axioms', () => {
    expect([...ALLOWED_AXIOMS].sort()).toEqual(['Classical.choice', 'Quot.sound', 'propext']);
  });
});

group('a proof with no Rhai package beside it', () => {
  const at = 'algorithms/pathfinding-none/algorithm.lean';
  const says = (engine: string) => `/-!\n# Demo\n\nNot proved:\n- That ${engine} is this model.\n-/\n`;
  it('names an engine file that is there', () => {
    expect(modelErrors(ROOT, at, says('`scripts/lean.mjs`'))).toEqual([expect.stringContaining('names no engine file')]);
    expect(modelErrors(ROOT, at, 'theorem t : True := trivial')).toEqual([expect.stringContaining('names no engine file')]);
    expect(modelErrors(ROOT, at, says('`crates/nowhere/src/lib.rs`'))).toEqual([expect.stringContaining('which is not there')]);
    expect(modelErrors(ROOT, at, says('`crates/algoglyph-kernels/src/pathfinding/mod.rs`'))).toEqual([]);
  });
  it('is asked of no proof that has its package, and of none about the runtime', () => {
    expect(modelErrors(ROOT, 'algorithms/heapsort/algorithm.lean', '')).toEqual([]);
    expect(modelErrors(ROOT, 'proofs/rhai-format.lean', '')).toEqual([]);
  });
});

group('the repository', () => {
  it('pins one Lean release', () => {
    expect(pinnedVersion(readFileSync(join(ROOT, TOOLCHAIN_FILE), 'utf8'))).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('builds what discovery finds: the lakefile globs every proof root and makes warnings errors', () => {
    const raw = readFileSync(join(ROOT, 'lakefile.lean'), 'utf8');
    const lakefile = code(raw);
    expect(lakefile).toContain(`globs := #[${PROOF_ROOTS.map((d: string) => `Glob.submodules \`${d}`).join(', ')}]`);
    // a line of code (a comment line starts with --), its string argument as written
    expect(raw).toMatch(/^\s+moreLeanArgs := #\["-DwarningAsError=true"\]$/m);
    expect(lakefile).not.toMatch(/roots :=/);
  });

  it('has proofs, each beside its Rhai package or naming the source it models, clean and with a header', () => {
    const { goals, errors } = readOpenGoals(ROOT);
    expect(errors).toEqual([]);
    const all = proofs(ROOT, goals);
    const texts = new Map(all.map((p: { path: string }) => [p.path, readFileSync(join(ROOT, p.path), 'utf8')]));
    expect(checkOpenGoals(goals, texts)).toEqual([]);
    expect(all.length).toBeGreaterThan(0);
    expect(all.map((p: { path: string }) => p.path)).toEqual(discover(ROOT));
    for (const p of all) {
      expect(p.errors).toEqual([]);
      expect(p.theorems.length).toBeGreaterThan(0);
      expect(scan(p.path, texts.get(p.path), goals)).toEqual([]);
      if (p.path.startsWith('proofs/')) {
        expect([`proofs/${p.id}/proof.lean`, `proofs/${p.id}.lean`]).toContain(p.path);
        // every source the header names is there
        const named = [...(moduleDoc(texts.get(p.path)) ?? '').matchAll(/`((?:crates|src)\/[\w./-]+\.(?:rs|ts))`/g)].map((m) => m[1]);
        expect(named.length).toBeGreaterThan(0);
        for (const file of named) expect(existsSync(join(ROOT, file)), file).toBe(true);
        continue;
      }
      // algorithm.lean, or the case theorems a contract derives from cases.json (ADR 0032)
      expect([`algorithms/${p.id}/algorithm.lean`, `algorithms/${p.id}/cases.lean`]).toContain(p.path);
      const rhai = join(ROOT, 'algorithms', p.id, 'algorithm.rhai');
      // an algorithm that still owes its package names the engine instead (modelErrors, in p.errors)
      if (existsSync(rhai)) expect(readFileSync(rhai, 'utf8')).toContain(`entry: "${p.id}"`);
    }
  });
});

group('an audit that ended badly', () => {
  it('says what stopped it, and leaves the axioms it had printed out', () => {
    const stdout = 'AXIOMS\tm\tn\tpropext\nunknown module';
    expect(auditFailure({ status: null, signal: 'SIGTERM', error: new Error('spawnSync lake ENOBUFS'), stdout, stderr: '' }))
      .toBe('spawnSync lake ENOBUFS\nunknown module');
    expect(auditFailure({ status: null, signal: 'SIGKILL', stdout: null, stderr: null })).toBe('stopped by SIGKILL');
    expect(auditFailure({ status: 1, signal: null, stdout: '', stderr: 'no such file' })).toBe('exit 1\nno such file');
  });

  it('is given room for a line a declaration', () => {
    expect(readFileSync(join(ROOT, 'scripts/lean.mjs'), 'utf8')).toMatch(/maxBuffer: 1 << 28/);
  });
});
