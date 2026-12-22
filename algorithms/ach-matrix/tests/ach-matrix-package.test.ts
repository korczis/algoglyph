// The package against the plate's own functions (plate/ach.ts) on the plate's own cases, and
// against an oracle written here apart from both: scores in integer half units from the count of
// I and II in each column, and the ranking as the one order no pair of hypotheses contradicts.
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../src/core/random';
import { read } from '../../../test/support/claims';
import { installBrowserStubs } from '../../../test/support/p5-stub';
import { checkFile, example, ints, runFile } from '../../../test/support/package';
import {
  BLAND, diagnosticity, inconsistency, inconsistencyByRow, rank, standing, synthetic,
  type Matrix, type Rating,
} from '../plate/ach';

installBrowserStubs();

const ID = 'ach-matrix';

interface Request { weights: number[]; cells: number[][] }
interface Result {
  items: number; hypotheses: number; inconsistency: number[]; ranking: number[]; place: number[];
  least_contradicted: number[]; lead: number; diagnosticity: number[]; rated_alike: number;
  running: number[][];
}

/** The result of the script on disk, its own fn check holding. */
async function solve(req: Request): Promise<Result> {
  const { output, check } = await runFile(ID, req);
  expect(check, 'fn check holds').toBe(true);
  return output as unknown as Result;
}

/** The case the plate draws at a seed, as its build() does. */
function plateCase(seed: number, h: number, e: number, noise: number, bland = BLAND) {
  const rnd = mulberry32(seed);
  const truth = Math.floor(rnd() * h);
  return { truth, m: synthetic(rnd, h, e, truth, noise, bland) };
}

const request = (m: Matrix): Request => ({ weights: m.evidence.map((x) => x.weight), cells: m.cells });

const matrix = (req: Request): Matrix => ({
  hypotheses: req.cells[0].map((_, h) => `H${h + 1}`),
  evidence: req.weights.map((weight, e) => ({ label: `E${e + 1}`, weight })),
  cells: req.cells as Rating[][],
});

function agreesWithPlate(out: Result, m: Matrix): void {
  const scores = inconsistency(m);
  expect(out.inconsistency).toEqual(scores);
  expect(out.ranking).toEqual(rank(scores));
  expect(out.place).toEqual(scores.map((_, h) => standing(scores, h).place));
  expect(out.running).toEqual(inconsistencyByRow(m));
  expect(out.diagnosticity).toEqual(m.cells.map((row) => diagnosticity(row)));
  expect(out.lead).toBe(scores[rank(scores)[1]] - scores[rank(scores)[0]]);
  expect(out.rated_alike).toBe(m.cells.filter((row) => diagnosticity(row) === 0).length);
}

/** Judged without the plate or the script: integer scores by column, and every pair in order. */
function agreesWithOracle(out: Result, req: Request): void {
  const k = req.cells[0].length;
  const halves = Array.from({ length: k }, (_, h) => {
    const weigh = (r: number) => req.weights.filter((_, e) => req.cells[e][h] === r)
      .reduce((a, w) => a + Math.round(2 * w), 0);
    return weigh(-1) + 2 * weigh(-2);
  });
  expect(out.inconsistency.map((s) => 2 * s)).toEqual(halves);
  expect(new Set(out.ranking)).toEqual(new Set(halves.keys()));
  expect(out.ranking).toHaveLength(k);
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      const [a, b] = [out.ranking[i], out.ranking[j]];
      expect(halves[a] < halves[b] || (halves[a] === halves[b] && a < b), `${a} before ${b}`).toBe(true);
      expect(out.place[a] === out.place[b], `${a} and ${b} share a place`).toBe(halves[a] === halves[b]);
    }
    expect(out.place[out.ranking[i]]).toBeLessThanOrEqual(i + 1);
  }
  const best = Math.min(...halves);
  expect(out.least_contradicted).toEqual([...halves.keys()].filter((h) => halves[h] === best));
}

/** A random request with ties and heavy weights the plate's generator does not draw. */
function randomRequest(seed: number): Request {
  const [k, n] = [2 + (seed % 11), 1 + (seed % 17)];
  const r = ints(n * (k + 1), 1000, seed);
  return {
    weights: Array.from({ length: n }, (_, e) => (1 + (r[e] % (seed % 2 ? 3 : 200))) / 2),
    cells: Array.from({ length: n }, (_, e) => Array.from({ length: k }, (_, h) => (r[n + e * k + h] % 5) - 2)),
  };
}

describe('ach-matrix (algorithm.rhai)', () => {
  it('the reference request is the plate\'s default case, with the scores counted by hand', async () => {
    const req = (await example(ID)) as unknown as Request;
    const { m, truth } = plateCase(4242, 4, 12, 0.15);
    expect(req).toEqual(request(m));
    const out = await solve(req);
    agreesWithPlate(out, m);
    agreesWithOracle(out, req);
    // hypothesis 2 is contradicted once, by item 3 (I, weight 1.5)
    expect(out.inconsistency).toEqual([9, 7.5, 1.5, 6]);
    expect(out.ranking).toEqual([2, 3, 1, 0]);
    expect(out.least_contradicted).toEqual([truth]);
    expect([out.items, out.hypotheses, out.lead, out.rated_alike]).toEqual([12, 4, 4.5, 1]);
  });

  it('reports what the mounted plate reads out at its defaults', async () => {
    const out = await solve((await example(ID)) as unknown as Request);
    const readout = async (label: string) => (await read(ID, {
      id: 'probe', statement: 'a package test reading', readout: label,
      expect: { range: [-1e12, 1e12] }, setup: { seed: 4242 },
    })).text;
    const h = out.least_contradicted[0];
    expect(await readout('Least contradicted')).toBe(`H${h + 1} (${out.inconsistency[h].toFixed(1)})`);
    expect(await readout('Lead over the runner-up')).toBe(out.lead.toFixed(1));
    expect(await readout('Items that fit every hypothesis alike')).toBe(String(out.rated_alike));
  });

  it('agrees with the plate and the oracle across the plate\'s controls', async () => {
    for (const seed of [1, 7, 42]) {
      for (const [h, e] of [[2, 3], [4, 12], [6, 24]]) {
        for (const [noise, bland] of [[0, 0], [0.15, BLAND], [0.6, 0.5], [0, 1]]) {
          const { m, truth } = plateCase(seed, h, e, noise, bland);
          const out = await solve(request(m));
          agreesWithPlate(out, m);
          agreesWithOracle(out, request(m));
          if (noise === 0) expect([out.inconsistency[truth], out.place[truth]]).toEqual([0, 1]);
          if (bland === 1) expect([out.rated_alike, out.lead]).toEqual([e, 0]);
        }
      }
    }
  });

  it('agrees on random matrices with ties, other sizes and heavy weights', async () => {
    let ties = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const req = randomRequest(seed);
      const out = await solve(req);
      agreesWithPlate(out, matrix(req));
      agreesWithOracle(out, req);
      if (new Set(out.place).size < out.hypotheses) ties++;
    }
    expect(ties, 'some cases tie').toBeGreaterThan(0);
  });

  it('runs the largest request it accepts', async () => {
    const r = ints(1200, 5, 3);
    const req = {
      weights: Array.from({ length: 100 }, (_, e) => (e + 1) / 2),
      cells: Array.from({ length: 100 }, (_, e) => r.slice(e * 12, e * 12 + 12).map((x) => x - 2)),
    };
    agreesWithOracle(await solve(req), req);
  });

  it('an item rated alike changes no rank, and more against a hypothesis never improves its place', async () => {
    for (let seed = 1; seed <= 12; seed++) {
      const req = randomRequest(seed);
      const k = req.cells[0].length;
      const before = await solve(req);
      for (const r of [-2, 0, 2]) {
        const after = await solve({ weights: [...req.weights, 1.5], cells: [...req.cells, new Array(k).fill(r)] });
        expect([after.ranking, after.place]).toEqual([before.ranking, before.place]);
      }
      const h = seed % k;
      const item = Array.from({ length: k }, (_, j) => (j === h ? -2 : 0));
      const worse = await solve({ weights: [...req.weights, 2], cells: [...req.cells, item] });
      expect(worse.place[h]).toBeGreaterThanOrEqual(before.place[h]);
    }
  });

  it('refuses a request that is not a weighted matrix of ratings', async () => {
    const refused: [Request, RegExp][] = [
      [{ weights: [], cells: [] }, /at least one item/],
      [{ weights: [1], cells: [[0, 1], [1, 0]] }, /one weight for each row/],
      [{ weights: [0], cells: [[0, 1]] }, /steps of 0\.5/],
      [{ weights: [-1], cells: [[0, 1]] }, /steps of 0\.5/],
      [{ weights: [0.75], cells: [[0, 1]] }, /steps of 0\.5/],
      [{ weights: [100.5], cells: [[0, 1]] }, /steps of 0\.5/],
      [{ weights: [1], cells: [[0]] }, /2 to 12 hypotheses/],
      [{ weights: [1], cells: [new Array(13).fill(0)] }, /2 to 12 hypotheses/],
      [{ weights: [1, 1], cells: [[0, 1], [0]] }, /rates every hypothesis/],
      [{ weights: [1], cells: [[0, 3]] }, /integer from -2/],
      [{ weights: [1], cells: [[-3, 0]] }, /integer from -2/],
      [{ weights: [1], cells: [[0, 0.5]] }, /expected integer/],
      [{ weights: new Array(101).fill(1), cells: new Array(101).fill([0, 1]) }, /100/],
    ];
    for (const [req, why] of refused) {
      await expect(runFile(ID, req), JSON.stringify(req).slice(0, 80)).rejects.toThrow(why);
    }
  });

  it('its check refuses a planted lie in every field', async () => {
    const req = (await example(ID)) as unknown as Request;
    const out = await solve(req);
    expect(await checkFile(ID, req, out)).toBe(true);
    const running = out.running.map((row) => [...row]);
    running[5][1] += 0.5;
    const lies: Partial<Result>[] = [
      { items: 11 },
      { hypotheses: 5 },
      { inconsistency: [9, 7.5, 1, 6] },
      { inconsistency: [9, 7.5, 1.5] },
      { ranking: [2, 3, 0, 1] },
      { ranking: [2, 2, 1, 0] },
      { place: [4, 3, 1, 1] },
      { least_contradicted: [2, 3] },
      { least_contradicted: [] },
      { lead: 4 },
      { lead: 5 },
      { diagnosticity: out.diagnosticity.map((d, e) => (e === 0 ? d + 1 : d)) },
      { rated_alike: 2 },
      { running },
      { running: out.running.slice(1) },
      { running: out.running.map((row) => row.slice(1)) },
    ];
    for (const lie of lies) {
      expect(await checkFile(ID, req, { ...out, ...lie }), JSON.stringify(lie).slice(0, 80)).toBe(false);
    }
  });

  it('its check refuses a tie broken: tied hypotheses share a place and keep column order', async () => {
    const req = { weights: [1, 1], cells: [[-1, 0, -1], [1, -1, 0]] };
    const out = await solve(req);
    expect([out.ranking, out.place, out.least_contradicted, out.lead]).toEqual([[0, 1, 2], [1, 1, 1], [0, 1, 2], 0]);
    expect(await checkFile(ID, req, { ...out, place: [1, 2, 3] })).toBe(false);
    expect(await checkFile(ID, req, { ...out, ranking: [1, 0, 2] })).toBe(false);
    expect(await checkFile(ID, req, { ...out, least_contradicted: [0] })).toBe(false);
  });

  it('both examples of meta() hold: nothing ranked, and fit never counted', async () => {
    const alike = await solve({ weights: [1, 1.5, 0.5], cells: [[1, 1, 1], [0, 0, 0], [1, 1, 1]] });
    expect([alike.place, alike.rated_alike, alike.lead]).toEqual([[1, 1, 1], 3, 0]);
    const fit = await solve({ weights: [1, 1, 1, 1], cells: [[0, 2, 0], [0, 2, 0], [0, 2, -1], [0, -2, 0]] });
    expect(fit.ranking).toEqual([0, 2, 1]);
  });
});
