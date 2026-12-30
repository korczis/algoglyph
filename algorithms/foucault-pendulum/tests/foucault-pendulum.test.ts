// The plate's integrator and its meter against the pendulum's closed forms, and against the Rhai
// package: both take the same steps, digit for digit.
import { describe, expect, it } from 'vitest';
import { rng } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { loadPlate } from '../../../src/registry';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../../src/core/plate';
import { mulberry32 } from '../../../src/core/random';
import { installBrowserStubs, p5Stub } from '../../../test/support/p5-stub';
import { runFile } from '../../../test/support/package';
import { EARTH_OMEGA, invariants, PrecessionMeter, rk4, type State } from '../plate/foucault';

installBrowserStubs();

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

  it('counts the angle from the direction of the release, whichever way that is and whichever side the first turning point is on', () => {
    for (const lat of [48.85, 0, -33.9]) for (const release of [0, 1, 3, -2]) {
      const wz = EARTH_OMEGA * 3000 * Math.sin((lat * Math.PI) / 180), half = Math.PI / Math.hypot(W0, wz);
      let s: State = [0.2 * Math.cos(release), 0.2 * Math.sin(release), 0, 0];
      const meter = new PrecessionMeter(release), read: number[] = [];
      expect(meter.angle()).toBe(0);
      for (let k = 1; read.length < 25; k++) {
        s = rk4(s, DT, W0, wz);
        if (meter.sample(k * DT, s[0], s[1], DT)) read.push(meter.angle());
      }
      // anticlockwise is positive, so the north turns by −Ωz·half a half-swing; a sample is at most half a step from the peak
      read.forEach((a, i) => expect(Math.abs(a + (i + 1) * wz * half), `latitude ${lat}, release ${release}, turning point ${i + 1}`).toBeLessThan(1e-4));
    }
  });

  it('counts only samples farther out than both neighbours, and reads the angle there', () => {
    const meter = new PrecessionMeter();
    // coming in from the first sample on: nothing has turned yet
    expect([[3, 0], [2, 0], [1, 0]].map(([x, y], t) => meter.sample(t, x, y))).toEqual([false, false, false]);
    // out to a far point 1/4 of a radian on from the release line, on its other side, and back through a point in another direction
    const far = [-2 * Math.cos(0.25), -2 * Math.sin(0.25)];
    expect([far, [1, 1]].map(([x, y], t) => meter.sample(3 + t, x, y))).toEqual([false, true]);
    expect(meter.turns).toBe(1);
    expect(meter.angle()).toBeCloseTo(0.25, 14);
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

describe('every number the plate reads out', () => {
  const plate = loadPlate('foucault-pendulum');
  async function mount(over: Params) {
    let rows: Stat[] = [];
    const params: Params = { ...defaults((await plate)!), ...over }, ground = GROUNDS.dark;
    const ctx: PlateContext = {
      width: 800, height: 500, params, seed: 3, rnd: mulberry32(3), theme: 'dark', bg: ground.bg, fg: ground.fg,
      thumbnail: false, palette: () => lookupPalette('ember'), stats(r) { rows = r; }, chart() {}, data: () => null,
    };
    const sim = (await plate)!.create(p5Stub(), ctx);
    sim.setup();
    return { params, sim, draw(frames: number) { for (let i = 0; i < frames; i++) sim.draw(); return Object.fromEntries(rows.map((r) => [r.label, r.value])); } };
  }

  /** The readouts after so many frames of 1/30 s at a latitude, against the closed forms. */
  function expectRight(rows: Record<string, string>, frames: number, lat: number, boost: number): void {
    const at = `${frames} frames at ${lat}°, ${boost}×`;
    const sin = Math.sin((lat * Math.PI) / 180), wz = EARTH_OMEGA * boost * sin, half = Math.PI / Math.hypot(W0, wz);
    // a turning point is seen one sample after it
    const seen = Math.floor((frames / 30 - 1.5 * DT) / half);
    const turned = Number(rows['plane turned since the release, clockwise from above'].replace('°', ''));
    expect(Math.abs(turned - (seen * wz * half * 180) / Math.PI), `${at}: turned ${turned}`).toBeLessThan(0.06);
    expect(rows['plane turned since the release, clockwise from above'], at).not.toBe('-0.0°');
    expect(rows['precession, theory Ω·sin φ'], at).toBe(lat ? `${(Math.abs(wz) * 1000).toFixed(2)} mrad/s` : '0');
    const measured = rows['precession, measured'];
    if (seen < 3) expect(measured, at).toBe('measuring…');
    else expect(Math.abs(parseFloat(measured) - Math.abs(wz) * 1000), `${at}: ${measured}`).toBeLessThan(0.05 + Math.abs(wz) * 5);
    if (seen >= 3 && lat) expect(Math.abs(Number(/\((-?[\d.]+) %\)/.exec(measured)![1])), `${at}: ${measured}`).toBeLessThan(0.5);
    expect(rows['full turn on the real Earth'], at).toBe(lat ? `${(23.93447 / Math.abs(sin)).toFixed(1)} h` : '∞');
    expect(Number(rows['half-swing π/√(ω₀² + Ωz²) of the rotating-frame equations (s)']), at).toBeCloseTo(half, 9);
    expect(rows['half-swing π/ω₀ of the same equations without the Coriolis force (s)'], at).toBe('1.200000000');
    const timed = rows['half-swing, measured between turning points (s)'];
    if (seen < 2) expect(timed, at).toBe('measuring…');
    else expect(Math.abs(Number(timed) - half), `${at}: ${timed}`).toBeLessThan(1e-6);
    for (const kept of ['energy ½|v|² + ½ω₀²r², largest relative change, numerics', 'J = xy′ − yx′ + Ωz r², largest change over ω₀a², numerics']) expect(Number(rows[kept]), `${at}: ${kept}`).toBeLessThan(1e-8);
  }

  it.each([48.85, 0, -33.9, 90, -0.05])('is right at %s° from the first frame on, after a reset and after a rebuild', async (lat) => {
    const m = await mount({ lat });
    // before the first turning point, just after it, and after many
    for (const [more, frames] of [[1, 1], [39, 40], [360, 400]]) expectRight(m.draw(more), frames, lat, 3000);
    m.sim.setup();
    expectRight(m.draw(40), 40, lat, 3000);
    m.params.lat = -lat;
    m.params.boost = '10000';
    m.sim.setup();
    expectRight(m.draw(40), 40, -lat, 10000);
    expectRight(m.draw(200), 240, -lat, 10000);
    // back again, nothing of the runs before is left: every row is that of a plate just opened
    m.params.lat = lat;
    m.params.boost = '1000';
    m.sim.setup();
    expect(m.draw(60)).toEqual((await mount({ lat, boost: '1000' })).draw(60));
  });

  it('gives the drift of the energy as a share of its start and that of J as a share of ω₀a², at two amplitudes', async () => {
    for (const amp of [0.05, 0.3]) {
      const wz = EARTH_OMEGA * 3000 * Math.sin((48.85 * Math.PI) / 180), rows = (await mount({ amp })).draw(60);
      let s: State = [amp, 0, 0, 0], dE = 0, dJ = 0;
      const start = invariants(s, W0, wz);
      for (let k = 0; k < 480; k++) {
        s = rk4(s, DT, W0, wz);
        const now = invariants(s, W0, wz);
        dE = Math.max(dE, Math.abs(now.E / start.E - 1));
        dJ = Math.max(dJ, Math.abs(now.J - start.J) / (W0 * amp * amp));
      }
      expect(Number(rows['energy ½|v|² + ½ω₀²r², largest relative change, numerics']) / dE).toBeCloseTo(1, 1);
      expect(Number(rows['J = xy′ − yx′ + Ωz r², largest change over ω₀a², numerics']) / dJ).toBeCloseTo(1, 1);
    }
  });

  it('starts a new count after a run that was held, with the new amplitude in every row', async () => {
    const held = await mount({ runs: 1, speed: 6, amp: 0.3 });
    const rows = held.draw(500);
    // forty turning points, then nothing moves
    expect(held.draw(50)).toEqual(rows);
    held.params.amp = 0.05;
    held.sim.setup();
    expect(held.draw(60)).toEqual((await mount({ runs: 1, speed: 6, amp: 0.05 })).draw(60));
  });
});
