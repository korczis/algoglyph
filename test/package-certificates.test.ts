// The certificates of the four package tools (ADR 0026, rule project.mcp-answers-certified):
// dynamic-time-warping, bin-packing, poisson-grid and kepler-orbits. Each package's own
// algorithm.rhai is installed into the real lab runtime and run on seeded requests; every answer
// must be certified and predicted exactly, every mutant refused, and hand-made lies (an upper bound
// passed off as the least cost, an overfull bin, a residual that does not recompute, an anomaly off
// the root) refused with a reason. The served-tool path is test/mcp-certificates.test.ts; this file
// judges the checkers on the source itself, so it holds before the runtime embeds the packages.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CERTIFIED } from '../scripts/lib/mcp-certificates-core.mjs';
import { testClient } from './support/lab';

type Answer = Record<string, unknown>;
type Tool = {
  gen: (seed: number) => Answer;
  certify: (req: Answer, a: Answer) => { ok: boolean; reasons: string[] };
  predict: (req: Answer, a: Answer) => boolean;
  mutants: (a: Answer, req: Answer) => Record<string, Answer>;
};

const PACKAGES = ['dynamic-time-warping', 'bin-packing', 'poisson-grid', 'kepler-orbits'];
const SEEDS = 40;
const lab = testClient();

async function run(name: string, input: unknown): Promise<Answer> {
  const r = await lab.ask({ op: 'invoke', id: `user.${name}`, input, check: true }) as { ok: boolean; result?: { output: Answer; check: unknown }; error?: unknown };
  if (!r.ok) throw new Error(`${name}: ${JSON.stringify(r.error)}`);
  expect(r.result!.check).toBe(true);
  return JSON.parse(JSON.stringify(r.result!.output));
}

const clone = <T>(x: T): T => structuredClone(x);

for (const name of PACKAGES) {
  describe(`algoglyph_${name}`, () => {
    const tool = CERTIFIED[`algoglyph_${name}`] as Tool;

    it('is certified, and its package installs into the lab runtime', async () => {
      expect(tool).toBeDefined();
      const i = await lab.ask({ op: 'install', name, source: readFileSync(`algorithms/${name}/algorithm.rhai`, 'utf8') }) as { ok: boolean; error?: unknown };
      expect(i.ok, JSON.stringify(i.error)).toBe(true);
    });

    it(`${SEEDS} seeded answers are certified and predicted exactly, and every mutant is refused`, async () => {
      let mutants = 0;
      for (let seed = 1; seed <= SEEDS; seed++) {
        const req = tool.gen(seed);
        const a = await run(name, req);
        const v = tool.certify(req, a);
        expect(v.reasons, `seed ${seed}`).toEqual([]);
        expect(v.ok).toBe(true);
        expect(tool.predict(req, a), `seed ${seed}: prediction`).toBe(true);
        for (const [k, lie] of Object.entries(tool.mutants(a, req))) {
          mutants++;
          const w = tool.certify(req, lie);
          expect(w.ok, `seed ${seed}: mutant ${k}`).toBe(false);
          expect(w.reasons.length).toBeGreaterThan(0);
        }
      }
      expect(mutants).toBeGreaterThan(SEEDS);
    });

    it('a seeded generator is deterministic', () => {
      expect(tool.gen(7)).toEqual(tool.gen(7));
      expect(tool.gen(7)).not.toEqual(tool.gen(8));
    });
  });
}

describe('hand-made lies the checkers refuse', () => {
  it('dynamic time warping: a costlier path re-added honestly is not the least cost', async () => {
    const t = CERTIFIED['algoglyph_dynamic-time-warping'] as Tool;
    const req = { a: [0, 2, 0], b: [0, 2, 0], band: 2 };
    const a = await run('dynamic-time-warping', req);
    expect(a.distance).toBe(0);
    expect(t.certify(req, a).ok).toBe(true);
    // the path (0,0) (0,1) (1,2) (2,2): a valid warping path whose costs re-add to 4, not the least
    const path = [[0, 0, 0], [0, 1, 2], [1, 2, 2], [2, 2, 0]].reduce<{ rows: Answer[]; total: number }>((s, [i, j, c]) => {
      s.total += c; s.rows.push({ i, j, cost: c, total: s.total }); return s;
    }, { rows: [], total: 0 });
    const lie = { ...clone(a), path: path.rows, distance: 4, steps: 4, per_step: 1 };
    expect(t.certify(req, lie).ok).toBe(false);
    expect(t.certify(req, { ...clone(a), path: [] }).ok).toBe(false);
  });

  it('bin packing: an overfull bin, a lost item and a bin below the volume bound are refused', async () => {
    const t = CERTIFIED['algoglyph_bin-packing'] as Tool;
    const req = { capacity: 10, sizes: [6, 5, 5, 4] };
    const a = await run('bin-packing', req);
    expect(t.certify(req, a).ok).toBe(true);
    const over = clone(a); (over.assignment as number[]).fill(0); (over.loads as number[]).splice(0, Infinity, 20); over.bins = 1;
    expect(t.certify(req, over).ok).toBe(false);
    const lost = clone(a); (lost.assignment as number[]).pop();
    expect(t.certify(req, lost).ok).toBe(false);
    expect(t.certify(req, { ...clone(a), lower_bound: 3 }).ok).toBe(false);
  });

  it('poisson: a potential nudged off the solution and a convergence it did not reach are refused', async () => {
    const t = CERTIFIED['algoglyph_poisson-grid'] as Tool;
    const req = { cells: 4, charges: [{ i: 2, j: 2, q: 1 }], electrodes: [], tol: 1e-10, max_iterations: 50 };
    const a = await run('poisson-grid', req);
    expect(a.converged).toBe(true);
    expect(t.certify(req, a).ok).toBe(true);
    const nudged = clone(a); (nudged.phi as number[][])[2][2] += 1e-3;
    expect(t.certify(req, nudged).ok).toBe(false);
    const edge = clone(a); (edge.phi as number[][])[0][1] = 0.5;
    expect(t.certify(req, edge).ok).toBe(false);
    const stopped = await run('poisson-grid', { ...req, max_iterations: 1 });
    expect(stopped.converged).toBe(false);
    expect(t.certify({ ...req, max_iterations: 1 }, stopped).ok).toBe(true);
    expect(t.certify({ ...req, max_iterations: 1 }, { ...clone(stopped), converged: true }).ok).toBe(false);
  });

  it('kepler: an anomaly off the root, a wrong radius and a true anomaly outside [0, 2π) are refused', async () => {
    const t = CERTIFIED['algoglyph_kepler-orbits'] as Tool;
    const req = { eccentricity: 0.5, mean_anomaly: 1.25, tol: 1e-12 };
    const a = await run('kepler-orbits', req);
    expect(t.certify(req, a).ok).toBe(true);
    expect(t.certify(req, { ...clone(a), eccentric_anomaly: (a.eccentric_anomaly as number) + 1e-9 }).ok).toBe(false);
    expect(t.certify(req, { ...clone(a), radius: (a.radius as number) * 1.001 }).ok).toBe(false);
    expect(t.certify(req, { ...clone(a), true_anomaly: (a.true_anomaly as number) + 2 * Math.PI }).ok).toBe(false);
    expect(t.certify(req, { ...clone(a), steps: [] }).ok).toBe(false);
  });
});
