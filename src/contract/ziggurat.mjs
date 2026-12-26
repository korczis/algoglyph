// The ziggurat entries of the contract registries (ADR 0032): the independent judge of
// algorithms/ziggurat/algorithm.rhai. It searches for no table. It measures the layers it is given, the tail by
// Simpson's rule, and turns every try into a point of the plane: a point under the curve is taken, no other.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const HOW = ['inside', 'edge', 'missed', 'tail'];
const curve = (shape) => (shape === 'normal' ? (x) => Math.exp((-x * x) / 2) : (x) => Math.exp(-x));

/** The area under the curve beyond `r`, by Simpson's rule on what is left of the height at `r`. */
export function tailBeyond(shape, r) {
  const n = 4000, end = shape === 'normal' ? 12 : 40, h = end / n, left = (t) => (shape === 'normal' ? Math.exp(-r * t - (t * t) / 2) : Math.exp(-t));
  let s = left(0) + left(end);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * left(i * h);
  return (curve(shape)(r) * s * h) / 3;
}

/** The draws that the numbers give with a table: a list of { layer, x, how, used }, up to where they run out. */
export function replay({ shape, layers, uniforms }, edges) {
  const f = curve(shape), two = shape === 'normal', tries = [], left = [...uniforms], r = edges[1];
  for (;;) {
    const before = left.length, spot = left.shift() * layers, across = left.shift();
    if (across === undefined) return tries;
    const layer = Math.floor(spot), sign = two && spot - layer >= 0.5 ? -1 : 1;
    let x = across * edges[layer], how;
    if (x < edges[layer + 1]) how = 'inside';
    else if (layer) {
      const up = left.shift();
      if (up === undefined) return tries;
      how = (1 - up) * f(edges[layer]) + up * f(edges[layer + 1]) < f(x) ? 'edge' : 'missed';
    } else {
      how = 'tail';
      for (;;) {
        const out = left.shift(), keep = two ? left.shift() : 0;
        if (out === undefined || keep === undefined) return tries;
        const past = -Math.log(1 - out) / (two ? r : 1);
        x = r + past;
        // the normal falls faster than the exponential through its foot, by e^(-past²/2)
        if (!two || 1 - keep <= Math.exp((-past * past) / 2)) break;
      }
    }
    tries.push({ layer, x: sign * x, how, used: before - left.length });
  }
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { try: { layer: 'integer', x: 'number', how: HOW, used: 'integer' } };

const isTable = (out, n) => out.edges?.length === n + 1 && out.edges.every((v, i, e) => Number.isFinite(v) && (i === 0 || v < e[i - 1])) && out.edges[n] === 0;

export const VALIDATORS = {
  'curve-and-layers': {
    title: 'shape is normal or exponential and layers a whole number from 4 to 256',
    check: (input) => (['normal', 'exponential'].includes(input?.shape) && Number.isInteger(input.layers) && input.layers >= 4 && input.layers <= 256 ? null : 'shape must be normal or exponential and layers a whole number from 4 to 256'),
  },
  'numbers-for-the-tries': {
    title: 'uniforms holds at most 4096 numbers from 0 to just under 1',
    check: (input) => (Array.isArray(input?.uniforms) && input.uniforms.length <= 4096 && input.uniforms.every((u) => Number.isFinite(u) && u >= 0 && u < 1) ? null : 'uniforms must be at most 4096 numbers from 0 to below 1'),
  },
};

export const PROPERTIES = {
  'layers-of-one-area': {
    title: 'every layer has the stated area, the lowest one with the tail, and the last closes at the top',
    check({ shape, layers }, out) {
      if (!isTable(out, layers)) return `edges are not ${layers + 1} falling ends down to 0`;
      const e = out.edges, f = curve(shape), of = e.slice(0, -1).map((x, i) => x * (f(e[i + 1]) - (i ? f(x) : 0)));
      of.push(e[1] * f(e[1]) + tailBeyond(shape, e[1]));
      const bad = of.findIndex((a) => !(Math.abs(a - out.area) <= 1e-9));
      return bad < 0 ? null : `${bad < layers ? `layer ${bad}` : 'the foot with the tail'} has the area ${of[bad]}, not ${out.area}`;
    },
  },
  'tries-under-the-curve': {
    title: 'every try is the point its numbers give, and how it ended is where that point lies',
    check(input, out) {
      if (!isTable(out, input.layers)) return `edges are not ${input.layers + 1} falling ends down to 0`;
      const want = replay(input, out.edges), S = out.steps;
      if (!Array.isArray(S) || S.length !== want.length) return `${S?.length} tries, the numbers give ${want.length}`;
      for (let k = 0; k < S.length; k++) {
        const bad = eventError(EVENTS, 'try', S[k], `step ${k}`), w = want[k];
        if (bad) return bad;
        if (S[k].layer !== w.layer || S[k].how !== w.how || S[k].used !== w.used || !(Math.abs(S[k].x - w.x) <= 1e-9)) return `try ${k}: ${JSON.stringify(S[k])}, its numbers give ${JSON.stringify(w)}`;
      }
      return null;
    },
  },
  'taken-in-order': {
    title: 'drawn holds the place of every try but the missed ones, in order',
    check(_input, out) {
      const want = (out.steps ?? []).filter((s) => s.how !== 'missed').map((s) => s.x);
      return out.drawn?.length === want.length && want.every((x, k) => x === out.drawn[k]) ? null : `drawn is ${out.drawn}, the tries took ${want}`;
    },
  },
};

export const ORACLES = {
  'points-under-the-curve': {
    title: 'the layers measured and every try as a point of the plane, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, { shape, layers } = c.input;
      if (e.layers !== layers || e.normal !== (shape === 'normal' ? 1 : 0)) return 'expect states another curve or other layers';
      const x = e.edges?.map((v) => v / 1e9), f = curve(shape), area = e.area / 1e9;
      if (!isTable({ edges: x }, layers)) return 'expect states no table';
      const worst = Math.max(Math.abs(x[1] * f(x[1]) + tailBeyond(shape, x[1]) - area), ...x.slice(0, -1).map((v, i) => Math.abs(v * (f(x[i + 1]) - (i ? f(v) : 0)) - area)));
      return worst <= 1e-7 ? null : `a layer is off the stated area by ${worst}`;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return Math.abs(out.area - e.area / 1e9) <= 2e-9 && out.edges.length === e.edges.length && out.edges.every((v, i) => Math.abs(v - e.edges[i] / 1e9) <= 1e-8) ? null : `edges ${out.edges}, expected ${e.edges} parts of a thousand million`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, area: c.expect.area + 1000000 } }; },
  },
};

export const ADAPTERS = {
  'ziggurat-tries': {
    title: 'one try per frame: its layer, its place, how it ended and how many numbers it took',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'try', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { layer: s.layer, x: s.x, how: s.how, used: s.used };
      });
    },
  },
};
