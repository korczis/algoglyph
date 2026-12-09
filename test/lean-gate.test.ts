// The Lean 4 gate's reading of the proofs (scripts/lib/lean.mjs, rule project.lean-proofs): each
// check by a refused and an allowed case, and the repository's own proofs read clean. Lean itself
// runs in `node scripts/lean.mjs` (verify, CI), whose negative control plants a sorry in a copy.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe as group, expect, it } from 'vitest';
import {
  ALLOWED_AXIOMS, algorithmOf, code, describe, discover, moduleDoc, moduleOf, pinnedVersion, proofs,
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

group('the repository', () => {
  it('pins one Lean release', () => {
    expect(pinnedVersion(readFileSync(join(ROOT, TOOLCHAIN_FILE), 'utf8'))).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('builds what discovery finds: the lakefile globs algorithms/ and makes warnings errors', () => {
    const raw = readFileSync(join(ROOT, 'lakefile.lean'), 'utf8');
    const lakefile = code(raw);
    expect(lakefile).toMatch(/globs := #\[Glob\.submodules `algorithms\]/);
    // a line of code (a comment line starts with --), its string argument as written
    expect(raw).toMatch(/^\s+moreLeanArgs := #\["-DwarningAsError=true"\]$/m);
    expect(lakefile).not.toMatch(/roots :=/);
  });

  it('has proofs, each in an algorithm folder beside its Rhai package, clean and with a header', () => {
    const all = proofs(ROOT);
    expect(all.length).toBeGreaterThan(0);
    expect(all.map((p: { path: string }) => p.path)).toEqual(discover(ROOT));
    for (const p of all) {
      expect(p.path).toBe(`algorithms/${p.id}/algorithm.lean`);
      expect(readFileSync(join(ROOT, 'algorithms', p.id, 'algorithm.rhai'), 'utf8')).toContain(`entry: "${p.id}"`);
      expect(p.errors).toEqual([]);
      expect(p.theorems.length).toBeGreaterThan(0);
      expect(scan(p.path, readFileSync(join(ROOT, p.path), 'utf8'))).toEqual([]);
    }
  });
});
