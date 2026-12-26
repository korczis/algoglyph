// drift-divergence (algorithms/drift-divergence/README.md): "The population stability index
// Σ(q − p) ln(q/p) is exactly the sum of the two Kullback–Leibler divergences, KL(q‖p) + KL(p‖q)".
// The two directions and their sum are a readout of their own, "a + b = s nats", so that a claim
// can set PSI against it; each number is recomputed here from the run's binned proportions.
// The entry's Monte-Carlo claims are checked here too: with no drift, PSI ≈ 2χ²_{k−1}/n and
// KL ≈ χ²_{k−1}/n, and at n 20000 the Jensen–Shannon reading lies within four standard deviations
// of the divergence between the exact binned normal distributions, the standard deviation measured
// on a named seed set disjoint from the claim's.
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../../../scripts/lib/catalogue.mjs';
import { mulberry32 } from '../../../src/core/random';
import { Sampler } from '../../../src/engines/stochastic/sample';
import { histogram, trace, type StochasticKernel } from '../../../src/engines/stochastic/trace';
import {
  kernel, kl as kernelKl, proportions, psi as kernelPsi, type DriftResult,
} from '../../../src/kernels/stochastic/drift-divergence';
import { nthNumber, read, type Claim } from '../../../test/support/claims';
import { installBrowserStubs } from '../../../test/support/p5-stub';

installBrowserStubs();

const ID = 'drift-divergence';
const probe = (readout: string, params: Record<string, number>, seed: number): Claim =>
  ({ id: 'probe', statement: 'a readout test reading', readout, expect: { above: -1 }, setup: { params, seed } });
const kl = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * Math.log(x / b[i]), 0);
const round4 = (x: number) => Number(x.toFixed(4));
const k = kernel as StochasticKernel<DriftResult>;

/** The seed every claim runs on (DEFAULT_SEED: no claim sets its own). */
const CLAIM_SEEDS = [4242];
/** The seeds the standard deviations and null spreads come from, disjoint from CLAIM_SEEDS. */
const SD_SEEDS = Array.from({ length: 400 }, (_, i) => i + 1);
const BINS = 22;
const LO = -4;
const HI = 7;

/** The normal distribution function by Simpson's rule on the density (not the kernels' erf). */
function phi(x: number): number {
  const a = Math.min(0, x);
  const b = Math.max(0, x);
  const m = 4000;
  const h = (b - a) / m;
  const f = (t: number) => Math.exp(-t * t / 2) / Math.sqrt(2 * Math.PI);
  let sum = f(a) + f(b);
  for (let i = 1; i < m; i++) sum += (i % 2 ? 4 : 2) * f(a + i * h);
  return x >= 0 ? 0.5 + (sum * h) / 3 : 0.5 - (sum * h) / 3;
}

/** N(mu, sd²) binned as the plate bins it: equal bins on [LO, HI], the tails in the end bins. */
function binned(mu: number, sd: number): number[] {
  const w = (HI - LO) / BINS;
  const F = (b: number) => (b <= 0 ? 0 : b >= BINS ? 1 : phi((LO + b * w - mu) / sd));
  return Array.from({ length: BINS }, (_, b) => F(b + 1) - F(b));
}

const jsBits = (p: number[], q: number[]) => {
  const m = p.map((x, i) => (x + q[i]) / 2);
  const d = (a: number[]) => a.reduce((s, x, i) => s + (x > 0 ? x * Math.log(x / m[i]) : 0), 0);
  return (0.5 * d(p) + 0.5 * d(q)) / Math.LN2;
};

function meanSd(v: number[]): [number, number] {
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  return [m, Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1))];
}

const { model } = loadCatalogue(process.cwd()) as { model: { entries: { id: string; claims: Claim[] }[] } };
const claims = model.entries.find((e) => e.id === ID)!.claims;
const claimById = (id: string) => claims.find((c) => c.id === id);

describe('drift-divergence: KL both ways is a readout', () => {
  for (const params of [{}, { drift: 0, widen: 0 }, { n: 20000, drift: 3, widen: 1.5 }] as Record<string, number>[]) {
    it(`reads KL(q‖p) + KL(p‖q) = PSI at ${JSON.stringify(params)}`, async () => {
      for (const seed of [4242, 7]) {
        const r = await read(ID, probe('KL both ways', params, seed));
        expect(r.reason, `seed ${seed}`).toBeUndefined();
        const text = r.text ?? '';
        const res = trace(k, params, seed).result!;
        const last = res.steps[res.steps.length - 1];
        expect(nthNumber(text, 1), text).toBe(round4(kl(last.q, last.p)));
        expect(nthNumber(text, 2), text).toBe(round4(kl(last.p, last.q)));
        expect(nthNumber(text, 3), text).toBe(round4(kl(last.q, last.p) + kl(last.p, last.q)));
        const forward = await read(ID, probe('KL(current ‖ reference)', params, seed));
        expect(nthNumber(text, 1)).toBe(forward.value);
        const psi = await read(ID, probe('PSI', params, seed));
        expect(Math.abs((nthNumber(text, 3) as number) - (psi.value as number))).toBeLessThanOrEqual(1e-4);
      }
    });
  }
});

describe('drift-divergence: the claims\' margins', () => {
  it('no claim seed is among the standard-deviation seeds', () => {
    for (const s of CLAIM_SEEDS) expect(SD_SEEDS).not.toContain(s);
    for (const c of claims) expect(CLAIM_SEEDS).toContain(c.setup?.seed ?? 4242);
  });

  it('with no drift PSI and KL sit near 2χ²/n and χ²/n, far below the claims\' bounds', () => {
    const n = 2000;
    // With no drift and no widening every step's window is drawn from the reference distribution,
    // so the plate's step 80 is one null window against the reference: the same comparison is drawn
    // here once per seed with the kernel's own histogram, proportions, PSI and KL. All 81 steps of
    // 400 full runs took 174 s on the self-hosted runner (Pages run 43784659650), for step 80 alone.
    const nullWindow = (seed: number) => {
      const smp = new Sampler(mulberry32(seed));
      const ref = Array.from({ length: n }, () => smp.normal());
      const cur = Array.from({ length: n }, () => smp.normal());
      const p = proportions(histogram(ref, LO, HI, BINS));
      const q = proportions(histogram(cur, LO, HI, BINS));
      return { psi: kernelPsi(p, q), kl: kernelKl(q, p) };
    };
    const runs = SD_SEEDS.map(nullWindow);
    // and the plate itself on a subsample of the seeds: its step 80 within the same bounds
    for (const s of SD_SEEDS.slice(0, 20)) {
      const r = trace(k, { drift: 0, widen: 0 }, s).result!.steps[80];
      expect(r.psi, `plate psi at seed ${s}`).toBeLessThan(claimById('no-drift-psi-is-small')!.expect.below as number);
      expect(r.kl, `plate kl at seed ${s}`).toBeLessThan(claimById('no-drift-kl-is-small')!.expect.below as number);
    }
    const [psiMean] = meanSd(runs.map((r) => r.psi));
    const [klMean] = meanSd(runs.map((r) => r.kl));
    // at most k − 1 = 21 degrees of freedom: E PSI ≤ 2·21/n, E KL ≤ 21/n
    expect(psiMean).toBeLessThan((2 * (BINS - 1)) / n);
    expect(klMean).toBeLessThan((BINS - 1) / n);
    expect(Math.max(...runs.map((r) => r.psi))).toBeLessThan(claimById('no-drift-psi-is-small')!.expect.below as number);
    expect(Math.max(...runs.map((r) => r.kl))).toBeLessThan(claimById('no-drift-kl-is-small')!.expect.below as number);
  });

  // The JS estimator at n 20000, measured on 2026-11-13 over all of SD_SEEDS (1..400, disjoint
  // from the claim's seed) by this test's loop with `SD_SEEDS` in place of its subsample: too slow
  // to repeat on every run (over the 120 s limit on a hosted x86 runner). Each run re-checks it on
  // the first 40 of those seeds, each band from that subsample's own standard error: its sd within
  // 40% of the table's (an sd from n = 40 draws has a relative standard error of 1/√(2(n − 1)),
  // 11%, so 40% is nearly four of them) and its mean within four of its own standard errors,
  // s/√40, of the table's.
  const JS_AT_20000 = { seeds: '1..400', mean: 0.247737, sd: 0.003394 };

  it('at n 20000 the JS claim is the exact binned divergence ± at least 4 sd over the other seeds', () => {
    const exact = jsBits(binned(0, 1), binned(1.5, 1.4));
    const c = claimById('js-at-full-drift')!;
    expect(c.setup?.params).toEqual({ n: 20000 });
    expect(Math.abs((c.expect.value as number) - exact), `exact ${exact}`).toBeLessThanOrEqual(0.0005);
    expect(c.expect.tolerance as number).toBeGreaterThanOrEqual(4 * JS_AT_20000.sd);
    expect(c.expect.tolerance as number).toBeLessThan(4 * JS_AT_20000.sd + 0.002);
    expect(Math.abs(JS_AT_20000.mean - exact)).toBeLessThan(JS_AT_20000.sd);
    const [mean, sd] = meanSd(SD_SEEDS.slice(0, 40).map((s) => trace(k, { n: 20000 }, s).result!.steps[80].js));
    expect(sd / JS_AT_20000.sd, `sd ${sd} over 40 seeds`).toBeGreaterThan(0.6);
    expect(sd / JS_AT_20000.sd, `sd ${sd} over 40 seeds`).toBeLessThan(1.4);
    expect(Math.abs(mean - JS_AT_20000.mean), `mean ${mean}`).toBeLessThanOrEqual((4 * sd) / Math.sqrt(40));
  });
});
