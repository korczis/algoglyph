// What the judges of the packages over directed graphs with signed weights share (Bellman–Ford and
// Floyd–Warshall). A helper, not a registry module: the underscore keeps it out of modules.generated.mjs.
import { eventError } from './_judge.mjs';

/** The largest weight, up or down, that the packages accept. */
export const HEAVIEST = 1_000_000;

export const text = (v) => JSON.stringify(v);

/** The first field of `want` that `out` does not hold, in words, or null. */
export const fieldError = (out, want) => {
  const off = Object.keys(want).find((k) => text(out?.[k]) !== text(want[k]));
  return off ? `${off} is ${text(out?.[off])}, not ${text(want[off])}` : null;
};

/** What is wrong with a request { vertices, edges: [from, to, weight][] }, or null. */
export function weightedError(input, { vertices, edges }) {
  const n = input?.vertices;
  if (!Number.isInteger(n) || n < 1 || n > vertices) return `vertices must be an integer from 1 to ${vertices}`;
  if (!Array.isArray(input.edges) || input.edges.length > edges) return `edges must be a list of at most ${edges} triples`;
  const isVertex = (v) => v >= 0 && v < n;
  const bad = input.edges.findIndex((e) => !Array.isArray(e) || e.length !== 3 || !e.every(Number.isInteger) || !isVertex(e[0]) || !isVertex(e[1]) || Math.abs(e[2]) > HEAVIEST);
  return bad < 0 ? null : `edge ${bad + 1} is not [from, to, weight] with ends from 0 to ${n - 1} and |weight| up to ${HEAVIEST}`;
}

/** The first row where a trace leaves the replay, in words, or null. */
export function rowsError(got, want) {
  if (got?.length !== want.length) return `the trace has ${got?.length ?? 'no'} rounds, the replay ${want.length}`;
  const i = want.findIndex((row, k) => fieldError(got[k], row));
  return i < 0 ? null : `round ${i + 1}: ${fieldError(got[i], want[i])}`;
}

/** A trace adapter that shows each row as it stands, once its fields have the declared types. */
export const rowsAdapter = (title, events) => ({
  title,
  events,
  frames(trace) {
    if (!Array.isArray(trace)) throw new Error('the trace is not a list');
    const [kind, fields] = Object.entries(events)[0];
    return trace.map((row, i) => {
      const bad = eventError(events, kind, row, `trace step ${i + 1}`);
      if (bad) throw new Error(bad);
      return { step: i + 1, ...Object.fromEntries(Object.keys(fields).map((k) => [k, row[k]])) };
    });
  },
});
