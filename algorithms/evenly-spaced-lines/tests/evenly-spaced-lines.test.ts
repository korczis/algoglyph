// Evenly spaced lines against references of its own: the cases proved in Lean, waveglass's file of cases, random
// bands against the oracle, planted mutations it must name, how often chance makes a row, the trace's view, and the
// plate, which follows the lines of a spectrum look by look.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { linesNeeded, offPlace, placeOf, searchRows } from '../../../src/contract/evenly-spaced-lines.mjs';
import { view } from '../../../src/contract/views/rows-so-far';
import { mulberry32 } from '../../../src/core/random';
import { Meter, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { bareBins, chance, Follower, kernel, off, READINGS, search, type Look } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'evenly-spaced-lines';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Req = { lines: number[]; tolerance: number; rasters: number[] };
type Step = { from: number; to: number; spacing: number; start: number; at: number[] };
type Out = { spacing: number; start: number; places: number; at: number[]; steps: Step[] };
type Case = { id: string; input: Req; expect: Omit<Out, 'steps'> };
const cases = JSON.parse(text('cases.json')).cases as Case[];
/** waveglass's own file of cases, which the kernel in Rust answers too. */
interface Air { what: string; looks: number; lines: [number, number, number, number][]; floors?: number[]; skip: number[]; rasters: number[]; anyWidth?: boolean; rows: [number, number, number[]][] }
const shared = JSON.parse(text('../../crates/algoglyph-kernels/fixtures/even-row-cases.json')) as
  { find: { what: string; xs: number[]; tol: number; rasters: number[]; row: { spacing: number; at: number[] } | null }[]; airs: Air[] };
const oracle = ORACLES['every-pair-and-every-count'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: Req) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX = cases[0].input;
const ROW: Req = { lines: [0, 96000, 192000, 288000, 480000], tolerance: 3000, rasters: [] };
const ascending = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b);
const rowsOf = (rows: { spacing: number; start: number; at: number[] }[]) => rows.map(({ spacing, start, at }) => ({ spacing, start, at }));
/** Lines whose spacing changes on the way, so that a straight line can lose some of them or all. */
function bent(rnd: () => number): Req {
  const any = (n: number) => Math.floor(n * rnd()), tolerance = 1 + any(6), d = tolerance * (12 + any(20)), count = 10 + any(10), turn = any(count), bend = any(2 * tolerance + 1) - tolerance;
  const row = Array.from({ length: count }, (_, k) => k * d + Math.max(0, k - turn) * bend), others = Array.from({ length: any(4) }, () => any((count + 1) * d) - any(4 * d));
  return { lines: ascending([...row, ...others]), tolerance, rasters: [] };
}
/** Fifteen lines and two strangers for which the second straight line leaves no line on a place. */
const EMPTIED = cases.find((c) => c.id === 'nothing-left-after-the-second-line')!.input;
/** That request with its strangers moved and a few of its last lines left out. */
function emptied(rnd: () => number): Req {
  const [a, b, ...row] = EMPTIED.lines, move = (x: number) => x + Math.floor(31 * rnd()) - 15;
  return { ...EMPTIED, lines: ascending([move(a), move(b), ...row.slice(0, row.length - Math.floor(4 * rnd()))]) };
}
/** A row with some lines missing and all a little off, among others anywhere. */
function band(rnd: () => number, most: number): Req {
  const any = (n: number) => Math.floor(n * rnd()), tolerance = 500 + any(3500), d = tolerance * (8 + 30 * rnd()), count = 4 + any(10), low = any(3e8) - 1e8;
  const row = Array.from({ length: count }, (_, k) => Math.round(low + k * d + 1.1 * tolerance * (2 * rnd() - 1))).filter(() => rnd() < 0.9);
  const others = Array.from({ length: any(most) }, () => Math.round(rnd() < 0.3 && row.length ? row[any(row.length)] + tolerance * (2 * rnd() - 1) : low + (count + 1) * d * rnd()));
  return { lines: ascending([...row, ...others]), tolerance, rasters: rnd() < 0.3 ? [Math.round(Math.max(4 * tolerance, rnd() < 0.5 ? d : 5 * d * rnd()))] : [] };
}

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk finds the proved row and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/expected/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength((e.output as Out).steps.length);
    });
  }

  it('answers every case of waveglass as waveglass does, and so does the plate', async () => {
    expect(shared.find.length).toBeGreaterThan(10);
    for (const c of shared.find) {
      const out = (await onDisk({ lines: c.xs, tolerance: c.tol, rasters: c.rasters })).output as Out;
      expect(out.at.length ? { spacing: out.spacing, at: out.at } : null, c.what).toEqual(c.row);
      const mine = search(c.xs, c.tol, c.rasters).at(-1);
      expect(mine ? { spacing: mine.spacing, at: mine.at } : null, c.what).toEqual(c.row);
    }
  }, 60_000);

  it('agrees with the oracle on random bands, and so does the plate', async () => {
    const rnd = mulberry32(204);
    let rows = 0;
    for (let t = 0; t < 30; t++) {
      const q = band(rnd, 12), out = (await onDisk(q)).output as Out;
      expect(rowsOf(search(q.lines, q.tolerance, q.rasters))).toEqual(rowsOf(out.steps));
      rows += out.at.length ? 1 : 0;
    }
    expect(rows).toBeGreaterThan(8);
    expect(rows).toBeLessThan(30);
  }, 60_000);

  it('goes on where a straight line loses the lines, as the oracle and the plate do', async () => {
    const rnd = mulberry32(101);
    for (let t = 0; t < 150; t++) {
      const q = t % 2 ? bent(rnd) : emptied(rnd), out = (await onDisk(q)).output as Out;
      expect(rowsOf(search(q.lines, q.tolerance, q.rasters))).toEqual(rowsOf(out.steps));
    }
    // without the guard the script reads the first line of an empty row
    const open = mutate(text('algorithm.rhai'), [{ find: 'if row.at.len() < 5 { () } else { row }', replace: 'row' }]);
    const stopped = await judged(open, EMPTIED);
    expect(stopped.status).not.toBe('ok');
    expect(stopped.message).toMatch(/array is empty/);
  }, 60_000);

  it('the plate loses no hertz at the far ends of what may be asked', () => {
    // 39 lines, a few a hertz or two off: in doubles the products of the places lost one of them
    const found = search(Array.from({ length: 39 }, (_, k) => -1e10 + 510000000 * k + (k === 10 ? 2 : k > 11 && k < 28 ? 1 : 0)), 1, []).at(-1)!;
    expect([found.at.length, found.spacing, found.start]).toEqual([39, 510000000, -9999999999]);
    const rnd = mulberry32(39);
    let rows = 0;
    for (let t = 0; t < 400; t++) {
      const tolerance = t % 2 ? 1e6 : 1 + Math.floor(3 * rnd()), count = 20 + Math.floor(22 * rnd()), d = Math.floor((2e10 - 2 * tolerance) / count);
      const lines = ascending(Array.from({ length: count + 1 }, (_, k) => Math.round(-1e10 + tolerance + k * d + 1.05 * tolerance * (2 * rnd() - 1))).filter((x) => Math.abs(x) <= 1e10));
      const wanted = searchRows({ lines, tolerance, rasters: [] });
      expect(rowsOf(search(lines, tolerance, []))).toEqual(rowsOf(wanted.steps));
      rows += wanted.at.length ? 1 : 0;
    }
    expect(rows).toBeGreaterThan(200);
  }, 60_000);

  it('moved by any amount, the row is the same', async () => {
    const was = (await onDisk(EX)).output as Out;
    for (const by of [-149987500, 9e9]) {
      const now = (await onDisk({ ...EX, lines: EX.lines.map((x) => x + by) })).output as Out;
      expect(now).toEqual({ ...was, start: was.start + by, at: was.at.map((x) => x + by), steps: was.steps.map((s) => ({ ...s, from: s.from + by, to: s.to + by, start: s.start + by, at: s.at.map((x) => x + by) })) });
    }
  });

  it('marks no channels of a raster it is told of, and marks them when it is not', async () => {
    const lines = [0, 100000, 201000, 299000, 400000, 500000];
    expect(((await onDisk({ lines, tolerance: 2930, rasters: [25000] })).output as Out).at).toEqual([]);
    expect(((await onDisk({ lines, tolerance: 2930, rasters: [] })).output as Out).at).toEqual(lines);
  });

  it('strange lines can turn the answer to half the spacing, a stated limit', async () => {
    // seven places 96 kHz apart, and four strangers that stand halfway between
    const lines = ascending([...Array.from({ length: 7 }, (_, k) => 96000 * k), 48000, 144000, 240000, 336000]);
    expect(((await onDisk({ lines, tolerance: 2400, rasters: [] })).output as Out).spacing).toBe(48000);
  });

  it('a place counts once, however many lines stand on it', async () => {
    const q: Req = { lines: [1, 98, 99, 100, 498], tolerance: 2, rasters: [] };
    expect(((await onDisk(q)).output as Out).at).toEqual([]);
    // the same five lines counted one by one would pass for a row of five places out of five
    const said = oracle.judge(q, { spacing: 100, start: 0, at: q.lines, places: 5, steps: [] }, ['given-lines-near-even-places', 'enough-lines-few-gaps-no-channels']).violations;
    expect(said.map((v) => v.message)).toEqual([expect.stringMatching(/the line at 99 has no place of its own/), expect.stringMatching(/5 places, from the first line to the last there are 6/)]);
    expect(oracle.judge(q, { spacing: 100, start: 0, at: q.lines, places: 6, steps: [] }, ['enough-lines-few-gaps-no-channels']).violations[0].message).toMatch(/3 taken of 6 places/);
  });

  it.each<[string, number, Req]>([
    // a full list of lines, a wide tolerance and rasters just beside the spacing: guess after guess is followed to the end and refused
    ['the request a reader found that an earlier script could not answer', 0, { lines: [0, 12003, 23964, 36170, 47051, 59265, 71861, 83432, 96740, 107991, 119554, 132172, 144902, 155177, 156641, 167594, 180021, 192841, 203507, 215284, 227271, 239381, 251045, 263789, 276563, 287334, 300790, 312939, 323734, 335425, 347606, 358856, 372730, 384623, 396970, 406875, 420782, 431499, 431823, 443962, 456633, 467767], tolerance: 1000, rasters: [11997, 12003, 11995, 12005, 11999, 12001, 12000] }],
    ['the costliest one a search for such found', 11, { lines: [0, 12003, 12857, 23964, 36170, 47051, 59265, 71861, 83432, 96740, 107991, 119554, 132172, 144902, 155177, 156641, 167594, 180021, 192812, 192841, 203507, 215179, 227271, 239381, 251045, 263789, 276563, 287334, 300790, 311071, 337406, 347606, 358856, 372730, 384623, 396970, 406875, 420782, 431693, 431823, 456633, 467767], tolerance: 1000, rasters: [11997, 11871, 11995, 12126, 11999, 12479, 12000] }],
  ])('answers within the operations a page allows: %s', async (_, marked, costly) => {
    expect(costly.lines).toHaveLength(42);
    expect(((await onDisk(costly)).output as Out).at).toHaveLength(marked);
  });

  it('a longer row can be missed, a stated limit', async () => {
    const q: Req = { lines: [18000, 180000, 206000, 279000, 308000, 336000, 346000, 377000, 416000, 443000, 483000, 510000, 520000, 551000, 587000, 613000, 655000], tolerance: 3000, rasters: [] };
    expect(((await onDisk(q)).output as Out).at).toHaveLength(9);
    // these ten are a row by every rule too
    const at = [279000, 308000, 346000, 377000, 416000, 483000, 520000, 551000, 587000, 655000], longer = { spacing: 34465, start: 276429, at, places: 12, steps: [] };
    expect(oracle.judge(q, longer, ['given-lines-near-even-places', 'enough-lines-few-gaps-no-channels']).violations).toEqual([]);
    expect(oracle.judge(q, longer, ['best-row-of-the-search']).violations).toHaveLength(1);
  });

  it('chance: of 400 bands of 12 random lines none has a row, 2 have one without the rule on many lines, and 9 of 40,000', async () => {
    const rnd = mulberry32(1), flat = mutate(text('algorithm.rhai'), [{ find: 'max(5, 4 + (n + 5) / 6)', replace: '5' }]);
    const bands = Array.from({ length: 400 }, () => ({ lines: ascending(Array.from({ length: 12 }, () => Math.round(26e6 + 2e6 * rnd()))), tolerance: 2441, rasters: [10000, 12500, 25000, 100000] }));
    expect(bands.filter((q) => searchRows(q).at.length > 0)).toEqual([]);
    let loose = 0;
    for (const input of bands) {
      const r = await lab.ask({ op: 'eval', script: `${flat}\nrun(input).at.len()`, scope: { input } } as never) as unknown as { ok: boolean; result: { value: number } };
      expect(r.ok).toBe(true);
      if (r.result.value > 0) loose++;
    }
    expect(loose).toBe(2);
    const counted = (sets: number, seed: number) => {
      const counting = chance(12, sets, seed);
      let end = counting.next();
      while (!end.done) end = counting.next();
      return end.value;
    };
    expect([counted(400, 1), counted(40_000, 204)]).toEqual([0, 9]);
  }, 120_000);

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof Req, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    expect(failing({ lines: [] })).toEqual([]);
    for (const lines of [[-0, 1], JSON.parse('[-0, 1]'), [2, 1], [1, 1], [0.5], [1e10 + 1], 'x', Array.from({ length: 43 }, (_, k) => k)]) expect(failing({ lines })).toEqual(['lines-in-order']);
    for (const tolerance of [0, 1.5]) expect(failing({ tolerance })).toEqual(['tolerance-in-hertz']);
    for (const rasters of [[11719], [1e11], [12500.5], Array(9).fill(12500), 5]) expect(failing({ rasters })).toEqual(['rasters-four-tolerances-wide']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const many: Req = { lines: [0, 40000, 100000, 161000, 200000, 233000, 300000, 338000, 361000, 400000, 500000, 554000, 671000, 777000, 838000], tolerance: 3000, rasters: [] };
    // the last: what the package's own check says
    const planted: [string, string, string, Req, boolean][] = [
      ['max(5, 4 + (n + 5) / 6)', '5', 'enough-lines-few-gaps-no-channels', many, true],
      ['if (x + up) % r > wide {', 'if true {', 'enough-lines-few-gaps-no-channels', { ...ROW, rasters: [12000] }, true],
      ['        spacing: spacing,', '        spacing: spacing + 1,', 'best-row-of-the-search', ROW, false],
      ['        spacing: spacing,', '        spacing: spacing + 9000,', 'given-lines-near-even-places', ROW, false],
      ['count < best || count == best && d <= spacing', 'best > 0', 'best-row-of-the-search', EX, true],
      // both lines of one place are marked
      ['if single.len() == ks.len() {', 'if true {', 'given-lines-near-even-places', { ...ROW, lines: [0, 95000, 96500, 192000, 288000, 384000] }, false],
      ['steps.push(#{ from: from + zero, to: xs[j] + zero,', 'steps.push(#{ from: from + zero, to: xs[n - 1] + zero,', 'each-step-a-better-row', EX, true],
    ];
    for (const [find, replace, property, input, own] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), input);
      expect(loud.ownCheck, find).toBe(own);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), input);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, tolerance: 0 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, places: 9 } })).toMatch(/the search gives/);
    expect(oracle.caseError({ id: c.id, input: c.input })).toMatch(/expects undefined/);
    const good = searchRows(ROW);
    const said = (over: Partial<Out>, property: string) => oracle.judge(ROW, { ...good, ...over }, [property]).violations[0]?.message;
    for (const p of contract.declarations.contract.properties) expect(said({}, p)).toBeUndefined();
    expect(said({ at: [5] }, 'given-lines-near-even-places')).toMatch(/not lines that were given/);
    expect(said({ spacing: 90000 }, 'given-lines-near-even-places')).toMatch(/has no place of its own 90000 Hz apart/);
    const two: Req = { lines: [0, 95000, 96500, 192000, 288000, 384000], tolerance: 3000, rasters: [] };
    expect(oracle.judge(two, { ...searchRows(two), at: [0, 95000, 192000, 288000, 384000] }, ['given-lines-near-even-places']).violations[0].message).toMatch(/96500 is nearer to its place/);
    expect(said({ places: 7 }, 'enough-lines-few-gaps-no-channels')).toMatch(/7 places, from the first line to the last there are 6/);
    expect(said({ at: [], places: 3 }, 'enough-lines-few-gaps-no-channels')).toMatch(/no lines, and yet/);
    expect(said({ at: ROW.lines.slice(0, 4), places: 4 }, 'enough-lines-few-gaps-no-channels')).toMatch(/4 taken of 4 places 96000 Hz apart are no row/);
    expect(said({ steps: [] }, 'each-step-a-better-row')).toMatch(/0 steps/);
    expect(said({ steps: [{ ...good.steps[0], from: 96000 }] }, 'each-step-a-better-row')).toMatch(/step 0/);
  });

  it('a raster is measured from the first line of the row, a stated limit', async () => {
    const q: Req = { lines: [-1, 31, 60, 90, 120], tolerance: 1, rasters: [30] };
    // each is within 1 Hz of a multiple of 30; from the first line on, 31 is off by two
    expect(((await onDisk(q)).output as Out).at).toEqual(q.lines);
    expect(((await onDisk({ ...q, lines: [0, 31, 60, 90, 120] })).output as Out).at).toEqual([]);
  });

  it('asks for more lines among more, and counts places and distances', () => {
    expect([5, 6, 7, 12, 13, 42].map((n) => linesNeeded(60000, 3000, n))).toEqual([5, 5, 6, 6, 7, 11]);
    expect([5, 12, 13, 42].map((n) => linesNeeded(59999, 3000, n))).toEqual([7, 7, 8, 12]);
    expect(ROW.lines.map((x) => placeOf(x, 0, 96000))).toEqual([0, 1, 2, 3, 5]);
    expect([offPlace(103, 0, 10), offPlace(-4, 0, 10), off(0, 10, 103), off(0, 10, -4)]).toEqual([3, 4, 3, 4]);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['rows-so-far'];
  const { steps } = searchRows(EX);
  it('is one frame a row, and anything else is refused', () => {
    expect(adapter.frames([{ ...steps[0], more: 4 }])).toEqual([steps[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...steps[0], spacing: 'x' }])).toThrow(/trace step 0/);
    for (const at of [3, [], [0.5]]) expect(() => adapter.frames([{ ...steps[0], at }])).toThrow(/no list of whole numbers/);
  });

  it('draws the lines, the row and its places, and says each row in words', () => {
    const drawn = (upto: number) => ['data-line', 'data-stranger', 'data-place', '<circle'].map((k) => view.svg(EX, steps, upto).split(k).length - 1);
    expect(drawn(1)).toEqual([steps[0].at.length, EX.lines.length - steps[0].at.length, expect.any(Number), 2]);
    expect(drawn(9)).toEqual([8, 4, 8, 2]);
    expect(drawn(0)).toEqual([0, 12, 0, 0]);
    expect(view.svg(EX, steps, 9)).toContain('95.88 kHz apart');
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.svg({ lines: ['<b>', 1] }, [{ ...steps[0], spacing: 0 }], 1)).not.toMatch(/<b>|NaN|Infinity/);
    expect(view.caption(steps, 1, 'step')).toBe(`Row 1 of 3: 7 lines ${(steps[0].spacing / 1000).toFixed(2)} kHz apart, suggested by the lines at ${(steps[0].from / 1000).toFixed(2)} and ${(steps[0].to / 1000).toFixed(2)} kHz.`);
    expect(view.caption(steps, 0, 'run')).toBe('3 rows were the best so far in the trace the script emitted.');
    expect(view.caption(steps.slice(0, 1), 0, 'run')).toBe('1 row was the best so far in the trace the script emitted.');
    expect(view.caption([], 0, 'step')).toBe('No two lines suggest a row.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, seed = 1) => recordAll(kernel.run({ ...base, ...over }, seed, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';
  const BINS = 1024;

  it('follows the lines of a spectrum as waveglass does', () => {
    for (const c of shared.airs) {
      // the noise floor runs straight between the given levels, -60 where there are none
      const levels = c.floors ?? [-60, -60], floor = Float32Array.from({ length: BINS }, (_, b) => { const x = ((levels.length - 1) * b) / (BINS - 1), k = Math.min(levels.length - 2, Math.floor(x)); return levels[k] + (x - k) * (levels[k + 1] - levels[k]); });
      const seen = new Follower(), look: Look = { freq: 151_000_000, rate: 2_400_000, fft: 16 * BINS, db: floor, floor };
      for (let t = 1; t <= c.looks; t++) {
        const db = Float32Array.from(floor);
        // a line: its bin, dB over the noise, bins to each side, absent in every so-manyth look
        for (const [bin, up, side, gone] of c.lines) if (gone === 0 || t === 1 || t % gone !== 0) db.fill(up + floor[bin], Math.max(0, bin - side), Math.min(BINS - 1, bin + side) + 1);
        look.db = db;
        seen.look(look);
      }
      // a raster under four tolerances would fit any row; waveglass leaves it out before the search, and the contract refuses it
      const row = search(seen.lines(look, c.anyWidth).filter((hz) => !c.skip.some((x) => Math.abs(x - hz) < 5000)), 2930, c.rasters.filter((r) => r >= 4 * 2930)).at(-1);
      expect(row ? [row.spacing, row.at.length] : [], c.what).toEqual(c.rows.length ? c.rows[0].slice(0, 2) : []);
    }
    expect([16_384, 4_096, 1_024].map((fft) => bareBins(1_024, fft))).toEqual([2, 3, 6]);
  });

  it('forgets a line that comes and goes', () => {
    const floor = new Float32Array(BINS).fill(-60), seen = new Follower();
    for (let t = 0; t <= READINGS; t++) { const db = Float32Array.from(floor); if (t % 5 === 0) db[300] = -30; seen.look({ freq: 0, rate: 1024, fft: 16384, db, floor }); }
    expect(seen.tracks.filter((t) => t.n >= READINGS)).toEqual([]);
    expect(seen.looks).toBe(READINGS + 1);
  });

  it('finds the spacing it sent within half a kilohertz for 397 of the seeds 1 to 400, and never 0.7 kHz off', () => {
    const miss = Array.from({ length: 400 }, (_, k) => { const v = last({}, k + 1); return Math.abs(parseFloat(read(v, 'Spacing found')) - parseFloat(read(v, 'Spacing sent'))); });
    expect(miss.filter((d) => d <= 0.5)).toHaveLength(397);
    expect(Math.max(...miss)).toBeLessThan(0.7);
  }, 60_000);

  it('finds the row it sent, for other seeds too, and none where there is none', () => {
    for (const seed of [1, 2, 3]) {
      const v = last({}, seed);
      expect(Math.abs(parseFloat(read(v, 'Spacing found')) - parseFloat(read(v, 'Spacing sent')))).toBeLessThan(0.5);
      expect(Number(read(v, 'Of them the supply’s'))).toBeGreaterThan(5);
      for (const over of [{ row: 4, strangers: 0 }, { row: 0 }, { spacing: 100, raster: 100, off: 0 }] as Params[]) {
        const none = last(over, seed);
        expect(read(none, 'Spacing found')).toBe('no row');
        expect(none.chart!.series.every((s) => s.points.length === 0)).toBe(true);
      }
    }
  });
});
