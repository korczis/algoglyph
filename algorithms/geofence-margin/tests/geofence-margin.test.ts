// The geofence-margin package, read from disk and run on the lab module (the Rust runtime in wasm):
// its margins against the bits the original native code produced (the kernel's fixture), random
// shapes against the contract's oracle, every size at its limits, and what it refuses.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { reference, sideOf, sphereDistance, sphereTolerance, sphericalDistances, marginFrom, U32_MAX, VALIDATORS, winding, type Position, type Request } from '../../../src/contract/geofence-margin.mjs';
import { ORACLES } from '../../../src/contract/registry.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { view } from '../../../src/contract/views/geofence-edges';
import { testClient } from '../../../test/support/lab';

const DIR = 'algorithms/geofence-margin';
const source = readFileSync(`${DIR}/algorithm.rhai`, 'utf8');
const contract = JSON.parse(readFileSync(`${DIR}/contract.json`, 'utf8')) as Contract;
const cases = JSON.parse(readFileSync(`${DIR}/cases.json`, 'utf8')).cases as { id: string; input: Request }[];
const lab = testClient();

interface Output { margin_m: number; side: string; band_m: number; nearest_m: number; crossings: number; steps: unknown[] }

/** The package's answer, judged on the way: the oracle holds and the package's own check passes. */
async function answer(input: Request): Promise<Output> {
  const e = await evaluate(lab, contract, source, input);
  expect(e.status, `${e.message} for ${JSON.stringify(input)}`).toBe('ok');
  expect(e.verdict, JSON.stringify(input)).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e.output as unknown as Output;
}

/** The refusal the package itself gives, apart from the contract's preconditions. */
async function refusal(input: unknown): Promise<string> {
  const name = 'geofence-margin';
  await lab.ask({ op: 'install', name, source });
  const env = await lab.ask({ op: 'invoke', id: `user.${name}`, input });
  return env.ok ? '' : env.error.message;
}

const square = (h: number, lat = 1e6, lon = 1e6): Position[] => [[lat - h, lon - h], [lat - h, lon + h], [lat + h, lon + h], [lat + h, lon - h]];
const polygon = (geometry: Position[][], point: Position, band = { hysteresis_m: 0, accuracy_m: 0 }): Request => ({ shape: 'polygon', geometry, size_m: 0, point, ...band });
const circle = (size_m: number, point: Position, band = { hysteresis_m: 0, accuracy_m: 0 }): Request => ({ shape: 'circle', geometry: [[[1e6, 1e6]]], size_m, point, ...band });
const PATH: Position[] = [[1e6, 1e6], [1e6, 1179865]];
const corridor = (size_m: number, point: Position, geometry = [PATH]): Request => ({ shape: 'corridor', geometry, size_m, point, hysteresis_m: 0, accuracy_m: 0 });

const view64 = new DataView(new ArrayBuffer(8));
const bits = (v: number): string => { view64.setFloat64(0, v); return view64.getBigUint64(0).toString(16).padStart(16, '0'); };

/** A fixture row of one of the three shapes as a request. */
function requestOf(row: { f: string; in: number[] }): Request | null {
  const v = row.in;
  const at = (k: number): Position => [v[k], v[k + 1]];
  const list = (from: number, n: number): Position[] => Array.from({ length: n }, (_, k) => at(from + 2 * k));
  const rest = { point: at(v.length - 2), hysteresis_m: 15, accuracy_m: 10 };
  if (row.f === 'circle') return { shape: 'circle', geometry: [[at(0)]], size_m: v[2], ...rest };
  if (row.f === 'corridor') return { shape: 'corridor', geometry: [list(2, v[1])], size_m: v[0], ...rest };
  if (row.f !== 'polygon') return null;
  let from = 1 + v[0];
  const geometry = v.slice(1, 1 + v[0]).map((n) => { const ring = list(from, n); from += 2 * n; return ring; });
  return { shape: 'polygon', geometry, size_m: 0, ...rest };
}

describe('geofence-margin (algorithm.rhai)', () => {
  it('gives the bits of the original native code on every fixture shape the contract admits', async () => {
    const rows = JSON.parse(readFileSync('crates/algoglyph-kernels/fixtures/geo/reference.json', 'utf8')).rows as { f: string; in: number[]; out_bits: string[] }[];
    const admitted = rows.flatMap((row) => {
      const input = requestOf(row);
      return input && Object.values(VALIDATORS).every((x) => !x.check(input)) ? [{ input, want: row.out_bits[0] }] : [];
    });
    expect(admitted.length).toBe(665);
    for (const { input, want } of admitted) {
      const o = await answer(input);
      expect(bits(o.margin_m), JSON.stringify(input)).toBe(want);
    }
  });

  it('holds the oracle on random shapes from 100 m to 100 km, rings that cross themselves included', async () => {
    let x = 7;
    const unit = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 2 ** 32; };
    const int = (a: number, b: number) => Math.round(a + unit() * (b - a));
    const decided = { inside: 0, outside: 0, unknown: 0 } as Record<string, number>;
    for (let k = 0; k < 600; k++) {
      const c: Position = [int(-8e8, 8e8), int(-1.7e9, 1.7e9)];
      const h = 10 ** (4 + unit() * 3);
      const wide = h / Math.cos((c[0] / 1e7) * (Math.PI / 180));
      const near = (): Position => [int(c[0] - h, c[0] + h), int(c[1] - wide, c[1] + wide)];
      const list = (n: number) => Array.from({ length: n }, near);
      const shape = (['circle', 'polygon', 'corridor'] as const)[k % 3];
      const geometry = shape === 'circle' ? [[c]] : shape === 'corridor' ? [list(int(2, 6))] : Array.from({ length: int(1, 3) }, () => list(int(3, 9)));
      const o = await answer({ shape, geometry, size_m: shape === 'polygon' ? 0 : int(0, 2000), point: near(), hysteresis_m: int(0, 60), accuracy_m: int(0, 60) });
      decided[o.side]++;
    }
    for (const [side, n] of Object.entries(decided)) expect(n, side).toBeGreaterThan(20);
  });

  it('holds a size of 0 and the largest size the poles allow', async () => {
    expect((await answer(circle(0, [1e6, 1e6]))).margin_m).toBe(0);
    expect((await answer(circle(0, [1e6, 1e6 + 1]))).side).toBe('outside');
    expect((await answer(corridor(0, [1e6, 1.1e6]))).margin_m).toBeCloseTo(0, 6);
    // from 0.1° N the nearer pole is 89.9° away, 9 996 437.7 m
    const most = circle(9_996_437, [1e6, 1e6]);
    expect((await answer(most)).margin_m).toBe(9_996_437);
    expect(await refusal({ ...most, size_m: 9_996_438 })).toMatch(/pole/);
    expect(await refusal({ ...most, size_m: U32_MAX })).toMatch(/pole/);
    expect(await refusal({ ...most, size_m: U32_MAX + 1 })).toMatch(/above the maximum/);
    expect(await refusal({ ...most, size_m: -1 })).toMatch(/below the minimum/);
  });

  it('holds hysteresis and accuracy at 0 and at their maximum, and adds them', async () => {
    const inside: Position = [1_007_195, 1e6]; // 80 m north of the centre, 20 m inside 100 m
    const side = async (hysteresis_m: number, accuracy_m: number) => (await answer(circle(100, inside, { hysteresis_m, accuracy_m }))).side;
    expect(await side(0, 0)).toBe('inside');
    expect(await side(19, 0)).toBe('inside');
    expect(await side(0, 19)).toBe('inside');
    expect(await side(10, 10)).toBe('unknown');
    expect(await side(U32_MAX, 0)).toBe('unknown');
    expect((await answer(circle(100, inside, { hysteresis_m: U32_MAX, accuracy_m: U32_MAX }))).band_m).toBe(2 * U32_MAX);
  });

  it('is 0 up to rounding on an edge and on a vertex, so any band makes it unknown', async () => {
    const rings = [square(50_000), square(10_000)];
    const on: Position[] = [[1_050_000, 1e6], [950_000, 1e6], [1e6, 950_000], [1_010_000, 1_000_003], ...rings.flat()];
    for (const p of on) {
      const o = await answer(polygon(rings, p, { hysteresis_m: 1, accuracy_m: 0 }));
      expect(Math.abs(o.margin_m), String(p)).toBeLessThan(1e-9);
      expect(o.side).toBe('unknown');
    }
  });

  it('reads a ring with and without its closing point alike, and a repeated path point as nothing', async () => {
    const p: Position = [1_005_000, 1_030_000];
    const closed = [square(50_000), square(10_000)].map((r) => [...r, r[0]]);
    expect(await answer(polygon(closed, p))).toEqual(await answer(polygon([square(50_000), square(10_000)], p)));
    const twice = await answer(corridor(60, p, [[PATH[0], PATH[0], PATH[1]]]));
    expect(twice.margin_m).toBe((await answer(corridor(60, p))).margin_m);
    expect(twice.steps).toHaveLength(2);
  });

  it('counts a hole as outside, and a star wound twice around its centre too', async () => {
    const hole = await answer(polygon([square(50_000), square(10_000)], [1e6, 1e6]));
    expect([hole.side, hole.crossings]).toEqual(['outside', 2]);
    expect((await answer(polygon([square(50_000)], [1e6, 1e6]))).side).toBe('inside');
    const star = cases.find((c) => c.id === 'star-centre')!.input;
    expect(Math.abs(winding(star))).toBe(2);
    expect((await answer(star)).side).toBe('outside');
  });

  it('refuses exactly what the contract\'s preconditions refuse', async () => {
    const p: Position = [0, 0];
    const bad: [string, unknown, RegExp][] = [
      ['a pole', polygon([[[0, 0], [0, 10], [900_000_000, 5]]], p), /pole/],
      ['a band over a pole', { ...circle(200, p), geometry: [[[899_990_000, 0]]] }, /pole/],
      ['a ring across the antimeridian', polygon([[[0, 1.799e9], [0, -1.799e9], [1e7, -1.799e9]]], p), /antimeridian/],
      ['a band across the antimeridian', corridor(200, p, [[[0, 1.799e9], [0, 1.79999e9]]]), /antimeridian/],
      ['a position out of range', circle(5, [900_000_001, 0]), /within ±90°/],
      ['a vertex out of range', polygon([[[0, 0], [0, 10], [5, 1_800_000_001]]], p), /within ±90°/],
      ['a position of three numbers', circle(5, [0, 0, 0] as unknown as Position), /within ±90°|at most 2/],
      ['a ring of two points and a closing one', polygon([[[0, 0], [0, 10], [0, 0]]], p), /at least 3/],
      ['a hole of two points', polygon([square(50_000), [[0, 0], [0, 10]]], p), /at least 3/],
      ['a path of one place', corridor(5, p, [[[0, 0], [0, 0]]]), /at least 2 distinct/],
      ['two centres', { ...circle(5, p), geometry: [[[0, 0], [5, 5]]] }, /one centre/],
      ['two paths', corridor(5, p, [PATH, PATH]), /one list/],
      ['no outline', polygon([], p), /at least its outline/],
      ['a polygon with a size', { ...polygon([square(50_000)], p), size_m: 1 }, /no size_m/],
      ['an unknown shape', { ...circle(5, p), shape: 'ellipse' }, /not one of/],
      ['a list of 513 positions', polygon([Array.from({ length: 513 }, (_, i): Position => [i, i * i])], p), /at most 512/],
    ];
    for (const [what, input, why] of bad) {
      expect(await refusal(input), what).toMatch(why);
      expect(Object.values(VALIDATORS).map((x) => x.check(input)).find(Boolean), what).toBeTruthy();
    }
  });

  it('is refused by the oracle when a defect is planted in it', async () => {
    const plant = async (input: Request, find: string, replace: string) =>
      (await evaluate(lab, contract, mutate(source, [{ find, replace }]), input)).verdict!.violations.map((v) => v.property);
    const inTheRing = cases[0].input;
    const inTheHole = cases[1].input;
    const inTheBand = cases.find((c) => c.id === 'circle-within-the-band')!.input;
    expect(await plant(inTheHole, 'if crossings % 2 == 1', 'if crossings > 0')).toContain('geofence-containment-by-winding');
    expect(await plant(inTheBand, 'if less(band, margin) { "inside" }', 'if less(0.0, margin) { "inside" }')).toEqual(['geofence-side-follows-margin']);
    expect(await plant(inTheBand, '2.0 * earth_radius() * arcsin(h.sqrt())', '2.0 * 6378137.0 * arcsin(h.sqrt())')).toContain('geofence-margin-on-the-sphere');
    expect(await plant(inTheRing, 'nearest_m: nearest });\n        }', 'nearest_m: d });\n        }')).toContain('geofence-steps-replay');
  });

  it('runs every exercise: the broken variant violates what the entry says', async () => {
    for (const ex of contract.declarations.pedagogy.exercises) {
      const e = await evaluate(lab, contract, mutate(source, ex.mutations!), ex.input);
      expect(e.status, `${ex.id}: ${e.message}`).toBe('ok');
      expect(e.verdict!.violations.map((v) => v.property), ex.id).toEqual(expect.arrayContaining(ex.violates!));
    }
  });
});

describe('the geofence oracle (src/contract/geofence-margin.mjs)', () => {
  const oracle = ORACLES['geofence-margin-reference'];
  it('measures known lengths on the sphere', () => {
    expect(sphereDistance([0, 0], [1e7, 0])).toBeCloseTo(111_195.0802335329, 6);
    expect(sphereDistance([-9e8, 0], [9e8, 0])).toBeCloseTo(Math.PI * 6_371_008.8, 6);
    expect(sphereDistance([0, 1.799e9], [0, -1.799e9])).toBeCloseTo(22_239.016, 3);
  });

  it('states a tolerance a margin must keep, below half a metre at geofence size', () => {
    const input = cases[0].input;
    expect(sphereTolerance(input)).toBeLessThan(0.5);
    expect(reference(input).side).toBe(sideOf(marginFrom(input, sphericalDistances(input)), 25));
  });

  it('refuses a case whose expectation is wrong, and one that breaks a precondition', () => {
    for (const c of cases) {
      expect(oracle.caseError(c), c.id).toBeNull();
      expect(oracle.caseError(oracle.contradict(c)), c.id).toMatch(/expects margin_m/);
    }
    expect(oracle.caseError({ ...cases[0], input: { ...cases[0].input, size_m: 3 } })).toMatch(/precondition/);
  });

  it('answers a malformed output with a violation, never with a pass', () => {
    const names = contract.declarations.contract.properties;
    for (const out of [{}, { margin_m: 'far', side: 'inside', band_m: 25, steps: [] }, { margin_m: 1, side: 'inside', band_m: 25, steps: [{ ring: 0.5 }] }]) {
      expect(oracle.judge(cases[0].input, out, names).ok).toBe(false);
    }
  });
});

describe('the view of the edges', () => {
  it('draws each shape with one mark for each edge tried and no text from the script', async () => {
    for (const c of cases) {
      const e = await evaluate(lab, contract, source, c.input);
      const svg = view.svg(c.input, e.frames, 2);
      expect(svg.match(/data-edge=/g)?.length, c.id).toBe(Math.min(2, e.frames.length));
      expect(svg, c.id).not.toMatch(/NaN|Infinity|undefined/);
      expect(view.caption(e.frames, 1, 'step')).toMatch(/^Edge 1 of \d+: [\d.]+ m away/);
    }
    expect(view.caption([], 0, 'step')).toBe('No edge yet.');
    expect(view.caption([], 0, 'run')).toBe('0 edges in the trace the script emitted.');
  });
});
