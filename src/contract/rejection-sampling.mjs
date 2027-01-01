// The rejection-sampling entries of the contract registries (ADR 0032): the independent judge of
// algorithms/rejection-sampling/algorithm.rhai. It never works out how high the curve is. It asks on which side
// of the straight piece a try lies, by the turn from one end over the try to the other, and takes the chance
// from the areas of the pieces. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** Twice the area of the triangle from a try to the piece over it, in steps and heights: above 0 is under the curve. */
export function turnUnder({ heights, bound }, s, v) {
  const n = heights.length - 1, z = s * n, i = heights.findIndex((_, j) => j === n - 1 || z < j + 1), y = v * bound;
  return (heights[i] - y) * (i + 1 - z) + (heights[i + 1] - y) * (z - i);
}

/** The share of the box under the curve, triangle by triangle. */
export function shareUnder({ heights, bound }) {
  let twice = 0;
  for (let i = 1; i < heights.length; i++) twice += Math.min(heights[i - 1], heights[i]) * 2 + Math.abs(heights[i] - heights[i - 1]);
  return twice / (2 * bound * (heights.length - 1));
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { attempt: { x: 'number', y: 'number', top: 'number', kept: [true, false] } };

const list = (v, least, most, ok) => Array.isArray(v) && v.length >= least && v.length <= most && v.every((x) => Number.isFinite(x) && ok(x));

export const VALIDATORS = {
  'curve-inside-the-box': {
    title: 'heights holds 2 to 1024 numbers from 0 to 1e6, not all 0, and none above bound, which is at most 1e7',
    check: (input) => (Number.isFinite(input?.bound) && input.bound <= 1e7 && list(input.heights, 2, 1024, (h) => h >= 0 && h <= 1e6 && h <= input.bound) && input.heights.some((h) => h > 0)
      ? null : 'heights must be 2 to 1024 numbers from 0 to 1e6, not all 0 and none above bound, and bound at most 1e7'),
  },
  'ends-of-the-box': {
    title: 'low is below high by at least 0.001, both within ±1e6',
    check: (input) => ([input?.low, input?.high].every((v) => Number.isFinite(v) && Math.abs(v) <= 1e6) && input.high - input.low >= 0.001 ? null : 'low must be below high by at least 0.001, both within ±1e6'),
  },
  'two-numbers-a-try': {
    title: 'uniforms holds an even count of at most 8192 numbers from 0 to just under 1',
    check: (input) => (list(input?.uniforms, 0, 8192, (u) => u >= 0 && u < 1) && input.uniforms.length % 2 === 0 ? null : 'uniforms must be an even count of at most 8192 numbers from 0 to below 1'),
  },
};

export const PROPERTIES = {
  'tries-spread-over-the-box': {
    title: 'every try lies where its two numbers put it in the box',
    check(input, out) {
      const S = out.steps, { low, high, bound, uniforms: u } = input;
      if (!Array.isArray(S) || S.length * 2 !== u.length) return `${S?.length} tries for ${u.length} numbers`;
      for (let k = 0; k < S.length; k++) {
        const bad = eventError(EVENTS, 'attempt', S[k], `step ${k}`);
        if (bad) return bad;
        const x = low * (1 - u[2 * k]) + high * u[2 * k], y = bound * u[2 * k + 1];
        if (!(Math.abs(S[k].x - x) <= 1e-14 * (Math.abs(low) + Math.abs(high))) || !(Math.abs(S[k].y - y) <= 1e-14 * bound)) return `try ${k} is at ${S[k].x}, ${S[k].y}, its numbers put it at ${x}, ${y}`;
      }
      return null;
    },
  },
  'kept-only-under-the-curve': {
    title: 'a try is kept when it lies under the curve and only then',
    check(input, out) {
      const tol = 1e-14 * input.bound;
      for (const [k, s] of (out.steps ?? []).entries()) {
        const turn = turnUnder(input, input.uniforms[2 * k], input.uniforms[2 * k + 1]);
        if (s.kept !== s.top > s.y && Math.abs(s.top - s.y - turn) <= 2 * tol) return `try ${k} is ${turn > 0 ? 'under' : 'not under'} the curve by ${Math.abs(turn)} and was ${s.kept ? 'kept' : 'thrown away'}`;
        if (!(Math.abs(s.top - s.y - turn) <= 2 * tol)) return `try ${k}: the curve is said to be ${s.top} high, it is ${s.y + turn}`;
      }
      return null;
    },
  },
  'drawn-are-the-kept': {
    title: 'the values drawn are the places of the tries kept, in order',
    check(_input, out) {
      const want = (out.steps ?? []).filter((s) => s.kept).map((s) => s.x);
      return Array.isArray(out.drawn) && out.drawn.length === want.length && want.every((x, n) => out.drawn[n] === x) ? null : `${out.drawn} were drawn, ${want} were kept`;
    },
  },
  'chance-is-the-area': {
    title: 'chance is the share of the box that lies under the curve',
    check(input, out) {
      const want = shareUnder(input);
      return Math.abs(out.chance - want) <= 1e-9 * want ? null : `the chance is said to be ${out.chance}, ${want} of the box is under the curve`;
    },
  },
};

export const ORACLES = {
  'side-of-the-curve': {
    title: 'on which side of the curve every try lies, by the turn, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input, u = i.uniforms;
      if (`${e.heights}` !== `${i.heights}` || e.bound !== i.bound || e.low !== i.low || e.high !== i.high || `${e.picks?.map((k) => k / e.grid)}` !== `${u}`) return 'expect states another box or other numbers';
      const want = [], kept = [];
      for (let k = 0; k < u.length; k += 2) {
        kept.push(Number(turnUnder(i, u[k], u[k + 1]) > 0));
        if (kept.at(-1)) want.push(i.low + u[k] * (i.high - i.low));
      }
      if (`${e.kept}` !== `${kept}` || !(Math.abs(e.chance_of?.[0] / e.chance_of?.[1] - shareUnder(i)) <= 1e-12)) return `expects ${e.kept} kept and the chance ${e.chance_of}, the curve gives ${kept} and ${shareUnder(i)}`;
      return e.nums?.length === want.length && want.every((v, n) => Math.abs(e.nums[n] / e.dens[n] - v) <= 1e-9) ? null : `expects ${e.nums} over ${e.dens}, under the curve lie ${want}`;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return out.drawn.length === e.nums.length && out.drawn.every((v, n) => Math.abs(v - e.nums[n] / e.dens[n]) <= 1e-9) && `${out.steps.map((s) => Number(s.kept))}` === `${e.kept}` && Math.abs(out.chance - e.chance_of[0] / e.chance_of[1]) <= 1e-12 ? null : `drawn ${out.drawn}, expected ${e.nums} over ${e.dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: [...c.expect.nums, 0], dens: [...c.expect.dens, 1] } }; },
  },
};

export const ADAPTERS = {
  'tries-in-the-box': {
    title: 'one try per frame: its place, its height, the height of the curve there and whether it was kept',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'attempt', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { x: s.x, y: s.y, top: s.top, kept: s.kept };
      });
    },
  },
};
