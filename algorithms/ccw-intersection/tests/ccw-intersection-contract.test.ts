// The Algorithm Contract of the segment intersection (ADR 0031) against the script read from disk,
// run in the lab module as the IDE runs it: the reference cases, seeded segments, the bounds, the
// broken variants, corrupted answers, and the oracle itself against solving for the meeting point.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rng } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { MAX_COORDINATE, MAX_SEGMENTS, meetingPairs, separatingAxis } from '../../../src/contract/ccw-intersection.mjs';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { view } from '../../../src/contract/views/meeting-pairs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { testClient } from '../../../test/support/lab';
import { runFile } from '../../../test/support/package';

type Out = Record<string, any>;
const text = (f: string) => readFileSync(`algorithms/ccw-intersection/${f}`, 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
const source = text('algorithm.rhai');
const { cases, refused } = JSON.parse(text('cases.json')) as {
  cases: { id: string; input: { segments: number[][] }; expect: Out }[]; refused: { id: string; input: unknown; validator: string }[];
};
const oracle = ORACLES['segments-by-separation'];
const props = contract.registry.properties;
const lab = testClient();
const run = (input: unknown, src = source) => evaluate(lab, contract, src, input);
const named = (input: unknown, out: unknown) => oracle.judge(input, out, props).violations.map((v) => v.property);

/** `n` segments on a grid of `size` steps a side: the smaller the grid, the more they touch and overlap. */
function seeded(seed: number, n: number, size: number) {
  const r = rng(seed), at = () => Math.floor(r() * size), segments: number[][] = [];
  while (segments.length < n) {
    const s = [at(), at(), at(), at()];
    if (s[0] !== s[2] || s[1] !== s[3]) segments.push(s);
  }
  return { segments };
}

/** Whether two segments share a point, by solving for it in exact fractions: not the oracle's way, nor the script's. */
function solved(s: number[], t: number[]) {
  const [a, b, c, d] = s.map(BigInt), [e, f, g, h] = t.map(BigInt);
  const [rx, ry, ux, uy, qx, qy] = [c - a, d - b, g - e, h - f, e - a, f - b];
  const unit = (n: bigint, m: bigint) => (m > 0n ? n >= 0n && n <= m : n <= 0n && n >= m);
  const den = rx * uy - ry * ux;
  if (den !== 0n) return unit(qx * uy - qy * ux, den) && unit(qx * ry - qy * rx, den);
  if (qx * ry - qy * rx !== 0n) return false;
  const p = qx * rx + qy * ry, q = (g - a) * rx + (h - b) * ry;
  return (p > q ? p : q) >= 0n && (p < q ? p : q) <= rx * rx + ry * ry;
}

describe('the script', () => {
  it.each(cases.map((c) => [c.id, c] as const))('answers the reference case %s', async (_, c) => {
    const e = await run(c.input);
    expect([e.status, e.message, e.verdict, e.ownCheck, e.frameError]).toEqual(['ok', null, { ok: true, violations: [] }, true, null]);
    expect(e.output!.pairs).toEqual(c.expect.pairs);
    expect(e.frames).toHaveLength(c.expect.pairs.length);
  });

  it('is judged right on 90 seeded requests, from crowded grids to sparse ones', async () => {
    for (let seed = 1; seed <= 90; seed++) {
      const input = seeded(seed, 2 + (seed % 14), [3, 8, 40][seed % 3]);
      const e = await run(input);
      expect([e.status, e.verdict, e.ownCheck], `seed ${seed}`).toEqual(['ok', { ok: true, violations: [] }, true]);
    }
  });

  it(`holds as the served tool at ${MAX_SEGMENTS} segments`, async () => {
    const input = seeded(5, MAX_SEGMENTS, MAX_COORDINATE);
    const { output, check } = await runFile('ccw-intersection', input);
    expect([check, named(input, output)]).toEqual([true, []]);
    expect(output).toMatchObject({ pairs_tested: 44850, orientation_tests: 179400 });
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
  it('finds a separating line exactly when solving finds no common point, on every pair of a 3 × 3 grid', () => {
    const points = Array.from({ length: 9 }, (_, i) => [i % 3, Math.floor(i / 3)]);
    const all = points.flatMap((a) => points.filter((b) => b !== a).map((b) => [...a, ...b]));
    expect(all).toHaveLength(72);
    for (const s of all) for (const t of all) expect(separatingAxis(s, t) === null, `${s} | ${t}`).toBe(solved(s, t));
  });

  it('names the property each corrupted field breaks', async () => {
    const { input, expect: want } = cases[0];
    const good = (await run(input)).output as Out;
    expect(good.pairs).toEqual(want.pairs);
    const pairs = good.pairs as number[][], count = pairs.length;
    const wrong: [Out, string[]][] = [
      [{ pairs: undefined }, ['pairs-by-separation', 'count-is-the-pairs-listed']],
      [{ pairs: [...pairs.slice(1), [1, 0]] }, ['pairs-by-separation']],
      [{ pairs: [...pairs.slice(1), [3, 4]] }, ['pairs-by-separation']],
      [{ pairs: pairs.slice(1), count: count - 1 }, ['pairs-by-separation']],
      [{ pairs: [...pairs].reverse() }, ['pairs-by-separation']],
      [{ count: count + 1 }, ['count-is-the-pairs-listed']],
      [{ pairs_tested: 14 }, ['tests-are-the-closed-form']],
      [{ orientation_tests: 0 }, ['tests-are-the-closed-form']],
    ];
    for (const [change, violated] of wrong) expect(named(input, { ...good, ...change }), JSON.stringify(change)).toEqual(violated);
  });

  it('refuses a reference case that is wrong, or outside the bounds, and matches only the right answer', () => {
    for (const c of cases) {
      expect(oracle.caseError(c), c.id).toBeNull();
      expect(oracle.caseError(oracle.contradict(c)), c.id).toMatch(/separation gives/);
      expect(oracle.matchesCase(c, { pairs: meetingPairs(c.input.segments) }), c.id).toBeNull();
      expect(oracle.matchesCase(c, { pairs: [[7, 9]] }), c.id).toMatch(/expected/);
    }
    expect(oracle.caseError({ input: { segments: [] }, expect: { pairs: [] } })).toMatch(/precondition/);
  });

  it('shows only what the script listed', () => {
    const { frames } = ADAPTERS['meeting-pairs'];
    expect(frames([[0, 2]])).toEqual([{ step: 1, i: 0, j: 2 }]);
    expect(() => frames('none')).toThrow(/not a list/);
    expect(() => frames([[0, 1], [2, 1]])).toThrow(/trace step 2/);
  });
});

describe('the picture', () => {
  const at = (id: string) => {
    const c = cases.find((x) => x.id === id)!;
    return { input: c.input, frames: ADAPTERS['meeting-pairs'].frames(c.expect.pairs) };
  };
  const drawn = (svg: string, what: RegExp) => svg.match(what)?.length ?? 0;

  it('draws every segment, the pairs so far and the pair of the step', () => {
    const { input, frames } = at('reference-request');
    expect(drawn(view.svg(input, frames, 0), /<line/g)).toBe(6);
    const third = view.svg(input, frames, 3);
    // segments 1 and 2 are in an earlier pair, 0 and 3 are the pair of the step
    expect([drawn(third, /stroke-blue-600/g), drawn(third, /data-pair/g), drawn(third, /<text/g)]).toEqual([2, 2, 6]);
    expect(view.caption(frames, 3, 'step')).toBe('Pair 3 of 6: segments 0 and 3 share a point');
    expect(view.caption(frames, 3, 'run')).toBe('6 pairs in the trace the script emitted.');
    expect(view.caption(frames.slice(0, 1), 1, 'run')).toBe('1 pair in the trace the script emitted.');
  });

  it('keeps the picture inside its box at the bound, for no pair, a flat drawing and a segment not in the request', () => {
    const { input, frames } = at('miss-by-one-at-the-bound');
    const flat = { segments: [[0, 0, 4, 0], [5, 0, 9, 0]] };
    for (const svg of [view.svg(input, frames, 9), view.svg(flat, [{ step: 1, i: 0, j: 7 }], 1)]) {
      expect(svg).not.toMatch(/NaN|Infinity|undefined/);
      for (const [, x] of svg.matchAll(/ x[12]="([^"]+)"/g)) expect(Math.abs(Number(x) - 320)).toBeLessThanOrEqual(320);
    }
    expect(view.caption(frames, 1, 'step')).toBe('No pair yet.');
    expect(drawn(view.svg(seeded(1, 30, 99), [], 0), /<text/g)).toBe(0);
  });
});
