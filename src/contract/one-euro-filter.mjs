// The one-euro-filter entries of the contract registries (ADR 0032): the independent judge of
// algorithms/one-euro-filter/algorithm.rhai. The package runs the recurrence; this module never
// does. It writes each output as one weighted sum over the samples accepted so far, with the weights
// α = w/(1 + w), w = 2πf·dt, of a first-order low-pass (Casiez, Roussel and Vogel, CHI 2012): with
// beta = 0 that is the closed form, and with beta > 0 the speed is a weighted sum too. It never calls
// the package's check(). Discovered by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package (meta().params and its own refusals). */
export const BOUNDS = { cutoff: [1e-6, 1e6], beta: 1e6, samples: 512, channels: 8, missing: 4096, t: 1e15, step: 5e-4, value: 340282346638528860000000000000000000000 };
/** How far an output may stand from the weighted sum, as a share of the channel's largest sample. */
export const SLACK = 1e-9;

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isIndex = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
const inside = (v, lo, hi) => isNum(v) && v >= lo && v <= hi;

/** The weight of a sample dt seconds after the last one, from w = 2πf·dt rather than from τ/dt. */
export const share = (cutoff, dt) => { const w = 2 * Math.PI * cutoff * dt; return w / (1 + w); };

/** Σ terms[j].v · a_j · Π_{i>j}(1 − a_i): the newest term first, so the product grows as it is needed. */
function weightedSum(terms) {
  let sum = 0, kept = 1;
  for (let j = terms.length - 1; j >= 0; j--) { sum += kept * terms[j].a * terms[j].v; kept *= 1 - terms[j].a; }
  return sum;
}

/** Channel c of a recording, filtered by the weighted-sum form: per sample { action, dt, speed, cutoff, alpha, y }. */
export function reference(input, c) {
  const { t_ms: t, min_cutoff: f, beta, d_cutoff: g } = input;
  const x = input.channels[c];
  const gone = new Set(input.missing.filter(([ch]) => ch === c).map(([, k]) => k));
  const samples = [{ a: 1, v: gone.has(0) ? 0 : x[0] }], speeds = [], rows = [];
  for (let k = 0; k < t.length; k++) {
    // the clock stands at the latest time seen: a sample that went backwards does not move it
    const dt = k ? Math.max(0, t[k] - Math.max(...t.slice(0, k))) / 1000 : 0;
    const action = !k ? (gone.has(0) ? 'start-missing' : 'start') : !dt ? 'hold-clock' : gone.has(k) ? 'hold-missing' : 'filter';
    let alpha = action === 'start' ? 1 : 0;
    if (action === 'filter') {
      speeds.push({ a: share(g, dt), v: (x[k] - rows[k - 1].y) / dt });
      alpha = share(f + beta * Math.abs(weightedSum(speeds)), dt);
      samples.push({ a: alpha, v: x[k] });
    }
    const speed = weightedSum(speeds);
    rows.push({ action, dt, speed, cutoff: f + beta * Math.abs(speed), alpha, y: weightedSum(samples) });
  }
  return rows;
}

const largest = (input, c) => input.channels[c].reduce((m, v) => Math.max(m, Math.abs(v)), 0);
/** The first { c, k, message } at which `bad(row, y, c, k, rows)` names a fault, or null; the shape is judged first. */
function everySample(input, out, bad) {
  const F = out.filtered, n = input.t_ms.length;
  if (!Array.isArray(F) || F.length !== input.channels.length || F.some((ch) => !Array.isArray(ch) || ch.length !== n || !ch.every(isNum))) return 'filtered has not one number per sample of every channel';
  for (let c = 0; c < F.length; c++) {
    const rows = reference(input, c);
    for (let k = 0; k < n; k++) { const m = bad(rows[k], F[c], c, k); if (m) return `channel ${c}, sample ${k}: ${m}`; }
  }
  return null;
}

const ACTIONS = ['start', 'start-missing', 'filter', 'hold-missing', 'hold-clock'];
/** The declared type of one trace row (the informative schema of the trace). */
export const EVENTS = { update: { sample: 'integer', channel: 'integer', action: ACTIONS, dt: 'number', x: 'number', speed: 'number', cutoff: 'number', alpha: 'number', y: 'number' } };
const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b));

export const VALIDATORS = {
  'one-euro-parameters': {
    title: 'min_cutoff and d_cutoff are 1e-6 to 1e6 Hz and beta is 0 to 1e6',
    check(input) {
      for (const k of ['min_cutoff', 'd_cutoff']) if (!inside(input?.[k], ...BOUNDS.cutoff)) return `${k} must be a number from 1e-6 to 1e6`;
      return inside(input.beta, 0, BOUNDS.beta) ? null : 'beta must be a number from 0 to 1e6';
    },
  },
  'one-euro-recording': {
    title: 'one to 8 channels as long as t_ms (1 to 512 samples), steps forward of at least 0.0005 ms, and missing names samples of it',
    check(input) {
      const t = input?.t_ms, C = input?.channels, M = input?.missing;
      if (!Array.isArray(t) || !t.length || t.length > BOUNDS.samples || !t.every((v) => inside(v, -BOUNDS.t, BOUNDS.t))) return 't_ms must be 1 to 512 times within 1e15 ms of 0';
      if (!Array.isArray(C) || !C.length || C.length > BOUNDS.channels || !C.every((ch) => Array.isArray(ch) && ch.length === t.length && ch.every((v) => inside(v, -BOUNDS.value, BOUNDS.value)))) return 'channels must be 1 to 8 lists of 32-bit numbers, each as long as t_ms';
      if (!Array.isArray(M) || M.length > BOUNDS.missing || !M.every((m) => Array.isArray(m) && m.length === 2 && isIndex(m[0], C.length) && isIndex(m[1], t.length))) return 'missing must list [channel, sample] pairs of the recording';
      let clock = t[0];
      for (const v of t) { if (v > clock && v - clock < BOUNDS.step) return `time advances by ${v - clock} ms, less than 0.0005`; clock = Math.max(clock, v); }
      return null;
    },
  },
};

export const PROPERTIES = {
  'matches-weighted-sum': {
    title: 'every output is the weighted sum of the samples accepted so far, with weights recomputed from the clock and the speed',
    check: (input, out) => everySample(input, out, (r, y, c, k) => (Math.abs(y[k] - r.y) <= SLACK * largest(input, c) ? null : `${y[k]}, the weighted sum is ${r.y}`)),
  },
  'holds-repeat-the-output': {
    title: 'the first sample passes through (0 when missing), and a missing sample or a clock that does not advance repeats the output exactly',
    check: (input, out) => everySample(input, out, (r, y, c, k) => {
      const want = r.action === 'start' ? input.channels[c][0] : r.action === 'start-missing' ? 0 : r.action === 'filter' ? y[k] : y[k - 1];
      return y[k] === want ? null : `${r.action} gave ${y[k]}, not ${want}`;
    }),
  },
  'stays-between': {
    title: 'a filtered output lies between the previous output and the sample, so it never leaves the range of the samples seen',
    check: (input, out) => everySample(input, out, (r, y, c, k) => {
      if (r.action !== 'filter') return null;
      const x = input.channels[c][k], slack = 1e-12 * largest(input, c);
      return inside(y[k], Math.min(x, y[k - 1]) - slack, Math.max(x, y[k - 1]) + slack) ? null : `${y[k]} is not between ${y[k - 1]} and ${x}`;
    }),
  },
  'steps-show-the-run': {
    title: 'steps has one row per sample and channel, in order, whose action, dt, speed, cutoff and weight recompute and whose y is the output',
    check(input, out) {
      const S = out.steps, width = input.channels.length, n = input.t_ms.length;
      if (!Array.isArray(S) || S.length !== n * width || out.samples !== n) return `${S?.length} rows and samples = ${out.samples} for ${n} samples of ${width} channels`;
      const refs = input.channels.map((_, c) => reference(input, c));
      for (let i = 0; i < S.length; i++) {
        const s = S[i], k = Math.floor(i / width), c = i % width, r = refs[c][k];
        const bad = eventError(EVENTS, 'update', s, `row ${i + 1}`);
        if (bad) return bad;
        if (s.sample !== k || s.channel !== c || s.action !== r.action || s.x !== input.channels[c][k] || s.y !== out.filtered?.[c]?.[k]) return `row ${i + 1} (${s.action}) does not show sample ${k} of channel ${c} (${r.action})`;
        // a speed is a difference over dt: rounding of the outputs is amplified by 1/dt, and by beta in the cutoff
        const blur = r.dt > 0 ? (SLACK * largest(input, c)) / r.dt : Infinity;
        if (!near(s.dt, r.dt) || !(Math.abs(s.speed - r.speed) <= blur || r.dt === 0) || !near(s.cutoff, input.min_cutoff + input.beta * Math.abs(s.speed))) return `row ${i + 1}: dt ${s.dt}, speed ${s.speed}, cutoff ${s.cutoff}; recomputed ${r.dt}, ${r.speed}, ${r.cutoff}`;
        if (!near(s.alpha, r.action === 'filter' ? share(s.cutoff, r.dt) : r.alpha)) return `row ${i + 1}: weight ${s.alpha}, a cutoff of ${s.cutoff} Hz gives ${share(s.cutoff, r.dt)}`;
      }
      return null;
    },
  },
};

/** null when `got` (a list per channel) is the case's expectation within its tolerance, else the first difference. */
function expectationError(c, got) {
  const E = c.expect, want = E?.filtered;
  if (!Array.isArray(want) || want.length !== c.input.channels.length || !isNum(E.tolerance)) return 'the case expects no filtered channels with a tolerance';
  for (let ch = 0; ch < want.length; ch++) {
    const at = want[ch].length === got[ch]?.length ? want[ch].findIndex((v, k) => !(Math.abs(got[ch][k] - v) <= E.tolerance)) : 0;
    if (at >= 0) return `channel ${ch}, sample ${at}: ${got[ch]?.[at]}, expected ${want[ch][at]} within ${E.tolerance}`;
  }
  return null;
}

export const ORACLES = {
  'one-euro-weighted-sum': {
    title: 'the filter as a weighted sum of the samples accepted so far, recomputed from the clock and the speeds, never by the recurrence',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the weighted sum within its tolerance, else why not. */
    caseError(c) {
      const broken = VALIDATORS['one-euro-parameters'].check(c?.input) ?? VALIDATORS['one-euro-recording'].check(c.input);
      return broken ?? expectationError(c, c.input.channels.map((_, ch) => reference(c.input, ch).map((r) => r.y)));
    },
    matchesCase: (c, out) => expectationError(c, out.filtered ?? []),
    contradict: (c) => ({ ...c, expect: { ...c.expect, filtered: c.expect.filtered.map((ch) => ch.map((v) => v + 1 + c.expect.tolerance)) } }),
  },
};

export const ADAPTERS = {
  'one-euro-updates': {
    title: 'one update per frame: the sample, what was done with it, the speed, the cutoff, the weight and the output',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'update', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, ...Object.fromEntries(Object.keys(EVENTS.update).map((k) => [k, s[k]])) };
      });
    },
  },
};
