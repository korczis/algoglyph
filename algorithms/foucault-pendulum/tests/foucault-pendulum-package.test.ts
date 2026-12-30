// The Algorithm Contract of the Foucault pendulum (ADR 0031) against the script read from disk, run
// in the lab module as the IDE runs it: the reference cases, seeded swings, the bounds, the broken
// variants, corrupted answers, and the oracle's own arithmetic, bound and picture.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rng } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { abs, add, approx, compare, dyadic, gamma, mul, neg, power, sub, total, type Dyadic } from '../../../src/contract/_dyadic.mjs';
import { exactRun, exactStep, LIMITS, ROUNDINGS, type Swing } from '../../../src/contract/foucault-pendulum.mjs';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { view } from '../../../src/contract/views/pendulum-states';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { testClient } from '../../../test/support/lab';
import { counting, exact, fraction, stepsOf, type Fraction, type Rounded } from '../../../test/support/rhai-steps';
import { checkFile, runFile } from '../../../test/support/package';

type Out = Record<string, any>;
const text = (f: string) => readFileSync(`algorithms/foucault-pendulum/${f}`, 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
const source = text('algorithm.rhai');
const { cases, refused } = JSON.parse(text('cases.json')) as {
  cases: { id: string; input: Swing; expect: Out }[]; refused: { id: string; input: unknown; validator: string }[];
};
const oracle = ORACLES['foucault-exact-steps'];
const props = contract.registry.properties;
const [CLOCK, STEPS, LAW, SUMS, TURNS] = props;
const lab = testClient();
const run = (input: unknown, src = source) => evaluate(lab, contract, src, input);
const named = (input: unknown, out: unknown) => oracle.judge(input, out, props).violations.map((v) => v.property);
const whole = (n: number): Dyadic => ({ m: BigInt(n), e: 0 });

/** A swing with numbers of every size the request allows, down to the smallest doubles. */
function seeded(seed: number, steps: number): Swing {
  const r = rng(seed), tiny = seed % 6 === 0 ? 300 : 3;
  const at = (most: number) => (r() < 0.5 ? -1 : 1) * most * 10 ** (-tiny * r());
  return { start: [at(1), at(1), at(10), at(10)], omega0: 0.1 + 9.9 * r(), omega_z: seed % 7 ? 20 * r() - 10 : 0, h: seed % 5 ? 0.0001 + 0.0999 * r() : 0.1, steps };
}

describe('the script', () => {
  it.each(cases.map((c) => [c.id, c] as const))('answers the reference case %s', async (_, c) => {
    const e = await run(c.input);
    expect([e.status, e.message, e.verdict, e.ownCheck, e.frameError]).toEqual(['ok', null, { ok: true, violations: [] }, true, null]);
    expect(oracle.matchesCase(c, e.output)).toBeNull();
    expect(e.frames).toHaveLength(c.input.steps + 1);
  });

  it('is judged right on 60 seeded swings, down to numbers with fewer digits than a double has', async () => {
    for (let seed = 1; seed <= 60; seed++) {
      const e = await run(seeded(seed, 30));
      expect([e.status, e.verdict, e.ownCheck], `seed ${seed}`).toEqual(['ok', { ok: true, violations: [] }, true]);
    }
  });

  it(`holds as the served tool at ${LIMITS.steps} steps with everything at its bound`, async () => {
    const input = { start: [1, 1, 10, 10], omega0: 10, omega_z: 10, h: 0.1, steps: LIMITS.steps };
    expect(preconditionFailures(contract.registry.validators, input)).toEqual([]);
    const { output, check } = await runFile('foucault-pendulum', input);
    expect([check, named(input, output)]).toEqual([true, []]);
    expect(output.derivatives).toBe(4 * LIMITS.steps);
  });

  it.each(refused.map((r) => [r.id, r] as const))('is not run on the refused request %s, and refuses it itself', async (_, r) => {
    expect(preconditionFailures(contract.registry.validators, r.input).map((f) => f.validator)).toEqual([r.validator]);
    expect((await run(r.input)).status).toBe('precondition');
    const says: Record<string, RegExp> = { 'three-numbers': /four numbers/, 'five-numbers': /at most 4/, 'too-wide': /start\[0\] is 1.01, beyond 1/, 'too-far-north': /start\[1\] is -1.5, beyond 1/, 'too-fast': /beyond 10/ };
    await expect(runFile('foucault-pendulum', r.input)).rejects.toThrow(says[r.id]);
  });

  it('finds a turning point right after a start in the middle, which Rhai’s own < would miss for a small swing', async () => {
    const input = { start: [0, 0, 1e-9, 0], omega0: 10, omega_z: 10, h: 0.1, steps: 3 };
    expect((await run(input)).output).toMatchObject({ turning_points: [1] });
    const plain = await run(input, mutate(source, [{ find: '(a - b).sign() < 0', replace: 'a < b' }]));
    expect(plain.output).toMatchObject({ turning_points: [] });
    expect(plain.verdict!.violations.map((v) => v.property)).toEqual([TURNS]);
  });
});

describe('its own check', () => {
  it('refuses a run from another start, whose every step is right', async () => {
    const { input } = cases[0], other = await runFile('foucault-pendulum', { ...input, start: [0.2, 0, 0, 1e-9] });
    expect([other.check, await checkFile('foucault-pendulum', input, other.output)]).toEqual([true, false]);
  });

  it('holds where numbers are so small that neighbours lie equally far, and names no state of a flat top', async () => {
    const { output, check } = await runFile('foucault-pendulum', { start: [0, 0, 1e-161, 0], omega0: 2.6, omega_z: 0, h: 0.1, steps: 30 });
    expect([check, output.turning_points]).toEqual([true, []]);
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

describe('the exact arithmetic', () => {
  it('holds a double exactly, and adds, multiplies and compares without rounding', () => {
    for (const x of [0, 1, -1, 0.1, -0.3, 1e300, 5e-324, 2 ** -1022, Number.MAX_VALUE]) expect(approx(dyadic(x))).toBe(x);
    expect(() => dyadic(NaN)).toThrow(/finite/);
    const [a, b] = [dyadic(0.1), dyadic(0.2)];
    // the exact sum of the doubles 0.1 and 0.2 lies between 0.3 and the double after it, which 0.1 + 0.2 gives
    expect([compare(add(a, b), dyadic(0.3)), compare(add(a, b), dyadic(0.1 + 0.2)), compare(a, a)]).toEqual([1, -1, 0]);
    expect(approx(mul(dyadic(3), dyadic(-0.25)))).toBe(-0.75);
    expect(compare(abs(neg(a)), a)).toBe(0);
    expect(compare(total(a, b, neg(a)), b)).toBe(0);
    expect(compare(sub(a, b), dyadic(0))).toBe(-1);
    expect(approx(power(-3))).toBe(0.125);
  });

  it('bounds k roundings from above, by less than one part in 2⁶⁰ too much', () => {
    for (const k of [1, 5, ROUNDINGS]) {
      // γ(1 − ku) ≥ ku, that is γ(2⁵³ − k) ≥ k
      const left = mul(gamma(k), { m: (1n << 53n) - BigInt(k), e: 0 });
      expect(compare(left, whole(k))).not.toBe(-1);
      expect(compare(left, add(whole(k), power(-60)))).toBe(-1);
    }
  });
});

describe('the oracle', () => {
  it('takes the polynomial that the four stages add up to in exact arithmetic', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const q = seeded(seed, 1), [w0, wz, h] = [q.omega0, q.omega_z, q.h].map(dyadic), half = power(-1);
      const der = (s: Dyadic[]) => [s[2], s[3], sub(mul(mul(whole(2), wz), s[3]), mul(mul(w0, w0), s[0])), sub(neg(mul(mul(w0, w0), s[1])), mul(mul(whole(2), wz), s[2]))];
      const go = (s: Dyadic[], k: Dyadic[], t: Dyadic) => s.map((v, i) => add(v, mul(k[i], t)));
      const s = q.start.map(dyadic), k1 = der(s), k2 = der(go(s, k1, mul(h, half))), k3 = der(go(s, k2, mul(h, half))), k4 = der(go(s, k3, h));
      const { value, sizes } = exactStep(s, q);
      s.forEach((v, i) => {
        const six = add(mul(whole(6), v), mul(h, total(k1[i], mul(whole(2), k2[i]), mul(whole(2), k3[i]), k4[i])));
        expect(compare(mul(whole(4), six), value[i]), `seed ${seed}`).toBe(0);
        expect(compare(abs(value[i]), sizes[i])).not.toBe(1);
      });
    }
  });

  it('takes the exact step that the script’s own text gives when nothing is rounded', () => {
    const step = stepsOf(source, exact);
    for (let seed = 1; seed <= 20; seed++) {
      const q = seeded(seed, 1), args = [q.h, q.omega0, q.omega_z].map(fraction), s = q.start.map(fraction);
      const { value } = exactStep(q.start.map(dyadic), q);
      for (const form of ['rk4', 'taylor']) step(form, s, ...args).forEach(({ top, bottom }: Fraction, i: number) => {
        const { m, e } = value[i];
        // top/bottom = m·2^e/24
        expect(24n * top * (e < 0 ? 1n << BigInt(-e) : 1n) === m * (e < 0 ? 1n : 1n << BigInt(e)) * bottom, `${form}, seed ${seed}, coordinate ${i}`).toBe(true);
      });
    }
  });

  it('allows as many roundings as the text of the script has on its longest way, for the step, the energy, J and its own check', () => {
    const n = { roundings: 0 }, s = [n, n, n, n], count = stepsOf(source, counting);
    const most = (v: Rounded[]) => Math.max(...v.map((x) => x.roundings));
    const { energy, j, t } = count('row', n, n, s, n, n);
    expect([most(count('rk4', s, n, n, n)), energy.roundings, j.roundings, count('square_distance', s).roundings, t.roundings]).toEqual([19, 5, 4, 2, 1]);
    expect(ROUNDINGS).toBe(19);
    // what the comment on `near` says of the other side
    expect([most(count('taylor', s, n, n, n)), most(count('taylor_size', s, n, n, n))]).toEqual([18, 18]);
    expect(source).toContain('the two sides of a step do at most 19 and 18');
    // a script that rounds once more is counted once more
    const more = mutate(source, [{ find: 'h / 6.0 * (', replace: 'h / 3.0 * 0.3 * (' }]);
    expect(most(stepsOf(more, counting)('rk4', s, n, n, n))).toBe(20);
  });

  it('says which kept quantity left the law, and to which side', async () => {
    // one step along x with no turning: x′ enters the energy and not J, y′ enters J and the energy only squared
    const input = { start: [0.2, 0, 0, 0], omega0: 2.6, omega_z: 0, h: 0.1, steps: 1 };
    const good = (await run(input)).output as Out;
    for (const by of [1e-12, -1e-12]) for (const [f, says] of [['vx', /the energy has left the law by (-?)/], ['vy', /J has left the law by (-?)/]] as const) {
      const states = [good.states[0], { ...good.states[1], [f]: good.states[1][f] + by }];
      const [{ message }] = oracle.judge(input, { ...good, states }, [LAW]).violations as Out[];
      const [, sign] = message.match(says)!;
      // x′ is negative there and x positive
      expect(sign).toBe(by > 0 === (f === 'vy') ? '' : '-');
    }
  });

  it('allows J four roundings of its terms and no ten', async () => {
    const { input } = cases[0], good = (await run(input)).output as Out;
    for (const s of good.states.slice(1)) {
      const size = Math.abs(s.x * s.vy) + Math.abs(s.y * s.vx) + input.omega_z * (s.x * s.x + s.y * s.y);
      for (const by of [10, -10]) {
        const states = good.states.map((q: Out) => (q.k === s.k ? { ...q, j: q.j + by * 2 ** -53 * size } : q));
        expect(named(input, { ...good, states }), `state ${s.k}`).toEqual([SUMS]);
      }
    }
  });

  it('refuses a coordinate that is off by 1e-14, at every state', async () => {
    const { input } = cases[0], good = (await run(input)).output as Out;
    for (let k = 1; k <= input.steps; k++) for (const f of ['x', 'y', 'vx', 'vy']) {
      const states = good.states.map((s: Out) => (s.k === k ? { ...s, [f]: s[f] + 1e-14 } : s));
      expect(named(input, { ...good, states }), `${f} of state ${k}`).toContain(STEPS);
    }
  });

  it('refuses a small push the same way at every step, and lets one inside the rounding pass', async () => {
    const { input } = cases[0];
    const pushed = (by: string) => run(input, mutate(source, [{ find: 'let next = square_distance(s);', replace: `s[0] += ${by};\n        let next = square_distance(s);` }]));
    expect((await pushed('0.0000000000001')).verdict!.violations.map((v) => v.property)).toEqual([STEPS, LAW]);
    // what the page says it cannot see: one unit in the last place
    const quiet = await pushed('0.00000000000000003');
    expect(quiet.output).not.toEqual((await run(input)).output);
    expect(quiet.verdict!.ok).toBe(true);
  });

  it('allows no more than the bound it states: 38 roundings’ worth, twice 19, is refused in every coordinate, to both sides', async () => {
    const u = 2 ** -53;
    let steps = 0, energies = 0;
    for (let seed = 1; seed <= 12; seed++) {
      // no numbers near the smallest doubles, whose own term of the bound is wider than twice γ
      const input = seeded(seed % 6 ? seed : seed + 100, 6), good = (await run(input)).output as Out;
      for (const k of [1, 3, 6]) for (const sign of [1, -1]) {
        const { sizes } = exactStep(['x', 'y', 'vx', 'vy'].map((f) => dyadic(good.states[k - 1][f])), input);
        const last = { ...input, steps: k }, states = good.states.slice(0, k + 1) as Out[];
        for (const [i, f] of ['x', 'y', 'vx', 'vy'].entries()) {
          const by = sign * 2 * 19 * u * (approx(sizes[i]) / 24);
          const moved = states.map((s) => (s.k === k ? { ...s, [f]: s[f] + by } : s));
          expect(oracle.judge(last, { ...good, states: moved }, [STEPS]).ok, `${f} of state ${k}, seed ${seed}, by ${by}`).toBe(false);
          steps++;
        }
        const energy = states[k].energy * (1 + sign * 12 * u);
        expect(named(last, { ...good, derivatives: 4 * k, states: states.map((s) => (s.k === k ? { ...s, energy } : s)) }), `energy of state ${k}, seed ${seed}`).toContain(SUMS);
        energies++;
      }
    }
    expect([steps, energies]).toEqual([288, 72]);
  });

  it('lets a change that leans one way at every step pass, and the page says how far it can go', async () => {
    const add = (s: number[], input: Swing) => {
      // each step may miss by its bound, and no step magnifies a miss (algorithm.lean, run_near): the bounds add up
      const { value, sizes } = exactStep(s.map(dyadic), input), miss = sizes.map((v) => (19 * 2 ** -53 * approx(v)) / 24);
      return { next: value.map((v) => approx(v) / 24), miss: Math.hypot(miss[0], miss[1], miss[2] / input.omega0, miss[3] / input.omega0) };
    };
    const reach = (input: Swing) => {
      let s = input.start, sum = 0;
      for (let k = 0; k < input.steps; k++) { const { next, miss } = add(s, input); s = next; sum += miss; }
      return sum;
    };
    expect(reach(cases[0].input)).toBeLessThan(2.1e-14);
    expect(reach(cases[0].input)).toBeGreaterThan(2e-14);
    for (const omega0 of [0.1, 10]) for (const omega_z of [0, 3, 10]) for (const h of [0.0001, 0.1]) expect(reach({ start: [1, 1, 10, -10], omega0, omega_z, h, steps: 400 })).toBeLessThan(1e-9);
    // a script that adds 3e-17 to x at every step is one of them
    const input = cases[0].input, leaning = await run(input, mutate(source, [{ find: 'let next = square_distance(s);', replace: 's[0] += 0.00000000000000003;\n        let next = square_distance(s);' }]));
    const end = (leaning.output as Out).states.at(-1), { state, scale } = exactRun(input);
    const gone = Math.hypot(...['x', 'y', 'vx', 'vy'].map((f, i) => approx(sub(mul(scale, dyadic(end[f])), state[i])) / approx(scale) / (i < 2 ? 1 : input.omega0)));
    expect(leaning.verdict!.ok).toBe(true);
    expect(gone).toBeGreaterThan(0);
    expect(gone).toBeLessThan(2.1e-14);
    expect(text('README.md')).toMatch(/at most 2\.1e−14 rope lengths, and in 400 steps at the limits of the request to less than 1e−9/);
  });

  it('names the property each corrupted field breaks', async () => {
    const { input } = cases[0];
    const good = (await run(input)).output as Out;
    const states = good.states as Out[];
    const at = (k: number, change: Out) => ({ states: states.map((s) => (s.k === k ? { ...s, ...change } : s)) });
    const wrong: [Out, string[]][] = [
      [{ states: undefined }, [CLOCK, STEPS, LAW, SUMS, TURNS]],
      [{ states: states.slice(0, -1) }, [CLOCK, STEPS, LAW, SUMS, TURNS]],
      [{ states: [...states, { ...states[40], k: 41 }] }, [CLOCK, STEPS, LAW, SUMS, TURNS]],
      [at(3, { k: 4 }), [CLOCK, STEPS, LAW, SUMS, TURNS]],
      [at(3, { vy: null }), [CLOCK, STEPS, LAW, SUMS, TURNS]],
      [at(7, { t: 0.7000000000000003 }), [CLOCK]],
      [{ derivatives: 159 }, [CLOCK]],
      [at(5, { energy: states[5].energy * (1 + 1e-14) }), [SUMS]],
      [at(5, { j: states[5].j + 1e-16 }), [SUMS]],
      [{ turning_points: undefined }, [TURNS]],
      [{ turning_points: [12, 24] }, [TURNS]],
      [{ turning_points: [12, 24, 35] }, [TURNS]],
      [{ turning_points: [24, 12, 36] }, [TURNS]],
      [{ turning_points: [0, 12, 24, 36] }, [TURNS]],
      [{ turning_points: [12, 24, 36, 40] }, [TURNS]],
      [{ turning_points: [12, 24, 24.5, 36] }, [TURNS]],
    ];
    expect([good.turning_points, states[7].t]).toEqual([[12, 24, 36], 0.7000000000000001]);
    for (const [change, violated] of wrong) expect(named(input, { ...good, ...change }), JSON.stringify(change)?.slice(0, 80)).toEqual(violated);
    // another start, with every later state taken from it: only the start is wrong
    const other = (await run({ ...input, start: [0.2, 0, 0, 1e-9] })).output;
    expect(named(input, other)).toEqual([CLOCK]);
  });

  it('leaves states whose distances agree to rounding to the script', () => {
    const input = { start: [0.5, 0, 0, 0], omega0: 1, omega_z: 0, h: 0.1, steps: 2 };
    const row = (k: number, x: number) => ({ k, t: k * 0.1, x, y: 0, vx: 0, vy: 0, energy: 0, j: 0 });
    const judge = (xs: number[], turning_points: number[]) => oracle.judge(input, { derivatives: 8, turning_points, states: xs.map((x, k) => row(k, x)) }, [TURNS]).ok;
    const next = 0.5 + 2 ** -53;
    expect([judge([0.5, next, 0.5], [1]), judge([0.5, next, 0.5], [])]).toEqual([true, true]);
    expect([judge([0.5, 0.6, 0.5], [1]), judge([0.5, 0.6, 0.5], [])]).toEqual([true, false]);
    expect([judge([0.6, 0.5, 0.4], [1]), judge([0.4, 0.5, 0.6], [1])]).toEqual([false, false]);
  });

  it('refuses a reference case that is wrong, or outside the bounds, and matches only the right answer', async () => {
    for (const c of cases) {
      expect(oracle.caseError(c), c.id).toBeNull();
      expect(oracle.caseError(oracle.contradict(c)), c.id).toMatch(/not the exact run/);
      expect(oracle.matchesCase(c, { states: [], turning_points: [] }), c.id).toMatch(/expected/);
    }
    const [c] = cases, { output } = await run(c.input);
    expect(oracle.matchesCase({ ...c, expect: { ...c.expect, turning_points: [] } }, output)).toMatch(/turning points/);
    expect(oracle.caseError({ input: { start: [] }, expect: {} })).toMatch(/precondition/);
    expect(oracle.caseError({ input: c.input, expect: { end: [0, 0, 0, 0] } })).toMatch(/tolerance/);
  });

  it('runs exactly: ten steps by the oracle are ten steps of the polynomial of the circle that turns at 2', () => {
    // ω₀ = 4, Ωz = 3: x + iy is multiplied by p(iz) with z = 1/4 at every step
    const { state, scale } = exactRun({ start: [1, 0, 0, 2], omega0: 4, omega_z: 3, h: 0.125, steps: 10 });
    const [c, s] = [1 - 1 / 32 + 1 / 6144, 1 / 4 - 1 / 384];
    let [x, y] = [1, 0];
    for (let k = 0; k < 10; k++) [x, y] = [c * x - s * y, s * x + c * y];
    [x, y, -2 * y, 2 * x].forEach((v, i) => expect(approx(state[i]) / approx(scale)).toBeCloseTo(v, 13));
  });

  it('shows only what the script listed', () => {
    const { frames } = ADAPTERS['pendulum-states'];
    const s = { k: 0, t: 0, x: 0.2, y: 0, vx: 0, vy: 0, energy: 0.1, j: 0.5 };
    expect(frames([s])).toEqual([{ step: 1, ...s }]);
    expect(() => frames('none')).toThrow(/not a list/);
    for (const bad of [{ k: 0.5 }, { x: 'east' }, { energy: null }]) expect(() => frames([s, { ...s, ...bad }])).toThrow(/trace step 2/);
  });
});

describe('the picture', () => {
  it('draws the track so far with the bob at its end, north up, inside its box', async () => {
    const { frames, input } = { frames: (await run(cases[0].input)).frames!, input: cases[0].input };
    const bob = (n: number) => view.svg(input, frames, n).match(/data-bob [^>]*cx="([^"]+)" cy="([^"]+)"/)!.slice(1).map(Number);
    const track = (n: number) => view.svg(input, frames, n).match(/<polyline [^>]*points="([^"]*)"/)![1].split(' ').filter(Boolean);
    expect([track(0).length, track(1).length, track(41).length]).toEqual([0, 1, 41]);
    expect(view.svg(input, frames, 0)).not.toContain('data-bob');
    expect(bob(1)).toEqual([465, 160]);
    // the first swing back turns clockwise: at state 13 the bob is in the west, a little to the north
    expect(bob(13)[0]).toBeLessThan(200);
    expect(bob(13)[1]).toBeLessThan(160);
    for (const p of track(41)) expect(p.split(',').map(Number).every((v, i) => v >= [175, 15][i] && v <= [465, 305][i])).toBe(true);
    const still = [{ ...(frames[0] as Out), x: 0, y: 0 }];
    expect(view.svg(input, still, 1)).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('says in words where the bob is', async () => {
    const frames = (await run(cases[0].input)).frames!;
    expect(view.caption(frames, 1, 'step')).toBe('State 1 of 41: after 0 steps, 0.000 s, the bob is at x 0.2000, y 0.000; energy 0.135200000, J 0.00660000000');
    expect(view.caption(frames, 0, 'step')).toMatch(/^State 1 of 41/);
    expect(view.caption(frames, 99, 'step')).toMatch(/^State 41 of 41: after 40 steps/);
    expect(view.caption(frames, 1, 'run')).toBe('41 states in the trace the script emitted.');
    expect(view.caption(frames.slice(0, 1), 1, 'run')).toBe('1 state in the trace the script emitted.');
    expect(view.caption([], 1, 'step')).toBe('No state yet.');
  });
});
