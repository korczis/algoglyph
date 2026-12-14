// The kepler-orbits entries of the contract registries (ADR 0032): the independent judge of
// algorithms/kepler-orbits/algorithm.rhai, a numerical package. Kepler's equation is solved again
// by bisection with the host's sine (f(E) = E − e·sin E − M is increasing, so its root is unique
// and bracketed by [0, 2π]), every Newton step is replayed, and the true anomaly and radius are
// checked by identities; none of it calls the package's check() or its series. Discovered by
// src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const TWO_PI = 2 * Math.PI;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
/** The slack between the package's series sine and the host's, on |f(E)|. */
export const SINE_SLACK = 1e-14;

const kepler = (input) => (x) => x - input.eccentricity * Math.sin(x) - input.mean_anomaly;

/** The root of Kepler's equation by bisection on [0, 2π], until the bracket stops shrinking. */
export function bisect(input) {
  const f = kepler(input);
  let lo = 0, hi = TWO_PI;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (mid <= lo || mid >= hi) break;
    if (f(mid) <= 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/** The declared type of one iterate (the informative schema of the trace). */
export const EVENTS = { iterate: { k: 'integer', e_anomaly: 'number', f: 'number' } };

export const VALIDATORS = {
  'orbit-in-range': {
    title: 'eccentricity is a number 0..0.99, mean_anomaly 0..2π and tol 1e-12..1e-3',
    check(input) {
      if (!isNum(input?.eccentricity) || input.eccentricity < 0 || input.eccentricity > 0.99) return 'eccentricity must be a number from 0 to 0.99';
      if (!isNum(input.mean_anomaly) || input.mean_anomaly < 0 || input.mean_anomaly > TWO_PI) return 'mean_anomaly must be a number from 0 to 2π';
      return isNum(input.tol) && input.tol >= 1e-12 && input.tol <= 1e-3 ? null : 'tol must be a number from 1e-12 to 0.001';
    },
  },
};

export const PROPERTIES = {
  'kepler-equation-holds': {
    title: '|E − e·sin E − M| is within tol, with the host\'s sine',
    check(input, out) {
      const r = Math.abs(kepler(input)(out.eccentric_anomaly));
      return r <= input.tol + SINE_SLACK ? null : `|E − e·sin E − M| = ${r}, above tol ${input.tol}`;
    },
  },
  'matches-bisection': {
    title: 'E is within (tol + slack) / (1 − e) of the root bisection finds, the bound f′ ≥ 1 − e gives',
    check(input, out) {
      const want = bisect(input), bound = (input.tol + SINE_SLACK) / (1 - input.eccentricity) + 1e-12;
      return isNum(out.eccentric_anomaly) && Math.abs(out.eccentric_anomaly - want) <= bound ? null : `E = ${out.eccentric_anomaly}, bisection finds ${want} (bound ${bound})`;
    },
  },
  'true-anomaly-matches': {
    title: 'ν lies in [0, 2π) and tan(ν/2) = √((1 + e)/(1 − e))·tan(E/2), checked without a division',
    check(input, out) {
      const e = input.eccentricity, E = out.eccentric_anomaly, nu = out.true_anomaly;
      const cross = Math.sin(nu / 2) * Math.sqrt(1 - e) * Math.cos(E / 2) - Math.cos(nu / 2) * Math.sqrt(1 + e) * Math.sin(E / 2);
      return isNum(nu) && nu >= 0 && nu < TWO_PI && Math.abs(cross) <= 1e-12 ? null : `true anomaly ${nu} does not match E = ${E} (cross term ${cross})`;
    },
  },
  'radius-is-one-minus-e-cos-e': {
    title: 'the radius is 1 − e·cos E, in units of the semimajor axis',
    check(input, out) {
      const want = 1 - input.eccentricity * Math.cos(out.eccentric_anomaly);
      return isNum(out.radius) && Math.abs(out.radius - want) <= 1e-12 ? null : `radius ${out.radius}, 1 − e·cos E is ${want}`;
    },
  },
  'steps-are-newton': {
    title: 'the iterates start at M (e < 0.8) or π, each is a Newton step E − f/f′ from the last, each f recomputes, and the last is the answer',
    check(input, out) {
      const S = out.steps, f = kepler(input), e = input.eccentricity;
      if (!Array.isArray(S) || !S.length || out.iterations !== S.length - 1) return `iterations ${out.iterations} do not follow from ${S?.length} iterates`;
      for (let k = 0; k < S.length; k++) { const bad = eventError(EVENTS, 'iterate', S[k], `iterate ${k}`); if (bad) return bad; }
      if (S[0].e_anomaly !== (e < 0.8 ? input.mean_anomaly : Math.PI)) return `Newton starts at ${S[0].e_anomaly}, not at ${e < 0.8 ? 'M' : 'π'}`;
      for (let k = 0; k < S.length; k++) { if (S[k].k !== k || !(Math.abs(S[k].f - f(S[k].e_anomaly)) <= 1e-13)) return `iterate ${k}: f = ${S[k].f}, recomputed ${f(S[k].e_anomaly)}`; if (k) { const p = S[k - 1].e_anomaly, want = p - f(p) / (1 - e * Math.cos(p)); if (!(Math.abs(S[k].e_anomaly - want) <= 1e-12 * (1 + Math.abs(want)))) return `iterate ${k} is ${S[k].e_anomaly}, a Newton step from ${p} gives ${want}`; } }
      return S.at(-1).e_anomaly === out.eccentric_anomaly && S.at(-1).f === out.residual ? null : 'the last iterate is not the answer';
    },
  },
};

export const ORACLES = {
  'kepler-bisection': {
    title: 'bisection on [0, 2π] with the host\'s sine, a replay of every Newton step, and the anomaly and radius identities, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the bisection root within its tolerance, else why not. */
    caseError(c) {
      if (VALIDATORS['orbit-in-range'].check(c?.input)) return 'the case input breaks a precondition';
      const want = bisect(c.input);
      if (!isNum(c.expect?.eccentric_anomaly) || !isNum(c.expect.tolerance)) return 'the case expects no eccentric anomaly with a tolerance';
      return Math.abs(c.expect.eccentric_anomaly - want) <= c.expect.tolerance ? null : `expects E = ${c.expect.eccentric_anomaly}, bisection finds ${want}`;
    },
    matchesCase(c, out) {
      if (!(Math.abs(out.eccentric_anomaly - c.expect.eccentric_anomaly) <= c.expect.tolerance)) return `E = ${out.eccentric_anomaly}, expected ${c.expect.eccentric_anomaly} within ${c.expect.tolerance}`;
      return c.expect.iterations === undefined || out.iterations === c.expect.iterations ? null : `${out.iterations} iterations, expected ${c.expect.iterations}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, eccentric_anomaly: c.expect.eccentric_anomaly + 0.5 } }; },
  },
};

export const ADAPTERS = {
  'newton-iterates': {
    title: 'one Newton iterate per frame: E and f(E) = E − e·sin E − M, from the start to the answer',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'iterate', s, `trace step ${k}`);
        if (bad) throw new Error(bad);
        return { step: s.k, e_anomaly: s.e_anomaly, f: s.f };
      });
    },
  },
};
