// The foucault-pendulum entries of the contract registries (ADR 0032): the independent judge of
// algorithms/foucault-pendulum/algorithm.rhai. The script takes four rounded derivatives a step. The
// oracle takes none: the equations are linear, s′ = As, so one exact step is the polynomial
// 24s + 24hAs + 12h²A²s + 4h³A³s + h⁴A⁴s over 24, and it is evaluated in whole numbers times powers
// of two (./_dyadic.mjs) from the state the answer itself states. The answer may miss it by what its
// own roundings can do and no more. Discovered by src/contract/modules.generated.mjs.
import { abs, add, approx, compare, dyadic, gamma, mul, power, sub, total } from './_dyadic.mjs';
import { eventError, judgeWith } from './_judge.mjs';

/** The package's own bounds (`fn meta()` and its refusals). */
export const LIMITS = { place: 1, speed: 10, omega0: [0.1, 10], omega_z: [-10, 10], h: [0.0001, 0.1], steps: 400 };

/**
 * The most roundings on any way from a number of the state to the next state. In a derivative ω₀² (1)
 * times a place adds 2 and the sum 1, so 3 (doubling is exact); going to the next stage adds 2, times
 * the step and plus the state. Places wait one stage for their velocities, so the fourth derivative
 * carries at most 15, the sum of the four 16, and h/6 (1), its product and the state bring it to 19.
 * The package's test counts them from the text of the script.
 */
export const ROUNDINGS = 19;
/** Energy: ω₀² (1), r² (2), their product (1) and the last sum (1). J: Ωz·r² (3) and the last sum (1). */
const ENERGY_ROUNDINGS = 5;
const J_ROUNDINGS = 4;
/** r²: a square and a sum. */
const SQUARE_ROUNDINGS = 2;
/**
 * A product below 2⁻¹⁰²² loses up to 2⁻¹⁰⁷⁵ instead of a share of itself. A step has 2⁵ products that
 * can be so small, and what follows enlarges such a loss at most (1 + h(ω₀² + 2|Ωz| + 1))⁴ ≤ 13.1⁴ < 2¹⁵ times.
 */
const TINY = power(-1055);

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isInt = (v) => Number.isInteger(v);
const within = (v, [lo, hi]) => isNum(v) && v >= lo && v <= hi;
const FIELDS = ['x', 'y', 'vx', 'vy'];
const whole = (n) => ({ m: BigInt(n), e: 0 });

/** A·s for exact numbers; with positive factors it gives the size of the terms. */
const flow = (s, w2, twice, turn) => [s[2], s[3], add(mul(w2, s[0]), mul(twice, s[3])), add(mul(w2, s[1]), mul(turn, s[2]))];

/** What the script's equations are for exact numbers, with their true signs. */
function along(s, input) {
  const twice = mul(whole(2), dyadic(input.omega_z)), w2 = mul(dyadic(input.omega0), dyadic(input.omega0));
  return flow(s, mul(whole(-1), w2), twice, mul(whole(-1), twice));
}

/** 24 times one exact step from s, and 24 times the same sum with every term taken positive. */
export function exactStep(s, input) {
  const h = dyadic(input.h), w2 = mul(dyadic(input.omega0), dyadic(input.omega0)), twice = mul(whole(2), dyadic(input.omega_z));
  let term = s, size = s.map(abs), value = term.map((v) => mul(whole(24), v)), sizes = size.map((v) => mul(whole(24), v));
  for (const weight of [24, 12, 4, 1]) {
    term = along(term, input).map((v) => mul(h, v));
    size = flow(size, w2, abs(twice), abs(twice)).map((v) => mul(h, v));
    value = value.map((v, i) => add(v, mul(whole(weight), term[i])));
    sizes = sizes.map((v, i) => add(v, mul(whole(weight), size[i])));
  }
  return { value, sizes };
}

/** The exact run of the method, no rounding anywhere: each state as whole numbers over 24^k. */
export function exactRun(input) {
  let s = input.start.map(dyadic);
  for (let k = 0; k < input.steps; k++) s = exactStep(s, input).value;
  return { state: s, scale: { m: 24n ** BigInt(input.steps), e: 0 } };
}

const place = (row) => FIELDS.map((f) => dyadic(row[f]));
const squared = (s) => add(mul(s[0], s[0]), mul(s[1], s[1]));
/** Whether |got − want| > bound, decided exactly. */
const off = (got, want, bound) => compare(abs(sub(got, want)), bound) > 0;
/** What k roundings can do to a sum whose terms have this size; both sides may be `times` as large as the number itself. */
const slack = (k, size, times = 1) => add(mul(gamma(k), size), mul(whole(times), TINY));

/** What is wrong with the shape of the states, or null: one row a step, of finite numbers, counted from 0. */
function shapeError(input, out) {
  const rows = out.states;
  if (!Array.isArray(rows) || rows.length !== input.steps + 1) return `${rows?.length ?? 'no'} states are listed, ${input.steps} steps have ${input.steps + 1}`;
  const k = rows.findIndex((r, at) => r?.k !== at || ![...FIELDS, 't', 'energy', 'j'].every((f) => isNum(r[f])));
  return k < 0 ? null : `state ${k} is not numbered ${k} with a time, a place, a velocity, an energy and J`;
}

export const VALIDATORS = {
  'swing-in-range': {
    title: `start is [x, y, x′, y′] with x and y at most ${LIMITS.place} and x′ and y′ at most ${LIMITS.speed} in size, omega0 is ${LIMITS.omega0.join(' to ')}, omega_z ${LIMITS.omega_z.join(' to ')}, h ${LIMITS.h.join(' to ')} and steps an integer 1 to ${LIMITS.steps}`,
    check(input) {
      const s = input?.start;
      if (!Array.isArray(s) || s.length !== 4 || !s.every((v, i) => isNum(v) && Math.abs(v) <= (i < 2 ? LIMITS.place : LIMITS.speed))) return `start must be [x, y, x′, y′], x and y at most ${LIMITS.place} and x′ and y′ at most ${LIMITS.speed} in size`;
      for (const f of ['omega0', 'omega_z', 'h']) if (!within(input[f], LIMITS[f])) return `${f} must be a number from ${LIMITS[f][0]} to ${LIMITS[f][1]}`;
      return isInt(input.steps) && input.steps >= 1 && input.steps <= LIMITS.steps ? null : `steps must be an integer from 1 to ${LIMITS.steps}`;
    },
  },
};

/** Properties of an output: null when it holds, else the violated invariant in words. */
export const PROPERTIES = {
  'states-follow-the-clock': {
    title: 'the first state is the start, digit for digit, one state follows for each step, its time is k·h rounded once, and a step takes four derivatives',
    check(input, out) {
      const bad = shapeError(input, out);
      if (bad) return bad;
      const i = FIELDS.findIndex((f, at) => out.states[0][f] !== input.start[at]);
      if (i >= 0) return `the run starts at ${FIELDS[i]} = ${out.states[0][FIELDS[i]]}, not at ${input.start[i]}`;
      const late = out.states.find((r) => { const t = mul(whole(r.k), dyadic(input.h)); return off(dyadic(r.t), t, mul(gamma(1), t)); });
      if (late) return `state ${late.k} is at time ${late.t}, not at ${late.k} · ${input.h}`;
      return out.derivatives === 4 * input.steps ? null : `${out.derivatives} derivatives are counted, ${input.steps} steps take ${4 * input.steps}`;
    },
  },
  'steps-are-runge-kutta': {
    title: `each state is one exact Runge–Kutta step from the state before it, within what ${ROUNDINGS} roundings of 2⁻⁵³ can do to the terms of that step`,
    check(input, out) {
      const bad = shapeError(input, out);
      if (bad) return bad;
      for (let k = 1; k < out.states.length; k++) {
        const { value, sizes } = exactStep(place(out.states[k - 1]), input), got = place(out.states[k]);
        const i = got.findIndex((v, at) => off(mul(whole(24), v), value[at], slack(ROUNDINGS, sizes[at], 24)));
        if (i >= 0) return `state ${k}: ${FIELDS[i]} is ${out.states[k][FIELDS[i]]}, one exact step from state ${k - 1} gives ${approx(value[i]) / 24}`;
      }
      return null;
    },
  },
  // This follows from the steps and their bounds, so it refuses nothing that they let pass, a bias to
  // one side inside those bounds included. It is kept as an explanation: it says what a wrong step does
  // to the two kept quantities over the whole run. It can be stated only because this discrete step
  // changes them by an exact law; a method without one has no such property.
  'energy-and-j-keep-the-law': {
    title: 'from the start to every state the energy and J have changed by the exact law, −h⁶/72 of the third derivative’s plus h⁸/576 of the fourth’s at each step, within what the roundings of all the steps so far can add up to',
    check(input, out) {
      const bad = shapeError(input, out);
      if (bad) return bad;
      const h2 = mul(dyadic(input.h), dyadic(input.h)), h6 = mul(whole(8), mul(h2, mul(h2, h2))), h8 = mul(mul(h2, h2), mul(h2, h2));
      const drift = [whole(0), whole(0)], room = [whole(0), whole(0)];
      let s = place(out.states[0]), now = kept(s, input);
      for (let k = 1; k < out.states.length; k++) {
        const third = along(along(along(s, input), input), input), [q3, q4] = [kept(third, input), kept(along(third, input), input)];
        const { value, sizes } = exactStep(s, input), next = place(out.states[k]), then = kept(next, input);
        const sways = sway(value, sizes.map((v) => slack(ROUNDINGS, v, 24)), input);
        for (const i of [0, 1]) {
          // everything times 576 = 24², so that no fraction is needed
          drift[i] = total(drift[i], mul(whole(576), sub(then[i], now[i])), mul(h6, q3[i]), mul(whole(-1), mul(h8, q4[i])));
          room[i] = add(room[i], sways[i]);
          if (compare(abs(drift[i]), room[i]) > 0) return `by state ${k} ${i ? 'J' : 'the energy'} has left the law by ${approx(drift[i]) / (i ? 576 : 1152)}, the roundings explain ${approx(room[i]) / (i ? 576 : 1152)}`;
        }
        [s, now] = [next, then];
      }
      return null;
    },
  },
  'energy-and-j-recompute': {
    title: 'the energy ½(x′² + y′²) + ½ω₀²(x² + y²) and J = xy′ − yx′ + Ωz(x² + y²) of every state follow from its place and velocity, within the roundings of those sums',
    check(input, out) {
      const bad = shapeError(input, out);
      if (bad) return bad;
      const w2 = mul(dyadic(input.omega0), dyadic(input.omega0)), wz = dyadic(input.omega_z);
      for (const row of out.states) {
        const s = place(row), r2 = squared(s);
        const twice = total(mul(s[2], s[2]), mul(s[3], s[3]), mul(w2, r2));
        if (off(mul(whole(2), dyadic(row.energy)), twice, slack(ENERGY_ROUNDINGS, twice, 2))) return `state ${row.k}: the energy is ${row.energy}, its place and velocity give ${approx(twice) / 2}`;
        const [a, b, c] = [mul(s[0], s[3]), mul(s[1], s[2]), mul(wz, r2)], j = add(sub(a, b), c);
        if (off(dyadic(row.j), j, slack(J_ROUNDINGS, total(abs(a), abs(b), abs(c))))) return `state ${row.k}: J is ${row.j}, its place and velocity give ${approx(j)}`;
      }
      return null;
    },
  },
  'turning-points-are-farthest': {
    title: 'turning_points names, in order, every state farther out than the one before and the one after, judged from the exact x² + y²; states whose distances agree to rounding may be named or not',
    check(input, out) {
      const bad = shapeError(input, out);
      if (bad) return bad;
      const T = out.turning_points, n = out.states.length;
      if (!Array.isArray(T) || !T.every((k, i) => isInt(k) && k > (i ? T[i - 1] : 0) && k < n - 1)) return 'turning_points is not a rising list of states between the first and the last';
      const r2 = out.states.map((row) => squared(place(row)));
      /** 1 surely farther, −1 surely not, 0 too close to tell from two rounded sums */
      const farther = (a, b) => { const d = compare(r2[a], r2[b]); return off(r2[a], r2[b], slack(SQUARE_ROUNDINGS, add(r2[a], r2[b]))) ? d : 0; };
      for (let k = 1; k < n - 1; k++) {
        const sides = [farther(k, k - 1), farther(k, k + 1)], named = T.includes(k);
        if (named && sides.includes(-1)) return `state ${k} is named a turning point, and a neighbour lies farther out`;
        if (!named && sides.every((v) => v === 1)) return `state ${k} lies farther out than both neighbours and is not named a turning point`;
      }
      return null;
    },
  },
};

/** Twice the energy of a state, and J, exactly. */
const kept = (s, input) => [
  total(mul(s[2], s[2]), mul(s[3], s[3]), mul(mul(dyadic(input.omega0), dyadic(input.omega0)), squared(s))),
  total(mul(s[0], s[3]), mul(whole(-1), mul(s[1], s[2])), mul(dyadic(input.omega_z), squared(s))),
];

/** How much twice the energy and J can move when each coordinate of `at` moves by at most `by`. */
function sway(at, by, input) {
  const [X, Y, VX, VY] = at.map(abs), w2 = mul(dyadic(input.omega0), dyadic(input.omega0)), wz = abs(dyadic(input.omega_z));
  const moved = (v, d) => add(mul(whole(2), mul(v, d)), mul(d, d));
  const round = add(moved(X, by[0]), moved(Y, by[1]));
  return [
    total(moved(VX, by[2]), moved(VY, by[3]), mul(w2, round)),
    total(mul(X, by[3]), mul(VY, by[0]), mul(by[0], by[3]), mul(Y, by[2]), mul(VX, by[1]), mul(by[1], by[2]), mul(wz, round)),
  ];
}

const RUN = 'one exact step at a time in whole numbers times powers of two, from the states the answer states, against a bound counted from the script’s own roundings';

export const ORACLES = {
  'foucault-exact-steps': {
    title: RUN,
    judge: judgeWith(PROPERTIES),
    /** null when a reference case expects the end of the exact run, computed with no rounding at all. */
    caseError(c) {
      if (VALIDATORS['swing-in-range'].check(c?.input)) return 'the case input breaks a precondition';
      const { end, tolerance } = c.expect ?? {};
      if (!Array.isArray(end) || end.length !== 4 || !end.every(isNum) || !(tolerance > 0)) return 'the case expects no end [x, y, x′, y′] with a tolerance';
      const { state, scale } = exactRun(c.input);
      const i = end.findIndex((v, at) => off(mul(scale, dyadic(v)), state[at], mul(scale, dyadic(tolerance))));
      return i < 0 ? null : `expects ${FIELDS[i]} = ${end[i]} at the end, not the exact run's within ${tolerance}`;
    },
    matchesCase(c, out) {
      const last = out.states?.at(-1), i = FIELDS.findIndex((f, at) => !(Math.abs(last?.[f] - c.expect.end[at]) <= c.expect.tolerance));
      if (i >= 0) return `ends at ${FIELDS[i]} = ${last?.[FIELDS[i]]}, expected ${c.expect.end[i]} within ${c.expect.tolerance}`;
      return JSON.stringify(out.turning_points) === JSON.stringify(c.expect.turning_points) ? null : `turning points ${JSON.stringify(out.turning_points)}, expected ${JSON.stringify(c.expect.turning_points)}`;
    },
    contradict(c) { const [x, ...rest] = c.expect.end; return { ...c, expect: { ...c.expect, end: [x + 0.01, ...rest] } }; },
  },
};

const EVENTS = { state: { k: 'integer', t: 'number', x: 'number', y: 'number', vx: 'number', vy: 'number', energy: 'number', j: 'number' } };

/** Trace adapter: one frame per state, from the start to the end of the run. */
export const ADAPTERS = {
  'pendulum-states': {
    title: 'one state of the bob per frame, the start first: time, place, velocity, energy and J',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'state', s, `trace step ${n + 1}`);
        if (bad) throw new Error(bad);
        return { step: n + 1, k: s.k, t: s.t, x: s.x, y: s.y, vx: s.vx, vy: s.vy, energy: s.energy, j: s.j };
      });
    },
  },
};
