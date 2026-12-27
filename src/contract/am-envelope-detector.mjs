// The am-envelope-detector entries of the contract registries (ADR 0032): the independent judge of
// algorithms/am-envelope-detector/algorithm.rhai. Every envelope is the host's hypotenuse, and every
// carrier the weighted sum of all envelopes before it, taken at once and not from the carrier before;
// none of it calls the package's check(). Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const samples = (v) => Array.isArray(v) && v.length >= 1 && v.length <= 512 && v.every((x) => Number.isFinite(x) && Math.abs(x) <= 1e6);
const near = (a, b, slack) => typeof a === 'number' && Math.abs(a - b) <= slack;

/** The length of every sample. */
export const envelopeOf = (input) => input.i.map((re, n) => Math.hypot(re, input.q[n]));
/** The carrier after sample n: the first envelope above zero and every later one, each by its own weight. */
export function carrierAt(envelope, average, n) {
  const from = envelope.findIndex((e) => e > 0);
  if (from < 0 || n < from) return 0;
  const keep = 1 - 1 / average;
  let sum = keep ** (n - from + 1) * envelope[from];
  for (let k = from; k <= n; k++) sum += (keep ** (n - k) * envelope[k]) / average;
  return sum;
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', envelope: 'number', carrier: 'number', audio: 'number' } };

export const VALIDATORS = {
  'iq-in-pairs': {
    title: 'i and q hold 1 to 512 numbers within ±1e6, one of each for every sample',
    check(input) {
      if (!samples(input?.i) || !samples(input?.q)) return 'i and q must each hold 1 to 512 numbers within ±1e6';
      return input.i.length === input.q.length ? null : 'i and q must be equally long';
    },
  },
  'average-in-samples': {
    title: 'average is a whole number from 1 to 4096',
    check(input) { return Number.isInteger(input?.average) && input.average >= 1 && input.average <= 4096 ? null : 'average must be a whole number from 1 to 4096'; },
  },
};

export const PROPERTIES = {
  'envelopes-are-lengths': {
    title: 'there is one step a sample, in order, and its envelope is the length of the sample',
    check(input, out) {
      const S = out.steps, want = envelopeOf(input);
      if (!Array.isArray(S) || S.length !== want.length) return `${S?.length} steps for ${want.length} samples`;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        if (S[n].n !== n || !near(S[n].envelope, want[n], 1e-12 * want[n])) return `step ${n}: envelope ${S[n].envelope}, the sample is ${want[n]} long`;
      }
      return null;
    },
  },
  'carriers-are-the-running-average': {
    title: 'each carrier is the average of the envelopes so far, every later one weighing more, to a part of itself, and the last one is the carrier answered',
    check(input, out) {
      const want = envelopeOf(input), S = out.steps ?? [];
      // a mean of nothing negative takes nothing away: what it may be off by is a part of itself
      const slack = (n) => 1e-11 * carrierAt(want, input.average, n);
      const at = S.findIndex((s, n) => !near(s.carrier, carrierAt(want, input.average, n), slack(n)));
      if (at >= 0) return `step ${at}: carrier ${S[at].carrier}, the average is ${carrierAt(want, input.average, at)}`;
      return out.carrier === S.at(-1)?.carrier ? null : `the carrier answered is ${out.carrier}, the last step has ${S.at(-1)?.carrier}`;
    },
  },
  'audio-is-in-carriers': {
    title: 'the audio is what the envelope has above the carrier, divided by the carrier, and nothing where there is no carrier',
    check(input, out) {
      const at = (out.steps ?? []).findIndex((s) => (s.carrier > 0 ? !near(s.audio, s.envelope / s.carrier - 1, 1e-11 * Math.max(1, s.envelope / s.carrier)) : s.audio !== 0));
      return at < 0 ? null : `step ${at}: audio ${out.steps[at].audio} for the envelope ${out.steps[at].envelope} over the carrier ${out.steps[at].carrier}`;
    },
  },
  'depth-from-peak-and-valley': {
    title: 'peak and valley are the largest and the smallest envelope, and the depth is their difference over their sum',
    check(input, out) {
      const want = envelopeOf(input), peak = Math.max(...want), valley = Math.min(...want), slack = 1e-12 * peak;
      if (!near(out.peak, peak, slack) || !near(out.valley, valley, slack)) return `peak ${out.peak} and valley ${out.valley}, the envelope spans ${valley} to ${peak}`;
      const depth = peak > 0 ? (peak - valley) / (peak + valley) : 0;
      return near(out.depth, depth, 1e-11) ? null : `depth ${out.depth}, the peak and the valley give ${depth}`;
    },
  },
};

export const ORACLES = {
  'lengths-and-weights': {
    title: 'every envelope by the host\'s hypotenuse and every carrier as one weighted sum of all envelopes before it, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const want = envelopeOf(c.input);
      if (`${c.expect?.envelope}` !== `${want}`) return `expects the envelope ${c.expect?.envelope}, the samples are ${want} long`;
      const last = carrierAt(want, c.input.average, want.length - 1), stated = c.expect.carrier_num / c.expect.carrier_den;
      return near(stated, last, 1e-11 * Math.max(...want)) ? null : `expects the carrier ${stated}, the average is ${last}`;
    },
    matchesCase(c, out) {
      const got = out.steps.map((s) => s.envelope), stated = c.expect.carrier_num / c.expect.carrier_den;
      if (`${got}` !== `${c.expect.envelope}`) return `envelope ${got}, expected ${c.expect.envelope}`;
      return near(out.carrier, stated, 1e-12 * Math.max(...got)) ? null : `carrier ${out.carrier}, expected ${stated}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, carrier_num: c.expect.carrier_num + c.expect.carrier_den } }; },
  },
};

export const ADAPTERS = {
  'envelope-samples': {
    title: 'one sample per frame: its envelope, the carrier averaged so far, and the audio left above it',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${k}`);
        if (bad) throw new Error(bad);
        return { n: s.n, envelope: s.envelope, carrier: s.carrier, audio: s.audio };
      });
    },
  },
};
