// The critical-path entries of the contract registries (ADR 0032): the independent judge of
// algorithms/critical-path/algorithm.rhai. The earliest starts and the tails come from two recursions
// over the waits, longest way in and longest way out, with no order and no passes; only the trace is
// held to the documented passes, written again. It never calls the package's check(). Discovered by
// src/contract/modules.generated.mjs (npm run contract).
import { judgeWith } from './_judge.mjs';
import { once } from './_graph-search.mjs';
import { fieldError, HEAVIEST, rowsAdapter, rowsError, text } from './_weighted-graph.mjs';

/** The declared bounds of the package's request (meta().params). */
const MOST = { tasks: 300, edges: 3000 };

/** The longest sum of durations before each task and from its start on, by recursion along the waits. */
export const longest = once(({ durations: d, edges }) => {
  const reach = (from, to, own) => {
    const near = d.map(() => []), known = new Map();
    for (const e of edges) near[e[to]].push(e[from]);
    const best = (v) => {
      if (!known.has(v)) known.set(v, Math.max(0, ...near[v].map((u) => best(u) + (own ? 0 : d[u]))) + (own ? d[v] : 0));
      return known.get(v);
    };
    return d.map((_, v) => best(v));
  };
  const head = reach(0, 1, false), tail = reach(1, 0, true);
  const length = Math.max(...head.map((h, v) => h + tail[v]));
  return { length, earliest: head, latest: tail.map((t, v) => length - t + d[v]), slack: head.map((h, v) => length - h - tail[v]) };
});

/** The tasks as the passes take them: the free ones by number, then each after the last it waits for. */
function kahn({ durations: d, edges }) {
  const waits = d.map(() => 0);
  for (const [, b] of edges) waits[b]++;
  const order = waits.flatMap((k, v) => (k ? [] : [v]));
  for (const u of order) for (const [a, b] of edges) if (a === u && --waits[b] === 0) order.push(b);
  return order;
}

/** The rows of the two passes, forward along the order and back again. */
export const passes = once((input) => {
  const order = kahn(input), { earliest, latest } = longest(input), d = input.durations;
  return [
    ...order.map((v) => ({ pass: 'forward', task: v, start: earliest[v], finish: earliest[v] + d[v] })),
    ...order.toReversed().map((v) => ({ pass: 'backward', task: v, start: latest[v] - d[v], finish: latest[v] })),
  ];
});

function requestError(input) {
  const d = input?.durations, n = d?.length;
  if (!Array.isArray(d) || n < 1 || n > MOST.tasks) return `durations must be a list of 1 to ${MOST.tasks} integers`;
  const off = d.findIndex((x) => !Number.isInteger(x) || x < 0 || x > HEAVIEST);
  if (off >= 0) return `the duration of task ${off} is ${text(d[off])}, not an integer from 0 to ${HEAVIEST}`;
  if (!Array.isArray(input.edges) || input.edges.length > MOST.edges) return `edges must be a list of at most ${MOST.edges} pairs`;
  const bad = input.edges.findIndex((e) => !Array.isArray(e) || e.length !== 2 || !e.every((v) => Number.isInteger(v) && v >= 0 && v < n));
  if (bad >= 0) return `edge ${bad + 1} is not [before, after] with tasks from 0 to ${n - 1}`;
  return kahn(input).length === n ? null : 'the tasks wait for each other in a cycle';
}

export const VALIDATORS = {
  'tasks-that-wait-without-a-cycle': { title: 'at most 300 tasks with durations up to a million and at most 3,000 waits between them, without a cycle', check: (input) => requestError(input) },
};

const listError = (what, got, want) => {
  const off = want.findIndex((x, v) => got?.[v] !== x);
  if (off >= 0) return `the ${what} of task ${off} is ${got?.[off]}, not ${want[off]}`;
  return got.length === want.length ? null : `${got.length} values of ${what} for ${want.length} tasks`;
};

export const PROPERTIES = {
  'starts-are-longest-waits': {
    title: 'every task starts as soon as the longest chain of tasks it waits for is over',
    check: (input, out) => listError('earliest start', out.earliest, longest(input).earliest),
  },
  'slack-is-what-does-no-harm': {
    title: 'every task may finish as late as the longest chain after it allows, its slack is the time between, and the critical tasks are those without any',
    check(input, out) {
      const want = longest(input), critical = want.slack.flatMap((x, v) => (x ? [] : [v]));
      return listError('latest finish', out.latest, want.latest) ?? listError('slack', out.slack, want.slack)
        ?? fieldError(out, { critical });
    },
  },
  'a-path-explains-the-length': {
    title: 'the length is the longest chain of tasks, and the path is such a chain, each task waiting for the one before',
    check(input, out) {
      const { length } = longest(input), p = out.path ?? [];
      if (out.length !== length) return `length is ${out.length}, the longest chain takes ${length}`;
      const gap = p.findIndex((v, i) => i > 0 && !input.edges.some(([a, b]) => a === p[i - 1] && b === v));
      if (gap >= 0) return `task ${p[gap]} does not wait for task ${p[gap - 1]}`;
      const sum = p.reduce((a, v) => a + (input.durations[v] ?? NaN), 0);
      return p.length && sum === length ? null : `the path ${text(p)} takes ${sum}, the project ${length}`;
    },
  },
  'two-passes-replay': {
    title: 'the steps are the forward pass in the documented order and the backward pass in the opposite one, a row per task in each',
    check: (input, out) => rowsError(out.steps, passes(input)) ?? fieldError(out, { tasks: input.durations.length }),
  },
};

/** The documented path: back from the first task over last, each time to the first predecessor that ends latest. */
export function chain(input) {
  const { earliest, length } = longest(input), d = input.durations, order = kahn(input), ends = (v) => earliest[v] + d[v];
  const path = [order.find((v) => ends(v) === length)];
  for (;;) {
    const before = order.filter((u) => input.edges.some(([a, b]) => a === u && b === path[0]));
    if (!before.length) return path;
    path.unshift(before.find((u) => ends(u) === earliest[path[0]]));
  }
}

export const expected = (input) => {
  const { earliest, slack, length } = longest(input);
  return { length, earliest, slack, path: chain(input) };
};

const EVENTS = { task: { pass: ['forward', 'backward'], task: 'integer', start: 'integer', finish: 'integer' } };

export const ORACLES = {
  'critical-path-reference': {
    title: 'two recursions for the longest chain before and after every task, and a replay of the passes, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = requestError(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const bad = fieldError(c.expect, expected(c.input));
      return bad ? `the expectation differs from the reference: ${bad}` : null;
    },
    matchesCase: (c, out) => fieldError(out, c.expect),
    contradict: (c) => ({ ...c, expect: { ...c.expect, length: c.expect.length + 1 } }),
  },
};

export const ADAPTERS = {
  'task-passes': rowsAdapter('one task per frame, first forward and then backward: when the pass lets it start and finish', EVENTS),
};
