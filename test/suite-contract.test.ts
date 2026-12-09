// The suite's own contract: correctness tests are not judged on wall-clock time. The global
// `testTimeout` (vite.config.ts) is sized for a loaded shared runner; a test that sets a shorter
// limit of its own judges the machine, not the code. A quantum integrator test with its own 20 s
// limit took 24.5 s on the x86 runner and failed a deploy (Pages run 43142783431) though its
// physics passed. Time budgets belong to test/budget/, which measures CPU time.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../src/core/catalogue';

const config = readFileSync('vite.config.ts', 'utf8');
const global = Number(/testTimeout:\s*([0-9_]+)/.exec(config)?.[1].replace(/_/g, ''));
// this file's own fixtures are examples of what it refuses
const files = readdirSync('test').filter((f) => f.endsWith('.ts') && f !== 'suite-contract.test.ts');

/** Per-test limits a file sets: `}, 20000);` closing an `it`, or `{ timeout: 20000 }`. */
export function ownLimits(source: string): number[] {
  const out: number[] = [];
  for (const m of source.matchAll(/^\s*\}, ([0-9_]+)\);\s*$/gm)) out.push(Number(m[1].replace(/_/g, '')));
  for (const m of source.matchAll(/\btimeout:\s*([0-9_]+)/g)) out.push(Number(m[1].replace(/_/g, '')));
  return out;
}

// The Rust tests follow the same contract: a time bound there only guards against a hang. A 1 s
// bound on a Rhai refusal failed a deploy at 2.4 s on the x86 runner (Pages run 43147327731).
const HANG_GUARD_S = 30;
const rustTests = readdirSync('crates').flatMap((c) => {
  const dir = join('crates', c, 'tests');
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.rs')).map((f) => join(dir, f)) : [];
});

const CLOCK = /\b(?:performance\.now|Date\.now)\(\)/;
/** `name` as an identifier of its own: not a longer name, not a property (`x.name`). */
const ident = (name: string) => new RegExp(`(?<![\\w$.])${name.replace(/\$/g, '\\$')}(?![\\w$])`);

/** Where the block that encloses `at` closes: the first `}` that takes the depth below `at`'s. */
function blockEnd(source: string, at: number): number {
  let depth = 0;
  for (let i = at; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth < 0) return i;
  }
  return source.length;
}

/**
 * Variables that hold a wall-clock reading, each with the span it is visible in (from its
 * assignment to the end of its block): assigned from performance.now() or Date.now(), or from
 * another such variable in its span (`const s = performance.now() - t0;`, `const ms = s * 1e3;`).
 */
export function clockVariables(source: string): { name: string; from: number; to: number }[] {
  // `name = rhs` up to the statement's end; `==`, `=>`, `<=`, `!==` are not assignments
  const assigns = [...source.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*=(?![=>])([^;\n]*)/g)]
    .map((m) => ({ name: m[1], rhs: m[2], from: m.index, to: blockEnd(source, m.index) }));
  const held: typeof assigns = [];
  const reads = (text: string, at: number) =>
    CLOCK.test(text) || held.some((v) => at >= v.from && at < v.to && ident(v.name).test(text));
  for (let grew = true; grew;) {
    grew = false;
    for (const a of assigns) {
      if (held.includes(a) || !reads(a.rhs, a.from)) continue;
      held.push(a);
      grew = true;
    }
  }
  return held.map(({ name, from, to }) => ({ name, from, to }));
}

/**
 * Assertions that read the wall clock inside expect(): performance.now() or Date.now() directly,
 * or through a variable that holds a reading where the assertion sees it (#49:
 * `const s = performance.now() - t; expect(s).toBeLessThan(20_000);`).
 */
export function wallClockAsserts(source: string): number {
  const held = clockVariables(source);
  return [...source.matchAll(/expect\(([^;]*)/g)].filter((m) => CLOCK.test(m[1])
    || held.some((v) => m.index >= v.from && m.index < v.to && ident(v.name).test(m[1]))).length;
}

/** Wall-clock bounds a Rust test sets, in seconds. */
export function rustBounds(source: string): number[] {
  const out: number[] = [];
  for (const m of source.matchAll(/Duration::from_secs\(([0-9_]+)\)/g)) out.push(Number(m[1].replace(/_/g, '')));
  for (const m of source.matchAll(/Duration::from_millis\(([0-9_]+)\)/g)) out.push(Number(m[1].replace(/_/g, '')) / 1000);
  return out;
}

describe('the test suite', () => {
  it('runs the budget gate in one file per wing, plus the labs, each in a process of its own', () => {
    // one long budget process judged a lab after ~1100 other checks and failed it on accumulated
    // state that it passed alone; the files are the catalogue's wings, derived, never chosen
    const wings = [...new Set(ENTRIES.filter((e) => e.status === 'live').map((e) => e.path[0]))].sort();
    const files = readdirSync('test/budget').filter((f) => f.endsWith('.test.ts')).map((f) => f.replace('.test.ts', '')).sort();
    expect(files).toEqual([...wings, 'labs'].sort());
  });

  it('drives the pacing contract in one file per wing, plus the labs, each in a process of its own', () => {
    const wings = [...new Set(ENTRIES.filter((e) => e.status === 'live').map((e) => e.path[0]))].sort();
    const files = readdirSync('test/pacing').filter((f) => f.endsWith('.test.ts')).map((f) => f.replace('.test.ts', '')).sort();
    expect(files).toEqual([...wings, 'labs'].sort());
  });

  it('finds a short Rust bound when one is set', () => {
    expect(rustBounds('if took >= Duration::from_secs(1) {')).toEqual([1]);
    expect(rustBounds('Duration::from_millis(500)')).toEqual([0.5]);
  });

  for (const f of rustTests) {
    it(`${f} bounds time only as a hang guard (at least ${HANG_GUARD_S} s)`, () => {
      const short = rustBounds(readFileSync(f, 'utf8')).filter((s) => s < HANG_GUARD_S);
      expect(short, `${f}: a time bound guards a hang, never a speed`).toEqual([]);
    });
  }

  it('has a global test timeout', () => {
    expect(global).toBeGreaterThan(0);
  });

  it('finds a shorter per-test limit when one is set', () => {
    expect(ownLimits("  it('x', () => {\n  }, 20000);\n")).toEqual([20000]);
    expect(ownLimits("it('x', { timeout: 5_000 }, () => {});")).toEqual([5000]);
    expect(ownLimits('    const run = drive(plate, { speed: 2000 }, 600);')).toEqual([]);
  });

  it('finds a wall-clock reading inside an assertion', () => {
    expect(wallClockAsserts('expect(performance.now() - t0).toBeLessThan(5);')).toBe(1);
    expect(wallClockAsserts('while (performance.now() < stop) {')).toBe(0);
  });

  it('finds a wall-clock reading that reaches an assertion through a variable (#49)', () => {
    // the shape complex-limits and kinematics-graphs carried, which the detector passed
    const issue = 'const t = performance.now();\nrun();\nconst s = performance.now() - t;\nexpect(s).toBeLessThan(20_000);\n';
    expect(clockVariables(issue).map((v) => v.name)).toEqual(['t', 's']);
    expect(wallClockAsserts(issue)).toBe(1);
    // through a chain of variables, from Date.now, and by plain reassignment
    expect(wallClockAsserts('const ms = Date.now() - start;\nconst sec = ms / 1000;\nexpect(sec < 5).toBe(true);')).toBe(1);
    expect(wallClockAsserts('let took;\ntook = performance.now() - t0;\nexpect(took).toBeLessThan(5);')).toBe(1);
    // legitimate: a reading that only ends a loop, and an assertion on what the loop computed
    const loop = 'const stop = performance.now() + 50;\nlet steps = 0;\n'
      + 'while (performance.now() < stop) steps += 1;\nexpect(steps).toBeGreaterThan(0);\n';
    expect(wallClockAsserts(loop)).toBe(0);
    // a longer name, a property and a comparison are not the variable
    const near = 'const s = performance.now();\nconst t = plate.s;\nexpect(states).toBe(1);\nexpect(plate.s).toBe(t);\nif (a == s) {}\n';
    expect(wallClockAsserts(near)).toBe(0);
    // a reading is seen only in its own block: another test's `s` is another variable
    const scoped = "it('a', () => {\n  const s = performance.now() - t;\n});\nit('b', () => {\n  const s = shape();\n  expect(s.radius).toBe(1);\n});\n";
    expect(wallClockAsserts(scoped)).toBe(0);
    expect(wallClockAsserts(scoped.replace('});\nit(', '  expect(s).toBeLessThan(5);\n});\nit('))).toBe(1);
  });

  for (const f of files.filter((x) => x !== 'budget.test.ts')) {
    it(`${f} leaves frame times to the budget gate`, () => {
      // a frame budget judged outside test/budget/ has none of its calibration or headroom:
      // two such checks failed deploys on a loaded runner (42.2 ms against a raw 40, run 43173408443)
      expect(/\bframe_ms\b/.test(readFileSync(join('test', f), 'utf8')), f).toBe(false);
    });
    it(`${f} asserts nothing about wall-clock time`, () => {
      // a wall-clock reading may end a loop, never decide a test: budgets are CPU time
      expect(wallClockAsserts(readFileSync(join('test', f), 'utf8')), f).toBe(0);
    });
  }

  for (const f of files) {
    it(`${f} sets no per-test limit shorter than the global ${global} ms`, () => {
      const short = ownLimits(readFileSync(join('test', f), 'utf8')).filter((ms) => ms < global);
      expect(short, `${f}: drop the limit; the global testTimeout applies`).toEqual([]);
    });
  }
});
