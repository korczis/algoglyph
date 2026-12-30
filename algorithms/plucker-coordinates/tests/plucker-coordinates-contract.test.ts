// The Algorithm Contract of the Plücker coordinates (ADR 0031) against the script read from disk,
// run in the lab module as the IDE runs it: the reference cases, seeded lines, the bounds, the
// broken variants, corrupted answers, and the oracle itself against solving for the meeting point.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rng } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { eliminate, lie, MAX_COORDINATE, MAX_LINES, pairsOf } from '../../../src/contract/plucker-coordinates.mjs';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { view } from '../../../src/contract/views/line-pairs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { testClient } from '../../../test/support/lab';
import { runFile } from '../../../test/support/package';

type Out = Record<string, any>;
const text = (f: string) => readFileSync(`algorithms/plucker-coordinates/${f}`, 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
const source = text('algorithm.rhai');
const { cases, refused } = JSON.parse(text('cases.json')) as {
  cases: { id: string; input: { lines: number[][] }; expect: Out }[]; refused: { id: string; input: unknown; validator: string }[];
};
const oracle = ORACLES['lines-by-elimination'];
const props = contract.registry.properties;
const lab = testClient();
const run = (input: unknown, src = source) => evaluate(lab, contract, src, input);
const named = (input: unknown, out: unknown) => oracle.judge(input, out, props).violations.map((v) => v.property);

/** `n` lines on a cube of `size` steps a side: the smaller the cube, the more lines share a plane. */
function seeded(seed: number, n: number, size: number, unit = 1) {
  const r = rng(seed), at = () => unit * (Math.floor(r() * size) - Math.floor(size / 2)), lines: number[][] = [];
  while (lines.length < n) {
    const l = [at(), at(), at(), at(), at(), at()];
    if ([0, 1, 2].some((k) => l[k] !== l[k + 3])) lines.push(l);
  }
  return { lines };
}

/** How two lines lie by solving a + s·u = c + t·v by Cramer's rule in the two coordinates where the
 * directions differ, then trying the third: not the oracle's way, nor the script's. */
function solved(l: number[], m: number[]): 'pass' | 'meet' | 'parallel' | 'same' {
  const u = [0, 1, 2].map((k) => l[k + 3] - l[k]), v = [0, 1, 2].map((k) => m[k + 3] - m[k]), w = [0, 1, 2].map((k) => m[k] - l[k]);
  for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
    const den = u[a] * v[b] - u[b] * v[a];
    if (!den) continue;
    const s = w[a] * v[b] - w[b] * v[a], t = w[a] * u[b] - w[b] * u[a];
    return s * u[c] === den * w[c] + t * v[c] ? 'meet' : 'pass';
  }
  const k = u.findIndex((x) => x !== 0);
  return [0, 1, 2].every((x) => w[x] * u[k] === w[k] * u[x]) ? 'same' : 'parallel';
}

describe('the script', () => {
  it.each(cases.map((c) => [c.id, c] as const))('answers the reference case %s', async (_, c) => {
    const e = await run(c.input);
    expect([e.status, e.message, e.verdict, e.ownCheck, e.frameError]).toEqual(['ok', null, { ok: true, violations: [] }, true, null]);
    expect((e.output as Out).pairs.map((p: Out) => p.side)).toEqual(c.expect.sides);
    expect((e.output as Out).pairs.map((p: Out) => p.relation)).toEqual(c.expect.relations);
    expect(e.frames).toHaveLength(c.expect.sides.length);
  });

  it('is judged right on 90 seeded requests, from crowded cubes to sparse ones', async () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 90; seed++) {
      const input = seeded(seed, 2 + (seed % 9), [3, 5, 40][seed % 3]);
      const e = await run(input);
      expect([e.status, e.verdict, e.ownCheck], `seed ${seed}`).toEqual(['ok', { ok: true, violations: [] }, true]);
      for (const p of (e.output as Out).pairs) seen.add(p.relation);
    }
    expect([...seen].sort()).toEqual(['clockwise', 'counterclockwise', 'meet', 'parallel', 'same']);
  });

  it(`holds as the served tool at ${MAX_LINES} lines as far out as the bound allows`, async () => {
    const input = seeded(5, MAX_LINES, 2 * MAX_COORDINATE + 1);
    const { output, check } = await runFile('plucker-coordinates', input);
    expect([check, named(input, output)]).toEqual([true, []]);
    expect(output).toMatchObject({ side_products: 1770, passing: 1770, coplanar: 0, multiplications: 10980 });
  });

  it.each(refused.map((r) => [r.id, r] as const))('is not run on the refused request %s', async (_, r) => {
    expect(preconditionFailures(contract.registry.validators, r.input).map((f) => f.validator)).toEqual([r.validator]);
    expect((await run(r.input)).status).toBe('precondition');
  });
});

describe('a broken script is refused by the oracle, outside it', () => {
  for (const x of contract.declarations.pedagogy.exercises) {
    it(`${x.id}: the oracle names exactly the properties the exercise says`, async () => {
      const e = await run(x.input, mutate(source, x.mutations!));
      expect(e.status, e.message ?? '').toBe('ok');
      expect(e.verdict!.violations.map((v) => v.property)).toEqual(x.violates);
      expect(e.ownCheck).toBe(x.id === 'check-lies');
      expect((await run(x.input)).verdict!.ok).toBe(true);
    });
  }
});

describe('the oracle', () => {
  it('agrees with solving for the common point on every pair of lines of a 2 × 2 × 3 grid', () => {
    const points = Array.from({ length: 12 }, (_, i) => [i % 2, Math.floor(i / 2) % 2, Math.floor(i / 4)]);
    const all = points.flatMap((a) => points.filter((b) => b !== a).map((b) => [...a, ...b]));
    expect(all).toHaveLength(132);
    const seen: Record<string, number> = {};
    for (const l of all) for (const m of all) {
      const { side, relation } = lie(l, m);
      const kind = side !== 0 ? 'pass' : relation;
      if (kind !== solved(l, m)) expect(kind, `${l} | ${m}`).toBe(solved(l, m));
      seen[kind] = (seen[kind] ?? 0) + 1;
    }
    expect(Object.keys(seen).sort()).toEqual(['meet', 'parallel', 'pass', 'same']);
  });

  it('eliminates to the known rank and determinant', () => {
    expect(eliminate([[2, 0], [0, 3]])).toEqual({ rank: 2, det: 6n });
    expect(eliminate([[0, 1], [1, 0]])).toEqual({ rank: 2, det: -1n });
    expect(eliminate([[1, 2], [2, 4]])).toEqual({ rank: 1, det: 0n });
    expect(eliminate([[0, 0, 5], [0, 2, 1]])).toEqual({ rank: 2, det: 0n });
    // the determinant of a Vandermonde matrix is the product of the differences
    expect(eliminate([1, 2, 4, 7].map((x) => [1, x, x * x, x ** 3])).det).toBe(BigInt(1 * 3 * 6 * 2 * 5 * 3));
  });

  it('names the property each corrupted field breaks', async () => {
    const { input } = cases[0];
    const good = (await run(input)).output as Out;
    const pairs = good.pairs as Out[], coordinates = good.coordinates as number[][];
    const COORDS = 'coordinates-hold-both-points', SIDES = 'sides-are-volumes', REL = 'relations-by-rank', COUNT = 'counts-are-the-closed-form';
    const at = (k: number, change: Out) => pairs.map((p, n) => (n === k ? { ...p, ...change } : p));
    const row = (n: number, r: unknown) => coordinates.map((c, k) => (k === n ? r : c));
    const wrong: [Out, string[]][] = [
      [{ coordinates: undefined }, [COORDS]],
      [{ coordinates: coordinates.slice(1) }, [COORDS]],
      [{ coordinates: row(2, [1, 2, 3]) }, [COORDS]],
      [{ coordinates: row(1, coordinates[1].map((v) => -v)) }, [COORDS]],
      [{ coordinates: row(1, coordinates[1].map((v, k) => (k === 4 ? v + 1 : v))) }, [COORDS]],
      [{ pairs: undefined }, [SIDES, REL]],
      [{ pairs: pairs.slice(1) }, [SIDES, REL]],
      [{ pairs: [pairs[1], pairs[0], ...pairs.slice(2)] }, [SIDES, REL]],
      [{ pairs: at(0, { side: -120 }) }, [SIDES]],
      [{ pairs: at(0, { side: 119 }) }, [SIDES]],
      // what only reads as the number is not the number
      [{ pairs: at(0, { side: '120' }) }, [SIDES]],
      [{ pairs: at(0, { side: [120] }) }, [SIDES]],
      [{ coordinates: row(1, coordinates[1].map(String)) }, [COORDS]],
      [{ side_products: '15' }, [COUNT]],
      [{ pairs: at(0, { relation: 'clockwise' }) }, [REL]],
      [{ pairs: at(3, { relation: 'meet' }) }, [REL]],
      [{ pairs: at(4, { relation: 'parallel' }) }, [REL]],
      [{ side_products: 14 }, [COUNT]],
      [{ passing: 11, coplanar: 4 }, [COUNT]],
      [{ multiplications: 0 }, [COUNT]],
    ];
    expect(pairs.slice(0, 5).map((p) => p.relation)).toEqual(['counterclockwise', 'clockwise', 'meet', 'parallel', 'same']);
    for (const [change, violated] of wrong) expect(named(input, { ...good, ...change }), JSON.stringify(change)).toEqual(violated);
  });

  it('refuses a reference case that is wrong, or outside the bounds, and matches only the right answer', () => {
    for (const c of cases) {
      expect(oracle.caseError(c), c.id).toBeNull();
      expect(oracle.caseError(oracle.contradict(c)), c.id).toMatch(/elimination gives/);
      expect(oracle.matchesCase(c, { pairs: pairsOf(c.input.lines) }), c.id).toBeNull();
      expect(oracle.matchesCase(c, { pairs: [] }), c.id).toMatch(/expected/);
    }
    expect(oracle.caseError({ input: { lines: [] }, expect: {} })).toMatch(/precondition/);
  });

  it('shows only what the script listed', () => {
    const { frames } = ADAPTERS['line-pairs'];
    const pair = { i: 0, j: 2, side: 5, relation: 'counterclockwise' };
    expect(frames([pair])).toEqual([{ step: 1, ...pair }]);
    expect(() => frames('none')).toThrow(/not a list/);
    for (const bad of [{ i: 2 }, { side: 0.5 }, { relation: 'near' }]) expect(() => frames([pair, { ...pair, ...bad }])).toThrow(/trace step 2/);
  });
});

describe('the picture', () => {
  const at = (id: string) => {
    const c = cases.find((x) => x.id === id)!;
    return { input: c.input, frames: ADAPTERS['line-pairs'].frames(pairsOf(c.input.lines)) };
  };
  const drawn = (svg: string, what: RegExp) => svg.match(what)?.length ?? 0;
  const points = (svg: string, what: string) => svg.match(new RegExp(`data-eye="${what}"[^>]*points="([^"]+)"`))![1]
    .split(' ').map((p) => p.split(',').map(Number));

  it('draws every line, the pair of the step and what is seen along the first', () => {
    const { input, frames } = at('reference-request');
    expect(drawn(view.svg(input, frames, 0), /<line/g)).toBe(6);
    const first = view.svg(input, frames, 1);
    expect([drawn(first, /data-pair/g), drawn(first, /data-eye/g), drawn(first, /<text/g)]).toEqual([2, 3, 6]);
    // lines 0 and 3 are parallel, 0 and 4 are one line: a ring in place of an arrow
    for (const step of [4, 5]) expect(drawn(view.svg(input, frames, step), /data-eye="arrow"/g)).toBe(0);
    expect(view.caption(frames, 1, 'step')).toBe('Pair 1 of 15: lines 0 and 1 pass, the second counterclockwise around the first, side product 120');
    expect(view.caption(frames, 1, 'run')).toBe('15 pairs in the trace the script emitted.');
    expect(view.caption(frames.slice(0, 1), 1, 'run')).toBe('1 pair in the trace the script emitted.');
    expect(view.caption(frames, 0, 'step')).toBe('Pair 1 of 15: lines 0 and 1 pass, the second counterclockwise around the first, side product 120');
    expect(view.caption([], 1, 'step')).toBe('No pair yet.');
  });

  it('shows the second line going around the dot the way the sign says', () => {
    let passing = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const input = seeded(seed, 4, 9);
      const frames = ADAPTERS['line-pairs'].frames(pairsOf(input.lines));
      frames.forEach((r: any, k: number) => {
        if (r.side === 0) return;
        const [[ax, ay], [bx, by]] = points(view.svg(input, frames, k + 1), 'second');
        // y points down on the page, so a counterclockwise turn has a negative cross product there
        const turn = (ax - 490) * (by - 160) - (ay - 160) * (bx - 490);
        if (Math.abs(turn) > 200) { passing++; expect(Math.sign(-turn), `seed ${seed} pair ${k}`).toBe(Math.sign(r.side)); }
      });
    }
    expect(passing).toBeGreaterThan(60);
  });

  it('keeps the picture inside its box at the bound, for a flat drawing and a line not in the request', () => {
    const { input, frames } = at('largest-side');
    const flat = { lines: [[0, 0, 0, 1, 0, 0], [5, 0, 0, 9, 0, 0]] };
    for (const svg of [view.svg(input, frames, 9), view.svg(flat, [{ step: 1, i: 0, j: 7, side: 1, relation: 'meet' }], 1)]) {
      expect(svg).not.toMatch(/NaN|Infinity|undefined/);
      for (const [, x] of svg.matchAll(/ x[12]="([^"]+)"/g)) expect(Math.abs(Number(x) - 320)).toBeLessThanOrEqual(320);
      for (const [, y] of svg.matchAll(/ y[12]="([^"]+)"/g)) expect(Math.abs(Number(y) - 160)).toBeLessThanOrEqual(160);
    }
    expect(drawn(view.svg(seeded(1, 30, 99), [], 0), /<text/g)).toBe(0);
    expect(view.svg({ lines: [[0, 0, 0, 0.1, 0.2, 0.3], [1, 0, 0, 2, 0, 0]] }, frames, 1)).toMatch(/out of range/);
  });
});
