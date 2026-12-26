#!/usr/bin/env node
// Every line of the Rust sources listed in COVERED ran in their own tests. A line that did not is
// refused by file and number; there is no list of exemptions, so an unreachable line is deleted.
//
//   node scripts/rust-coverage.mjs                     run the tests under cargo llvm-cov and judge
//   node scripts/rust-coverage.mjs --lcov <file>       judge a reading made before
//   node scripts/rust-coverage.mjs --negative-control  a line that never ran, a file with no reading
//                                                      and an empty reading are each refused
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DSP = 'crates/algoglyph-kernels/src/dsp';
/** A folder's sources or one file, and the files that hold no shipped code. */
const COVERED = [`${DSP}/modem`, `${DSP}/capability/modulation.rs`];
const TEST_CODE = [`${DSP}/modem/bench.rs`, `${DSP}/modem/mod.rs`];

/** The lines of each file of an LCOV text with their counts; two readings of a line add up. */
export function read(lcov, root) {
  const files = new Map();
  let lines = null;
  for (const row of lcov.split('\n')) {
    if (row.startsWith('SF:')) {
      const file = relative(root, row.slice(3));
      if (!files.has(file)) files.set(file, new Map());
      lines = files.get(file);
    } else if (row.startsWith('DA:')) {
      const [line, count] = row.slice(3).split(',').map(Number);
      lines.set(line, (lines.get(line) ?? 0) + count);
    }
  }
  return files;
}

/** The first line of a source's tests, which stand last in it; what follows is not shipped. */
export function shipped(text) {
  const at = text.split('\n').indexOf('#[cfg(test)]');
  return at < 0 ? Infinity : at + 1;
}

/** What is refused: `expected` files with no reading, and lines before `end(file)` that never ran. */
export function judge(files, expected, end = () => Infinity) {
  const refused = [];
  for (const file of expected) {
    const lines = files.get(file);
    if (!lines?.size) { refused.push(`${file}: no reading`); continue; }
    const cold = [...lines].filter(([l, n]) => n === 0 && l < end(file)).map(([l]) => l).sort((a, b) => a - b);
    for (const line of cold) refused.push(`${file}:${line}: no test ran this line`);
  }
  return refused;
}

function sources() {
  return COVERED.flatMap((p) => (p.endsWith('.rs') ? [p] : readdirSync(join(ROOT, p)).filter((f) => f.endsWith('.rs')).map((f) => `${p}/${f}`)))
    .filter((f) => !TEST_CODE.includes(f));
}

function measure() {
  const dir = mkdtempSync(join(tmpdir(), 'algoglyph-rust-coverage-'));
  try {
    const out = join(dir, 'lcov.info');
    const r = spawnSync('cargo', ['llvm-cov', '--quiet', '--lcov', '--output-path', out, '-p', 'algoglyph-kernels', '--locked',
      '--no-default-features', '--features', 'dsp-capability', '--lib', '--', 'modem', 'modulation'],
    { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit'], env: { CARGO_PROFILE_TEST_OPT_LEVEL: '2', ...process.env } });
    if (r.error || r.status !== 0) {
      console.error(`rust-coverage: cargo llvm-cov did not finish (${r.error?.message ?? `exit ${r.status}`}); it is installed with \`cargo install cargo-llvm-cov --locked\``);
      process.exit(2);
    }
    return readFileSync(out, 'utf8');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function control() {
  const lcov = (n) => `SF:/r/a.rs\nDA:1,4\nDA:2,${n}\nend_of_record\n`;
  const cases = [
    ['a reading in which every line ran passes', judge(read(lcov(1), '/r'), ['a.rs']), []],
    ['a line that never ran is refused', judge(read(lcov(0), '/r'), ['a.rs']), ['a.rs:2: no test ran this line']],
    ['a line another build of the file ran counts', judge(read(lcov(0) + lcov(3), '/r'), ['a.rs']), []],
    ['a line of the tests themselves is not judged', judge(read(lcov(0), '/r'), ['a.rs'], () => shipped('fn a() {}\n#[cfg(test)]\nmod t {}')), []],
    ['a line before the tests is', judge(read(lcov(0), '/r'), ['a.rs'], () => shipped('a\nb\n#[cfg(test)]')), ['a.rs:2: no test ran this line']],
    ['a file with no reading is refused', judge(read(lcov(1), '/r'), ['a.rs', 'b.rs']), ['b.rs: no reading']],
    ['an empty reading is refused', judge(read('', '/r'), ['a.rs']), ['a.rs: no reading']],
  ];
  const wrong = cases.filter(([, got, want]) => JSON.stringify(got) !== JSON.stringify(want));
  for (const [what] of cases) console.log(`rust-coverage: ${wrong.some(([w]) => w === what) ? 'WRONG' : 'ok'}: ${what}`);
  process.exit(wrong.length ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args[0] === '--negative-control') control();
  const files = read(args[0] === '--lcov' ? readFileSync(args[1], 'utf8') : measure(), ROOT);
  const expected = sources();
  const refused = judge(files, expected, (f) => shipped(readFileSync(join(ROOT, f), 'utf8')));
  for (const r of refused) console.error(`rust-coverage: refused: ${r}`);
  const lines = expected.reduce((n, f) => n + (files.get(f)?.size ?? 0), 0);
  console.log(`rust-coverage: ${expected.length} file(s), ${lines} line(s), ${refused.length} refused`);
  process.exit(refused.length ? 1 : 0);
}
