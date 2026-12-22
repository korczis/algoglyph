#!/usr/bin/env node
// Is a persistent index worth building for exact masked-landmark queries, or is a flat scan enough?
// The measurement behind .ai/repo/knowledge/curated/pose-retrieval-evidence.md. It times the five
// searches of test/support/pose-search.ts on a seeded synthetic gallery and compares every answer
// with an exhaustive scan written here; a different answer ends the run with exit 1.
//
// Queries come from another seed than the gallery: none is taken from it.
// Each round times every method on every query in turn, so a burst of other load falls on all of
// them; the table gives the median round, and the lowest and highest round in brackets. The
// clock measures the machine as it is: read the ratios first, and run it more than once. The
// intersection of every tree is left out above 100000 rows, where it has long lost.
// Node 22.18 or later, which strips the types of the module it imports.
//
//   node scripts/pose-retrieval-bench.mjs [--sizes 1000,10000,100000,1000000] [--rounds 5]
//                                         [--queries 30] [--seed 1] [--json]
import { cpus, loadavg } from 'node:os';
import { performance } from 'node:perf_hooks';
import { mulberry32 } from '../src/core/random.ts';
import * as S from '../test/support/pose-search.ts';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SIZES = opt('--sizes', '1000,10000,100000,1000000').split(',').map(Number);
const ROUNDS = Number(opt('--rounds', 5));
const QUERIES = Number(opt('--queries', 30));
const SEED = Number(opt('--seed', 1));
if (![...SIZES, ROUNDS, QUERIES].every((v) => Number.isInteger(v) && v > 0) || !Number.isInteger(SEED)) {
  console.error('sizes, rounds and queries are positive integers, the seed an integer');
  process.exit(2);
}

const { leftArm, leftLeg, rightArm, rightLeg } = S.LIMBS;
const MASKS = {
  'all 12 seen': [],
  'one arm hidden': leftArm,
  'arm and leg hidden': [...leftArm, ...leftLeg],
  'one wrist seen': [0, 1, ...leftLeg, ...rightArm, ...rightLeg],
};
const RADII = [16, 64]; // of a torso of 256 units
const FRAME = 1000 / 60; // ms: one query per displayed frame is the most a live view asks for

const median = (v) => v.toSorted((a, b) => a - b)[v.length >> 1];
const at = (v, p) => v.toSorted((a, b) => a - b)[Math.min(v.length - 1, Math.floor(p * v.length))];
const timed = (fn) => { const t = performance.now(); const value = fn(); return { value, ms: performance.now() - t }; };

/** The definition D(row, query) <= r, spelled out and shared with none of the searches. */
function exhaustive(g, q, visible, r) {
  const ids = [];
  for (let id = 0; id < g.n; id++) {
    let d = 0;
    for (const s of visible) for (const c of [2 * s, 2 * s + 1]) d = Math.max(d, Math.abs(g.xy[2 * id * g.slots + c] - q[c]));
    if (d <= r) ids.push(id);
  }
  return ids.join();
}

const started = performance.now();
const load = loadavg()[0];
const results = { builds: [], queries: [] };
let compared = 0;

for (const n of SIZES) {
  const g = S.stickFigures(n, mulberry32(SEED));
  const pool = S.stickFigures(300 * QUERIES, mulberry32(SEED + 1));
  const queries = Array.from({ length: QUERIES }, (_, i) => {
    const row = 300 * i + (37 * i) % 300;
    return pool.xy.slice(2 * row * g.slots, 2 * (row + 1) * g.slots);
  });
  // three builds each, the middle one reported; the two tree searches share their trees
  const make = { 'flat, by row': () => S.flatRows(g), 'flat, by column': () => S.flatColumns(g), 'sorted axes, shortest': () => S.sortedAxes(g) };
  const searches = [];
  const built = (name, runs, bytes) => results.builds.push({ n, name, bytes, ms: median(runs), min: Math.min(...runs), max: Math.max(...runs) });
  for (const [name, fn] of Object.entries(make)) {
    const runs = [1, 2, 3].map(() => timed(fn));
    searches.push(runs[2].value);
    built(name, runs.map((x) => x.ms), runs[2].value.bytes);
  }
  const plants = [1, 2, 3].map(() => timed(() => S.plantAll(g)));
  for (const fn of n > 100000 ? [S.treeThenRows] : [S.treesIntersected, S.treeThenRows]) {
    const s = fn(g, plants[2].value);
    searches.push(s);
    built(s.name, plants.map((x) => x.ms), s.bytes);
  }
  const inner = Math.max(1, Math.round(20000 / n)); // a call long enough for the clock
  for (const [mask, hidden] of Object.entries(MASKS)) {
    const visible = S.OUTWARD_FIRST.filter((s) => !hidden.includes(s));
    for (const r of RADII) {
      const truth = queries.map((q) => exhaustive(g, q, visible, r));
      const hits = truth.map((t) => (t ? t.split(',').length : 0));
      const verified = searches.map((s) => queries.map((q, i) => {
        const answer = s.query(q, visible, r).sort((a, b) => a - b).join();
        compared++;
        if (answer !== truth[i]) {
          console.error(`${s.name} differs from the exhaustive scan: n ${n}, ${mask}, r ${r}, query ${i}`);
          process.exit(1);
        }
        return s.verified;
      }));
      const rounds = searches.map(() => []);
      for (let k = 0; k < ROUNDS; k++) {
        const ms = searches.map(() => []);
        queries.forEach((q, i) => searches.forEach((_, j) => {
          const m = (i + j + k) % searches.length; // no method always runs first or after the same one
          const t = performance.now();
          for (let c = 0; c < inner; c++) searches[m].query(q, visible, r);
          ms[m].push((performance.now() - t) / inner);
        }));
        ms.forEach((v, m) => rounds[m].push({ p50: at(v, 0.5), p95: at(v, 0.95), mean: v.reduce((a, b) => a + b) / v.length }));
      }
      searches.forEach((s, m) => {
        const of = (k) => { const v = rounds[m].map((x) => x[k]); return { ms: median(v), min: Math.min(...v), max: Math.max(...v) }; };
        results.queries.push({ n, mask, r, name: s.name, hits: median(hits), verified: median(verified[m]), p50: of('p50'), p95: of('p95'), mean: of('mean') });
      });
    }
  }
}

// What an index buys: per size, over the cases, against the flat scan that needs no memory
const flat = results.queries.filter((q) => q.name === 'flat, by row');
results.summary = results.builds.filter((b) => b.name !== 'flat, by row').map((b) => {
  const cases = results.queries.filter((q) => q.n === b.n && q.name === b.name);
  const pairs = cases.map((q) => [flat.find((f) => f.n === q.n && f.mask === q.mask && f.r === q.r), q]);
  const speedup = pairs.map(([f, q]) => f.mean.ms / q.mean.ms);
  const repay = pairs.map(([f, q]) => (f.mean.ms > q.mean.ms ? Math.ceil(b.ms / (f.mean.ms - q.mean.ms)) : Infinity));
  return { n: b.n, name: b.name, speedup: [Math.min(...speedup), median(speedup), Math.max(...speedup)],
    repay: [Math.min(...repay), median(repay), Math.max(...repay)] };
});
const largest = Math.max(...SIZES);
const slowest = Math.max(...flat.filter((q) => q.n === largest).map((q) => q.p95.ms));
results.flat = { rows: largest, slowestP95ms: slowest, frameMs: FRAME, rowsInAFrame: Math.round(largest * FRAME / slowest) };

const machine = { cpu: cpus()[0].model, cores: cpus().length, node: process.version, date: new Date().toISOString().slice(0, 10),
  load: [load, loadavg()[0]], seconds: (performance.now() - started) / 1000, seed: SEED, rounds: ROUNDS, queriesPerCase: QUERIES, answersCompared: compared };
if (args.includes('--json')) {
  console.log(JSON.stringify({ machine, ...results }, null, 1));
} else {
  const ms = (x) => (x >= 100 ? x.toFixed(0) : x.toPrecision(2));
  const cell = (x) => `${ms(x.ms)} [${ms(x.min)}-${ms(x.max)}]`;
  console.log(`${machine.cpu}, ${machine.cores} cores, node ${machine.node}, ${machine.date}, load ${machine.load.map((x) => x.toFixed(0)).join(' to ')}`);
  console.log(`seed ${SEED}, ${QUERIES} queries a case, ${ROUNDS} rounds; milliseconds: median round [lowest-highest]`);
  console.log('\n| rows | method | build ms | extra MB |\n|---|---|---|---|');
  for (const b of results.builds) console.log(`| ${b.n} | ${b.name} | ${cell(b)} | ${(b.bytes / 1e6).toFixed(1)} |`);
  console.log('\n| rows | seen | r | method | hits | verified | p50 | p95 |\n|---|---|---|---|---|---|---|---|');
  for (const q of results.queries) console.log(`| ${q.n} | ${q.mask} | ${q.r} | ${q.name} | ${q.hits} | ${q.verified} | ${cell(q.p50)} | ${cell(q.p95)} |`);
  console.log('\n| rows | method | mean speedup over flat, by row: worst, median, best case | queries that repay the build: best, median, worst case |\n|---|---|---|---|');
  for (const x of results.summary) console.log(`| ${x.n} | ${x.name} | ${x.speedup.map((v) => v.toPrecision(2)).join(', ')} | ${x.repay.map((v) => (v === Infinity ? 'never' : v)).join(', ')} |`);
  console.log(`\nflat, by row: slowest p95 ${ms(slowest)} ms at ${largest} rows; in proportion, one frame (${FRAME.toFixed(1)} ms) holds ${results.flat.rowsInAFrame} rows`);
  console.log(`${compared} answers equal to the exhaustive scan, ${machine.seconds.toFixed(0)} s`);
}
