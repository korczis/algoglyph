// The metropolis-hastings entries of the contract registries (ADR 0032): the independent judge of
// algorithms/metropolis-hastings/algorithm.rhai. It works in logarithms: a proposal's chance is judged by the
// difference of height between the two states and the lean of the proposals, and never by a ratio of flows.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** The logarithm of the chance to take the step from one state to its right or left neighbour; at most 0. */
export function logChance({ weights, right }, from, to, ahead) {
  const lean = Math.log1p(-right) - Math.log(right);
  return Math.min(0, Math.log(weights[to]) - Math.log(weights[from]) + (ahead ? lean : -lean));
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { proposal: { from: 'integer', to: 'integer', chance: 'number', taken: [true, false] } };

const list = (v, least, most, ok) => Array.isArray(v) && v.length >= least && v.length <= most && v.every((x) => Number.isFinite(x) && ok(x));

export const VALIDATORS = {
  'weights-around-the-ring': {
    title: 'weights holds 2 to 1024 numbers, each 0 or from 1e-6 to 1e6, and start is a state whose weight is above 0',
    check: (input) => (list(input?.weights, 2, 1024, (w) => w === 0 || (w >= 1e-6 && w <= 1e6)) && Number.isInteger(input.start) && input.weights[input.start] > 0
      ? null : 'weights must be 2 to 1024 numbers, each 0 or from 1e-6 to 1e6, and start a state whose weight is above 0'),
  },
  'chance-of-the-right': {
    title: 'right is from 0.01 to 0.99',
    check: (input) => (input?.right >= 0.01 && input.right <= 0.99 ? null : 'right must be from 0.01 to 0.99'),
  },
  'two-numbers-a-step': {
    title: 'uniforms holds an even count of at most 8192 numbers from 0 to just under 1',
    check: (input) => (list(input?.uniforms, 0, 8192, (u) => u >= 0 && u < 1) && input.uniforms.length % 2 === 0 ? null : 'uniforms must be an even count of at most 8192 numbers from 0 to below 1'),
  },
};

export const PROPERTIES = {
  'proposals-to-a-neighbour': {
    title: 'every step sets out where the last one ended and proposes the neighbour its first number names',
    check(input, out) {
      const S = out.steps, u = input.uniforms, m = input.weights.length;
      if (!Array.isArray(S) || S.length * 2 !== u.length) return `${S?.length} steps for ${u.length} numbers`;
      let here = input.start;
      for (let k = 0; k < S.length; k++) {
        const bad = eventError(EVENTS, 'proposal', S[k], `step ${k}`);
        if (bad) return bad;
        const to = (here + (u[2 * k] < input.right ? 1 : m - 1)) % m;
        if (S[k].from !== here || S[k].to !== to) return `step ${k} goes from ${S[k].from} to ${S[k].to}, its number leads from ${here} to ${to}`;
        if (S[k].taken) here = to;
      }
      return null;
    },
  },
  'chance-from-the-weights': {
    title: 'a step has the chance that balances it against the way back, and its second number decides',
    check(input, out) {
      for (const [k, s] of (out.steps ?? []).entries()) {
        const log = logChance(input, s.from, s.to, input.uniforms[2 * k] < input.right), want = Math.exp(log), v = input.uniforms[2 * k + 1];
        if (!(Math.abs(s.chance - want) <= 1e-13)) return `step ${k} has the chance ${s.chance}, the weights give ${want}`;
        if (s.taken && want === 0) return `step ${k} goes to a state without weight`;
        if (s.taken !== v < s.chance) return `step ${k} was ${s.taken ? '' : 'not '}taken at ${v} with the chance ${want}`;
      }
      return null;
    },
  },
  'visits-count-every-step': {
    title: 'visits counts the state after every step, taken or not, and moves the steps taken',
    check(input, out) {
      const want = input.weights.map(() => 0);
      for (const s of out.steps ?? []) want[s.taken ? s.to : s.from]++;
      const moves = (out.steps ?? []).filter((s) => s.taken).length;
      if (`${out.visits}` !== `${want}`) return `the visits are said to be ${out.visits}, the walk made ${want}`;
      return out.moves === moves ? null : `${out.moves} moves are said to be made, ${moves} were`;
    },
  },
};

export const ORACLES = {
  'log-of-the-flows': {
    title: 'the walk led again by differences of logarithms, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input;
      if (`${e.weights}` !== `${i.weights}` || e.start !== i.start || Math.abs(e.right_of?.[0] / e.right_of?.[1] - i.right) > 1e-12 || `${e.picks?.map((k) => k / e.grid)}` !== `${i.uniforms}`) return 'expect states another ring or other numbers';
      // a number that equals its chance is decided by the fraction itself
      const seen = [];
      let here = i.start;
      for (let k = 0; k < i.uniforms.length; k += 2) {
        const m = i.weights.length, ahead = i.uniforms[k] < i.right, to = (here + (ahead ? 1 : m - 1)) % m, chance = Math.exp(logChance(i, here, to, ahead));
        if (i.uniforms[k + 1] < chance - 1e-12) here = to;
        seen.push([here, chance]);
      }
      return e.states?.length === seen.length && seen.every(([x, p], n) => x === e.states[n] && Math.abs(e.nums[n] / e.dens[n] - p) <= 1e-9) ? null : `expects ${e.states}, the weights lead to ${seen.map(([x]) => x)}`;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return out.steps.length === e.states.length && out.steps.every((s, n) => (s.taken ? s.to : s.from) === e.states[n] && Math.abs(s.chance - e.nums[n] / e.dens[n]) <= 1e-9) ? null : `the walk stood on ${out.steps.map((s) => (s.taken ? s.to : s.from))}, expected ${e.states}`;
    },
    contradict(c) { const e = c.expect; return { ...c, expect: { ...e, states: [...e.states, 0], nums: [...e.nums, 1], dens: [...e.dens, 1] } }; },
  },
};

export const ADAPTERS = {
  'steps-around-the-ring': {
    title: 'one proposal per frame: from where, to where, its chance and whether it was taken',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'proposal', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { from: s.from, to: s.to, chance: s.chance, taken: s.taken };
      });
    },
  },
};
