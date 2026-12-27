// Mathlib for the proofs (scripts/lib/mathlib.mjs, rule project.lean-uses-mathlib): the pin, the
// imports and the shared store, on throwaway folders and a local repository; nothing is downloaded.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { fetchPackage, linkPackages, MANIFEST, mathlibFindings, mathlibImports, pinnedPackages, prepareMathlib, storeOf } from '../scripts/lib/mathlib.mjs';

const ROOT = resolve(__dirname, '..');
const REV = 'a'.repeat(40);
const pin = (over = {}) => ({ name: 'mathlib', url: 'x', rev: REV, inputRev: 'v4.36.0', ...over });
const folder = () => mkdtempSync(join(tmpdir(), 'lean-mathlib-'));

describe('the pin and the imports', () => {
  it('reads each imported module once', () => {
    expect(mathlibImports(['import Mathlib.B\nimport Std\n', 'import Mathlib.A\nimport Mathlib.B\n-- import Mathlib.C\n'])).toEqual(['Mathlib.A', 'Mathlib.B']);
  });
  it('refuses another release, a missing pin, a branch for a commit and the whole library', () => {
    expect(mathlibFindings([pin()], ['Mathlib.A'], '4.36.0')).toEqual([]);
    expect(mathlibFindings([pin()], [], '4.37.1')).toEqual([expect.stringContaining('use the release v4.37.1')]);
    expect(mathlibFindings([], [], '4.36.0')).toEqual([expect.stringContaining('pins no mathlib')]);
    expect(mathlibFindings([pin({ rev: 'main' })], [], '4.36.0')).toEqual([expect.stringContaining('to no commit')]);
    expect(mathlibFindings([pin()], ['Mathlib'], '4.36.0')).toEqual([expect.stringContaining('whole library')]);
  });
  it('holds in this repository', () => {
    const lean = readFileSync(join(ROOT, 'lean-toolchain'), 'utf8').trim().split(':v')[1];
    expect(mathlibFindings(pinnedPackages(readFileSync(join(ROOT, MANIFEST), 'utf8')), [], lean)).toEqual([]);
    expect(readFileSync(join(ROOT, 'lakefile.lean'), 'utf8')).toContain(`mathlib4" @ "v${lean}"`);
  });
});

describe('the store', () => {
  it('is one folder per release, where the environment says', () => {
    expect(storeOf('v1', { LEAN_PACKAGE_STORE: '/s' })).toBe('/s/v1/packages');
    expect(storeOf('v1', {})).toMatch(/\.cache\/algoglyph-lean\/v1\/packages$/);
  });
  it('is linked, relinked, and never replaces packages Lake put there', () => {
    const root = folder();
    expect(linkPackages(root, join(root, 'one'))).toBe(true);
    expect(linkPackages(root, join(root, 'two'))).toBe(true);
    expect(readlinkSync(join(root, '.lake/packages'))).toBe(join(root, 'two'));
    const own = folder();
    mkdirSync(join(own, '.lake/packages/mathlib'), { recursive: true });
    expect(linkPackages(own, join(own, 'store'))).toBe(false);
    expect(lstatSync(join(own, '.lake/packages')).isSymbolicLink()).toBe(false);
    for (const r of [root, own]) rmSync(r, { recursive: true });
  });
  it('fetches a package at its commit once, and says what it prepared', () => {
    const root = folder();
    const origin = join(root, 'origin');
    mkdirSync(origin);
    const git = (...a: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...a], { cwd: origin, encoding: 'utf8' }).trim();
    git('init', '-q');
    git('config', 'uploadpack.allowAnySHA1InWant', 'true');
    writeFileSync(join(origin, 'a.txt'), 'a');
    git('add', '.');
    git('commit', '-qm', 'x');
    const p = pin({ url: origin, rev: git('rev-parse', 'HEAD') });
    const store = join(root, 'store');
    mkdirSync(store);
    expect(fetchPackage(store, p)).toBe(true);
    expect(fetchPackage(store, p)).toBe(false);
    expect(existsSync(join(store, 'mathlib/a.txt'))).toBe(true);
    expect(() => fetchPackage(store, { ...p, rev: REV })).toThrow('git fetch');

    const before = process.env.LEAN_PACKAGE_STORE;
    process.env.LEAN_PACKAGE_STORE = join(root, 'shared');
    try {
      writeFileSync(join(root, MANIFEST), JSON.stringify({ packages: [p] }));
      const said: string[] = [];
      expect(prepareMathlib(root, ['theorem t : True := trivial'], (s: string) => said.push(s))).toMatchObject({ release: 'v4.36.0', imports: [], fetched: ['mathlib'] });
      expect(said[0]).toContain('fetched mathlib');
    } finally {
      if (before === undefined) delete process.env.LEAN_PACKAGE_STORE;
      else process.env.LEAN_PACKAGE_STORE = before;
    }
    rmSync(root, { recursive: true });
  });
});
