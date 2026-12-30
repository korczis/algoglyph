// The plate's integrator and its meter against the pendulum's closed forms, and against the Rhai
// package: both take the same steps, digit for digit.
import { describe, expect, it } from 'vitest';
import { rng } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { runFile } from '../../../test/support/package';
import { EARTH_OMEGA, invariants, PrecessionMeter, rk4, type State } from '../plate/foucault';

const W0 = (2 * Math.PI) / 2.4;
const DT = 1 / 240;

function measure(latDeg: number, boost: number, seconds: number, amp = 0.1): number {
  const wz = EARTH_OMEGA * boost * Math.sin((latDeg * Math.PI) / 180);
  let s: State = [amp, 0, 0, 0];
  const meter = new PrecessionMeter();
  for (let t = DT; t <= seconds; t += DT) {
    s = rk4(s, DT, W0, wz);
    meter.sample(t, s[0], s[1]);
  }
  return meter.rate();
}

describe('foucault pendulum', () => {
  for (const lat of [30, 48.85, 90, -45]) {
    it(`precesses at −Ω·sin(latitude) within 2 % at ${lat}°`, () => {
      const theory = -EARTH_OMEGA * 3000 * Math.sin((lat * Math.PI) / 180);
      const rate = measure(lat, 3000, 60);
      expect(Math.abs((rate - theory) / theory)).toBeLessThan(0.02);
    });
  }

  it('does not precess on the equator', () => {
    expect(Math.abs(measure(0, 3000, 60))).toBeLessThan(1e-6);
  });

  it('the northern hemisphere turns clockwise from above (negative rate)', () => {
    expect(measure(48.85, 3000, 30)).toBeLessThan(0);
    expect(measure(-48.85, 3000, 30)).toBeGreaterThan(0);
  });

  it('a full turn in Paris takes about 31.8 hours on the real Earth', () => {
    const hours = (2 * Math.PI) / (EARTH_OMEGA * Math.sin((48.85 * Math.PI) / 180)) / 3600;
    expect(hours).toBeCloseTo(31.8, 1);
  });

  it('changes the energy and J only at sixth order: half the step loses 1/64 as much', () => {
    const wz = 0.3;
    const s: State = [0.1, -0.05, 0.2, 0.15];
    const a = invariants(s, W0, wz);
    const lost = (h: number) => {
      const b = invariants(rk4(s, h, W0, wz), W0, wz);
      return [a.E - b.E, a.J - b.J];
    };
    const [coarse, fine] = [lost(0.04), lost(0.02)];
    // −h⁶/72 of the third derivative's energy leads (algorithm.lean, energy_step and j_step)
    for (const i of [0, 1]) expect(Math.log2(coarse[i] / fine[i])).toBeCloseTo(6, 1);
    const d = (v: State): State => [v[2], v[3], -W0 * W0 * v[0] + 2 * wz * v[3], -W0 * W0 * v[1] - 2 * wz * v[2]];
    const third = invariants(d(d(d(s))), W0, wz), fourth = invariants(d(d(d(d(s)))), W0, wz), h = 0.04;
    expect(coarse[0] / (h ** 6 / 72 * third.E - h ** 8 / 576 * fourth.E)).toBeCloseTo(1, 6);
    expect(coarse[1] / (h ** 6 / 72 * third.J - h ** 8 / 576 * fourth.J)).toBeCloseTo(1, 6);
  });

  it('times the turning points of the exact rosette at π/√(ω₀² + Ωz²)', () => {
    // released at rest at (a, 0): x + iy = a(c₁e^{iλ₁t} + c₂e^{iλ₂t}), λ = −Ωz ± √(ω₀² + Ωz²)
    const wz = 0.4;
    const w = Math.sqrt(W0 * W0 + wz * wz);
    const l1 = -wz + w;
    const l2 = -wz - w;
    const c1 = -l2 / (l1 - l2);
    const c2 = l1 / (l1 - l2);
    const meter = new PrecessionMeter();
    for (let t = 0; t <= 60; t += DT) {
      const x = 0.1 * (c1 * Math.cos(l1 * t) + c2 * Math.cos(l2 * t));
      const y = 0.1 * (c1 * Math.sin(l1 * t) + c2 * Math.sin(l2 * t));
      meter.sample(t, x, y, DT);
    }
    expect(meter.halfSwing()).toBeCloseTo(Math.PI / w, 8);
    expect(meter.rate()).toBeCloseTo(-wz, 3);
  });

  it('counts only samples farther out than both neighbours, and reads the angle there', () => {
    const meter = new PrecessionMeter();
    // coming in from the first sample on: nothing has turned yet
    expect([[3, 0], [2, 0], [1, 0]].map(([x, y], t) => meter.sample(t, x, y))).toEqual([false, false, false]);
    // out to (0, 2) and back through a point in another direction
    expect([[0, 2], [1, 1]].map(([x, y], t) => meter.sample(3 + t, x, y))).toEqual([false, true]);
    expect([meter.turns, meter.angle()]).toEqual([1, Math.PI / 2]);
  });

  it('released from rest it stands still at every turning point and misses the middle by Ωz/√(ω₀² + Ωz²) of its amplitude', () => {
    const wz = EARTH_OMEGA * 3000 * Math.sin((48.85 * Math.PI) / 180), w = Math.hypot(W0, wz);
    let s: State = [0.22, 0, 0, 0];
    let nearest = Infinity, slowest = Infinity;
    for (let k = 1; k <= 480; k++) {
      s = rk4(s, DT, W0, wz);
      nearest = Math.min(nearest, Math.hypot(s[0], s[1]) / 0.22);
      if (Math.abs(k * DT - Math.PI / w) < DT) slowest = Math.min(slowest, Math.hypot(s[2], s[3]) / (0.22 * w));
    }
    expect(nearest).toBeCloseTo(wz / w, 3);
    expect(wz / w).toBeCloseTo(0.063, 3);
    expect(slowest).toBeLessThan(w * DT);
  });

  it('turns alike at every amplitude, since the equations are linear', () => {
    const at = (amp: number) => measure(48.85, 3000, 48, amp);
    expect(at(0.3) / at(0.05)).toBeCloseTo(1, 10);
    const theory = -EARTH_OMEGA * 3000 * Math.sin((48.85 * Math.PI) / 180);
    for (const amp of [0.05, 0.3]) expect(Math.abs(at(amp) / theory - 1)).toBeLessThan(1e-4);
  });

  it('takes the same steps as the package, digit for digit, on the plate’s own swings and on seeded ones', async () => {
    const r = rng(20), within = (a: number) => (2 * r() - 1) * a;
    const requests = [48.85, 90, 0, -33.9].map((lat) => ({
      start: [0.22, 0, 0, 0], omega0: W0, omega_z: EARTH_OMEGA * 3000 * Math.sin((lat * Math.PI) / 180), h: DT, steps: 400,
    }));
    for (let i = 0; i < 20; i++) {
      requests.push({ start: [within(1), within(1), within(10), within(10)], omega0: 0.1 + 9.9 * r(), omega_z: within(10), h: 0.0001 + 0.0999 * r(), steps: 60 });
    }
    for (const q of requests) {
      const states = (await runFile('foucault-pendulum', q)).output.states as Record<string, number>[];
      let s = q.start as State;
      for (const row of states) {
        if (row.k) s = rk4(s, q.h, q.omega0, q.omega_z);
        const { E, J } = invariants(s, q.omega0, q.omega_z);
        // + 0: a state written as JSON has no −0
        const same = [row.x, row.y, row.vx, row.vy, row.energy, row.j].every((v, i) => v + 0 === [...s, E, J][i] + 0);
        if (!same) expect(row, `state ${row.k} of ${JSON.stringify(q)}`).toEqual([...s, E, J]);
      }
      expect(states).toHaveLength(q.steps + 1);
    }
  });
});
